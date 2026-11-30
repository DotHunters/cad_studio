import { expect, type Page, test } from "@playwright/test";

import { adminEmailFor, deleteAdmin, signInAsAdmin } from "./admin-session";
import { queryDb } from "./db";

// "global" project: a seasonal service changes the home page for every other test.
const SERVICE_SLUG = "seasonal";
const SERVICE_NAME = "E2E Seasonal Offers";
const PACKAGE_SLUG = "e2e-seasonal-mini";
const PACKAGE_NAME = "E2E Mini Session";
// Its own file: images are unique by id, and other global specs run alongside this one.
const POSTER = { alt: "E2E season poster", publicId: "local/brand/og-default.jpg" };

async function deleteFixtures() {
  await queryDb(`delete from "Image" where "publicId" = $1`, [POSTER.publicId]);
  await queryDb(`delete from "Package" where slug = $1`, [PACKAGE_SLUG]);
  await queryDb(`delete from "Service" where slug = $1`, [SERVICE_SLUG]);
}

test.beforeEach(deleteFixtures);
test.afterEach(async ({}, testInfo) => {
  // Safety net if the test failed half way; a passing test already cleaned up through the UI.
  await deleteFixtures();
  await deleteAdmin(adminEmailFor(testInfo));
});

async function createService(page: Page) {
  await page.goto("/admin/services/new");
  await page.getByLabel("Name (English)").fill(SERVICE_NAME);
  await page.getByLabel("Name (French)").fill("Offres saisonnières E2E");
  await page.getByLabel("Description (English)").fill("Limited seasonal offers for the test.");
  await page.getByLabel("Web address").fill(SERVICE_SLUG);
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved. The site shows it now.");
}

async function createPackage(page: Page) {
  await page.goto("/admin/packages/new");
  await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
  await page.getByLabel("Slug").fill(PACKAGE_SLUG);
  await page.getByLabel("Service").selectOption(SERVICE_SLUG);
  await page.getByLabel("Name (English)").fill(PACKAGE_NAME);
  await page.getByLabel("Summary (English)").fill("Per couple shoot, family shoot or small event.");
  await page.getByLabel("Description (English)").fill("Created by an end-to-end test.");
  await page.getByLabel("Starting price (CAD)").fill("250");
  await page.getByLabel("Regular price (CAD)").fill("350");
  await page.getByLabel("Hours included").fill("2");
  await page.getByLabel("Edited images").fill("15");
  await page.getByRole("button", { name: "Save package" }).click();
  await expect(page.getByRole("status")).toContainText(`Saved “${PACKAGE_SLUG}”`);
}

const strip = (page: Page) => page.getByRole("region", { name: SERVICE_NAME });
const tile = (page: Page) => page.locator(`a[href="/en/packages?category=${SERVICE_SLUG}"]`);
const quoteChoice = (page: Page) =>
  page.locator(`select[name="category"] option[value="${SERVICE_SLUG}"]`);

test("an admin creates a seasonal offer, it shows after the hero, and it hides when it ends", async ({
  page,
  context,
  baseURL,
}, testInfo) => {
  await signInAsAdmin(context, baseURL!, adminEmailFor(testInfo));

  // Nothing seasonal yet: no strip, no page.
  await page.goto("/en");
  await expect(strip(page)).toHaveCount(0);
  const none = await page.goto("/en/seasonal");
  expect(none?.status()).toBe(404);

  // A service without packages still shows nothing.
  await createService(page);
  await page.goto("/en");
  await expect(strip(page)).toHaveCount(0);
  // ...and the empty service is not offered as a tile or in the quote form either.
  await expect(tile(page)).toHaveCount(0);
  await page.goto("/en/quote");
  await expect(quoteChoice(page)).toHaveCount(0);

  // First package: strip appears right after the hero.
  await createPackage(page);
  await page.goto("/en");
  await expect(strip(page)).toBeVisible();
  await expect(page.locator("main section").nth(1)).toHaveAccessibleName(SERVICE_NAME);
  const card = strip(page).getByRole("article", { name: PACKAGE_NAME });
  await expect(card).toContainText("$250.00 CAD");
  await expect(card.locator("s")).toContainText("$350.00");
  await expect(card).toContainText("Offer");
  await expect(card.getByRole("link", { name: "Book", exact: true })).toHaveAttribute(
    "href",
    `/en/book?package=${PACKAGE_SLUG}`,
  );
  // With one seasonal package, "View all" opens its page.
  await expect(strip(page).getByRole("link", { name: "View all" })).toHaveAttribute(
    "href",
    `/en/packages/${PACKAGE_SLUG}`,
  );

  // With a live package the service is a tile and a quote choice.
  await expect(tile(page)).toHaveCount(1);
  await page.goto("/en/quote");
  await expect(quoteChoice(page)).toHaveCount(1);

  // The French home page uses the French service name.
  await page.goto("/fr");
  await expect(page.getByRole("region", { name: "Offres saisonnières E2E" })).toBeVisible();

  // The landing page and the booking link work.
  await page.goto("/en/seasonal");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SERVICE_NAME);
  // Search title and description come from the season itself, with the city.
  await expect(page).toHaveTitle(`${SERVICE_NAME} in Toronto | CAD Studio Photography`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Limited seasonal offers for the test.",
  );
  await expect(page.getByRole("article", { name: PACKAGE_NAME })).toBeVisible();
  await page.getByRole("link", { name: "Book this offer" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/book\\?package=${PACKAGE_SLUG}$`));

  // Options inside one package: each gets its own card, price and booking link.
  await page.goto("/admin/packages");
  await page.getByRole("link", { name: PACKAGE_NAME }).first().click();
  await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
  const options = [
    { name: "E2E Quick", price: "250" },
    { name: "E2E Classic", price: "400" },
  ];
  for (const [index, option] of options.entries()) {
    const n = index + 1;
    await page.getByRole("button", { name: "Add option" }).click();
    await page.getByLabel(`Name (English) for option ${n}`).fill(option.name);
    await page.getByLabel(`Price (CAD) for option ${n}`).fill(option.price);
    await page.getByLabel(`Hours included for option ${n}`).fill("2");
  }
  // A poster attached now appears once this save refreshes the site.
  await queryDb(
    `insert into "Image" (id, "publicId", width, height, alt, "consentToPublish", "inGallery",
       "packageId")
     select gen_random_uuid()::text, $1, 1200, 630, $2, true, false, id
     from "Package" where slug = $3`,
    [POSTER.publicId, POSTER.alt, PACKAGE_SLUG],
  );
  await page.getByRole("button", { name: "Save package" }).click();
  await expect(page.getByRole("status")).toContainText(`Saved “${PACKAGE_SLUG}”`);

  await page.goto("/en");
  await expect(strip(page).getByRole("link", { name: POSTER.alt })).toHaveAttribute(
    "href",
    `/en/packages/${PACKAGE_SLUG}`,
  );
  await expect(strip(page).getByRole("article")).toHaveCount(2);
  const classic = strip(page).getByRole("article", { name: "E2E Classic" });
  await expect(classic).toContainText("$400.00 CAD");
  await classic.getByRole("link", { name: "Book", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/en/book\\?package=${PACKAGE_SLUG}&tier=e2e-classic$`));
  await expect(page.locator('select[name="packageSlug"]')).toHaveValue(
    `${PACKAGE_SLUG}:e2e-classic`,
  );

  // Ending the offer (two days ago) hides it everywhere.
  const ended = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await page.goto("/admin/packages");
  await page.getByRole("link", { name: PACKAGE_NAME }).first().click();
  await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
  await page.getByLabel("Offer ends on").fill(ended);
  await page.getByRole("button", { name: "Save package" }).click();
  await expect(page.getByRole("status")).toContainText(`Saved “${PACKAGE_SLUG}”`);
  await expect(page.getByRole("row", { name: new RegExp(PACKAGE_NAME) })).toContainText(
    "Offer expired",
  );

  await page.goto("/en");
  await expect(strip(page)).toHaveCount(0);
  await expect(tile(page)).toHaveCount(0);
  await page.goto("/en/quote");
  await expect(quoteChoice(page)).toHaveCount(0);
  // A link to the ended offer no longer preselects it (and never falls back to another price).
  await page.goto(`/en/book?package=${PACKAGE_SLUG}`);
  await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
  await expect(page.locator('select[name="category"]')).toHaveValue("");
  expect((await page.goto("/en/seasonal"))?.status()).toBe(404);
  expect((await page.goto(`/en/packages/${PACKAGE_SLUG}`))?.status()).toBe(404);

  // Clean up through the UI so the site caches are refreshed too.
  await page.goto("/admin/packages");
  const packageRow = page.getByRole("row").filter({ hasText: PACKAGE_NAME });
  await packageRow.getByRole("button", { name: `Delete ${PACKAGE_NAME}` }).click();
  await packageRow.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByRole("row").filter({ hasText: PACKAGE_NAME })).toHaveCount(0);

  await page.goto("/admin/services");
  const serviceRow = page.getByRole("row").filter({ hasText: SERVICE_NAME });
  await serviceRow.getByRole("button", { name: `Delete ${SERVICE_NAME}` }).click();
  await serviceRow.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByRole("row").filter({ hasText: SERVICE_NAME })).toHaveCount(0);
});
