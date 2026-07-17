import assert from "node:assert/strict";
import test from "node:test";
import {
  createLoginThrottleSubjectHash,
  loginThrottleWindow,
  readLoginThrottleConfig,
  resolveTrustedLoginIp,
} from "./login-throttle-policy";

const validEnvironment = {
  AUTH_LOGIN_HMAC_SECRET: "a-secure-login-hmac-secret-with-32-characters",
  AUTH_TRUSTED_IP_HEADER: "cf-connecting-ip",
  AUTH_LOGIN_RATE_LIMIT: "10",
  AUTH_LOGIN_RATE_WINDOW_SECONDS: "900",
};

test("login throttle configuration fails closed", () => {
  assert.throws(() => readLoginThrottleConfig({}));
  assert.throws(() =>
    readLoginThrottleConfig({
      ...validEnvironment,
      AUTH_LOGIN_HMAC_SECRET: "short",
    }),
  );
  assert.throws(() =>
    readLoginThrottleConfig({
      ...validEnvironment,
      AUTH_TRUSTED_IP_HEADER: "",
    }),
  );
  assert.throws(() =>
    readLoginThrottleConfig({
      ...validEnvironment,
      AUTH_LOGIN_RATE_LIMIT: "0",
    }),
  );
});

test("trusted login IP accepts one explicit IP only", () => {
  const headerName = "cf-connecting-ip";
  assert.equal(
    resolveTrustedLoginIp(
      new Headers({ [headerName]: "203.0.113.5" }),
      headerName,
    ),
    "203.0.113.5",
  );
  assert.equal(
    resolveTrustedLoginIp(
      new Headers({ [headerName]: "2001:db8::1" }),
      headerName,
    ),
    "2001:db8::1",
  );
  assert.equal(resolveTrustedLoginIp(new Headers(), headerName), null);
  assert.equal(
    resolveTrustedLoginIp(
      new Headers({ [headerName]: "203.0.113.5, 198.51.100.2" }),
      headerName,
    ),
    null,
  );
});

test("login counter HMAC binds IP, workspace, and email without exposing them", () => {
  const config = readLoginThrottleConfig(validEnvironment);
  const hash = createLoginThrottleSubjectHash(
    config,
    "203.0.113.5",
    "workspace-a",
    "agent@example.com",
  );

  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(hash.includes("agent@example.com"), false);
  assert.notEqual(
    hash,
    createLoginThrottleSubjectHash(
      config,
      "203.0.113.6",
      "workspace-a",
      "agent@example.com",
    ),
  );
  assert.notEqual(
    hash,
    createLoginThrottleSubjectHash(
      config,
      "203.0.113.5",
      "workspace-b",
      "agent@example.com",
    ),
  );
  assert.notEqual(
    hash,
    createLoginThrottleSubjectHash(
      config,
      "203.0.113.5",
      "workspace-a",
      "other@example.com",
    ),
  );
});

test("login throttle uses stable fixed windows", () => {
  const window = loginThrottleWindow(900, new Date("2026-07-17T12:14:59.000Z"));
  assert.equal(
    window.windowStartedAt.toISOString(),
    "2026-07-17T12:00:00.000Z",
  );
  assert.equal(window.expiresAt.toISOString(), "2026-07-17T12:30:00.000Z");
});
