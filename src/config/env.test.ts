import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  canRunSyntheticTestOperations,
  canSeedSyntheticDemo,
  isAuthorizedSyntheticTestRequest,
  readAppConfig,
} from "./env";

describe("application environment policy", () => {
  test("defaults to synthetic data with AI and unsafe operations disabled", () => {
    assert.deepEqual(readAppConfig({}), {
      appEnvironment: "development",
      dataPolicyMode: "synthetic",
      databaseDataClass: "synthetic",
      aiProviderMode: "disabled",
      realPersonProfilingEnabled: false,
      privacyReviewId: null,
      privacyNoticeVersion: null,
      demoSeedEnabled: false,
      e2eOperationsEnabled: false,
      e2eOperationsToken: null,
      destructiveMaintenanceEnabled: false,
      personalDataRetentionDays: 30,
    });
  });

  test("rejects personal data in preview and test environments", () => {
    assert.throws(
      () =>
        readAppConfig({
          APP_ENV: "preview",
          DATA_POLICY_MODE: "approved-real-person",
          DATABASE_DATA_CLASS: "personal",
          REAL_PERSON_PROFILING_ENABLED: "true",
        }),
      /Test and preview environments must use synthetic data/,
    );
  });

  test("requires an external privacy decision before real-person mode", () => {
    assert.throws(
      () =>
        readAppConfig({
          APP_ENV: "production",
          DATA_POLICY_MODE: "approved-real-person",
          DATABASE_DATA_CLASS: "personal",
          REAL_PERSON_PROFILING_ENABLED: "true",
        }),
      /privacy review ID, and a notice version/,
    );

    assert.equal(
      readAppConfig({
        APP_ENV: "production",
        DATA_POLICY_MODE: "approved-real-person",
        DATABASE_DATA_CLASS: "personal",
        REAL_PERSON_PROFILING_ENABLED: "true",
        PRIVACY_REVIEW_ID: "external-review-2026-07",
        PRIVACY_NOTICE_VERSION: "2026-07-17",
      }).dataPolicyMode,
      "approved-real-person",
    );
  });

  test("requires all synthetic E2E gates", () => {
    const source = {
      APP_ENV: "test",
      NODE_ENV: "test",
      DATA_POLICY_MODE: "synthetic",
      DATABASE_DATA_CLASS: "synthetic",
      E2E_OPERATIONS_ENABLED: "true",
      E2E_OPERATIONS_TOKEN: "a-secure-test-token-with-32-characters",
    };
    assert.equal(canRunSyntheticTestOperations(source), true);
    assert.equal(
      canRunSyntheticTestOperations({ ...source, NODE_ENV: "production" }),
      false,
    );
    assert.equal(
      canRunSyntheticTestOperations({ ...source, E2E_OPERATIONS_TOKEN: "" }),
      false,
    );
    assert.equal(
      isAuthorizedSyntheticTestRequest(
        new Request("https://example.invalid", {
          headers: {
            "x-e2e-operations-token": source.E2E_OPERATIONS_TOKEN,
          },
        }),
        source,
      ),
      true,
    );
    assert.equal(
      isAuthorizedSyntheticTestRequest(
        new Request("https://example.invalid", {
          headers: { "x-e2e-operations-token": "wrong-token" },
        }),
        source,
      ),
      false,
    );
  });

  test("allows demo seeding only behind explicit non-production gates", () => {
    const source = {
      APP_ENV: "development",
      NODE_ENV: "development",
      DATA_POLICY_MODE: "synthetic",
      DATABASE_DATA_CLASS: "synthetic",
      DEMO_SEED_ENABLED: "true",
    };
    assert.equal(canSeedSyntheticDemo(source), true);
    assert.equal(
      canSeedSyntheticDemo({ ...source, APP_ENV: "production" }),
      false,
    );
  });
});
