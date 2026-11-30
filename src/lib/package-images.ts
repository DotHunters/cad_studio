/** A package's marketing images: the first one is its poster. Pure. */

/** Image ids with `posterId` moved to the front; unchanged when it isn't one of them. */
export function posterFirst(ids: readonly string[], posterId: string): string[] {
  if (!ids.includes(posterId)) return [...ids];
  return [posterId, ...ids.filter((id) => id !== posterId)];
}

/**
 * Separates the cover banner from a package's other images, whose first is the poster. A cover
 * id that matches none of them (removed or without consent) is ignored.
 */
export function splitCover<T extends { id: string }>(
  images: readonly T[],
  coverImageId: string | null | undefined,
): { cover: T | null; others: T[] } {
  const cover = images.find((image) => image.id === coverImageId) ?? null;
  return { cover, others: images.filter((image) => image !== cover) };
}
