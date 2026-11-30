import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

import { adminEmailFor, deleteAdmin, signInAsAdmin } from "./admin-session";
import { queryDb } from "./db";

// "global" project: an extra package changes what the packages pages list for other specs.
const SLUG = "e2e-poster-package";
const NAME = "E2E Poster Package";
const FIRST = { alt: "E2E flyer one", publicId: "local/brand/logo-gold.png" };
const SECOND = { alt: "E2E flyer two", publicId: "local/brand/logo-black.png" };

async function deleteFixtures() {
  await queryDb(`delete from "Image" where "publicId" = any($1)`, [
    [FIRST.publicId, SECOND.publicId],
  ]);
  await queryDb(`delete from "Package" where slug = $1`, [SLUG]);
}

test.beforeEach(deleteFixtures);
test.afterEach(async ({}, testInfo) => {
  await deleteFixtures();
  await deleteAdmin(adminEmailFor(testInfo));
});

async function insertImage({ alt, publicId }: typeof FIRST) {
  const [image] = await queryDb<{ id: string }>(
    `insert into "Image" (id, "publicId", width, height, alt, "consentToPublish", "inGallery")
     values (gen_random_uuid()::text, $1, 2014, 814, $2, true, false) returning id`,
    [publicId, alt],
  );
  return image.id;
}

const shareTag = (page: Page) => page.locator('meta[property="og:image"]');
const publicImages = (page: Page) => page.getByRole("region", { name: "Package images" });

test("marketing images show on the package page and in link previews", async ({
  page,
  context,
  baseURL,
}, testInfo) => {
  const [pkg] = await queryDb<{ id: string }>(
    `insert into "Package" (id, slug, category, name, summary, description, "basePriceCents",
       "includedHours", inclusions, "inclusionsFr", exclusions, "exclusionsFr", "updatedAt")
     values (gen_random_uuid()::text, $1, 'professional', $2, 'A poster test.', 'A poster test.',
       10000, 1, '{}', '{}', '{}', '{}', now()) returning id`,
    [SLUG, NAME],
  );
  const firstId = await insertImage(FIRST);
  const secondId = await insertImage(SECOND);
  await signInAsAdmin(context, baseURL!, adminEmailFor(testInfo));

  // Attach both to the package from Admin → Images.
  for (const id of [firstId, secondId]) {
    await page.goto(`/admin/gallery/${id}`);
    await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
    await page.getByLabel("Package", { exact: true }).selectOption(pkg.id);
    await page.getByRole("button", { name: "Save image" }).click();
    await expect(page.getByRole("status")).toContainText("Image saved.");
  }
  await expect(page.getByRole("heading", { name: "Upload images" })).toBeVisible();
  await expect(page.getByText("Photo upload isn't set up yet.")).toBeVisible();

  // Public page: poster first, and it is the link-preview picture.
  await page.goto(`/en/packages/${SLUG}`);
  const thumbnails = publicImages(page).getByRole("button");
  await expect(thumbnails).toHaveCount(2);
  await expect(thumbnails.first()).toHaveAccessibleName(new RegExp(FIRST.alt));
  const sharePath = `/og/packages/${SLUG}/${firstId}.jpg`;
  await expect(shareTag(page)).toHaveAttribute("content", new RegExp(`${sharePath}$`));
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    new RegExp(`${sharePath}$`),
  );
  const shared = await page.request.get(sharePath);
  expect(shared.status()).toBe(200);
  expect(shared.headers()["content-type"]).toBe("image/jpeg");
  expect(await sharp(await shared.body()).metadata()).toMatchObject({ width: 1200, height: 630 });

  await thumbnails.first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  // A cover becomes the banner and leaves the grid; the poster and shared picture stay.
  await page.goto(`/admin/packages/${pkg.id}`);
  await page.getByRole("button", { name: `Use as cover: ${SECOND.alt}` }).click();
  await expect(page.getByRole("button", { name: `Remove cover: ${SECOND.alt}` })).toBeVisible();
  await page.goto(`/en/packages/${SLUG}`);
  const banner = page.locator(`article header img[alt="${SECOND.alt}"]`);
  await expect(banner).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expect(thumbnails).toHaveCount(1);
  await expect(shareTag(page)).toHaveAttribute("content", new RegExp(`${firstId}\\.jpg$`));
  await page.goto(`/admin/packages/${pkg.id}`);
  await page.getByRole("button", { name: `Remove cover: ${SECOND.alt}` }).click();
  await expect(page.getByRole("button", { name: `Use as cover: ${SECOND.alt}` })).toBeVisible();
  await page.goto(`/en/packages/${SLUG}`);
  await expect(banner).toHaveCount(0);
  await expect(thumbnails).toHaveCount(2);

  // A new poster changes the order and the shared picture.
  await page.goto(`/admin/packages/${pkg.id}`);
  await expect(page.getByRole("heading", { name: "Marketing images (2)" })).toBeVisible();
  await page.getByRole("button", { name: `Make poster: ${SECOND.alt}` }).click();
  await expect(page.getByRole("button", { name: `Make poster: ${FIRST.alt}` })).toBeVisible();
  await page.goto(`/en/packages/${SLUG}`);
  await expect(thumbnails.first()).toHaveAccessibleName(new RegExp(SECOND.alt));
  await expect(shareTag(page)).toHaveAttribute("content", new RegExp(`${secondId}\\.jpg$`));

  // Removing it detaches the image: gone from the page and no longer served.
  await page.goto(`/admin/packages/${pkg.id}`);
  await page.getByRole("button", { name: `Remove from package: ${SECOND.alt}` }).click();
  await expect(page.getByRole("heading", { name: "Marketing images (1)" })).toBeVisible();
  await page.goto(`/en/packages/${SLUG}`);
  await expect(thumbnails).toHaveCount(1);
  await expect(shareTag(page)).toHaveAttribute("content", new RegExp(`${firstId}\\.jpg$`));
  expect((await page.request.get(`/og/packages/${SLUG}/${secondId}.jpg`)).status()).toBe(404);

  // Package images never appear in the gallery unless ticked.
  await page.goto("/en/gallery");
  await expect(page.locator(`img[alt="${FIRST.alt}"]`)).toHaveCount(0);
});
