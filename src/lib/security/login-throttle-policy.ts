import { createHmac } from "node:crypto";
import { isIP } from "node:net";

type EnvironmentSource = Readonly<Record<string, string | undefined>>;

export type LoginThrottleConfig = {
  hmacSecret: string;
  trustedIpHeader: string;
  limit: number;
  windowSeconds: number;
};

function requiredPositiveInteger(
  source: EnvironmentSource,
  name: string,
  maximum: number,
) {
  const value = Number(source[name]);
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new Error(`${name} is invalid`);
  }
  return value;
}

export function readLoginThrottleConfig(
  source: EnvironmentSource = process.env,
): LoginThrottleConfig {
  const hmacSecret = source.AUTH_LOGIN_HMAC_SECRET?.trim() ?? "";
  const trustedIpHeader =
    source.AUTH_TRUSTED_IP_HEADER?.trim().toLowerCase() ?? "";
  if (hmacSecret.length < 32) {
    throw new Error("AUTH_LOGIN_HMAC_SECRET is invalid");
  }
  if (!/^[a-z0-9-]{1,64}$/.test(trustedIpHeader)) {
    throw new Error("AUTH_TRUSTED_IP_HEADER is invalid");
  }

  return {
    hmacSecret,
    trustedIpHeader,
    limit: requiredPositiveInteger(source, "AUTH_LOGIN_RATE_LIMIT", 1_000),
    windowSeconds: requiredPositiveInteger(
      source,
      "AUTH_LOGIN_RATE_WINDOW_SECONDS",
      86_400,
    ),
  };
}

export function resolveTrustedLoginIp(
  requestHeaders: Pick<Headers, "get">,
  trustedIpHeader: string,
) {
  const address = requestHeaders.get(trustedIpHeader)?.trim() ?? "";
  if (address.length > 64 || isIP(address) === 0) {
    return null;
  }
  return address;
}

export function createLoginThrottleSubjectHash(
  config: LoginThrottleConfig,
  ipAddress: string,
  workspaceSlug: string,
  email: string,
) {
  return createHmac("sha256", config.hmacSecret)
    .update([ipAddress, workspaceSlug, email].join("\0"))
    .digest("hex");
}

export function loginThrottleWindow(windowSeconds: number, now = new Date()) {
  const windowMs = windowSeconds * 1_000;
  const windowStartedAt = new Date(
    Math.floor(now.getTime() / windowMs) * windowMs,
  );
  return {
    windowStartedAt,
    expiresAt: new Date(windowStartedAt.getTime() + windowMs * 2),
  };
}
