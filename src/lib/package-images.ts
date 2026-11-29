/** A package's marketing images: the first one is its poster. Pure. */

/** Image ids with `posterId` moved to the front; unchanged when it isn't one of them. */
export function posterFirst(ids: readonly string[], posterId: string): string[] {
  if (!ids.includes(posterId)) return [...ids];
  return [posterId, ...ids.filter((id) => id !== posterId)];
}
