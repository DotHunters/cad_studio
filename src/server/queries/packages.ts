import "server-only";

import { unstable_cache } from "next/cache";

import { parseLocalizedText } from "@/lib/content";
import { db } from "@/lib/db";
import { filterLive, isOfferLive } from "@/lib/seasonal/offer";
import { CACHE_TAGS, CONTENT_REVALIDATE_SECONDS } from "@/server/cache";
import { PACKAGE_IMAGE_ORDER } from "@/server/queries/package-image-order";

/** Active packages in display order, with prices from the DB (never hardcoded — AGENTS.md §6.2). */
const readActivePackages = unstable_cache(
  async () =>
    db.package.findMany({
      where: { isActive: true, service: { archivedAt: null } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        category: true,
        name: true,
        nameFr: true,
        summary: true,
        summaryFr: true,
        basePriceCents: true,
        regularPriceCents: true,
        offerEndsAt: true,
        includedHours: true,
        includedShooters: true,
        editedImages: true,
        inclusions: true,
        inclusionsFr: true,
        tiers: {
          orderBy: [{ sortOrder: "asc" }, { basePriceCents: "asc" }],
          select: {
            key: true,
            name: true,
            nameFr: true,
            basePriceCents: true,
            inclusions: true,
            inclusionsFr: true,
          },
        },
      },
    }),
  ["packages:active"],
  { tags: [CACHE_TAGS.packages, CACHE_TAGS.services], revalidate: CONTENT_REVALIDATE_SECONDS },
);

/** Active packages whose offer (if any) has not ended. The live check runs after the cache. */
export async function getActivePackages() {
  return filterLive(await readActivePackages());
}

export type PackageSummary = Awaited<ReturnType<typeof getActivePackages>>[number];

/** One active package with its add-ons and images, or null (inactive/unknown → 404). */
const readPackageBySlug = unstable_cache(
  async (slug: string) =>
    db.package.findFirst({
      where: { slug, isActive: true, service: { archivedAt: null } },
      include: {
        addOns: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
        images: { where: { consentToPublish: true }, orderBy: PACKAGE_IMAGE_ORDER },
        tiers: { orderBy: [{ sortOrder: "asc" }, { basePriceCents: "asc" }] },
      },
    }),
  // New key: entries cached before images needed consent must not be reused.
  ["packages:by-slug-images"],
  { tags: [CACHE_TAGS.packages, CACHE_TAGS.services], revalidate: CONTENT_REVALIDATE_SECONDS },
);

/** One live package, or null (inactive, unknown or offer ended → 404). */
export async function getPackageBySlug(slug: string) {
  const pkg = await readPackageBySlug(slug);
  return pkg && isOfferLive(pkg.offerEndsAt) ? pkg : null;
}

export type PackageDetail = NonNullable<Awaited<ReturnType<typeof getPackageBySlug>>>;

/** Booking terms shown on package pages: deposit % and the localized cancellation policy. */
export const getBookingTerms = unstable_cache(
  async () => {
    const [deposit, policy] = await Promise.all([
      db.pricingRule.findUnique({ where: { key: "DEPOSIT_PCT" } }),
      db.siteSetting.findUnique({ where: { key: "CANCELLATION_POLICY" } }),
    ]);
    return {
      depositPct: typeof deposit?.value === "number" ? deposit.value : null,
      cancellationPolicy: parseLocalizedText(policy?.value),
    };
  },
  ["packages:booking-terms"],
  { tags: [CACHE_TAGS.packages, CACHE_TAGS.settings], revalidate: CONTENT_REVALIDATE_SECONDS },
);
