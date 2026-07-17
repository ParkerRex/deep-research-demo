import "server-only";

import { createHash, createHmac } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { readAppConfig } from "@/config/env";
import { db, sql } from "@/db";
import { operationRuns } from "@/db/schema/operation-controls";
import type { Actor } from "./auth";

export type ControlledOperationName =
  | "copilot"
  | "cma"
  | "dossier"
  | "enrichment"
  | "deep-research-start"
  | "deep-research-refresh";

type OperationConfig = {
  monthlyBudgetUnits: number;
  userRateLimit: number;
  workspaceRateLimit: number;
  ipRateLimit: number;
  rateWindowSeconds: number;
  leaseSeconds: number;
  timeoutMs: number;
  hashSalt: string;
  trustedIpHeader: string | null;
};

export type OperationHandle = {
  id: string;
  operation: ControlledOperationName;
  reservedUnits: number;
  replayed: boolean;
  result: unknown;
};

export class OperationControlError extends Error {
  constructor(
    public readonly code:
      | "disabled"
      | "invalid_input"
      | "rate_limited"
      | "budget_exhausted"
      | "in_progress"
      | "provider_failed",
  ) {
    super("Operation unavailable");
    this.name = "OperationControlError";
  }
}

function positiveInteger(
  source: NodeJS.ProcessEnv,
  name: string,
  maximum: number,
) {
  const value = Number(source[name]);
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new OperationControlError("disabled");
  }
  return value;
}

export function readOperationConfig(
  source: NodeJS.ProcessEnv = process.env,
): OperationConfig {
  let appConfig: ReturnType<typeof readAppConfig>;
  try {
    appConfig = readAppConfig(source);
  } catch {
    throw new OperationControlError("disabled");
  }
  const hashSalt = source.AI_OPERATION_HASH_SALT?.trim() ?? "";
  const trustedIpHeader =
    source.AI_TRUSTED_IP_HEADER?.trim().toLowerCase() || null;
  if (appConfig.aiProviderMode === "disabled" || hashSalt.length < 32) {
    throw new OperationControlError("disabled");
  }
  if (trustedIpHeader && !/^[a-z0-9-]{1,64}$/.test(trustedIpHeader)) {
    throw new OperationControlError("disabled");
  }

  return {
    monthlyBudgetUnits: positiveInteger(
      source,
      "AI_MONTHLY_BUDGET_UNITS",
      1_000_000,
    ),
    userRateLimit: positiveInteger(source, "AI_RATE_LIMIT_PER_USER", 10_000),
    workspaceRateLimit: positiveInteger(
      source,
      "AI_RATE_LIMIT_PER_WORKSPACE",
      100_000,
    ),
    ipRateLimit: positiveInteger(source, "AI_RATE_LIMIT_PER_IP", 10_000),
    rateWindowSeconds: positiveInteger(
      source,
      "AI_RATE_LIMIT_WINDOW_SECONDS",
      86_400,
    ),
    leaseSeconds: positiveInteger(source, "AI_OPERATION_LEASE_SECONDS", 3_600),
    timeoutMs: positiveInteger(source, "AI_OPERATION_TIMEOUT_MS", 120_000),
    hashSalt,
    trustedIpHeader,
  };
}

export function assertBoundedText(
  value: unknown,
  maximumLength: number,
): asserts value is string {
  if (
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > maximumLength ||
    value.includes("\0")
  ) {
    throw new OperationControlError("invalid_input");
  }
}

export function assertBoundedJson(value: unknown, maximumBytes: number) {
  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new OperationControlError("invalid_input");
  }
  if (typeof serialized !== "string") {
    throw new OperationControlError("invalid_input");
  }
  if (Buffer.byteLength(serialized, "utf8") > maximumBytes) {
    throw new OperationControlError("invalid_input");
  }
  return serialized;
}

export function createOperationKey(parts: readonly string[]) {
  return createHash("sha256").update(parts.join("\0")).digest("hex");
}

export function createScopedOperationKey(
  actor: Actor,
  operation: ControlledOperationName,
  callerKey: string,
) {
  return createOperationKey([
    actor.workspaceId,
    actor.userId,
    operation,
    callerKey,
  ]);
}

export function assertReservableUnits(units: number, limit: number) {
  if (!Number.isSafeInteger(units) || units < 1) {
    throw new OperationControlError("invalid_input");
  }
  if (units > limit) {
    throw new OperationControlError("budget_exhausted");
  }
}

export function operationTimeBucket(seconds: number, now = Date.now()) {
  return Math.floor(now / (seconds * 1_000)).toString(36);
}

export function operationUsageUnits(value: unknown) {
  return Math.max(
    1,
    Math.ceil(Buffer.byteLength(JSON.stringify(value), "utf8") / 4_096),
  );
}

export function operationTimeoutSignal(signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(readOperationConfig().timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export function publicOperationError() {
  return new Error("Operation unavailable. Please try again later.");
}

export function recordOperationFailure(
  operation: ControlledOperationName,
  error: unknown,
) {
  const code =
    error instanceof OperationControlError ? error.code : "provider_failed";
  console.error("[controlled-operation] failed", { operation, code });
}

function subjectHash(config: OperationConfig, value: string) {
  return createHmac("sha256", config.hashSalt).update(value).digest("hex");
}

export function resolveTrustedClientAddress(
  requestHeaders: Pick<Headers, "get">,
  trustedIpHeader: string | null,
) {
  if (!trustedIpHeader) return "unknown";
  const value = requestHeaders.get(trustedIpHeader)?.trim() || "";
  if (!value || value.length > 128 || value.includes(",")) return "unknown";
  return value;
}

async function requestIpHash(config: OperationConfig) {
  const requestHeaders = await headers();
  const address = resolveTrustedClientAddress(
    requestHeaders,
    config.trustedIpHeader,
  );
  return subjectHash(config, address);
}

function budgetPeriod(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

async function releaseExpiredLeases() {
  await sql`
WITH expired AS (
  UPDATE operation_runs
  SET status = 'expired', error_code = 'lease_expired', updated_at = now()
  WHERE status = 'running' AND lease_expires_at <= now()
  RETURNING workspace_id, budget_period_started_at, reserved_units
), released AS (
  SELECT workspace_id, budget_period_started_at, sum(reserved_units)::integer AS units
  FROM expired
  WHERE budget_period_started_at IS NOT NULL
  GROUP BY workspace_id, budget_period_started_at
)
UPDATE operation_budgets AS budget
SET reserved_units = greatest(0, budget.reserved_units - released.units),
    updated_at = now()
FROM released
WHERE budget.workspace_id = released.workspace_id
  AND budget.period_started_at = released.budget_period_started_at;
`;
}

async function incrementRateCounter(args: {
  operation: ControlledOperationName;
  scope: "user" | "workspace" | "ip";
  subject: string;
  limit: number;
  config: OperationConfig;
  now: Date;
}) {
  const windowMs = args.config.rateWindowSeconds * 1_000;
  const windowStartedAt = new Date(
    Math.floor(args.now.getTime() / windowMs) * windowMs,
  );
  const expiresAt = new Date(windowStartedAt.getTime() + windowMs * 2);
  const key = createOperationKey([
    args.operation,
    args.scope,
    args.subject,
    windowStartedAt.toISOString(),
  ]);
  const rows = await sql`
INSERT INTO operation_rate_counters (
  key, operation, scope, subject_hash, window_started_at,
  request_count, expires_at, updated_at
) VALUES (
  ${key}, ${args.operation}, ${args.scope}, ${args.subject},
  ${windowStartedAt}, 1, ${expiresAt}, now()
)
ON CONFLICT (key) DO UPDATE
SET request_count = operation_rate_counters.request_count + 1,
    updated_at = now()
WHERE operation_rate_counters.request_count < ${args.limit}
RETURNING request_count;
`;
  if (rows.length === 0) {
    throw new OperationControlError("rate_limited");
  }
}

async function reserveBudget(args: {
  handleId: string;
  actor: Actor;
  units: number;
  config: OperationConfig;
  now: Date;
}) {
  const periodStartedAt = budgetPeriod(args.now);
  const key = createOperationKey([
    args.actor.workspaceId,
    periodStartedAt.toISOString(),
  ]);
  const rows = await sql`
WITH budget AS (
  INSERT INTO operation_budgets (
    key, workspace_id, period_started_at, limit_units,
    reserved_units, used_units, updated_at
  ) SELECT
    ${key}, ${args.actor.workspaceId}, ${periodStartedAt},
    ${args.config.monthlyBudgetUnits}, ${args.units}, 0, now()
  WHERE ${args.units} <= ${args.config.monthlyBudgetUnits}
  ON CONFLICT (workspace_id, period_started_at) DO UPDATE
  SET limit_units = ${args.config.monthlyBudgetUnits},
      reserved_units = operation_budgets.reserved_units + ${args.units},
      updated_at = now()
  WHERE operation_budgets.used_units
      + operation_budgets.reserved_units
      + ${args.units} <= ${args.config.monthlyBudgetUnits}
  RETURNING period_started_at
)
UPDATE operation_runs
SET budget_period_started_at = budget.period_started_at,
    reserved_units = ${args.units},
    updated_at = now()
FROM budget
WHERE operation_runs.id = ${args.handleId}::uuid
RETURNING operation_runs.id;
`;
  if (rows.length === 0) {
    throw new OperationControlError("budget_exhausted");
  }
}

export async function beginOperation(args: {
  actor: Actor;
  operation: ControlledOperationName;
  buyerId?: string;
  idempotencyKey: string;
  reserveUnits: number;
}): Promise<OperationHandle> {
  const config = readOperationConfig();
  assertBoundedText(args.idempotencyKey, 128);
  assertReservableUnits(args.reserveUnits, config.monthlyBudgetUnits);
  const scopedIdempotencyKey = createScopedOperationKey(
    args.actor,
    args.operation,
    args.idempotencyKey,
  );

  await releaseExpiredLeases();
  const now = new Date();
  const leaseExpiresAt = new Date(now.getTime() + config.leaseSeconds * 1_000);
  const [inserted] = await db
    .insert(operationRuns)
    .values({
      idempotencyKey: scopedIdempotencyKey,
      operation: args.operation,
      actorId: args.actor.userId,
      workspaceId: args.actor.workspaceId,
      buyerId: args.buyerId,
      status: "running",
      leaseExpiresAt,
    })
    .onConflictDoNothing()
    .returning({ id: operationRuns.id });

  let handleId = inserted?.id;
  if (!handleId) {
    const [existing] = await db
      .select({
        id: operationRuns.id,
        status: operationRuns.status,
        result: operationRuns.result,
      })
      .from(operationRuns)
      .where(
        and(
          eq(operationRuns.idempotencyKey, scopedIdempotencyKey),
          eq(operationRuns.actorId, args.actor.userId),
          eq(operationRuns.workspaceId, args.actor.workspaceId),
          eq(operationRuns.operation, args.operation),
        ),
      )
      .limit(1);
    if (existing?.status === "completed") {
      return {
        id: existing.id,
        operation: args.operation,
        reservedUnits: 0,
        replayed: true,
        result: existing.result,
      };
    }
    if (existing && ["failed", "expired"].includes(existing.status)) {
      const [retried] = await db
        .update(operationRuns)
        .set({
          status: "running",
          errorCode: null,
          result: null,
          leaseExpiresAt,
          updatedAt: now,
        })
        .where(
          and(
            eq(operationRuns.id, existing.id),
            inArray(operationRuns.status, ["failed", "expired"]),
          ),
        )
        .returning({ id: operationRuns.id });
      handleId = retried?.id;
    }
  }
  if (!handleId) {
    throw new OperationControlError("in_progress");
  }

  try {
    const ipHash = await requestIpHash(config);
    await incrementRateCounter({
      operation: args.operation,
      scope: "user",
      subject: subjectHash(config, args.actor.userId),
      limit: config.userRateLimit,
      config,
      now,
    });
    await incrementRateCounter({
      operation: args.operation,
      scope: "workspace",
      subject: subjectHash(config, args.actor.workspaceId),
      limit: config.workspaceRateLimit,
      config,
      now,
    });
    await incrementRateCounter({
      operation: args.operation,
      scope: "ip",
      subject: ipHash,
      limit: config.ipRateLimit,
      config,
      now,
    });
    await reserveBudget({
      handleId,
      actor: args.actor,
      units: args.reserveUnits,
      config,
      now,
    });
  } catch (error) {
    await db
      .update(operationRuns)
      .set({
        status: "failed",
        errorCode:
          error instanceof OperationControlError
            ? error.code
            : "admission_failed",
        updatedAt: new Date(),
      })
      .where(eq(operationRuns.id, handleId));
    throw error;
  }

  return {
    id: handleId,
    operation: args.operation,
    reservedUnits: args.reserveUnits,
    replayed: false,
    result: null,
  };
}

export async function completeOperation(
  handle: OperationHandle,
  result: unknown,
  actualUnits = operationUsageUnits(result),
) {
  const serialized = assertBoundedJson(result, 65_536);
  if (!Number.isSafeInteger(actualUnits) || actualUnits < 1) {
    throw new OperationControlError("invalid_input");
  }
  const boundedActualUnits = Math.max(
    1,
    Math.min(handle.reservedUnits, actualUnits),
  );
  await sql`
WITH finished AS (
  UPDATE operation_runs
  SET status = 'completed', actual_units = ${boundedActualUnits},
      result = ${serialized}::jsonb, updated_at = now()
  WHERE id = ${handle.id}::uuid AND status = 'running'
  RETURNING workspace_id, budget_period_started_at, reserved_units
)
UPDATE operation_budgets AS budget
SET reserved_units = greatest(0, budget.reserved_units - finished.reserved_units),
    used_units = budget.used_units + ${boundedActualUnits},
    updated_at = now()
FROM finished
WHERE budget.workspace_id = finished.workspace_id
  AND budget.period_started_at = finished.budget_period_started_at;
`;
}

export async function failOperation(handle: OperationHandle, error: unknown) {
  const code =
    error instanceof OperationControlError ? error.code : "provider_failed";
  await sql`
WITH failed AS (
  UPDATE operation_runs
  SET status = 'failed', error_code = ${code}, updated_at = now()
  WHERE id = ${handle.id}::uuid AND status = 'running'
  RETURNING workspace_id, budget_period_started_at, reserved_units
)
UPDATE operation_budgets AS budget
SET reserved_units = greatest(0, budget.reserved_units - failed.reserved_units),
    updated_at = now()
FROM failed
WHERE budget.workspace_id = failed.workspace_id
  AND budget.period_started_at = failed.budget_period_started_at;
`;
}
