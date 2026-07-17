import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

import { and, eq, isNull, or } from "drizzle-orm";

const workspaceSlug =
  process.env.AURA_BOOTSTRAP_WORKSPACE_SLUG?.trim().toLowerCase();
const workspaceName = process.env.AURA_BOOTSTRAP_WORKSPACE_NAME?.trim();
const adminEmail = process.env.AURA_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.AURA_BOOTSTRAP_ADMIN_PASSWORD;

if (!workspaceSlug || !workspaceName || !adminEmail || !adminPassword) {
  throw new Error(
    "AURA_BOOTSTRAP_WORKSPACE_SLUG, AURA_BOOTSTRAP_WORKSPACE_NAME, AURA_BOOTSTRAP_ADMIN_EMAIL, and AURA_BOOTSTRAP_ADMIN_PASSWORD are required",
  );
}
if (!/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(workspaceSlug)) {
  throw new Error("AURA_BOOTSTRAP_WORKSPACE_SLUG is invalid");
}
if (workspaceName.length > 160) {
  throw new Error(
    "AURA_BOOTSTRAP_WORKSPACE_NAME must be at most 160 characters",
  );
}
if (adminEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
  throw new Error("AURA_BOOTSTRAP_ADMIN_EMAIL is invalid");
}

const [{ db, sql }, { buyers, users, workspaces }, { hashPassword }] =
  await Promise.all([
    import("@/db"),
    import("@/db/schema"),
    import("@/lib/security/passwords"),
  ]);
const passwordHash = await hashPassword(adminPassword);

let [workspace] = await db
  .select()
  .from(workspaces)
  .where(eq(workspaces.slug, workspaceSlug))
  .limit(1);
if (!workspace) {
  [workspace] = await db
    .insert(workspaces)
    .values({ slug: workspaceSlug, name: workspaceName })
    .returning();
}

let [admin] = await db
  .select()
  .from(users)
  .where(and(eq(users.workspaceId, workspace.id), eq(users.email, adminEmail)))
  .limit(1);
if (!admin) {
  [admin] = await db
    .insert(users)
    .values({
      workspaceId: workspace.id,
      email: adminEmail,
      passwordHash,
      role: "admin",
    })
    .returning();
} else if (admin.role !== "admin") {
  throw new Error("The existing bootstrap user is not an admin");
} else {
  await sql`
WITH rotated_admin AS (
  UPDATE users
  SET password_hash = ${passwordHash}, updated_at = now()
  WHERE id = ${admin.id}::uuid
  RETURNING id
)
DELETE FROM sessions
WHERE user_id IN (SELECT id FROM rotated_admin);
`;
}

await db
  .update(buyers)
  .set({ workspaceId: workspace.id, ownerUserId: admin.id })
  .where(and(isNull(buyers.workspaceId), isNull(buyers.ownerUserId)));

const [partiallyOwnedBuyer] = await db
  .select({ id: buyers.id })
  .from(buyers)
  .where(or(isNull(buyers.workspaceId), isNull(buyers.ownerUserId)))
  .limit(1);
if (partiallyOwnedBuyer) {
  throw new Error(
    `Buyer ${partiallyOwnedBuyer.id} has partial ownership and requires manual repair`,
  );
}

console.log(`Bootstrapped admin ${adminEmail} in workspace ${workspaceSlug}`);
