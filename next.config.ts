import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { resolveSiteUrl } from "./src/lib/site-url";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Resolved once per build and inlined into server and browser code. On Vercel production
  // this never yields the placeholder domain (src/lib/site-url.ts).
  env: { NEXT_PUBLIC_SITE_URL: resolveSiteUrl(process.env) },
  // e2e builds go to their own folder so they never clobber a running `pnpm dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Always render <title>/<meta> in the initial <head> (SEO, task 8.3). By default Next 15
  // streams metadata into the body for clients it doesn't list as HTML-limited bots —
  // including Googlebot — and some crawlers and link previews only read the head.
  htmlLimitedBots: /.*/,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Placeholder images until the owner uploads real work.
      { protocol: "https", hostname: "placehold.co" },
      // Cloudinary images use a custom loader; allowed here for any direct use.
      { protocol: "https", hostname: "res.cloudinary.com" },
      // Photos uploaded in admin (Vercel Blob).
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      // Home showreel poster (YouTube thumbnail).
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
};

export default withNextIntl(nextConfig);
