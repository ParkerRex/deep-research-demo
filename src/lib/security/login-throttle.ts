import "server-only";

import { headers } from "next/headers";
import { sql } from "@/db";
import {
  createLoginThrottleSubjectHash,
  loginThrottleWindow,
  readLoginThrottleConfig,
  resolveTrustedLoginIp,
} from "./login-throttle-policy";

export class LoginThrottleError extends Error {
  constructor(
    public readonly code: "unavailable" | "invalid_client" | "rate_limited",
  ) {
    super("Login unavailable");
    this.name = "LoginThrottleError";
  }
}

export async function enforceLoginThrottle({
  workspaceSlug,
  email,
}: {
  workspaceSlug: string;
  email: string;
}) {
  let config: ReturnType<typeof readLoginThrottleConfig>;
  try {
    config = readLoginThrottleConfig();
  } catch {
    throw new LoginThrottleError("unavailable");
  }

  const requestHeaders = await headers();
  const ipAddress = resolveTrustedLoginIp(
    requestHeaders,
    config.trustedIpHeader,
  );
  if (!ipAddress) {
    throw new LoginThrottleError("invalid_client");
  }

  const subjectHash = createLoginThrottleSubjectHash(
    config,
    ipAddress,
    workspaceSlug,
    email,
  );
  const { windowStartedAt, expiresAt } = loginThrottleWindow(
    config.windowSeconds,
  );
  try {
    const rows = await sql`
INSERT INTO auth_login_rate_counters (
  subject_hash, window_started_at, request_count, expires_at, updated_at
) VALUES (
  ${subjectHash}, ${windowStartedAt}, 1, ${expiresAt}, now()
)
ON CONFLICT (subject_hash) DO UPDATE
SET window_started_at = CASE
      WHEN auth_login_rate_counters.window_started_at < ${windowStartedAt}
        THEN ${windowStartedAt}
      ELSE auth_login_rate_counters.window_started_at
    END,
    request_count = CASE
      WHEN auth_login_rate_counters.window_started_at < ${windowStartedAt}
        THEN 1
      ELSE auth_login_rate_counters.request_count + 1
    END,
    expires_at = ${expiresAt},
    updated_at = now()
WHERE auth_login_rate_counters.window_started_at < ${windowStartedAt}
   OR auth_login_rate_counters.request_count < ${config.limit}
RETURNING request_count;
`;
    if (rows.length === 0) {
      throw new LoginThrottleError("rate_limited");
    }
  } catch (error) {
    if (error instanceof LoginThrottleError) {
      throw error;
    }
    throw new LoginThrottleError("unavailable");
  }
}
