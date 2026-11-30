import { StoredImage } from "@/components/site/stored-image";
import type { StoredImage as Stored } from "@/lib/images";

/** The wide banner at the top of a package page, with the title over a dark gradient. */
export function PackageCover({
  image,
  alt,
  eyebrow,
  title,
}: {
  image: Stored & { blurDataUrl?: string | null };
  alt: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <header className="relative mt-8 aspect-[4/3] overflow-hidden rounded-xl sm:aspect-[21/9]">
      <StoredImage
        image={image}
        alt={alt}
        fill
        priority
        sizes="(min-width: 1280px) 1232px, 100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
      <div className="text-paper absolute inset-x-0 bottom-0 p-5 sm:p-10">
        <p className="text-gold-light text-xs font-semibold tracking-[0.2em] uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-3xl leading-tight sm:text-6xl">{title}</h1>
      </div>
    </header>
  );
}
