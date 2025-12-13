import { expect, test } from "@playwright/test";

async function cleanupBuyerByEmail(email: string) {
  // Playwright tests run in Node; ensure env is loaded before DB import.
  const { config } = await import("dotenv");
  config({ path: ".env.local" });
  config({ path: ".env.development.local" });

  const connectionString =
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    process.env.POSTGRES_PRISMA_URL ??
    process.env.POSTGRES_URL_NON_POOLING ??
    process.env.DATABASE_URL_UNPOOLED;

  if (!connectionString) return;

  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(connectionString);
  await sql`delete from buyers where email = ${email}`;
}

test.describe("Lead Capture Flow", () => {
  test("Dashboard loads successfully", async ({ page }) => {
    // 1. Navigate directly to dashboard
    await page.goto("/dashboard");

    // 2. Verify URL
    await expect(page).toHaveURL(/.*dashboard/);

    // 3. Verify Sidebar Header
    await expect(page.getByText("AURA", { exact: true })).toBeVisible();

    // Note: We don't strictly check for "No leads selected" anymore because
    // running the lead capture test (or manual usage) populates the DB.
    // If the sidebar is visible, the page loaded.
  });

  test("Capture new lead and verify on dashboard", async ({ page }) => {
    const uniqueEmail = `test-${Date.now()}@example.com`;

    try {
      // 1. Navigate to Home
      await page.goto("/");

      // 2. Click on a listing to open modal
      // Targeting the first listing's heart icon or card
      const firstListingHeart = page.locator(".group button").first();
      // Force click to bypass potential overlays (like hydration/dev indicators)
      await firstListingHeart.click({ force: true });

      // 3. Fill out form
      const emailInput = page.getByLabel("Email Address");
      await expect(emailInput).toBeVisible();

      await emailInput.fill(uniqueEmail);

      const submitBtn = page.getByRole("button", { name: "See Full Details" });
      await submitBtn.click({ force: true });

      // 4. Verify Redirect to Dashboard
      await expect(page).toHaveURL(/.*dashboard.*/, { timeout: 15000 });

      // 5. Verify we landed on the newly created lead (header shows email)
      await expect(page.getByTitle(uniqueEmail)).toBeVisible({
        timeout: 10000,
      });

      // 6. Verify Deep Research Thread
      await expect(
        page.getByRole("button", { name: "Deep Research Dossier" }),
      ).toBeVisible();

      // 6b. Verify Copilot does NOT show a separate Profile Enrichment tab anymore.
      await expect(
        page.getByRole("button", { name: "Profile Enrichment" }),
      ).toBeHidden();

      // 6c. Dossier panel is present (either waiting, or full-screen CTA once ready)
      await expect(
        page
          .getByText("Open full screen")
          .or(page.getByText("Waiting for dossier…")),
      ).toBeVisible();

      // 6d. Enrichment is rendered inside the Deep Research panel.
      await expect(page.getByText("Enrichment", { exact: true })).toBeVisible();

      // 7. Verify Timeline Event
      await expect(page.getByText("Inquired about")).toBeVisible();
    } finally {
      // Keep shared DBs clean (CI often points at a long-lived Neon database).
      await cleanupBuyerByEmail(uniqueEmail);
    }
  });

  test("Add contact from dashboard by name only", async ({ page }) => {
    const firstName = "Test";
    const lastName = `Contact${Date.now()}`;
    let createdEmail: string | null = null;

    try {
      await page.goto("/dashboard");

      await page.getByRole("button", { name: "Add contact" }).click();

      const dialog = page.getByRole("dialog", { name: "Add contact" });
      await expect(dialog).toBeVisible();

      await dialog.getByLabel("First name").fill(firstName);
      await dialog.getByLabel("Last name").fill(lastName);

      await dialog.getByRole("button", { name: "Create" }).click();

      await expect(page).toHaveURL(/.*dashboard\?leadId=.*/, {
        timeout: 15000,
      });

      // Verify we landed on that lead (header shows the provided name).
      await expect(page.getByRole("heading", { level: 2 })).toContainText(
        `${firstName} ${lastName}`,
      );

      const emailSpan = page.locator('span[title$="@no-email.invalid"]');
      await expect(emailSpan).toBeVisible({ timeout: 10000 });
      createdEmail = await emailSpan.getAttribute("title");
    } finally {
      if (createdEmail) {
        await cleanupBuyerByEmail(createdEmail);
      }
    }
  });
});
