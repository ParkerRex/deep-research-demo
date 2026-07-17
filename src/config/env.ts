import { timingSafeEqual } from "node:crypto";

export type AppEnvironment = "development" | "test" | "preview" | "production";
export type DataPolicyMode = "synthetic" | "approved-real-person";
export type DatabaseDataClass = "synthetic" | "personal";
export type AiProviderMode =
  | "disabled"
  | "synthetic-only"
  | "approved-real-person";
type EnvironmentSource = Readonly<Record<string, string | undefined>>;

export type AppConfig = {
  appEnvironment: AppEnvironment;
  dataPolicyMode: DataPolicyMode;
  databaseDataClass: DatabaseDataClass;
  aiProviderMode: AiProviderMode;
  realPersonProfilingEnabled: boolean;
  privacyReviewId: string | null;
  privacyNoticeVersion: string | null;
  demoSeedEnabled: boolean;
  e2eOperationsEnabled: boolean;
  e2eOperationsToken: string | null;
  destructiveMaintenanceEnabled: boolean;
  personalDataRetentionDays: number;
};

function readEnum<T extends string>(
  value: string | undefined,
  fallback: T,
  allowed: readonly T[],
  name: string,
): T {
  const resolved = value?.trim() || fallback;
  if (!allowed.includes(resolved as T)) {
    throw new Error(`${name} must be one of: ${allowed.join(", ")}`);
  }
  return resolved as T;
}

function readBoolean(
  value: string | undefined,
  fallback: boolean,
  name: string,
): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be true or false`);
}

function readPositiveInteger(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

function defaultAppEnvironment(nodeEnvironment: string | undefined) {
  if (nodeEnvironment === "production") return "production" as const;
  if (nodeEnvironment === "test") return "test" as const;
  return "development" as const;
}

export function readAppConfig(
  source: EnvironmentSource = process.env,
): AppConfig {
  const appEnvironment = readEnum(
    source.APP_ENV,
    defaultAppEnvironment(source.NODE_ENV),
    ["development", "test", "preview", "production"],
    "APP_ENV",
  );
  const dataPolicyMode = readEnum(
    source.DATA_POLICY_MODE,
    "synthetic",
    ["synthetic", "approved-real-person"],
    "DATA_POLICY_MODE",
  );
  const databaseDataClass = readEnum(
    source.DATABASE_DATA_CLASS,
    "synthetic",
    ["synthetic", "personal"],
    "DATABASE_DATA_CLASS",
  );
  const aiProviderMode = readEnum(
    source.AI_PROVIDER_MODE,
    "disabled",
    ["disabled", "synthetic-only", "approved-real-person"],
    "AI_PROVIDER_MODE",
  );
  const realPersonProfilingEnabled = readBoolean(
    source.REAL_PERSON_PROFILING_ENABLED,
    false,
    "REAL_PERSON_PROFILING_ENABLED",
  );
  const privacyReviewId = source.PRIVACY_REVIEW_ID?.trim() || null;
  const privacyNoticeVersion = source.PRIVACY_NOTICE_VERSION?.trim() || null;

  if (
    (appEnvironment === "test" || appEnvironment === "preview") &&
    (dataPolicyMode !== "synthetic" || databaseDataClass !== "synthetic")
  ) {
    throw new Error("Test and preview environments must use synthetic data");
  }

  if (
    dataPolicyMode === "approved-real-person" &&
    (databaseDataClass !== "personal" ||
      !realPersonProfilingEnabled ||
      !privacyReviewId ||
      !privacyNoticeVersion)
  ) {
    throw new Error(
      "Approved real-person mode requires a personal-data database, explicit profiling enablement, a privacy review ID, and a notice version",
    );
  }

  if (
    aiProviderMode === "approved-real-person" &&
    dataPolicyMode !== "approved-real-person"
  ) {
    throw new Error(
      "Real-person AI provider access requires approved real-person data mode",
    );
  }

  const e2eOperationsEnabled = readBoolean(
    source.E2E_OPERATIONS_ENABLED,
    false,
    "E2E_OPERATIONS_ENABLED",
  );
  const e2eOperationsToken = source.E2E_OPERATIONS_TOKEN?.trim() || null;
  if (
    e2eOperationsEnabled &&
    (appEnvironment !== "test" ||
      dataPolicyMode !== "synthetic" ||
      databaseDataClass !== "synthetic" ||
      !e2eOperationsToken ||
      e2eOperationsToken.length < 32)
  ) {
    throw new Error(
      "E2E operations require a synthetic test environment and a token of at least 32 characters",
    );
  }

  return {
    appEnvironment,
    dataPolicyMode,
    databaseDataClass,
    aiProviderMode,
    realPersonProfilingEnabled,
    privacyReviewId,
    privacyNoticeVersion,
    demoSeedEnabled: readBoolean(
      source.DEMO_SEED_ENABLED,
      false,
      "DEMO_SEED_ENABLED",
    ),
    e2eOperationsEnabled,
    e2eOperationsToken,
    destructiveMaintenanceEnabled: readBoolean(
      source.DESTRUCTIVE_MAINTENANCE_ENABLED,
      false,
      "DESTRUCTIVE_MAINTENANCE_ENABLED",
    ),
    personalDataRetentionDays: readPositiveInteger(
      source.PERSONAL_DATA_RETENTION_DAYS,
      30,
      "PERSONAL_DATA_RETENTION_DAYS",
    ),
  };
}

export function isProductionEnvironment(
  source: EnvironmentSource = process.env,
) {
  try {
    return (
      source.NODE_ENV === "production" ||
      readAppConfig(source).appEnvironment === "production"
    );
  } catch {
    return true;
  }
}

export function canRunSyntheticTestOperations(
  source: EnvironmentSource = process.env,
) {
  try {
    const config = readAppConfig(source);
    return (
      source.NODE_ENV !== "production" &&
      config.appEnvironment === "test" &&
      config.dataPolicyMode === "synthetic" &&
      config.databaseDataClass === "synthetic" &&
      config.e2eOperationsEnabled &&
      config.e2eOperationsToken !== null
    );
  } catch {
    return false;
  }
}

export function isAuthorizedSyntheticTestRequest(
  request: Request,
  source: EnvironmentSource = process.env,
) {
  if (!canRunSyntheticTestOperations(source)) return false;
  const expectedToken = readAppConfig(source).e2eOperationsToken;
  const suppliedToken = request.headers.get("x-e2e-operations-token");
  if (!expectedToken || !suppliedToken) return false;

  const expected = new TextEncoder().encode(expectedToken);
  const supplied = new TextEncoder().encode(suppliedToken);
  if (expected.byteLength !== supplied.byteLength) return false;
  return timingSafeEqual(expected, supplied);
}

export function canSeedSyntheticDemo(source: EnvironmentSource = process.env) {
  try {
    const config = readAppConfig(source);
    return (
      source.NODE_ENV !== "production" &&
      config.appEnvironment !== "production" &&
      config.dataPolicyMode === "synthetic" &&
      config.databaseDataClass === "synthetic" &&
      config.demoSeedEnabled
    );
  } catch {
    return false;
  }
}
