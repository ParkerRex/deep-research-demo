import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";

export type Actor = {
  userId: string;
  workspaceId: string;
  sessionId: string;
  role: "agent" | "admin";
};

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Authentication required");
    this.name = "AuthenticationRequiredError";
  }
}

export class InsufficientRoleError extends Error {
  constructor() {
    super("Insufficient role");
    this.name = "InsufficientRoleError";
  }
}

const sessionCookieName =
  process.env.NODE_ENV === "production"
    ? "__Host-aura_session"
    : "aura_session";

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function sessionTtlSeconds() {
  const configuredValue = Number(
    process.env.AUTH_SESSION_TTL_SECONDS ?? 604800,
  );
  if (
    !Number.isInteger(configuredValue) ||
    configuredValue < 900 ||
    configuredValue > 2592000
  ) {
    throw new Error(
      "AUTH_SESSION_TTL_SECONDS must be an integer between 900 and 2592000",
    );
  }

  return configuredValue;
}

async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(sessionCookieName);
}

export async function getActor(): Promise<Actor | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (!token) {
    return null;
  }

  const [record] = await db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      workspaceId: users.workspaceId,
      role: users.role,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashSessionToken(token)),
        gt(sessions.expiresAt, new Date()),
        isNull(users.disabledAt),
      ),
    )
    .limit(1);

  return record ?? null;
}

export async function requireActor(
  requiredRole?: Actor["role"],
): Promise<Actor> {
  const actor = await getActor();
  if (!actor) {
    throw new AuthenticationRequiredError();
  }
  if (requiredRole === "admin" && actor.role !== "admin") {
    throw new InsufficientRoleError();
  }

  return actor;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionTtlSeconds() * 1000);
  await db.insert(sessions).values({
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function revokeCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (token) {
    await db
      .delete(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(token)));
  }
  await clearSessionCookie();
}
