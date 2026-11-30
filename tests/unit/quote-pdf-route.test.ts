import { beforeEach, describe, expect, it, vi } from "vitest";

import { signValue } from "@/lib/signing";

const secret = "test-secret-".repeat(4);
vi.mock("@/server/link-secret", () => ({ linkSecret: () => "test-secret-".repeat(4) }));
const renderStoredQuotePdf = vi.fn();
vi.mock("@/server/quotes/stored-quote-pdf", () => ({
  renderStoredQuotePdf: (...args: unknown[]) => renderStoredQuotePdf(...args),
}));

const { GET } = await import("@/app/api/quotes/[reference]/pdf/route");

const reference = "CAD-Q-2026-0001";
const token = signValue(`quote:${reference}`, secret);

const download = (query: string, ref = reference) =>
  GET(new Request(`https://cadstudio.example/api/quotes/${ref}/pdf${query}`), {
    params: Promise.resolve({ reference: ref }),
  });

beforeEach(() => {
  renderStoredQuotePdf.mockReset();
  renderStoredQuotePdf.mockResolvedValue(Buffer.from("%PDF-test"));
});

describe("GET /api/quotes/[reference]/pdf", () => {
  it("downloads the quote for a signed link", async () => {
    const response = await download(`?t=${token}`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("%PDF-test");
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="CAD-Q-2026-0001.pdf"',
    );
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  });

  it("writes the PDF in the language of the page it was downloaded from", async () => {
    await download(`?t=${token}&lang=fr`);
    expect(renderStoredQuotePdf).toHaveBeenCalledWith(reference, { locale: "fr" });
  });

  it("ignores a language the site doesn't have", async () => {
    await download(`?t=${token}&lang=xx`);
    expect(renderStoredQuotePdf).toHaveBeenCalledWith(reference, { locale: undefined });
  });

  it.each([
    ["no signature", ""],
    ["a made-up signature", `?t=${"x".repeat(32)}`],
    ["another link type's signature", `?t=${signValue(`booking:${reference}`, secret)}`],
  ])("refuses %s", async (_case, query) => {
    expect((await download(query)).status).toBe(404);
    expect(renderStoredQuotePdf).not.toHaveBeenCalled();
  });

  it("refuses to open a different quote with a valid signature", async () => {
    expect((await download(`?t=${token}`, "CAD-Q-2026-0002")).status).toBe(404);
    expect(renderStoredQuotePdf).not.toHaveBeenCalled();
  });

  it("answers 404 when the quote can't be printed", async () => {
    renderStoredQuotePdf.mockResolvedValue(null);
    expect((await download(`?t=${token}`)).status).toBe(404);
  });
});
