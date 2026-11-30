import "server-only";

import { getTranslations } from "next-intl/server";

import { type Locale, siteConfig } from "@/config/site";
import { storedQuoteResult } from "@/lib/admin/quotes";
import { formatInStudioTz } from "@/lib/dates";
import { db } from "@/lib/db";
import { localize } from "@/lib/localize";
import { formatCAD } from "@/lib/money";
import { renderQuotePdf } from "@/lib/pdf/quote-pdf";
import { lineItemLabel, type Translate } from "@/lib/pricing/line-labels";
import { savedOptionName } from "@/lib/pricing/options";
import { getServiceNames } from "@/server/queries/services";

type Overrides = {
  /** The language of the page it's downloaded from; defaults to the client's. */
  locale?: Locale;
  /** A new expiry date that is being emailed but not saved yet (admin re-send). */
  expiresAt?: Date;
  /** The deposit share quoted in the email; defaults to the current pricing rule. */
  depositPct?: number;
};

/**
 * A saved quote as a PDF, in the client's language, with the same lines and labels as the
 * quote page (AGENTS.md §6.5, §6.10). Used by both downloads (quote page, admin) and the quote
 * email.
 * Null if the quote doesn't exist or its saved price can't be read.
 */
export async function renderStoredQuotePdf(
  reference: string,
  overrides: Overrides = {},
): Promise<Buffer | null> {
  const quote = await db.quote.findUnique({
    where: { reference },
    include: {
      customer: { select: { name: true, email: true, phone: true, locale: true } },
      package: { select: { name: true, nameFr: true } },
    },
  });
  const result = quote && storedQuoteResult(quote);
  if (!quote || !result) return null;

  const locale = overrides.locale ?? (quote.customer.locale === "fr" ? "fr" : "en");
  const addOnCodes = result.lineItems.flatMap((item) => (item.kind === "addOn" ? [item.code] : []));
  const [t, tQuote, addOns, depositRule, serviceName] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "Quote" }),
    db.addOn.findMany({
      where: { code: { in: addOnCodes } },
      select: { code: true, name: true, nameFr: true },
    }),
    db.pricingRule.findUnique({ where: { key: "DEPOSIT_PCT" } }),
    getServiceNames(locale),
  ]);
  const money = (cents: number) => formatCAD(cents, locale);
  const names = {
    packageName: savedOptionName(quote.breakdown, quote.package, locale) ?? "—",
    addOnNames: Object.fromEntries(
      addOns.map((addOn) => [addOn.code, localize(addOn.name, addOn.nameFr, locale)]),
    ),
  };
  const location = quote.isInternational
    ? t("Provinces.INTL")
    : [quote.city, t(`Provinces.${quote.province as "ON"}`)].filter(Boolean).join(", ");
  const cancelled = quote.status === "CANCELLED";
  const expiresAt = overrides.expiresAt ?? quote.expiresAt;
  const depositPct =
    overrides.depositPct ??
    (typeof depositRule?.value === "number" ? depositRule.value : undefined);

  return renderQuotePdf({
    locale,
    title: t("QuoteResult.eyebrow", { reference: quote.reference }),
    studioName: siteConfig.name,
    studioLines: [
      siteConfig.contact.email,
      ...siteConfig.contact.phones.map((phone) => phone.display),
    ],
    issuedLine: [
      formatInStudioTz(quote.createdAt, "PPP", locale),
      cancelled
        ? t("QuoteResult.cancelled")
        : t("QuoteResult.validUntil", { date: formatInStudioTz(expiresAt, "PPP", locale) }),
    ].join(" · "),
    clientLines: [quote.customer.name, quote.customer.email, quote.customer.phone ?? ""].filter(
      Boolean,
    ),
    facts: [
      {
        label: t("QuoteResult.event"),
        value: serviceName(quote.category),
      },
      { label: t("QuoteResult.package"), value: names.packageName },
      {
        label: t("QuoteResult.date"),
        value: formatInStudioTz(quote.eventDate, "PPP · p", locale),
      },
      {
        label: t("QuoteResult.coverage"),
        value: t("QuoteResult.hours", { count: Number(quote.durationHours) }),
      },
      { label: t("QuoteResult.photographers"), value: String(quote.photographers) },
      { label: t("QuoteResult.location"), value: location || "—" },
    ],
    rows: result.lineItems.map((item) => ({
      label: lineItemLabel(item, tQuote as unknown as Translate, names),
      amount: money(item.amountCents),
    })),
    subtotal: { label: tQuote("subtotal"), amount: money(result.subtotalCents) },
    taxRows: result.taxLines.map((line) => ({
      label: `${line.code} (${line.rate})`,
      amount: money(line.amountCents),
    })),
    total: { label: tQuote("total"), amount: money(result.totalCents) },
    deposit:
      depositPct === undefined
        ? null
        : {
            label: tQuote("deposit", { percent: depositPct }),
            amount: money(result.depositCents),
          },
    notes: [
      result.flags.customTravelQuote ? tQuote("customTravel") : "",
      tQuote("disclaimer"),
    ].filter(Boolean),
  });
}
