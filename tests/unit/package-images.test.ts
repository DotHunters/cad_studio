import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { uploadAlt } from "@/lib/images";
import { posterFirst } from "@/lib/package-images";
import { shareImage, shareImagePath } from "@/lib/seo/share-image";
import { pageMetadata } from "@/lib/seo/metadata";
import { incomingFolderOf } from "@/lib/uploads";
import { fieldErrorsOf } from "@/lib/validators/admin/fields";
import { imageFormSchema } from "@/lib/validators/admin/image";
import { imageUploadSchema } from "@/lib/validators/admin/uploads";
import { renderShareImage } from "@/server/photos/share-image";

const photo = {
  url: "https://ab12cd.public.blob.vercel-storage.com/library/flyer-k3j2.webp",
  width: 1122,
  height: 1402,
  blurDataUrl: null,
};
const upload = { consent: true, altPrefix: "Christmas offer flyer", images: [photo] };

describe("imageUploadSchema", () => {
  it("keeps direct uploads out of the gallery and unattached unless asked", () => {
    expect(imageUploadSchema.parse(upload)).toEqual({
      ...upload,
      category: null,
      packageId: null,
      inGallery: false,
    });
    expect(
      imageUploadSchema.parse({ ...upload, category: "", packageId: "", inGallery: false }),
    ).toMatchObject({ category: null, packageId: null });
  });

  it("accepts a service, a package and the gallery tick", () => {
    expect(
      imageUploadSchema.parse({
        ...upload,
        category: "seasonal",
        packageId: "pkg1",
        inGallery: true,
      }),
    ).toMatchObject({ category: "seasonal", packageId: "pkg1", inGallery: true });
  });

  it("needs consent, a description and a file from the studio's store", () => {
    const result = imageUploadSchema.safeParse({
      consent: false,
      altPrefix: "",
      images: [{ ...photo, url: "https://evil.example/a.webp" }],
    });
    expect(fieldErrorsOf(result.error!)).toMatchObject({
      consent: "Confirm that the client agreed to publish these photos.",
      altPrefix: "Required.",
      images: "Not an uploaded photo.",
    });
  });
});

describe("incomingFolderOf", () => {
  it("allows uploads only into the portfolio and library incoming folders", () => {
    expect(incomingFolderOf("portfolio/_incoming/wedding/a.jpg")).toBe("portfolio");
    expect(incomingFolderOf("library/_incoming/a.jpg")).toBe("library");
    expect(incomingFolderOf("library/a.jpg")).toBeNull();
    expect(incomingFolderOf("other/_incoming/a.jpg")).toBeNull();
    expect(incomingFolderOf("x/library/_incoming/a.jpg")).toBeNull();
  });
});

describe("uploadAlt", () => {
  it("uses the description as is for a single image and numbers a set", () => {
    expect(uploadAlt(" Christmas offer flyer ", 1, 1)).toBe("Christmas offer flyer");
    expect(uploadAlt("Christmas offer", 2, 3)).toBe("Christmas offer — photo 2");
  });
});

describe("imageFormSchema with a package", () => {
  const form = { alt: "Flyer", sortOrder: "0", consentToPublish: "on", packageId: "pkg1" };

  it("reads the package, blank meaning none", () => {
    expect(imageFormSchema.parse(form).packageId).toBe("pkg1");
    expect(imageFormSchema.parse({ ...form, packageId: "" }).packageId).toBeNull();
  });

  it("needs consent while the image is on a package", () => {
    const result = imageFormSchema.safeParse({ ...form, consentToPublish: undefined });
    expect(fieldErrorsOf(result.error!).consentToPublish).toMatch(/consent|agreed/i);
  });
});

describe("posterFirst", () => {
  it("moves the chosen image to the front and keeps the others in order", () => {
    expect(posterFirst(["a", "b", "c"], "c")).toEqual(["c", "a", "b"]);
    expect(posterFirst(["a", "b", "c"], "a")).toEqual(["a", "b", "c"]);
  });

  it("changes nothing for an unknown image", () => {
    expect(posterFirst(["a", "b"], "z")).toEqual(["a", "b"]);
  });
});

describe("share image", () => {
  it("has a stable address per image, outside /api and with a file extension", () => {
    expect(shareImagePath("christmas-seasonal", "img1")).toBe(
      "/og/packages/christmas-seasonal/img1.jpg",
    );
  });

  it("describes the picture for link previews", () => {
    expect(shareImage("christmas-seasonal", "img1", "Christmas offer flyer")).toEqual({
      url: "/og/packages/christmas-seasonal/img1.jpg",
      width: 1200,
      height: 630,
      alt: "Christmas offer flyer",
    });
  });

  it("replaces the default image in Open Graph and Twitter tags", () => {
    const image = shareImage("mini", "img1", "Flyer");
    const meta = pageMetadata({ locale: "en", path: "/packages/mini", description: "d", image });
    expect(meta.openGraph).toMatchObject({ images: [image] });
    expect(meta.twitter).toMatchObject({ images: [{ url: image.url, alt: "Flyer" }] });
  });

  it("keeps the site's default image when a page has none", () => {
    const meta = pageMetadata({ locale: "en", path: "/packages/mini", description: "d" });
    expect(meta.openGraph).toMatchObject({ images: [{ url: "/brand/og-default.jpg" }] });
  });

  it("fits a tall poster whole into 1200×630 on a dark background", async () => {
    const poster = await sharp({
      create: { width: 1000, height: 1400, channels: 3, background: "#ff0000" },
    })
      .webp()
      .toBuffer();
    const jpeg = await renderShareImage(poster);
    expect(await sharp(jpeg).metadata()).toMatchObject({
      format: "jpeg",
      width: 1200,
      height: 630,
    });
    const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const at = (y * info.width + x) * info.channels;
      return [data[at], data[at + 1], data[at + 2]];
    };
    // Sides are the dark background; the poster fills the full height in the middle.
    expect(Math.max(...pixel(10, 315))).toBeLessThan(40);
    expect(pixel(600, 3)[0]).toBeGreaterThan(220);
    expect(pixel(600, 626)[0]).toBeGreaterThan(220);
    // 1000×1400 scaled to 630 high is 450 wide: x = 375…825.
    expect(pixel(390, 315)[0]).toBeGreaterThan(220);
    expect(Math.max(...pixel(360, 315))).toBeLessThan(40);
  });
});
