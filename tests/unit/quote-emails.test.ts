import { beforeEach, describe, expect, it, vi } from "vitest";

import type { QuoteEmailData } from "@/server/emails/quote-emails";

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
  getServiceNames: async () => (slug: string) => slug,
}));
const renderStoredQuotePdf = vi.fn();
vi.mock("@/server/quotes/stored-quote-pdf", () => ({
  renderStoredQuotePdf: (...args: unknown[]) => renderStoredQuotePdf(...args),
}));

const { sendQuoteEmails } = await import("@/server/emails/quote-emails");

const data: QuoteEmailData = {
  reference: "CAD-Q-2026-0001",
  token: "signed",
  locale: "en",
  customer: { name: "Alex Martin", email: "alex@example.com" },
  category: "wedding",
  eventStart: new Date("2027-06-12T18:00:00Z"),
  durationHours: 8,
  province: "ON",
  packageName: "Wedding",
  addOnNames: {},
  quote: {
    lineItems: [],
    taxLines: [],
    subtotalCents: 280000,
    taxCents: 36400,
    totalCents: 316400,
    depositCents: 94920,
    flags: { customTravelQuote: false, suggestedPhotographers: null },
  },
  depositPct: 30,
  expiresAt: new Date("2027-01-15T12:00:00Z"),
};

const clientMail = () => sendEmail.mock.calls[0][0];
const studioMail = () => sendEmail.mock.calls[1][0];

beforeEach(() => {
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ sent: true, id: "x" });
  renderStoredQuotePdf.mockReset();
  renderStoredQuotePdf.mockResolvedValue(Buffer.from("%PDF-test"));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sendQuoteEmails", () => {
  it("attaches the quote PDF to the client's email", async () => {
    await sendQuoteEmails(data);
    expect(clientMail().to).toBe("alex@example.com");
    expect(clientMail().attachments).toEqual([
      {
        filename: "CAD-Q-2026-0001.pdf",
        content: Buffer.from("%PDF-test").toString("base64"),
        contentType: "application/pdf",
      },
    ]);
  });

  it("prints the same expiry date and deposit share as the email", async () => {
    await sendQuoteEmails(data);
    expect(renderStoredQuotePdf).toHaveBeenCalledWith("CAD-Q-2026-0001", {
      expiresAt: data.expiresAt,
      depositPct: 30,
    });
  });

  it("still sends the email when the PDF can't be built", async () => {
    renderStoredQuotePdf.mockRejectedValue(new Error("font error"));
    await sendQuoteEmails(data);
    expect(clientMail().to).toBe("alex@example.com");
    expect(clientMail().attachments).toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("links the studio alert to the quote in the admin dashboard", async () => {
    await sendQuoteEmails(data);
    expect(studioMail().to).toBe("studio@cadstudio.example");
    expect(studioMail().text).toContain(
      "Open in dashboard: https://cadstudio.example/admin/quotes/CAD-Q-2026-0001",
    );
  });

  it("still alerts the studio when the client's email fails", async () => {
    sendEmail.mockRejectedValueOnce(new Error("bad address"));
    await expect(sendQuoteEmails(data)).rejects.toThrow("bad address");
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(studioMail().to).toBe("studio@cadstudio.example");
  });

  it("leads the studio subject with the client, the total and the reference", async () => {
    await sendQuoteEmails(data);
    expect(studioMail().subject).toBe("New quote: Alex Martin · $3,164.00 CAD · CAD-Q-2026-0001");
  });

  it("gives the studio a designed email with the price breakdown", async () => {
    await sendQuoteEmails({
      ...data,
      quote: {
        ...data.quote,
        lineItems: [{ kind: "base", amountCents: 280000 }],
        taxLines: [{ code: "HST", rate: "13%", amountCents: 36400 }],
      },
    });
    const { html, text } = studioMail();
    expect(html).toContain('href="https://cadstudio.example/admin/quotes/CAD-Q-2026-0001"');
    for (const part of ["Open in dashboard", "$2,800.00", "HST (13%)", "$364.00", "$3,164.00"]) {
      expect(html).toContain(part);
    }
    expect(text).toContain("HST (13%): $364.00 CAD");
    expect(html).not.toContain("Custom travel quote needed");
  });

  it("warns the studio when travel needs a custom quote", async () => {
    await sendQuoteEmails({
      ...data,
      quote: { ...data.quote, flags: { customTravelQuote: true, suggestedPhotographers: null } },
    });
    expect(studioMail().html).toContain("Custom travel quote needed");
    expect(studioMail().text).toContain("Custom travel quote needed");
  });

  it("sends only the client email on an admin re-send", async () => {
    await sendQuoteEmails({ ...data, notifyStudio: false });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(clientMail().attachments).toHaveLength(1);
  });
});
