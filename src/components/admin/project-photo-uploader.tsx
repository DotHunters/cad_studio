"use client";

import { PhotoUploader } from "@/components/admin/photo-uploader";
import { addProjectImages, processProjectPhoto } from "@/server/actions/admin/projects";

/** Bulk photo upload for a portfolio project, with numbered alt text. */
export function ProjectPhotoUploader({
  projectId,
  projectSlug,
  defaultAlt,
  enabled,
}: {
  projectId: string;
  projectSlug: string;
  defaultAlt: string;
  enabled: boolean;
}) {
  return (
    <PhotoUploader
      idPrefix="upload"
      noun="photo"
      incomingFolder={`portfolio/_incoming/${projectSlug}`}
      defaultAlt={defaultAlt}
      altHint="Read aloud by screen readers. Photos are numbered (“… — photo 3”); refine each one in Images."
      successHint="Refine each photo's description in Images."
      enabled={enabled}
      convert={(url) => processProjectPhoto(projectSlug, url)}
      record={({ consent, altPrefix, images }) =>
        addProjectImages(projectId, { consent, altPrefix, images })
      }
    />
  );
}
