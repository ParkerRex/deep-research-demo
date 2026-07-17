import { spawnSync } from "node:child_process";
import {
  testAdmin,
  testLoginHmacSecret,
  testOperationsToken,
} from "./test-policy";

export default function globalSetup() {
  const databaseUrl = process.env.DATABASE_URL;
  const hasSyntheticTestPolicy =
    process.env.APP_ENV === "test" &&
    process.env.DATA_POLICY_MODE === "synthetic" &&
    process.env.DATABASE_DATA_CLASS === "synthetic" &&
    process.env.E2E_OPERATIONS_ENABLED === "true";
  if (!databaseUrl || !hasSyntheticTestPolicy) {
    throw new Error(
      "Synthetic E2E requires APP_ENV=test, synthetic data policy settings, E2E operations enabled, and DATABASE_URL for a migrated, disposable test database.",
    );
  }

  const result = spawnSync("bun", ["scripts/bootstrap-admin.ts"], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: {
      ...process.env,
      APP_ENV: "test",
      DATA_POLICY_MODE: "synthetic",
      DATABASE_DATA_CLASS: "synthetic",
      AI_PROVIDER_MODE: "disabled",
      REAL_PERSON_PROFILING_ENABLED: "false",
      E2E_OPERATIONS_ENABLED: "true",
      E2E_OPERATIONS_TOKEN: testOperationsToken,
      AUTH_LOGIN_HMAC_SECRET: testLoginHmacSecret,
      AURA_BOOTSTRAP_WORKSPACE_SLUG: testAdmin.workspaceSlug,
      AURA_BOOTSTRAP_WORKSPACE_NAME: testAdmin.workspaceName,
      AURA_BOOTSTRAP_ADMIN_EMAIL: testAdmin.email,
      AURA_BOOTSTRAP_ADMIN_PASSWORD: testAdmin.password,
    },
  });

  if (result.status !== 0) {
    throw new Error(
      `Unable to bootstrap the synthetic E2E admin.\n${result.stderr || result.stdout}`,
    );
  }
}
