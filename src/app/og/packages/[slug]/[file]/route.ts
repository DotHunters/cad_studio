import { isLocalId, localImagePath, storedImageSrc } from "@/lib/images";
import { renderShareImage } from "@/server/photos/share-image";
import { getPackageBySlug } from "@/server/queries/packages";

type Context = { params: Promise<{ slug: string; file: string }> };

/**
 * Link-preview picture of a package image, `/og/packages/<slug>/<imageId>.jpg`. Only images
 * the package page itself shows are served, so ended offers and removed images are 404.
 */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { slug, file } = await params;
  const pkg = await getPackageBySlug(slug);
  const image = pkg?.images.find((candidate) => `${candidate.id}.jpg` === file);
  if (!image) return new Response("Not found", { status: 404 });

  // Photos shipped with the site are fetched from whichever address is serving this request.
  const source = isLocalId(image.publicId)
    ? new URL(localImagePath(image.publicId), request.url)
    : storedImageSrc(image);
  try {
    const response = await fetch(source, { cache: "no-store" });
    if (!response.ok) throw new Error(`${response.status} from the image store`);
    const jpeg = await renderShareImage(Buffer.from(await response.arrayBuffer()));
    return new Response(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        // Browsers an hour, the CDN a day: a removed image doesn't linger for long.
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch (error) {
    console.error("[og] share image failed", error);
    return new Response("Image unavailable", { status: 502 });
  }
}
