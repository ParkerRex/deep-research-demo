import { describe, expect, mock, test } from "bun:test";
import type { Actor } from "./auth";

mock.module("server-only", () => ({}));

const {
  assertBoundedJson,
  assertBoundedText,
  assertReservableUnits,
  createScopedOperationKey,
  OperationControlError,
  readOperationConfig,
  resolveTrustedClientAddress,
} = await import("./operations");

const actor: Actor = {
  userId: "user-a",
  workspaceId: "workspace-a",
  sessionId: "session-a",
  role: "agent",
};

const enabledConfiguration: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  AI_PROVIDER_MODE: "synthetic-only",
  AI_OPERATION_HASH_SALT: "0123456789abcdef0123456789abcdef",
  AI_MONTHLY_BUDGET_UNITS: "100",
  AI_RATE_LIMIT_PER_USER: "10",
  AI_RATE_LIMIT_PER_WORKSPACE: "20",
  AI_RATE_LIMIT_PER_IP: "5",
  AI_RATE_LIMIT_WINDOW_SECONDS: "60",
  AI_OPERATION_LEASE_SECONDS: "30",
  AI_OPERATION_TIMEOUT_MS: "10000",
};

describe("operation controls", () => {
  test("AI operation controls are disabled when explicit configuration is absent", () => {
    expect(() => readOperationConfig({ NODE_ENV: "test" })).toThrow(
      OperationControlError,
    );
  });

  test("idempotency identities are scoped to actor, workspace, and operation", () => {
    const callerKey = "same-caller-key";
    const first = createScopedOperationKey(actor, "copilot", callerKey);
    expect(
      createScopedOperationKey(
        { ...actor, userId: "user-b" },
        "copilot",
        callerKey,
      ),
    ).not.toBe(first);
    expect(
      createScopedOperationKey(
        { ...actor, workspaceId: "workspace-b" },
        "copilot",
        callerKey,
      ),
    ).not.toBe(first);
    expect(createScopedOperationKey(actor, "cma", callerKey)).not.toBe(first);
  });

  test("untrusted forwarding headers do not control the IP bucket", () => {
    const requestHeaders = new Headers({
      "x-forwarded-for": "203.0.113.7",
      "x-platform-client-ip": "198.51.100.4",
    });
    expect(resolveTrustedClientAddress(requestHeaders, null)).toBe("unknown");
    expect(
      resolveTrustedClientAddress(requestHeaders, "x-platform-client-ip"),
    ).toBe("198.51.100.4");
  });

  test("a first budget reservation cannot exceed the configured limit", () => {
    const config = readOperationConfig(enabledConfiguration);
    expect(() =>
      assertReservableUnits(
        config.monthlyBudgetUnits + 1,
        config.monthlyBudgetUnits,
      ),
    ).toThrow(OperationControlError);
    expect(() =>
      assertReservableUnits(1, config.monthlyBudgetUnits),
    ).not.toThrow();
  });

  test("text and JSON limits reject oversized provider inputs", () => {
    expect(() => assertBoundedText("abcd", 3)).toThrow(OperationControlError);
    expect(() => assertBoundedText("abc", 3)).not.toThrow();
    expect(() => assertBoundedJson({ value: "abcd" }, 8)).toThrow(
      OperationControlError,
    );
  });
});
