/**
 * Link-preview pictures for packages: the poster fitted into the wide frame social sites use
 * (src/server/photos/share-image.ts renders it). Pure.
 */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/**
 * Outside /api (robots.txt blocks it) and ending in ".jpg", so the locale middleware skips
 * it. The image id in the address makes social sites fetch a new poster.
 */
export const shareImagePath = (packageSlug: string, imageId: string) =>
  `/og/packages/${packageSlug}/${imageId}.jpg`;

export type ShareImage = { url: string; width: number; height: number; alt?: string };

export const shareImage = (packageSlug: string, imageId: string, alt: string): ShareImage => ({
  url: shareImagePath(packageSlug, imageId),
  ...SHARE_IMAGE_SIZE,
  alt,
});
