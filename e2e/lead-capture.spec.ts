import { expect, test } from "@playwright/test";
import { buyerIdFromDashboardUrl, loginAsSyntheticAdmin } from "./auth";
import { testOperationsHeaders } from "./test-policy";

test.describe("Public gallery and authenticated contacts", () => {
  test("public gallery is read-only and sends operators to sign in", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByText("Synthetic data only")).toBeVisible();
    await expect(page.getByText(/read-only gallery/i)).toBeVisible();
    await expect(page.getByLabel("Email Address")).toHaveCount(0);

    await page
      .getByRole("button", { name: /View access details for/ })
      .first()
      .click();
    await expect(
      page.getByText("No personal information is collected from this page."),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Sign in to operator workspace" })
      .click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("dashboard requires an authenticated session", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("authenticated operator can create a synthetic contact", async ({
    page,
  }) => {
    let buyerId: string | null = null;

    try {
      await loginAsSyntheticAdmin(page);
      await expect(page.getByText("AURA", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Add contact" }).click();

      const dialog = page.getByRole("dialog", { name: "Add contact" });
      await dialog
        .getByLabel("Email (optional)")
        .fill(`contact-${Date.now()}@example.invalid`);
      await dialog.getByLabel("First name").fill("Demo");
      await dialog.getByLabel("Last name").fill("Contact");
      await dialog.getByRole("button", { name: "Create" }).click();

      await expect(page).toHaveURL(/\/dashboard\?leadId=/, {
        timeout: 15_000,
      });
      buyerId = buyerIdFromDashboardUrl(page);
      await expect(page.getByRole("heading", { level: 2 })).toContainText(
        "Demo Contact",
      );
      await expect(
        page.getByRole("button", { name: "Deep Research Dossier" }),
      ).toBeVisible();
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
