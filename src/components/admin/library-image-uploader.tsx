"use client";

import { adminFieldClass } from "@/components/admin/form-field";
import { PhotoUploader } from "@/components/admin/photo-uploader";
import { addImages, processLibraryPhoto } from "@/server/actions/admin/images";

type Option = { value: string; label: string };

/** Admin → Images: upload without a project, optionally onto a package or into the gallery. */
export function LibraryImageUploader({
  categories,
  packages,
  enabled,
}: {
  categories: Option[];
  packages: Option[];
  enabled: boolean;
}) {
  const select = (name: string, label: string, options: Option[]) => (
    <div>
      <label htmlFor={`library-${name}`} className="text-sm font-medium">
        {label}
      </label>
      <select id={`library-${name}`} name={name} defaultValue="" className={adminFieldClass}>
        <option value="">None</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <PhotoUploader
      idPrefix="library"
      noun="image"
      incomingFolder="library/_incoming"
      defaultAlt=""
      altHint="Read aloud by screen readers. Several images are numbered (“… — photo 3”); you can refine each one afterwards."
      successHint="They are listed below."
      enabled={enabled}
      convert={processLibraryPhoto}
      record={({ consent, altPrefix, images, form }) =>
        addImages({
          consent,
          altPrefix,
          images,
          category: String(form.get("category") ?? ""),
          packageId: String(form.get("packageId") ?? ""),
          inGallery: form.get("inGallery") === "on",
        })
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {select("category", "Service (optional)", categories)}
        {select("packageId", "Package (optional)", packages)}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="inGallery" className="accent-gold mt-0.5 size-4" />
        Show in the gallery
      </label>
    </PhotoUploader>
  );
}
