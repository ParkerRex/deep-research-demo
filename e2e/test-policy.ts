import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ path: ".env.development.local", quiet: true });

export const testOperationsToken =
  process.env.E2E_OPERATIONS_TOKEN ??
  "local-playwright-synthetic-operations-token";

export const testAdmin = {
  workspaceSlug:
    process.env.AURA_BOOTSTRAP_WORKSPACE_SLUG ?? "playwright-synthetic",
  workspaceName:
    process.env.AURA_BOOTSTRAP_WORKSPACE_NAME ??
    "Playwright Synthetic Workspace",
  email:
    process.env.AURA_BOOTSTRAP_ADMIN_EMAIL ??
    "playwright-operator@example.invalid",
  password:
    process.env.AURA_BOOTSTRAP_ADMIN_PASSWORD ??
    "playwright-synthetic-admin-password",
} as const;

export const testLoginHmacSecret =
  process.env.AUTH_LOGIN_HMAC_SECRET ??
  "playwright-synthetic-login-hmac-secret";

export const testOperationsHeaders = {
  "x-e2e-operations-token": testOperationsToken,
};
