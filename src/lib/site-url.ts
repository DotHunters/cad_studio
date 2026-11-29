/**
 * The site's public address, used in canonicals, the sitemap, share images and email links.
 * Pure and import-free: next.config.ts calls it at build time.
 */
type Env = Partial<Record<string, string>>;

/** Dummy domain for local and preview builds (AGENTS.md §13). `.example` is non-routable. */
export const PLACEHOLDER_SITE_URL = "https://cadstudio.example";

/** The origin of an http(s) address, protocol optional; null when blank or unreadable. */
function parse(value: string | undefined): URL | null {
  const address = value?.trim();
  if (!address) return null;
  try {
    const url = new URL(address.includes("://") ? address : `https://${address}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/** An address visitors and search engines can reach: not the dummy domain or this machine. */
function isPublic({ hostname }: URL) {
  return !(
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".example")
  );
}

/**
 * `NEXT_PUBLIC_SITE_URL` when set. On Vercel production a missing or non-public value falls
 * back to the project's production domain, and the build fails if there is none, so the live
 * site never advertises the dummy domain. Elsewhere the dummy domain is the default.
 */
export function resolveSiteUrl(env: Env): string {
  const configured = parse(env.NEXT_PUBLIC_SITE_URL);
  if (env.VERCEL_ENV !== "production") return configured?.origin ?? PLACEHOLDER_SITE_URL;

  const fallback = parse(env.VERCEL_PROJECT_PRODUCTION_URL);
  const url = [configured, fallback].find((candidate) => candidate && isPublic(candidate));
  if (!url) {
    throw new Error(
      "Set NEXT_PUBLIC_SITE_URL to the public address of the site (e.g. https://www.your-domain.com): a production build must not use a placeholder domain.",
    );
  }
  return url.origin;
}
