import "server-only";

import { SHARE_IMAGE_SIZE } from "@/lib/seo/share-image";

/** --brand-ink: the bars beside a poster that isn't as wide as the frame. */
const BACKGROUND = "#111111";

/** The whole picture, never cropped, centred in a 1200×630 JPEG for link previews. */
export async function renderShareImage(source: Buffer): Promise<Buffer> {
  // Loaded on use, so a missing native binary fails this image only.
  const { default: sharp } = await import("sharp");
  return sharp(source, { failOn: "none" })
    .rotate()
    .resize(SHARE_IMAGE_SIZE.width, SHARE_IMAGE_SIZE.height, {
      fit: "contain",
      background: BACKGROUND,
    })
    .flatten({ background: BACKGROUND })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}
