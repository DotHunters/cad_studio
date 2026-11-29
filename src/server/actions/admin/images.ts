"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auditSummary, describeChanges } from "@/lib/admin/audit";
import { db } from "@/lib/db";
import { uploadAlt } from "@/lib/images";
import type { AddImagesResult, ProcessPhotoResult } from "@/lib/uploads";
import { fieldErrorsOf } from "@/lib/validators/admin/fields";
import { imageFormSchema } from "@/lib/validators/admin/image";
import { imageUploadSchema } from "@/lib/validators/admin/uploads";
import { audit } from "@/server/audit";
import { requireRole } from "@/server/auth/guards";
import { revalidateContent } from "@/server/cache";
import { processUpload } from "@/server/photos/process-upload";

import type { SaveResult } from "./packages";

/**
 * Updates an image's details, project, package and cover (AGENTS.md §6.4, §9). ADMIN only:
 * here the admin describes, files and approves uploaded images.
 */
export async function saveImage(id: string, input: unknown): Promise<SaveResult> {
  const actor = await requireRole("ADMIN");
  const parsed = imageFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };
  const { category, isCover, projectId, ...rest } = parsed.data;

  const before = await db.image.findUnique({ where: { id } });
  try {
    const result = await db.$transaction(async (tx) => {
      const current = await tx.image.findUnique({ where: { id }, select: { projectId: true } });
      if (!current) return "missing" as const;
      if (projectId && !(await tx.portfolioProject.findUnique({ where: { id: projectId } }))) {
        return "no-project" as const;
      }
      if (rest.packageId && !(await tx.package.findUnique({ where: { id: rest.packageId } }))) {
        return "no-package" as const;
      }
      await tx.image.update({
        where: { id },
        data: { ...rest, projectId, category: category ?? null },
      });
      // A project's cover must be one of its own images.
      await tx.portfolioProject.updateMany({
        where: { coverId: id, ...(isCover && projectId ? { id: { not: projectId } } : {}) },
        data: { coverId: null },
      });
      if (isCover && projectId) {
        await tx.portfolioProject.update({ where: { id: projectId }, data: { coverId: id } });
      }
      return "ok" as const;
    });
    if (result === "no-project")
      return { ok: false, fieldErrors: { projectId: "Choose a project." } };
    if (result === "no-package")
      return { ok: false, fieldErrors: { packageId: "Choose a package." } };
    if (result === "missing") return { ok: false, error: "server" };
  } catch (error) {
    console.error("[admin] saveImage failed", error);
    return { ok: false, error: "server" };
  }

  await audit(actor, {
    action: "image.update",
    entityType: "Image",
    entityId: id,
    summary: auditSummary(
      rest.alt.slice(0, 60),
      before
        ? describeChanges(
            before,
            { ...rest, projectId },
            {
              consentToPublish: { label: "consent", format: (value) => (value ? "yes" : "no") },
              inGallery: { label: "in gallery", format: (value) => (value ? "yes" : "no") },
              projectId: { label: "project" },
              packageId: { label: "package" },
              sortOrder: { label: "order" },
            },
          ).concat(isCover ? ["set as cover"] : [])
        : [],
      "description updated",
    ),
  });
  revalidateContent("gallery", "portfolio", "packages");
  redirect(`/admin/gallery?saved=${encodeURIComponent(id)}`);
}

/** Converts one image just uploaded to `library/_incoming/…` (ADMIN only). */
export async function processLibraryPhoto(originalUrl: string): Promise<ProcessPhotoResult> {
  await requireRole("ADMIN");
  return processUpload(originalUrl, "library", "images");
}

/**
 * Records images uploaded straight to the library or to a package (ADMIN only). They stay out
 * of the gallery unless ticked; on a package they go after the images already there, so its
 * poster doesn't change.
 */
export async function addImages(input: unknown): Promise<AddImagesResult> {
  const actor = await requireRole("ADMIN");
  const parsed = imageUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { altPrefix, images, category, packageId, inGallery } = parsed.data;

  const pkg = packageId
    ? await db.package.findUnique({
        where: { id: packageId },
        select: { name: true, category: true, images: { select: { sortOrder: true } } },
      })
    : null;
  if (packageId && !pkg) return { ok: false, error: "This package no longer exists." };
  if (category && !(await db.service.findUnique({ where: { slug: category } }))) {
    return { ok: false, error: "Choose a service." };
  }
  const start = pkg ? Math.max(-1, ...pkg.images.map((image) => image.sortOrder)) + 1 : 0;

  await db.$transaction(
    images.map((image, index) =>
      db.image.create({
        data: {
          publicId: image.url,
          width: image.width,
          height: image.height,
          blurDataUrl: image.blurDataUrl,
          alt: uploadAlt(altPrefix, index + 1, images.length),
          category: category ?? pkg?.category ?? null,
          consentToPublish: true,
          inGallery,
          packageId,
          sortOrder: pkg ? start + index : 0,
        },
      }),
    ),
  );
  const count = `${images.length} image${images.length === 1 ? "" : "s"}`;
  await audit(actor, {
    action: "image.upload",
    entityType: pkg ? "Package" : "Image",
    entityId: packageId,
    summary: pkg ? `${pkg.name}: ${count} uploaded` : `${count} uploaded: ${altPrefix}`,
  });
  revalidateContent("gallery", "packages");
  revalidatePath("/admin", "layout");
  return { ok: true, added: images.length };
}
