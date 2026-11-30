import "server-only";

import { render } from "@react-email/render";
import { getTranslations } from "next-intl/server";
import { createElement } from "react";

import { type Locale, siteConfig } from "@/config/site";
import { adminRecordUrl } from "@/lib/admin/record-url";
import { formatInStudioTz } from "@/lib/dates";
import { adminNotifyAddress, sendEmail } from "@/lib/email/send";
import { sendEach } from "@/lib/email/send-each";
import { QuoteSummaryEmail } from "@/lib/email/templates/quote-summary";
import { formatCAD } from "@/lib/money";
import type { QuoteResult } from "@/lib/pricing/calculate-quote";
import { lineItemLabel, type Translate } from "@/lib/pricing/line-labels";
import { clientSection, renderStudioAlert } from "@/server/emails/studio-alert";
import { getServiceNames } from "@/server/queries/services";
import { renderStoredQuotePdf } from "@/server/quotes/stored-quote-pdf";

export type QuoteEmailData = {
  reference: string;
  /** Signature for the private quote link. */
  token: string;
  locale: Locale;
  customer: { name: string; email: string; phone?: string };
  category: string;
  eventStart: Date;
  durationHours: number;
  city?: string;
  province: string;
  packageName: string;
  addOnNames: Record<string, string>;
  quote: QuoteResult;
  depositPct: number;
  expiresAt: Date;
  /** False when the studio re-sends a quote from admin (no "new quote" notification). */
  notifyStudio?: boolean;
};

/**
 * Client summary with the PDF quote (in their locale) + admin notification. Failures are
 * logged by the caller.
 */
export async function sendQuoteEmails(data: QuoteEmailData) {
  const { locale, quote } = data;
  const [t, tQuote, tQuoteEn, serviceName] = await Promise.all([
    getTranslations({ locale, namespace: "Email" }),
    getTranslations({ locale, namespace: "Quote" }),
    getTranslations({ locale: "en", namespace: "Quote" }),
    getServiceNames(locale),
  ]);
  const money = (cents: number) => formatCAD(cents, locale);
  const date = formatInStudioTz(data.eventStart, "PPP", locale);
  const time = formatInStudioTz(data.eventStart, "p", locale);
  const category = serviceName(data.category);
  const quoteUrl = new URL(
    `/${locale}/quote/${data.reference}?t=${data.token}`,
    siteConfig.url,
  ).toString();
  const rows = quote.lineItems.map((item) => ({
    label: lineItemLabel(item, tQuote as unknown as Translate, {
      packageName: data.packageName,
      addOnNames: data.addOnNames,
    }),
    amount: money(item.amountCents),
  }));
  const taxRows = quote.taxLines.map((line) => ({
    label: `${line.code} (${line.rate})`,
    amount: money(line.amountCents),
  }));

  const props = {
    lang: locale === "fr" ? "fr-CA" : "en-CA",
    logoUrl: new URL("/brand/logo-gold.png", siteConfig.url).toString(),
    preview: t("quotePreview", { date, total: money(quote.totalCents) }),
    heading: t("quoteHeading"),
    greeting: t("greeting", { name: data.customer.name }),
    intro: t("quoteIntro"),
    referenceLabel: t("reference"),
    reference: data.reference,
    eventLine: t("eventLine", { category, date, time, hours: data.durationHours }),
    rows,
    subtotal: { label: tQuote("subtotal"), amount: money(quote.subtotalCents) },
    taxRows,
    total: { label: tQuote("total"), amount: money(quote.totalCents) },
    depositLine: `${tQuote("deposit", { percent: data.depositPct })}: ${money(quote.depositCents)}`,
    customTravel: quote.flags.customTravelQuote ? tQuote("customTravel") : undefined,
    expiresLine: t("expires", { date: formatInStudioTz(data.expiresAt, "PPP", locale) }),
    disclaimer: tQuote("disclaimer"),
    cta: { label: t("cta"), url: quoteUrl },
    footer: t("footer"),
  };

  const element = createElement(QuoteSummaryEmail, props);
  const [html, text, attachment] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
    pdfAttachment(data),
  ]);

  const toClient = () =>
    sendEmail({
      to: data.customer.email,
      subject: t("quoteSubject", { reference: data.reference }),
      html,
      text,
      ...(attachment && { attachments: [attachment] }),
    });

  if (data.notifyStudio === false) return sendEach(toClient);
  await sendEach(toClient, () => sendStudioAlert(data, tQuoteEn as unknown as Translate, quoteUrl));
}

/** Studio notification: always in English, reply goes to the client. */
async function sendStudioAlert(data: QuoteEmailData, t: Translate, clientViewUrl: string) {
  const { quote } = data;
  const money = (cents: number) => formatCAD(cents, "en");
  const serviceName = await getServiceNames("en");
  const total = money(quote.totalCents);
  const when = `${formatInStudioTz(data.eventStart, "PPPP", "en")} · ${formatInStudioTz(data.eventStart, "p", "en")}`;
  const location = [data.city, data.province].filter(Boolean).join(", ");
  const body = await renderStudioAlert({
    preview: `${total} · ${data.packageName} · ${when}`,
    eyebrow: "New quote",
    title: data.customer.name,
    subtitle: when,
    reference: data.reference,
    dashboardUrl: adminRecordUrl("quotes", data.reference),
    warning: quote.flags.customTravelQuote ? "Custom travel quote needed" : undefined,
    amounts: [
      { label: "Total", value: total },
      { label: "Deposit", value: money(quote.depositCents), note: `${data.depositPct}% to book` },
    ],
    sections: [
      {
        title: "Event",
        rows: [
          { label: "Event type", value: serviceName(data.category) },
          { label: "Package", value: data.packageName },
          { label: "Coverage", value: `${data.durationHours} h` },
          ...(location ? [{ label: "Location", value: location }] : []),
          { label: "Valid until", value: formatInStudioTz(data.expiresAt, "PPP", "en") },
        ],
      },
      clientSection(data.customer),
      {
        title: "Price",
        alignRight: true,
        rows: [
          ...quote.lineItems.map((item) => ({
            label: lineItemLabel(item, t, {
              packageName: data.packageName,
              addOnNames: data.addOnNames,
            }),
            value: money(item.amountCents),
          })),
          { label: "Subtotal", value: money(quote.subtotalCents) },
          ...quote.taxLines.map((line) => ({
            label: `${line.code} (${line.rate})`,
            value: money(line.amountCents),
          })),
          { label: "Total", value: total, strong: true },
        ],
      },
    ],
    clientViewUrl,
  });
  return sendEmail({
    to: adminNotifyAddress(),
    replyTo: data.customer.email,
    subject: `New quote: ${data.customer.name} · ${total} · ${data.reference}`,
    ...body,
  });
}

/** The quote as a PDF attachment. The email still goes out if it can't be built. */
async function pdfAttachment({ reference, expiresAt, depositPct }: QuoteEmailData) {
  try {
    const pdf = await renderStoredQuotePdf(reference, { expiresAt, depositPct });
    if (!pdf) throw new Error("Saved quote could not be read");
    return {
      filename: `${reference}.pdf`,
      content: pdf.toString("base64"),
      contentType: "application/pdf",
    };
  } catch (error) {
    console.error(`[quote] ${reference} PDF failed; emailing without it`, error);
    return null;
  }
}
