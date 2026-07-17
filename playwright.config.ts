import { defineConfig, devices } from "@playwright/test";
import { testLoginHmacSecret, testOperationsToken } from "./e2e/test-policy";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: {
      "x-playwright-client-ip": "127.0.0.1",
    },
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "bun run dev",
    url: "http://localhost:3000",
    env: {
      APP_ENV: "test",
      DATA_POLICY_MODE: "synthetic",
      DATABASE_DATA_CLASS: "synthetic",
      AI_PROVIDER_MODE:
        process.env.AI_PROVIDER_MODE === "synthetic-only"
          ? "synthetic-only"
          : "disabled",
      REAL_PERSON_PROFILING_ENABLED: "false",
      DEMO_SEED_ENABLED: "false",
      E2E_OPERATIONS_ENABLED: "true",
      E2E_OPERATIONS_TOKEN: testOperationsToken,
      DESTRUCTIVE_MAINTENANCE_ENABLED: "false",
      AUTH_LOGIN_HMAC_SECRET: testLoginHmacSecret,
      AUTH_TRUSTED_IP_HEADER: "x-playwright-client-ip",
      AUTH_LOGIN_RATE_LIMIT: "1000",
      AUTH_LOGIN_RATE_WINDOW_SECONDS: "900",
    },
    reuseExistingServer: false,
    timeout: 120 * 1000,
  },
});
