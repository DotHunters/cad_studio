import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { formatInStudioTz } from "@/lib/dates";
import { formatCAD } from "@/lib/money";
import { bookQuery, type SeasonalCard } from "@/lib/seasonal/cards";
import { cn } from "@/lib/utils";

/** The home page's short list of offers: name, price and a Book button per row. */
export async function SeasonalCompactList({
  cards,
  locale,
  showEndDates,
}: {
  cards: readonly SeasonalCard[];
  locale: Locale;
  /** False when one shared end date is stated under the list instead. */
  showEndDates: boolean;
}) {
  const t = await getTranslations();

  return (
    <ul className="divide-border border-border divide-y border-y">
      {cards.map((card) => {
        const headingId = `seasonal-offer-${card.id}`;
        return (
          <li key={card.id}>
            <article aria-labelledby={headingId} className="flex items-center gap-4 py-4">
              <div className="min-w-0 flex-1">
                <h3 id={headingId} className="text-xl sm:text-2xl">
                  {card.name}
                </h3>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-heading text-2xl lining-nums">
                    {formatCAD(card.priceCents, locale)}
                  </span>
                  {card.regularPriceCents !== null && (
                    <>
                      <s className="text-muted-foreground">
                        <span className="sr-only">{t("Seasonal.regularPrice")}: </span>
                        {formatCAD(card.regularPriceCents, locale, { suffix: false })}
                      </s>
                      <span className="bg-gold-button self-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-[0.15em] uppercase">
                        {t("Seasonal.offerBadge")}
                      </span>
                    </>
                  )}
                </p>
                {showEndDates && card.offerEndsAt && (
                  <p className="text-muted-foreground mt-1 text-xs">
                    {t("Seasonal.endsOn", {
                      date: formatInStudioTz(card.offerEndsAt, "PPP", locale),
                    })}
                  </p>
                )}
              </div>
              <Link
                href={{ pathname: "/book", query: bookQuery(card.packageSlug, card.tierKey) }}
                aria-describedby={headingId}
                className={cn(buttonVariants({ size: "cta" }), "h-10 shrink-0 px-5")}
              >
                {t("Packages.book")}
              </Link>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
