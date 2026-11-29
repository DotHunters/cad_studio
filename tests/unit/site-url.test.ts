import { describe, expect, it } from "vitest";

import { PLACEHOLDER_SITE_URL, resolveSiteUrl } from "@/lib/site-url";

const production = {
  VERCEL_ENV: "production",
  VERCEL_PROJECT_PRODUCTION_URL: "studio.vercel.app",
};

describe("resolveSiteUrl", () => {
  it("uses the configured address", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://www.cadphotos.com" })).toBe(
      "https://www.cadphotos.com",
    );
  });

  it("drops a trailing slash and adds a missing protocol", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: " https://www.cadphotos.com/ " })).toBe(
      "https://www.cadphotos.com",
    );
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "www.cadphotos.com" })).toBe(
      "https://www.cadphotos.com",
    );
  });

  it("keeps the placeholder domain for local and preview builds without an address", () => {
    expect(resolveSiteUrl({})).toBe(PLACEHOLDER_SITE_URL);
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "" })).toBe(PLACEHOLDER_SITE_URL);
    expect(resolveSiteUrl({ ...production, VERCEL_ENV: "preview" })).toBe(PLACEHOLDER_SITE_URL);
  });

  it("keeps a localhost address outside production", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe(
      "http://localhost:3000",
    );
  });

  it("prefers the configured address over Vercel's domain in production", () => {
    expect(
      resolveSiteUrl({ ...production, NEXT_PUBLIC_SITE_URL: "https://www.cadphotos.com" }),
    ).toBe("https://www.cadphotos.com");
  });

  it("falls back to the Vercel production domain when production has no address", () => {
    expect(resolveSiteUrl(production)).toBe("https://studio.vercel.app");
    expect(resolveSiteUrl({ ...production, NEXT_PUBLIC_SITE_URL: "" })).toBe(
      "https://studio.vercel.app",
    );
  });

  it.each([
    "https://cadstudio.example",
    "https://www.cadstudio.example/",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "not a url",
  ])("never serves %s in production", (value) => {
    expect(resolveSiteUrl({ ...production, NEXT_PUBLIC_SITE_URL: value })).toBe(
      "https://studio.vercel.app",
    );
  });

  it("fails a production build that has no real address at all", () => {
    expect(() => resolveSiteUrl({ VERCEL_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() =>
      resolveSiteUrl({ VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: PLACEHOLDER_SITE_URL }),
    ).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });
});
