import "server-only";

import { and, eq, inArray, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { buyers, threads } from "@/db/schema";
import type { Actor } from "./auth";

export { canAccessBuyerOwner } from "./authorization-policy";

export type BuyerPermission = "read" | "mutate" | "run_ai" | "assign_owner";

export class ResourceNotFoundError extends Error {
  constructor() {
    super("Resource not found");
    this.name = "ResourceNotFoundError";
  }
}

export function buyerAccessWhere(actor: Actor, buyerId?: string): SQL {
  const predicates: SQL[] = [eq(buyers.workspaceId, actor.workspaceId)];
  if (actor.role === "agent") {
    predicates.push(eq(buyers.ownerUserId, actor.userId));
  }
  if (buyerId) {
    predicates.push(eq(buyers.id, buyerId));
  }

  const predicate = and(...predicates);
  if (!predicate) {
    throw new Error("Buyer access predicate is required");
  }
  return predicate;
}

export function threadAccessWhere(actor: Actor, threadId: string): SQL {
  const predicate = and(
    eq(threads.id, threadId),
    inArray(
      threads.buyerId,
      db.select({ id: buyers.id }).from(buyers).where(buyerAccessWhere(actor)),
    ),
  );
  if (!predicate) {
    throw new Error("Thread access predicate is required");
  }
  return predicate;
}

export async function requireBuyerAccess({
  actor,
  buyerId,
  permission,
}: {
  actor: Actor;
  buyerId: string;
  permission: BuyerPermission;
}) {
  if (permission === "assign_owner" && actor.role !== "admin") {
    throw new ResourceNotFoundError();
  }

  const [buyer] = await db
    .select()
    .from(buyers)
    .where(buyerAccessWhere(actor, buyerId))
    .limit(1);
  if (!buyer) {
    throw new ResourceNotFoundError();
  }

  return buyer;
}

export async function requireThreadAccess({
  actor,
  threadId,
  permission,
}: {
  actor: Actor;
  threadId: string;
  permission: Exclude<BuyerPermission, "assign_owner">;
}) {
  const [thread] = await db
    .select({ id: threads.id, buyerId: threads.buyerId })
    .from(threads)
    .where(threadAccessWhere(actor, threadId))
    .limit(1);
  if (!thread) {
    throw new ResourceNotFoundError();
  }

  void permission;
  return thread;
}
