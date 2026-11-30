/** Rules of the seasonal section on the home page. Pure. */

/** "View all": the package's own page when the season has only one, else the season page. */
export function seasonViewAllHref(packages: readonly { slug: string }[]): string {
  return packages.length === 1 ? `/packages/${packages[0].slug}` : "/seasonal";
}

/** The end date every offer shares, so it can be said once; null when they differ. */
export function sharedEndDate(
  items: readonly { offerEndsAt: Date | string | null }[],
): Date | string | null {
  const first = items[0]?.offerEndsAt;
  if (!first) return null;
  const time = new Date(first).getTime();
  const same = items.every(
    ({ offerEndsAt }) => offerEndsAt !== null && new Date(offerEndsAt).getTime() === time,
  );
  return same ? first : null;
}
