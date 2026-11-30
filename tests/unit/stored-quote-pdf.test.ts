import { beforeEach, describe, expect, it, vi } from "vitest";

import type { QuotePdfData } from "@/lib/pdf/quote-pdf";

const findQuote = vi.fn();
vi.mock("@/lib/db", () => ({
  db: {
    quote: { findUnique: (...args: unknown[]) => findQuote(...args) },
    addOn: { findMany: async () => [] },
    pricingRule: { findUnique: async () => ({ value: 40 }) },
  },
}));
// Echo translation keys (with values) so assertions don't depend on copy.
vi.mock("next-intl/server", () => ({
  getTranslations:
    async ({ namespace }: { namespace?: string }) =>
    (key: string, values?: Record<string, string | number>) =>
      `${namespace ? `${namespace}.` : ""}${key}${values ? JSON.stringify(values) : ""}`,
}));
vi.mock("@/server/queries/services", () => ({
  getServiceNames: async () => (slug: string) => slug,
}));
const renderQuotePdf = vi.fn<(data: QuotePdfData) => Promise<Buffer>>();
vi.mock("@/lib/pdf/quote-pdf", () => ({
  renderQuotePdf: (data: QuotePdfData) => renderQuotePdf(data),
}));

const { renderStoredQuotePdf } = await import("@/server/quotes/stored-quote-pdf");

const quote = {
  reference: "CAD-Q-2026-0001",
  category: "wedding",
  eventDate: new Date("2027-06-12T18:00:00Z"),
  durationHours: 8,
  photographers: 2,
  province: "ON",
  city: "Toronto",
  isInternational: false,
  status: "SENT",
  createdAt: new Date("2027-01-01T12:00:00Z"),
  expiresAt: new Date("2027-01-15T12:00:00Z"),
  subtotalCents: 280000,
  taxCents: 36400,
  totalCents: 316400,
  breakdown: {
    lineItems: [{ kind: "base", amountCents: 280000 }],
    taxLines: [{ code: "HST", rate: "13%", amountCents: 36400 }],
    depositCents: 94920,
    flags: { customTravelQuote: false },
    packageName: "Wedding",
  },
  customer: { name: "Alex Martin", email: "alex@example.com", phone: null, locale: "en" },
  package: { name: "Wedding", nameFr: null },
};

const printed = () => renderQuotePdf.mock.calls[0][0];

beforeEach(() => {
  findQuote.mockReset();
  findQuote.mockResolvedValue(quote);
  renderQuotePdf.mockReset();
  renderQuotePdf.mockResolvedValue(Buffer.from("%PDF-test"));
});

describe("renderStoredQuotePdf", () => {
  it("prints the saved quote", async () => {
    const pdf = await renderStoredQuotePdf("CAD-Q-2026-0001");
    expect(pdf?.toString()).toBe("%PDF-test");
    expect(printed().title).toContain("CAD-Q-2026-0001");
    expect(printed().clientLines).toEqual(["Alex Martin", "alex@example.com"]);
    expect(printed().total.amount).toContain("3,164.00");
    expect(printed().deposit?.label).toContain('"percent":40');
    expect(printed().issuedLine).toContain("January 15");
  });

  it("uses the new expiry date and deposit share when given", async () => {
    await renderStoredQuotePdf("CAD-Q-2026-0001", {
      expiresAt: new Date("2027-02-20T12:00:00Z"),
      depositPct: 30,
    });
    expect(printed().issuedLine).toContain("February 20");
    expect(printed().deposit?.label).toContain('"percent":30');
  });

  it("prints in another language when asked", async () => {
    await renderStoredQuotePdf("CAD-Q-2026-0001", { locale: "fr" });
    expect(printed().locale).toBe("fr");
  });

  it("returns null for an unknown quote", async () => {
    findQuote.mockResolvedValue(null);
    expect(await renderStoredQuotePdf("CAD-Q-0000-0000")).toBeNull();
    expect(renderQuotePdf).not.toHaveBeenCalled();
  });
});
