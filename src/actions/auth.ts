"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users, workspaces } from "@/db/schema";
import { createSession, revokeCurrentSession } from "@/lib/security/auth";
import {
  enforceLoginThrottle,
  LoginThrottleError,
} from "@/lib/security/login-throttle";
import { verifyPassword } from "@/lib/security/passwords";

export type LoginState = {
  error: string | null;
};

const invalidLoginMessage = "Invalid workspace, email, or password";
const dummyPasswordHash =
  "scrypt$32768$8$1$R89uo-o3gzzDIKQfs8L0PA$--R4jpcHYcJgazno8UHD069UIgSxW0V57hfAzdie5YCOqsBCdUazdGWuf5enr2L8lXatiFbdVttruug_BMKKlQ";

export async function login(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const workspaceSlug = String(formData.get("workspace") ?? "")
    .trim()
    .toLowerCase();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const passwordBytes = Buffer.byteLength(password, "utf8");

  const fieldsAreValid =
    /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(workspaceSlug) &&
    email.length <= 320 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    passwordBytes <= 1024;
  if (!fieldsAreValid) {
    return { error: invalidLoginMessage };
  }

  try {
    await enforceLoginThrottle({ workspaceSlug, email });
  } catch (error) {
    console.error("[auth] login throttled", {
      code: error instanceof LoginThrottleError ? error.code : "unavailable",
    });
    return { error: invalidLoginMessage };
  }

  const [user] = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      disabledAt: users.disabledAt,
    })
    .from(users)
    .innerJoin(workspaces, eq(users.workspaceId, workspaces.id))
    .where(and(eq(workspaces.slug, workspaceSlug), eq(users.email, email)))
    .limit(1);

  const passwordMatches = await verifyPassword(
    passwordBytes <= 1024 ? password : "invalid-overlong-password",
    user?.passwordHash ?? dummyPasswordHash,
  );
  if (!user || user.disabledAt || !passwordMatches) {
    return { error: invalidLoginMessage };
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await revokeCurrentSession();
  redirect("/login");
}
