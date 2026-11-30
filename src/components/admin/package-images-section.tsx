import Link from "next/link";

import { PackageImageButtons } from "@/components/admin/package-image-buttons";
import { PackageImageUploader } from "@/components/admin/package-image-uploader";
import { StoredImage } from "@/components/site/stored-image";
import { splitCover } from "@/lib/package-images";
import { getPackageCoverId, listPackageImages } from "@/server/queries/admin-images";

/** The marketing images on a package's edit page: poster, order and upload. */
export async function PackageImagesSection({
  packageId,
  packageName,
}: {
  packageId: string;
  packageName: string;
}) {
  const [images, coverImageId] = await Promise.all([
    listPackageImages(packageId),
    getPackageCoverId(packageId),
  ]);
  // Only consented images are public; the first of those besides the cover is the poster.
  const { cover, others } = splitCover(
    images.filter((image) => image.consentToPublish),
    coverImageId,
  );
  const posterId = others[0]?.id;

  return (
    <section aria-labelledby="package-images-title" className="mt-14 max-w-5xl">
      <h2 id="package-images-title" className="font-heading text-2xl">
        Marketing images ({images.length})
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Shown on the package page. The poster is shown largest, on the home page for seasonal
        offers, and when the page is shared. The optional cover is a wide banner at the top (use a
        landscape photo). To reuse an uploaded image, open it in Images and choose this package.
      </p>
      {images.length > 0 ? (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image) => (
            <li key={image.id} className="rounded-lg border p-3">
              <Link href={`/admin/gallery/${image.id}`} aria-label={`Edit image: ${image.alt}`}>
                <span className="bg-muted relative block aspect-[4/5] overflow-hidden rounded-md">
                  <StoredImage image={image} alt="" fill sizes="320px" className="object-contain" />
                </span>
              </Link>
              <p className="mt-2 line-clamp-2 text-xs">
                {image.id === cover?.id && <strong>Cover · </strong>}
                {image.id === posterId && <strong>Poster · </strong>}
                {image.consentToPublish ? "" : "Hidden (no consent) · "}
                {image.alt}
              </p>
              <PackageImageButtons
                packageId={packageId}
                imageId={image.id}
                alt={image.alt}
                canBePoster={
                  image.consentToPublish && image.id !== posterId && image.id !== cover?.id
                }
                cover={image.id === cover?.id ? "remove" : image.consentToPublish ? "set" : null}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground mt-2 text-sm">No images yet.</p>
      )}
      <h3 className="mt-8 mb-3 text-lg font-medium">Upload images</h3>
      <PackageImageUploader
        packageId={packageId}
        defaultAlt={packageName}
        enabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
      />
    </section>
  );
}
