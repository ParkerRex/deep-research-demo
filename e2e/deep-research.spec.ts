import { expect, test } from "@playwright/test";
import { buyerIdFromDashboardUrl, loginAsSyntheticAdmin } from "./auth";
import { testOperationsHeaders } from "./test-policy";

test.describe("Deep Research provider integration", () => {
  test("synthetic identity completes opt-in deep research", async ({
    page,
  }) => {
    const hasServiceAccount =
      Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()) ||
      Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64?.trim());
    test.skip(
      !hasServiceAccount || process.env.AI_PROVIDER_MODE !== "synthetic-only",
      "Requires dedicated credentials and AI_PROVIDER_MODE=synthetic-only",
    );

    test.setTimeout(3 * 60 * 1000);
    let buyerId: string | null = null;

    try {
      await loginAsSyntheticAdmin(page);
      await page.getByRole("button", { name: "Add contact" }).click();

      const dialog = page.getByRole("dialog", { name: "Add contact" });
      await dialog
        .getByLabel("Email (optional)")
        .fill(`provider-fixture-${Date.now()}@example.invalid`);
      await dialog.getByLabel("First name").fill("Demo");
      await dialog.getByLabel("Last name").fill("Research Subject");
      await dialog.getByRole("button", { name: "Create" }).click();

      await expect(page).toHaveURL(/\/dashboard\?leadId=/, {
        timeout: 15_000,
      });
      buyerId = buyerIdFromDashboardUrl(page);
      await expect(
        page.getByText("Section 1: Identity & Professional Profile", {
          exact: false,
        }),
      ).toBeVisible({ timeout: 150_000 });
      await expect(page.getByRole("heading", { level: 2 })).not.toContainText(
        "Researching...",
      );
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
