"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/admin/action-result";
import { db } from "@/lib/db";
import { posterFirst } from "@/lib/package-images";
import { audit } from "@/server/audit";
import { requireRole } from "@/server/auth/guards";
import { revalidateContent } from "@/server/cache";
import { PACKAGE_IMAGE_ORDER } from "@/server/queries/package-image-order";

const MISSING = "This image is no longer on the package.";

/** Makes one of a package's images its poster: shown first and used in link previews. */
export async function setPackagePoster(packageId: string, imageId: string): Promise<ActionResult> {
  const actor = await requireRole("ADMIN");
  const images = await db.image.findMany({
    where: { packageId },
    orderBy: PACKAGE_IMAGE_ORDER,
    select: { id: true, alt: true },
  });
  const chosen = images.find((image) => image.id === imageId);
  if (!chosen) return { ok: false, error: MISSING };
  const order = posterFirst(
    images.map((image) => image.id),
    imageId,
  );
  await db.$transaction(
    order.map((id, sortOrder) => db.image.update({ where: { id }, data: { sortOrder } })),
  );
  await audit(actor, {
    action: "package.update",
    entityType: "Package",
    entityId: packageId,
    summary: `Poster changed to “${chosen.alt.slice(0, 60)}”`,
  });
  revalidateContent("packages", "gallery");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Shows one of a package's images as the wide banner on its page. */
export async function setPackageCover(packageId: string, imageId: string): Promise<ActionResult> {
  const actor = await requireRole("ADMIN");
  const image = await db.image.findFirst({
    where: { id: imageId, packageId, consentToPublish: true },
    select: { alt: true },
  });
  if (!image) return { ok: false, error: MISSING };
  await db.package.update({ where: { id: packageId }, data: { coverImageId: imageId } });
  await audit(actor, {
    action: "package.update",
    entityType: "Package",
    entityId: packageId,
    summary: `Cover set to “${image.alt.slice(0, 60)}”`,
  });
  revalidateContent("packages");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Removes the banner; the image stays on the package. */
export async function removePackageCover(
  packageId: string,
  imageId: string,
): Promise<ActionResult> {
  const actor = await requireRole("ADMIN");
  const { count } = await db.package.updateMany({
    where: { id: packageId, coverImageId: imageId },
    data: { coverImageId: null },
  });
  if (count === 0) return { ok: false, error: "This image is no longer the cover." };
  await audit(actor, {
    action: "package.update",
    entityType: "Package",
    entityId: packageId,
    summary: "Cover removed",
  });
  revalidateContent("packages");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Takes an image off a package. The image stays in the library (Admin → Images). */
export async function removePackageImage(
  packageId: string,
  imageId: string,
): Promise<ActionResult> {
  const actor = await requireRole("ADMIN");
  const { count } = await db.image.updateMany({
    where: { id: imageId, packageId },
    data: { packageId: null },
  });
  if (count === 0) return { ok: false, error: MISSING };
  await db.package.updateMany({
    where: { id: packageId, coverImageId: imageId },
    data: { coverImageId: null },
  });
  await audit(actor, {
    action: "package.update",
    entityType: "Package",
    entityId: packageId,
    summary: "Image removed from the package",
  });
  revalidateContent("packages");
  revalidatePath("/admin", "layout");
  return { ok: true };
}
