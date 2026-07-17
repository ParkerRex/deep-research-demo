"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { canSeedSyntheticDemo } from "@/config/env";
import { db } from "@/db";
import { buyers, messages, threads, timelineEvents } from "@/db/schema";
import { requireActor } from "@/lib/security/auth";
import { ResourceNotFoundError } from "@/lib/security/authorization";
import { syntheticDemoBuyer, syntheticDemoDossier } from "@/lib/synthetic-data";

export async function seedDemoData() {
  if (!canSeedSyntheticDemo()) {
    throw new ResourceNotFoundError();
  }

  const actor = await requireActor("admin");
  const email = `demo-${actor.workspaceId}@example.invalid`;
  const existingBuyer = await db.query.buyers.findFirst({
    columns: { id: true },
    where: and(
      eq(buyers.workspaceId, actor.workspaceId),
      eq(buyers.email, email),
    ),
  });
  if (existingBuyer) {
    return { success: true, leadId: existingBuyer.id };
  }

  const leadId = await db.transaction(async (transaction) => {
    const [buyer] = await transaction
      .insert(buyers)
      .values({
        ...syntheticDemoBuyer,
        email,
        workspaceId: actor.workspaceId,
        ownerUserId: actor.userId,
        status: "qualified",
        intent: "buy",
      })
      .onConflictDoNothing({ target: [buyers.workspaceId, buyers.email] })
      .returning({ id: buyers.id });

    if (!buyer) {
      const [conflictingBuyer] = await transaction
        .select({ id: buyers.id })
        .from(buyers)
        .where(
          and(
            eq(buyers.workspaceId, actor.workspaceId),
            eq(buyers.email, email),
          ),
        )
        .limit(1);
      if (conflictingBuyer) return conflictingBuyer.id;
      throw new ResourceNotFoundError();
    }

    const [thread] = await transaction
      .insert(threads)
      .values({
        buyerId: buyer.id,
        title: "Synthetic Demo Dossier",
        type: "chat",
      })
      .returning({ id: threads.id });

    await transaction.insert(messages).values([
      {
        threadId: thread.id,
        role: "model",
        content: syntheticDemoDossier,
      },
      {
        threadId: thread.id,
        role: "user",
        content: "What range does this fictional fixture demonstrate?",
      },
      {
        threadId: thread.id,
        role: "model",
        content:
          "The synthetic fixture demonstrates a high-value sample range. It is not a claim about a real person or property.",
      },
    ]);

    await transaction.insert(timelineEvents).values([
      {
        buyerId: buyer.id,
        type: "inquiry",
        description: "Synthetic inquiry for 100 Example Avenue",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48),
      },
      {
        buyerId: buyer.id,
        type: "email",
        description: "Synthetic demo email event",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
      },
      {
        buyerId: buyer.id,
        type: "cma",
        description: "Synthetic comparative analysis generated",
        createdAt: new Date(),
      },
    ]);

    return buyer.id;
  });

  revalidatePath("/dashboard");
  return { success: true, leadId };
}
