import "server-only";

import { render } from "@react-email/render";
import { getTranslations } from "next-intl/server";
import { createElement } from "react";

import { type Locale, siteConfig } from "@/config/site";
import { adminRecordUrl } from "@/lib/admin/record-url";
import { formatInStudioTz } from "@/lib/dates";
import { adminNotifyAddress, type EmailAttachment, sendEmail } from "@/lib/email/send";
import { sendEach } from "@/lib/email/send-each";
import { BookingRequestEmail } from "@/lib/email/templates/booking-request";
import { buildIcs } from "@/lib/ics";
import { localize } from "@/lib/localize";
import { formatCAD } from "@/lib/money";
import { signValue } from "@/lib/signing";
import type { BookingRequest } from "@/lib/validators/booking";
import type { PlaceBookingResult } from "@/server/booking/place-booking";
import { clientSection, renderStudioAlert } from "@/server/emails/studio-alert";
import { getServiceNames } from "@/server/queries/services";
import { linkSecret } from "@/server/link-secret";

export type BookingEmailData = {
  reference: string;
  token: string;
  locale: Locale;
  customer: { name: string; email: string; phone?: string };
  category: string;
  packageName: string;
  startAt: Date;
  endAt: Date;
  venue?: string;
  photographers: number;
  guestCount?: number;
  notes?: string;
  totalCents: number;
  depositCents: number;
  paymentMethod: "BANK_TRANSFER" | "CASH";
  fromQuote: string | null;
};

/** Client confirmation (their locale) + studio notification, both with an .ics invite. */
export async function sendBookingEmails(data: BookingEmailData) {
  const { locale } = data;
  const [t, tConfirmed, tBook, serviceName] = await Promise.all([
    getTranslations({ locale, namespace: "Email" }),
    getTranslations({ locale, namespace: "BookingConfirmed" }),
    getTranslations({ locale, namespace: "Book" }),
    getServiceNames(locale),
  ]);
  const category = serviceName(data.category);
  const bookingUrl = new URL(
    `/${locale}/book/${data.reference}?t=${data.token}`,
    siteConfig.url,
  ).toString();
  const date = formatInStudioTz(data.startAt, "PPPP", locale);
  const when = `${date} · ${formatInStudioTz(data.startAt, "p", locale)}–${formatInStudioTz(data.endAt, "p", locale)}`;
  const payment = data.paymentMethod === "CASH" ? tBook("payCash") : tBook("payBank");

  const ics = buildIcs({
    uid: `${data.reference}@${new URL(siteConfig.url).hostname}`,
    start: data.startAt,
    end: data.endAt,
    summary: t("icsSummary", { category }),
    description: t("icsDescription", { reference: data.reference, url: bookingUrl }),
    location: data.venue,
    url: bookingUrl,
    organizerName: siteConfig.name,
    organizerEmail: siteConfig.contact.email,
    now: new Date(),
  });
  const attachment = {
    filename: `${data.reference}.ics`,
    content: Buffer.from(ics, "utf8").toString("base64"),
    contentType: "text/calendar; charset=utf-8; method=PUBLISH",
  };

  const element = createElement(BookingRequestEmail, {
    lang: locale === "fr" ? "fr-CA" : "en-CA",
    logoUrl: new URL("/brand/logo-gold.png", siteConfig.url).toString(),
    preview: t("bookingPreview", { date }),
    heading: t("bookingHeading"),
    greeting: t("greeting", { name: data.customer.name }),
    intro: t("bookingIntro"),
    referenceLabel: t("reference"),
    reference: data.reference,
    facts: [
      { label: tConfirmed("status"), value: t("bookingStatus") },
      { label: tConfirmed("when"), value: when },
      { label: t("eventTypeLabel"), value: category },
      { label: tConfirmed("package"), value: data.packageName },
      ...(data.venue ? [{ label: t("venueLabel"), value: data.venue }] : []),
      { label: t("photographersLabel"), value: String(data.photographers) },
      ...(data.guestCount ? [{ label: t("guestsLabel"), value: String(data.guestCount) }] : []),
      { label: tConfirmed("total"), value: formatCAD(data.totalCents, locale) },
      { label: tConfirmed("deposit"), value: formatCAD(data.depositCents, locale) },
      { label: tConfirmed("payment"), value: payment },
    ],
    details: data.notes ? { title: t("notesLabel"), text: data.notes } : undefined,
    nextTitle: tConfirmed("nextTitle"),
    nextSteps: [
      data.paymentMethod === "CASH" ? tConfirmed("nextCash") : tConfirmed("nextBank"),
      tConfirmed("nextConfirm"),
    ],
    icsNote: `${t("icsNote")} ${t("changeLink")}`,
    cta: { label: t("bookingCta"), url: bookingUrl },
    footer: t("bookingFooter"),
  });
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);

  const toClient = () =>
    sendEmail({
      to: data.customer.email,
      subject: t("bookingSubject", { reference: data.reference }),
      html,
      text,
      attachments: [attachment],
    });

  await sendEach(toClient, () => sendStudioAlert(data, bookingUrl, attachment));
}

/**
 * Studio notification (English). Next step for the studio: send the payment request from the
 * admin dashboard (task 7.6).
 */
async function sendStudioAlert(
  data: BookingEmailData,
  clientViewUrl: string,
  attachment: EmailAttachment,
) {
  const serviceName = await getServiceNames("en");
  const category = serviceName(data.category);
  const total = formatCAD(data.totalCents, "en");
  const when = `${formatInStudioTz(data.startAt, "PPPP", "en")} · ${formatInStudioTz(data.startAt, "p", "en")} – ${formatInStudioTz(data.endAt, "p", "en")}`;
  const body = await renderStudioAlert({
    preview: `${total} · ${data.packageName} · ${when}`,
    eyebrow: "New booking request",
    title: data.customer.name,
    subtitle: when,
    reference: data.reference,
    status: "Pending — deposit not yet received",
    dashboardUrl: adminRecordUrl("bookings", data.reference),
    amounts: [
      { label: "Total", value: total },
      {
        label: "Deposit",
        value: formatCAD(data.depositCents, "en"),
        note: data.paymentMethod === "CASH" ? "by cash" : "by bank transfer",
      },
    ],
    nextStep: "Send the client a payment request with your bank details or payment link.",
    sections: [
      {
        title: "Event",
        rows: [
          { label: "Event type", value: category },
          { label: "Package", value: data.packageName },
          ...(data.venue ? [{ label: "Venue", value: data.venue }] : []),
          { label: "Photographers", value: String(data.photographers) },
          ...(data.guestCount ? [{ label: "Guests", value: String(data.guestCount) }] : []),
          ...(data.fromQuote
            ? [{ label: "Quote", value: `${data.fromQuote} (booked at the quoted price)` }]
            : []),
        ],
      },
      clientSection(data.customer),
    ],
    notes: data.notes,
    clientViewUrl,
  });
  return sendEmail({
    to: adminNotifyAddress(),
    replyTo: data.customer.email,
    subject: `New booking: ${data.customer.name} · ${formatInStudioTz(data.startAt, "MMM d, yyyy", "en")} · ${data.reference}`,
    ...body,
    attachments: [attachment],
  });
}

/**
 * After a booking is placed (public form or admin conversion): sends the client and studio
 * emails (best-effort — the booking is saved either way) and returns the client link token.
 */
export async function notifyBookingPlaced(
  request: BookingRequest,
  result: Extract<PlaceBookingResult, { ok: true }>,
  locale: Locale,
): Promise<string> {
  const token = signValue(`booking:${result.reference}`, linkSecret());
  try {
    await sendBookingEmails({
      reference: result.reference,
      token,
      locale,
      customer: { name: request.name, email: request.email, phone: request.phone },
      category: request.category,
      packageName: localize(result.packageName, result.packageNameFr, locale),
      startAt: result.startAt,
      endAt: result.endAt,
      venue: [request.venue, request.city].filter(Boolean).join(", ") || undefined,
      photographers: request.photographers,
      guestCount: request.guestCount,
      notes: request.notes,
      totalCents: result.price.totalCents,
      depositCents: result.price.depositCents,
      paymentMethod: request.paymentMethod,
      fromQuote: result.quoteReference,
    });
  } catch (error) {
    console.error(`[booking] ${result.reference} saved but emails failed`, error);
  }
  return token;
}
