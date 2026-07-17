import { expect, test } from "@playwright/test";
import { loginAsSyntheticAdmin } from "./auth";
import { testOperationsHeaders } from "./test-policy";

test.describe("Copilot enrichment suggestions", () => {
  test("confirmed accept and deny flows apply only server proposals", async ({
    page,
  }) => {
    let buyerId: string | null = null;

    try {
      await loginAsSyntheticAdmin(page);
      const seeded = await page.request.post("/api/test/seed-enrichment", {
        headers: testOperationsHeaders,
      });
      expect(seeded.ok()).toBeTruthy();
      const fixture = (await seeded.json()) as {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
      };
      buyerId = fixture.id;

      await page.goto(`/dashboard?leadId=${fixture.id}`);
      await expect(page.getByTitle(fixture.email)).toBeVisible();

      // Open the enrichment thread in Copilot.
      await page.getByRole("button", { name: "Profile updates" }).click();
      await expect(page.getByTestId("enrichment-apply-selected")).toBeVisible();

      // Identity changes require a second explicit confirmation.
      await page.getByTestId("enrichment-accept:firstName").click();
      await expect(page.getByTestId("enrichment-accept:firstName")).toHaveText(
        "Confirm",
      );
      await page.getByTestId("enrichment-accept:firstName").click();

      // Accept the exact net-worth value stored in the server draft.
      await page
        .getByTestId("enrichment-accept:assets.estimatedNetWorth")
        .click();

      // Deny the compliment update.
      await page.getByTestId("enrichment-deny:strategy.compliment").click();

      // Apply only accepted suggestions.
      await page.getByTestId("enrichment-apply-selected").click();
      await expect(page.getByText("Applied 2 profile updates.")).toBeVisible();
      await page.reload();

      // Verify applied updates show up in the main dashboard.
      await expect(
        page.getByRole("banner").getByRole("heading", { level: 2 }),
      ).toContainText("Alex");
      await expect(
        page.getByRole("main").getByText("$2M", { exact: true }),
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
      if (buyerId) {
        const cleanup = await page.request.post("/api/test/cleanup-buyer", {
          data: { buyerId },
          headers: testOperationsHeaders,
        });
        expect(cleanup.ok()).toBeTruthy();
      }
    }
  });
});
