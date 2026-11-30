import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BookingRequest } from "@/lib/validators/booking";
import type { BookingEmailData } from "@/server/emails/booking-emails";

const sendEmail = vi.fn();
vi.mock("@/lib/email/send", () => ({
  sendEmail: (...args: unknown[]) => sendEmail(...args),
  adminNotifyAddress: () => "studio@cadstudio.example",
}));
// Echo translation keys (with values) so assertions don't depend on copy.
vi.mock("next-intl/server", () => ({
  getTranslations:
    async ({ namespace }: { namespace: string }) =>
    (key: string, values?: Record<string, string>) =>
      `${namespace}.${key}${values ? JSON.stringify(values) : ""}`,
}));
vi.mock("@/server/queries/services", () => ({
  getServiceNames: async () => (slug: string) => (slug === "wedding" ? "Weddings" : slug),
}));
vi.mock("@/server/link-secret", () => ({ linkSecret: () => "test-secret-".repeat(4) }));

const { notifyBookingPlaced, sendBookingEmails } = await import("@/server/emails/booking-emails");

const data: BookingEmailData = {
  reference: "CAD-B-2026-0001",
  token: "signed",
  locale: "en",
  customer: { name: "Alex Martin", email: "alex@example.com" },
  category: "wedding",
  packageName: "Wedding — Gold",
  startAt: new Date("2027-06-12T18:00:00Z"),
  endAt: new Date("2027-06-13T02:00:00Z"),
  venue: "Maple Hall, Toronto",
  photographers: 2,
  guestCount: 150,
  notes: "Please arrive early.",
  totalCents: 316400,
  depositCents: 94920,
  paymentMethod: "BANK_TRANSFER",
  fromQuote: null,
};

const clientMail = () => sendEmail.mock.calls[0][0];
const studioMail = () => sendEmail.mock.calls[1][0];

beforeEach(() => {
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ sent: true, id: "x" });
});

describe("sendBookingEmails", () => {
  it("puts the booking details in the client's email body", async () => {
    await sendBookingEmails(data);
    const { text, to } = clientMail();
    expect(to).toBe("alex@example.com");
    for (const part of [
      "Email.eventTypeLabel",
      "Weddings",
      "Wedding — Gold",
      "Email.venueLabel",
      "Maple Hall, Toronto",
      "Email.photographersLabel",
      "Email.guestsLabel",
      "150",
      "Email.notesLabel",
      "Please arrive early.",
    ]) {
      // Headings are upper-cased in the plain-text version.
      expect(text.toLowerCase()).toContain(part.toLowerCase());
    }
  });

  it("leaves out details the client didn't give", async () => {
    await sendBookingEmails({
      ...data,
      venue: undefined,
      guestCount: undefined,
      notes: undefined,
    });
    const text = clientMail().text.toLowerCase();
    expect(text).not.toContain("email.venuelabel");
    expect(text).not.toContain("email.guestslabel");
    expect(text).not.toContain("email.noteslabel");
  });

  it("links the studio alert to the booking in the admin dashboard", async () => {
    await sendBookingEmails(data);
    expect(studioMail().to).toBe("studio@cadstudio.example");
    expect(studioMail().text).toContain(
      "Open in dashboard: https://cadstudio.example/admin/bookings/CAD-B-2026-0001",
    );
  });

  it("still alerts the studio when the client's email fails", async () => {
    sendEmail.mockRejectedValueOnce(new Error("bad address"));
    await expect(sendBookingEmails(data)).rejects.toThrow("bad address");
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(studioMail().to).toBe("studio@cadstudio.example");
  });

  it("leads the studio subject with the client, the date and the reference", async () => {
    await sendBookingEmails(data);
    expect(studioMail().subject).toBe("New booking: Alex Martin · Jun 12, 2027 · CAD-B-2026-0001");
  });

  it("gives the studio a designed email with a button to the admin booking", async () => {
    await sendBookingEmails(data);
    const { html } = studioMail();
    expect(html).toContain('href="https://cadstudio.example/admin/bookings/CAD-B-2026-0001"');
    for (const part of [
      "Open in dashboard",
      "Pending",
      "$3,164.00",
      "$949.20",
      "Maple Hall, Toronto",
      "Please arrive early.",
      "Send the client a payment request",
    ]) {
      expect(html).toContain(part);
    }
  });

  it("names the service, not its slug, in the studio alert", async () => {
    await sendBookingEmails(data);
    expect(studioMail().text).toContain("Event type: Weddings");
    expect(studioMail().html).toContain("Weddings");
  });

  it("lets the studio email or call the client from the alert", async () => {
    await sendBookingEmails({
      ...data,
      customer: { ...data.customer, phone: "+1 437-555-0100" },
    });
    expect(studioMail().html).toContain('href="mailto:alex@example.com"');
    expect(studioMail().html).toContain('href="tel:+14375550100"');
    expect(studioMail().replyTo).toBe("alex@example.com");
  });

  it("leaves unanswered fields out of the studio alert", async () => {
    await sendBookingEmails({
      ...data,
      venue: undefined,
      guestCount: undefined,
      notes: undefined,
    });
    const { text } = studioMail();
    for (const label of ["Phone:", "Venue:", "Guests:", "Notes", "Quote:"]) {
      expect(text).not.toContain(label);
    }
  });

  it("says which quote was booked", async () => {
    await sendBookingEmails({ ...data, fromQuote: "CAD-Q-2026-0009" });
    expect(studioMail().text).toContain("Quote: CAD-Q-2026-0009 (booked at the quoted price)");
  });

  it("shows client-typed markup as text", async () => {
    await sendBookingEmails({ ...data, notes: '<a href="https://evil.example">pay here</a>' });
    expect(studioMail().html).not.toContain('<a href="https://evil.example"');
    expect(studioMail().html).toContain("pay here");
  });
});

describe("notifyBookingPlaced", () => {
  it("names the event type by its service name", async () => {
    const request = {
      category: "wedding",
      name: "Alex Martin",
      email: "alex@example.com",
      photographers: 2,
      paymentMethod: "CASH",
    } as BookingRequest;
    await notifyBookingPlaced(
      request,
      {
        ok: true,
        reference: data.reference,
        bookingId: "b1",
        startAt: data.startAt,
        endAt: data.endAt,
        price: {
          lineItems: [],
          taxLines: [],
          subtotalCents: 280000,
          taxCents: 36400,
          totalCents: 316400,
          depositCents: 94920,
          flags: { customTravelQuote: false, suggestedPhotographers: null },
        },
        quoteReference: null,
        packageName: "Wedding",
        packageNameFr: null,
      },
      "en",
    );
    expect(clientMail().text).toContain("Weddings");
  });
});
