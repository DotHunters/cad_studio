"use client";

import { ImageIcon, ImageOff, Star, X } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/admin/action-result";
import {
  removePackageCover,
  removePackageImage,
  setPackageCover,
  setPackagePoster,
} from "@/server/actions/admin/package-images";

/** Poster, cover and removal buttons for one image of a package. */
export function PackageImageButtons({
  packageId,
  imageId,
  alt,
  canBePoster,
  cover,
}: {
  packageId: string;
  imageId: string;
  alt: string;
  /** False for the current poster and for images hidden for lack of consent. */
  canBePoster: boolean;
  /** "remove" on the current cover, "set" on images that may become it, else null. */
  cover: "set" | "remove" | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (action: (pkg: string, image: string) => Promise<ActionResult>) => () => {
    setError(null);
    startTransition(async () => {
      const result = await action(packageId, imageId);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {canBePoster && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          aria-label={`Make poster: ${alt}`}
          onClick={run(setPackagePoster)}
        >
          <Star aria-hidden /> Make poster
        </Button>
      )}
      {cover === "set" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          aria-label={`Use as cover: ${alt}`}
          onClick={run(setPackageCover)}
        >
          <ImageIcon aria-hidden /> Use as cover
        </Button>
      )}
      {cover === "remove" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          aria-label={`Remove cover: ${alt}`}
          onClick={run(removePackageCover)}
        >
          <ImageOff aria-hidden /> Remove cover
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        aria-label={`Remove from package: ${alt}`}
        onClick={run(removePackageImage)}
      >
        <X aria-hidden /> Remove
      </Button>
      {error && (
        <p role="alert" className="text-destructive w-full text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
