import { expect, test } from "@playwright/test";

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

    const uniqueEmail = `test-${Date.now()}@example.com`;
    await emailInput.fill(uniqueEmail);

    const submitBtn = page.getByRole("button", { name: "See Full Details" });
    await submitBtn.click({ force: true });

    // 4. Verify Redirect to Dashboard
    await expect(page).toHaveURL(/.*dashboard.*/, { timeout: 15000 });

    // 5. Verify New Lead in Sidebar
    // The sidebar list should now contain an item for this email or "Researching..."
    // Note: Our implementation sets "Researching..." as firstName initially
    // Increase timeout as DB roundtrip + revalidation might lag slightly
    await expect(
      page.getByText("Researching...", { exact: false }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 6. Verify Deep Research Thread
    await expect(page.getByText("Deep Research Dossier")).toBeVisible();

    // 7. Verify Timeline Event
    await expect(page.getByText("Inquired about listing")).toBeVisible();
  });
});
