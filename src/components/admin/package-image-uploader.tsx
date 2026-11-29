"use client";

import { PhotoUploader } from "@/components/admin/photo-uploader";
import { addImages, processLibraryPhoto } from "@/server/actions/admin/images";

/** Marketing images uploaded straight onto a package; they stay out of the gallery. */
export function PackageImageUploader({
  packageId,
  defaultAlt,
  enabled,
}: {
  packageId: string;
  defaultAlt: string;
  enabled: boolean;
}) {
  return (
    <PhotoUploader
      idPrefix="package-image"
      noun="image"
      incomingFolder="library/_incoming"
      defaultAlt={defaultAlt}
      altHint="Read aloud by screen readers. For a flyer, say what it offers."
      successHint="The first image is the poster."
      enabled={enabled}
      convert={processLibraryPhoto}
      record={({ consent, altPrefix, images }) =>
        addImages({ consent, altPrefix, images, packageId })
      }
    />
  );
}
