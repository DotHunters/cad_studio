import "server-only";

import { del, put } from "@vercel/blob";

import { isBlobUrl } from "@/lib/images";
import {
  incomingFolderOf,
  MAX_UPLOAD_BYTES,
  type ProcessPhotoResult,
  type UploadArea,
} from "@/lib/uploads";
import { optimizePhoto } from "@/server/photos/optimize";

/**
 * Converts one photo the browser just uploaded (to `<area>/_incoming/…`) into a web-ready
 * WebP in `<area>/<folder>/`, then deletes the original. Callers check the admin role.
 */
export async function processUpload(
  originalUrl: string,
  area: UploadArea,
  folder: string,
): Promise<ProcessPhotoResult> {
  if (
    !isBlobUrl(originalUrl) ||
    incomingFolderOf(new URL(originalUrl).pathname.slice(1)) !== area
  ) {
    return { ok: false, error: "Not an uploaded photo." };
  }
  try {
    const response = await fetch(originalUrl, { cache: "no-store" });
    if (!response.ok) return { ok: false, error: "The uploaded photo couldn't be read." };
    const original = Buffer.from(await response.arrayBuffer());
    if (original.length > MAX_UPLOAD_BYTES) return { ok: false, error: "The photo is too large." };

    const optimized = await optimizePhoto(original);
    const name = new URL(originalUrl).pathname
      .split("/")
      .pop()!
      .replace(/\.[a-z0-9]+$/i, "");
    const stored = await put(`${area}/${folder}/${name}.webp`, optimized.webp, {
      access: "public",
      contentType: "image/webp",
      addRandomSuffix: true,
    });
    return {
      ok: true,
      photo: {
        url: stored.url,
        width: optimized.width,
        height: optimized.height,
        blurDataUrl: optimized.blurDataUrl,
      },
      bytes: { before: original.length, after: optimized.webp.length },
    };
  } catch (error) {
    console.error("[admin] processUpload failed", error);
    return { ok: false, error: "This file couldn't be converted. Is it a photo?" };
  } finally {
    // The original is never shown; remove it whether or not conversion worked.
    await del(originalUrl).catch(() => {});
  }
}
