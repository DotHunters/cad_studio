import { expect, test } from "@playwright/test";

import { adminEmailFor, deleteAdmin, signInAsAdmin } from "./admin-session";
import { queryDb } from "./db";

// "global" project: the policy setting is site-wide, so this runs after the other specs.
const key = "CANCELLATION_POLICY";
let seeded: unknown;

test.beforeAll(async () => {
  const [row] = await queryDb<{ value: unknown }>(
    `select value from "SiteSetting" where key = $1`,
    [key],
  );
  seeded = row.value;
});

test.afterEach(async ({}, testInfo) => {
  await queryDb(`update "SiteSetting" set value = $1::jsonb where key = $2`, [
    JSON.stringify(seeded),
    key,
  ]);
  await deleteAdmin(adminEmailFor(testInfo));
});

test("booking terms link to the policy page instead of printing the policy", async ({
  page,
  context,
  baseURL,
}, testInfo) => {
  await signInAsAdmin(context, baseURL!, adminEmailFor(testInfo));
  await page.goto("/admin/settings");
  await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
  await page
    .getByLabel("Cancellation policy (English)")
    .fill("## How to cancel\n\nA **very long** policy kept in settings.");
  await page.getByLabel("Cancellation policy (French)").fill("Politique d’annulation.");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await page.goto("/en/packages/wedding");
  const terms = page.getByRole("region", { name: "Booking terms" });
  await expect(terms).toContainText("A 30% deposit confirms your date.");
  await expect(terms).not.toContainText("very long");
  await terms.getByRole("link", { name: "Read our full cancellation policy" }).click();
  await expect(page).toHaveURL(/\/en\/cancellation-policy$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cancellation policy");
});
