import { desc } from "drizzle-orm";
import type { Actor } from "@/lib/security/auth";
import {
  buyerAccessWhere,
  requireBuyerAccess,
  requireThreadAccess,
  threadAccessWhere,
} from "@/lib/security/authorization";
import { db } from "./index";
import { buyers, messages, threads, timelineEvents } from "./schema";

// --- Buyers CRUD ---

export async function getBuyer(actor: Actor, id: string) {
  return await db.query.buyers.findFirst({
    where: buyerAccessWhere(actor, id),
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
}

export async function getAllBuyers(actor: Actor) {
  return await db.query.buyers.findMany({
    where: buyerAccessWhere(actor),
    orderBy: [desc(buyers.createdAt)],
    with: {
      threads: {
        with: {
          messages: {
            orderBy: (messages, { asc }) => [asc(messages.createdAt)],
          },
        },
      },
      socialPosts: true,
      familyMembers: true,
      properties: true,
      timelineEvents: {
        orderBy: (events, { desc }) => [desc(events.createdAt)],
      },
    },
  });
}

type CreateBuyerData = Omit<
  typeof buyers.$inferInsert,
  "id" | "workspaceId" | "ownerUserId"
>;

export async function createBuyer(actor: Actor, data: CreateBuyerData) {
  const [newBuyer] = await db
    .insert(buyers)
    .values({
      ...data,
      workspaceId: actor.workspaceId,
      ownerUserId: actor.userId,
    })
    .returning();
  return newBuyer;
}

export async function updateBuyer(
  actor: Actor,
  id: string,
  data: Partial<CreateBuyerData>,
) {
  await requireBuyerAccess({ actor, buyerId: id, permission: "mutate" });
  const [updatedBuyer] = await db
    .update(buyers)
    .set({ ...data, updatedAt: new Date() })
    .where(buyerAccessWhere(actor, id))
    .returning();
  return updatedBuyer;
}

export async function deleteBuyer(actor: Actor, id: string) {
  await requireBuyerAccess({ actor, buyerId: id, permission: "mutate" });
  await db.delete(buyers).where(buyerAccessWhere(actor, id));
}

// --- Threads & Messages ---

export async function createThread(
  actor: Actor,
  data: typeof threads.$inferInsert,
) {
  await requireBuyerAccess({
    actor,
    buyerId: data.buyerId,
    permission: "mutate",
  });
  const [thread] = await db.insert(threads).values(data).returning();
  return thread;
}

export async function addMessage(
  actor: Actor,
  data: typeof messages.$inferInsert,
) {
  await requireThreadAccess({
    actor,
    threadId: data.threadId,
    permission: "mutate",
  });
  const [message] = await db.insert(messages).values(data).returning();
  return message;
}

export async function getThreadWithMessages(actor: Actor, threadId: string) {
  return await db.query.threads.findFirst({
    where: threadAccessWhere(actor, threadId),
    with: {
      messages: {
        orderBy: (messages, { asc }) => [asc(messages.createdAt)],
      },
    },
  });
}

// --- Timeline ---

export async function addTimelineEvent(
  actor: Actor,
  data: typeof timelineEvents.$inferInsert,
) {
  await requireBuyerAccess({
    actor,
    buyerId: data.buyerId,
    permission: "mutate",
  });
  const [event] = await db.insert(timelineEvents).values(data).returning();
  return event;
}
