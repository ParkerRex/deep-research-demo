import { expect, type Page } from "@playwright/test";
import { testAdmin } from "./test-policy";

export async function loginAsSyntheticAdmin(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Workspace").fill(testAdmin.workspaceSlug);
  await page.getByLabel("Email").fill(testAdmin.email);
  await page.getByLabel("Password").fill(testAdmin.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard(?:\?|$)/);
}

export function buyerIdFromDashboardUrl(page: Page) {
  const buyerId = new URL(page.url()).searchParams.get("leadId");
  if (
    !buyerId ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      buyerId,
    )
  ) {
    throw new Error(`Expected a buyer ID in dashboard URL: ${page.url()}`);
  }
  return buyerId;
}
