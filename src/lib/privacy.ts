import { and, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { buyers } from "@/db/schema";
import { operationRuns } from "@/db/schema/operation-controls";
import type { Actor } from "@/lib/security/auth";

function privacyBuyerAccessWhere(actor: Actor, buyerId: string): SQL {
  const predicate = and(
    eq(buyers.id, buyerId),
    eq(buyers.workspaceId, actor.workspaceId),
    actor.role === "agent" ? eq(buyers.ownerUserId, actor.userId) : undefined,
  );
  if (!predicate) throw new Error("Buyer privacy access predicate is required");
  return predicate;
}

export async function loadBuyerPrivacyGraph(actor: Actor, buyerId: string) {
  const buyer = await db.query.buyers.findFirst({
    where: privacyBuyerAccessWhere(actor, buyerId),
    with: {
      properties: true,
      familyMembers: true,
      socialPosts: true,
      threads: {
        with: {
          messages: true,
        },
      },
      timelineEvents: true,
    },
  });
  if (!buyer) return null;

  const runs = await db
    .select()
    .from(operationRuns)
    .where(
      and(
        eq(operationRuns.buyerId, buyerId),
        eq(operationRuns.workspaceId, actor.workspaceId),
      ),
    );
  return { buyer, operationRuns: runs };
}

type BuyerPrivacyGraph = NonNullable<
  Awaited<ReturnType<typeof loadBuyerPrivacyGraph>>
>;

export function createBuyerPrivacyExport(
  graph: BuyerPrivacyGraph,
  exportedAt = new Date(),
) {
  const {
    workspaceId: _workspaceId,
    ownerUserId: _ownerUserId,
    ...buyer
  } = graph.buyer;
  const operationRuns = graph.operationRuns.map(
    ({ actorId: _actorId, workspaceId: _runWorkspaceId, ...run }) => run,
  );

  return {
    schemaVersion: 1,
    exportedAt: exportedAt.toISOString(),
    buyer,
    operationRuns,
  };
}

export async function deleteBuyerPrivacyGraph(actor: Actor, buyerId: string) {
  return db.transaction(async (transaction) => {
    const deleted = await transaction
      .delete(buyers)
      .where(privacyBuyerAccessWhere(actor, buyerId))
      .returning({ id: buyers.id });
    if (deleted.length === 0) return false;

    await transaction
      .delete(operationRuns)
      .where(
        and(
          eq(operationRuns.buyerId, buyerId),
          eq(operationRuns.workspaceId, actor.workspaceId),
        ),
      );
    return deleted.length > 0;
  });
}
