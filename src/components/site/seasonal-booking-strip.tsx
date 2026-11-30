import { getLocale, getTranslations } from "next-intl/server";

import { SeasonalCompactList } from "@/components/seasonal/seasonal-compact-list";
import { SeasonalTitle } from "@/components/seasonal/seasonal-title";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { formatInStudioTz } from "@/lib/dates";
import { localize } from "@/lib/localize";
import { seasonalCards } from "@/lib/seasonal/cards";
import { seasonViewAllHref, sharedEndDate } from "@/lib/seasonal/home";
import { cn } from "@/lib/utils";
import { getSeasonalOffers, getSeasonPoster } from "@/server/queries/seasonal";

import { SectionHeading } from "./section-heading";
import { StoredImage } from "./stored-image";

/**
 * Home section right after the hero: the season's poster beside a short list of the live
 * offers. Renders nothing when no seasonal package is live, so it never shows an ended offer.
 */
export async function SeasonalBookingStrip() {
  const offers = await getSeasonalOffers();
  if (!offers) return null;

  const locale = (await getLocale()) as Locale;
  const [t, poster] = await Promise.all([
    getTranslations("Seasonal"),
    getSeasonPoster(offers.packages),
  ]);
  const name = localize(offers.service.name, offers.service.nameFr, locale);
  const intro = localize(offers.service.description, offers.service.descriptionFr, locale);
  const cards = seasonalCards(offers.packages, locale);
  const endsAt = sharedEndDate(cards);

  return (
    <section
      aria-labelledby="seasonal-title"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-16"
    >
      <SectionHeading
        id="seasonal-title"
        align="center"
        eyebrow={t("eyebrow")}
        title={<SeasonalTitle name={name} />}
        intro={intro}
        className="mb-10"
      />
      <div
        className={cn(
          "mx-auto grid items-center gap-8",
          poster ? "max-w-6xl lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:gap-12" : "max-w-2xl",
        )}
      >
        {poster && (
          <Link
            href={`/packages/${poster.slug}`}
            className="focus-visible:ring-ring mx-auto block w-full max-w-md overflow-hidden rounded-xl border focus-visible:ring-2 focus-visible:outline-none"
          >
            <StoredImage
              image={poster.image}
              alt={localize(poster.image.alt, poster.image.altFr, locale)}
              sizes="(min-width: 480px) 448px, 100vw"
              className="h-auto w-full"
            />
          </Link>
        )}
        <div>
          <SeasonalCompactList cards={cards} locale={locale} showEndDates={!endsAt} />
          {endsAt && (
            <p className="text-muted-foreground mt-3 text-sm">
              {t("endsOn", { date: formatInStudioTz(endsAt, "PPP", locale) })}
            </p>
          )}
          <Link
            href={seasonViewAllHref(offers.packages)}
            className={cn(
              buttonVariants({ variant: "outline", size: "cta" }),
              "mt-6 w-full sm:w-auto",
            )}
          >
            {t("viewAll")}
          </Link>
        </div>
      </div>
    </section>
  );
}
