import { expect, test } from "@playwright/test";

test.describe("Copilot enrichment suggestions", () => {
  test("accept/deny/edit flows apply only selected updates", async ({
    page,
  }) => {
    const email = `enrich-${Date.now()}@example.com`;
    const firstName = `E2E${Date.now()}`;
    const lastName = "Enrichment";

    try {
      const seeded = await page.request.post("/api/test/seed-enrichment", {
        data: { email, firstName, lastName },
      });
      expect(seeded.ok()).toBeTruthy();

      await page.goto("/dashboard");

      // Ensure we’re on the right lead (even if other tests create leads in parallel).
      await page
        .getByRole("heading", { level: 3, name: `${firstName} ${lastName}` })
        .click();
      await expect(page.getByTitle(email)).toBeVisible();

      // Open the enrichment thread in Copilot.
      await page.getByRole("button", { name: "Profile updates" }).click();
      await expect(page.getByTestId("enrichment-apply-selected")).toBeVisible();

      // Accept first-name change.
      await page.getByTestId("enrichment-accept:firstName").click();

      // Edit net worth change to a custom value (plain text is supported).
      await page
        .getByTestId("enrichment-edit:assets.estimatedNetWorth")
        .click();
      await page
        .getByTestId("enrichment-suggestion")
        .filter({ has: page.getByText("Estimated net worth", { exact: true }) })
        .locator("textarea")
        .fill("$99M");

      // Deny the compliment update.
      await page.getByTestId("enrichment-deny:strategy.compliment").click();

      // Apply only accepted/edited suggestions.
      await page.getByTestId("enrichment-apply-selected").click();

      // Verify applied updates show up in the main dashboard.
      await expect(
        page.getByRole("banner").getByRole("heading", { level: 2 }),
      ).toContainText("Alex");
      await expect(
        page.getByRole("main").getByText("$99M", { exact: true }),
      ).toBeVisible();

      // Verify denied update did NOT apply.
      await expect(
        page.getByRole("main").getByText('"Solid buyer."', { exact: true }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("main")
          .locator("text=NEW compliment (should NOT apply)"),
      ).toHaveCount(0);
    } finally {
      await page.request.post("/api/test/cleanup-buyer", { data: { email } });
    }
  });
});
