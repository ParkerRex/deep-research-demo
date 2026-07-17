"use server";

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers, messages, threads } from "@/db/schema";
import { getGeminiRequestAuthHeaders } from "@/lib/gcpAuth";
import { requireActor } from "@/lib/security/auth";
import { requireBuyerAccess } from "@/lib/security/authorization";
import {
  assertBoundedJson,
  assertBoundedText,
  beginOperation,
  completeOperation,
  createOperationKey,
  failOperation,
  type OperationHandle,
  operationTimeBucket,
  operationTimeoutSignal,
  publicOperationError,
  recordOperationFailure,
} from "@/lib/security/operations";

type InteractionOutput = { text?: string };
type InteractionResponse = {
  id: string;
  status?: string;
  outputs?: InteractionOutput[];
};

async function appendResearchLogLine(args: {
  leadId: string;
  line: string;
  maxLines?: number;
}) {
  const maxLines = args.maxLines ?? 80;

  const latest = await db.query.buyers.findFirst({
    where: eq(buyers.id, args.leadId),
    columns: { researchProgress: true },
  });

  const current = latest?.researchProgress;
  if (!current) return;

  const logs = [...(current.logs ?? [])];
  if (logs[logs.length - 1] !== args.line) logs.push(args.line);

  const trimmed = logs.length > maxLines ? logs.slice(-maxLines) : logs;

  await db
    .update(buyers)
    .set({
      researchProgress: { ...current, logs: trimmed },
      updatedAt: new Date(),
    })
    .where(eq(buyers.id, args.leadId));
}

async function persistDeepResearchSnapshot(args: {
  threadId: string;
  interaction: InteractionResponse;
  label: string;
}) {
  const compact = assertBoundedJson(args.interaction, 131_072);
  const hash = createHash("sha256").update(compact).digest("hex").slice(0, 12);

  const content = `Deep Research snapshot (${args.label})
interactionId: ${args.interaction.id}
status: ${args.interaction.status ?? "unknown"}
hash: ${hash}`;

  const existing = await db.query.messages.findFirst({
    where: and(
      eq(messages.threadId, args.threadId),
      eq(messages.content, content),
    ),
  });
  if (existing) return;

  await db.insert(messages).values({
    threadId: args.threadId,
    role: "system",
    content,
  });
}

async function persistLatestDeepResearchOutputText(args: {
  threadId: string;
  interaction: InteractionResponse;
}) {
  const outputs = args.interaction.outputs ?? [];
  const latestText =
    outputs.length > 0 ? outputs[outputs.length - 1]?.text : undefined;
  if (typeof latestText !== "string" || !latestText.trim()) return;

  const existing = await db.query.messages.findFirst({
    where: and(
      eq(messages.threadId, args.threadId),
      eq(messages.content, latestText),
    ),
  });
  if (existing) return;

  await db.insert(messages).values({
    threadId: args.threadId,
    role: "model",
    content: latestText,
  });
}

async function getDeepResearchInteraction(id: string) {
  assertBoundedText(id, 256);
  if (!/^[A-Za-z0-9._-]+$/.test(id)) {
    throw publicOperationError();
  }
  const auth = await getGeminiRequestAuthHeaders();

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(id)}`,
      {
        headers: { ...auth.headers },
        signal: operationTimeoutSignal(),
      },
    );

    if (!res.ok) {
      console.error("[deep-research] refresh failed", { status: res.status });
      throw publicOperationError();
    }

    const response = (await res.json()) as InteractionResponse;
    assertBoundedJson(response, 131_072);
    assertBoundedText(response.id, 256);
    for (const output of response.outputs ?? []) {
      if (output.text) assertBoundedText(output.text, 65_536);
    }
    return response;
  } catch {
    throw publicOperationError();
  }
}

function extractInteractionId(text: string) {
  const match = text.match(/interaction:\s*([A-Za-z0-9._-]+)/);
  return match?.[1] ?? null;
}

export async function refreshDeepResearch(leadId: string) {
  let operation: OperationHandle | undefined;
  let authorizedBuyerId: string | undefined;
  try {
    assertBoundedText(leadId, 64);
    const actor = await requireActor();
    const buyer = await requireBuyerAccess({
      actor,
      buyerId: leadId,
      permission: "run_ai",
    });
    authorizedBuyerId = buyer.id;
    await ensureDbSchema();

    const thread = await db.query.threads.findFirst({
      where: and(
        eq(threads.buyerId, buyer.id),
        eq(threads.title, "Deep Research Dossier"),
      ),
    });
    if (!thread) return { ok: false, status: "missing_thread" as const };

    const systemMsgs = await db.query.messages.findMany({
      where: eq(messages.threadId, thread.id),
      orderBy: (m, { desc }) => [desc(m.createdAt)],
      limit: 80,
    });

    const interactionId =
      systemMsgs
        .map((m) => m.content)
        .map((c) => extractInteractionId(c))
        .find(Boolean) ?? null;

    if (!interactionId)
      return { ok: false, status: "missing_interaction_id" as const };

    operation = await beginOperation({
      actor,
      operation: "deep-research-refresh",
      buyerId: buyer.id,
      idempotencyKey: createOperationKey([
        "deep-research-refresh",
        actor.workspaceId,
        buyer.id,
        interactionId,
        operationTimeBucket(30),
      ]),
      reserveUnits: 2,
    });
    if (operation.replayed) {
      const result = operation.result;
      if (
        result &&
        typeof result === "object" &&
        "status" in result &&
        typeof result.status === "string"
      ) {
        return { ok: true, status: result.status };
      }
      return { ok: true, status: "unchanged" as const };
    }

    const interaction = await getDeepResearchInteraction(interactionId);

    console.info("[deep-research] refresh completed", {
      status: interaction.status ?? "unknown",
      outputsCount: interaction.outputs?.length ?? 0,
    });

    await appendResearchLogLine({
      leadId: buyer.id,
      line: `Deep Research refresh: ${interaction.status ?? "unknown"} (${
        interaction.outputs?.length ?? 0
      } outputs)`,
    });

    await persistDeepResearchSnapshot({
      threadId: thread.id,
      interaction,
      label: "refresh",
    });
    await persistLatestDeepResearchOutputText({
      threadId: thread.id,
      interaction,
    });

    const outputs = interaction.outputs ?? [];
    const finalText =
      outputs.length > 0 ? outputs[outputs.length - 1]?.text : undefined;

    if (interaction.status === "completed" && typeof finalText === "string") {
      // Avoid duplicating the final report.
      const existingFinal = await db.query.messages.findFirst({
        where: and(
          eq(messages.threadId, thread.id),
          eq(messages.content, finalText),
        ),
      });

      if (!existingFinal) {
        await db.insert(messages).values({
          threadId: thread.id,
          role: "model",
          content: finalText,
        });
      }

      const latest = await db.query.buyers.findFirst({
        where: eq(buyers.id, buyer.id),
        columns: { researchProgress: true },
      });
      const current = latest?.researchProgress;

      if (current) {
        await db
          .update(buyers)
          .set({
            researchProgress: {
              ...current,
              gemini: "complete",
              logs: [...(current.logs ?? []), "Deep Research complete"].slice(
                -80,
              ),
            },
            updatedAt: new Date(),
          })
          .where(eq(buyers.id, buyer.id));
      }

      // Ensure there's an enrichment thread ready for the post-dossier step.
      const existingEnrichmentThread = await db.query.threads.findFirst({
        where: and(
          eq(threads.buyerId, buyer.id),
          eq(threads.title, "Profile Enrichment"),
        ),
      });
      const enrichmentThread = existingEnrichmentThread
        ? existingEnrichmentThread
        : await (async () => {
            const [created] = await (async () => {
              try {
                return await db
                  .insert(threads)
                  .values({
                    buyerId: buyer.id,
                    title: "Profile Enrichment",
                    type: "enrichment",
                  })
                  .returning();
              } catch {
                // Back-compat: some DBs may not have the enum value yet.
                return await db
                  .insert(threads)
                  .values({
                    buyerId: buyer.id,
                    title: "Profile Enrichment",
                    type: "chat",
                  })
                  .returning();
              }
            })();
            return created;
          })();

      await db.insert(messages).values({
        threadId: enrichmentThread.id,
        role: "system",
        content:
          "Dossier complete. Ready to enrich the lead record with structured updates.",
      });

      revalidatePath("/dashboard");
      const result = { status: "completed" as const };
      await completeOperation(operation, result);
      return { ok: true, ...result };
    }

    const result = { status: interaction.status ?? "unknown" };
    await completeOperation(operation, result);
    return { ok: true, ...result };
  } catch (error) {
    if (operation && !operation.replayed) {
      await failOperation(operation, error);
    }
    if (authorizedBuyerId) {
      await appendResearchLogLine({
        leadId: authorizedBuyerId,
        line: "Deep Research refresh failed",
      }).catch(() => undefined);
    }
    recordOperationFailure("deep-research-refresh", error);
    revalidatePath("/dashboard");
    return {
      ok: false,
      status: "error" as const,
      message: "Operation unavailable. Please try again later.",
    };
  }
}
