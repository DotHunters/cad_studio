import { forbiddenUnlessRole } from "@/server/auth/guards";
import { renderStoredQuotePdf } from "@/server/quotes/stored-quote-pdf";

export const dynamic = "force-dynamic";

/** A quote as a PDF to download or send to the client (AGENTS.md §6.5, §6.10). STAFF+. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const forbidden = await forbiddenUnlessRole("STAFF");
  if (forbidden) return forbidden;

  const { reference } = await params;
  const pdf = await renderStoredQuotePdf(reference);
  if (!pdf) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      // Only a reference that matched a saved quote gets this far.
      "Content-Disposition": `attachment; filename="${reference}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
