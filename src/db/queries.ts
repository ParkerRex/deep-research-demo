import { desc, eq } from "drizzle-orm";
import { db } from "./index";
import {
  buyerProperties,
  buyers,
  familyMembers,
  messages,
  socialPosts,
  threads,
  timelineEvents,
} from "./schema";

// --- Buyers CRUD ---

export async function getBuyer(id: string) {
  return await db.query.buyers.findFirst({
    where: eq(buyers.id, id),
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

export async function getAllBuyers() {
  return await db.query.buyers.findMany({
    orderBy: [desc(buyers.createdAt)],
  });
}

export async function createBuyer(data: typeof buyers.$inferInsert) {
  const [newBuyer] = await db.insert(buyers).values(data).returning();
  return newBuyer;
}

export async function updateBuyer(
  id: string,
  data: Partial<typeof buyers.$inferInsert>,
) {
  const [updatedBuyer] = await db
    .update(buyers)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(buyers.id, id))
    .returning();
  return updatedBuyer;
}

export async function deleteBuyer(id: string) {
  await db.delete(buyers).where(eq(buyers.id, id));
}

// --- Threads & Messages ---

export async function createThread(data: typeof threads.$inferInsert) {
  const [thread] = await db.insert(threads).values(data).returning();
  return thread;
}

export async function addMessage(data: typeof messages.$inferInsert) {
  const [message] = await db.insert(messages).values(data).returning();
  return message;
}

export async function getThreadWithMessages(threadId: string) {
  return await db.query.threads.findFirst({
    where: eq(threads.id, threadId),
    with: {
      messages: {
        orderBy: (messages, { asc }) => [asc(messages.createdAt)],
      },
    },
  });
}

// --- Timeline ---

export async function addTimelineEvent(
  data: typeof timelineEvents.$inferInsert,
) {
  const [event] = await db.insert(timelineEvents).values(data).returning();
  return event;
}
