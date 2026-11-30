import { siteConfig } from "@/config/site";
import { parseReference } from "@/lib/references";
import { verifySignedValue } from "@/lib/signing";
import { linkSecret } from "@/server/link-secret";
import { renderStoredQuotePdf } from "@/server/quotes/stored-quote-pdf";

export const dynamic = "force-dynamic";

/**
 * The client's own download of their quote (AGENTS.md §6.5), from the private quote page. Needs
 * the same signature as that page; anything else is a 404 that doesn't reveal whether the quote
 * exists.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;
  const query = new URL(request.url).searchParams;
  const signature = query.get("t") ?? undefined;
  const notFound = () => new Response("Not found", { status: 404 });

  if (
    !parseReference(reference) ||
    !verifySignedValue(`quote:${reference}`, signature, linkSecret())
  ) {
    return notFound();
  }
  const locale = siteConfig.locales.find((value) => value === query.get("lang"));
  const pdf = await renderStoredQuotePdf(reference, { locale });
  if (!pdf) return notFound();

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      // Only a reference that matched a saved quote gets this far.
      "Content-Disposition": `attachment; filename="${reference}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
