/** Portfolio photo uploads (Vercel Blob): photos only, up to 25 MB each (camera JPEGs). */
export const UPLOAD_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
/** One batch at a time keeps the page responsive and the audit log readable. */
export const MAX_UPLOAD_FILES = 30;

/** A converted photo, ready to be recorded as an image. */
export type UploadedPhoto = { url: string; width: number; height: number; blurDataUrl: string };

export type ProcessPhotoResult =
  | { ok: true; photo: UploadedPhoto; bytes: { before: number; after: number } }
  | { ok: false; error: string };

export type AddImagesResult = { ok: true; added: number } | { ok: false; error: string };

/** Where uploads may land: portfolio project photos, or images added straight to the library. */
export type UploadArea = "portfolio" | "library";

/** The area an original is being uploaded into (`<area>/_incoming/…`), or null if neither. */
export function incomingFolderOf(pathname: string): UploadArea | null {
  const match = /^(portfolio|library)\/_incoming\//.exec(pathname);
  return (match?.[1] as UploadArea | undefined) ?? null;
}
