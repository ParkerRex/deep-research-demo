"use server";

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers, messages, threads } from "@/db/schema";
import {
  getBackfillFromDeepResearchReport,
  shouldBackfillBuyerName,
} from "@/lib/deepResearchReport";
import { getGeminiRequestAuthHeaders } from "@/lib/gcpAuth";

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
  const compact = JSON.stringify(args.interaction);
  const hash = createHash("sha256").update(compact).digest("hex").slice(0, 12);

  const content = `Deep Research snapshot (${args.label})
interactionId: ${args.interaction.id}
status: ${args.interaction.status ?? "unknown"}
hash: ${hash}

${JSON.stringify(args.interaction, null, 2)}`;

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
  const auth = await getGeminiRequestAuthHeaders();
  if (auth.kind !== "oauth") {
    throw new Error(
      "Deep Research requires GOOGLE_SERVICE_ACCOUNT_JSON(_BASE64). API keys are not supported for the Interactions API.",
    );
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(id)}`,
    { headers: { ...auth.headers } },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Deep Research get failed (${res.status}): ${body}`);
  }

  return (await res.json()) as InteractionResponse;
}

function extractInteractionId(text: string) {
  const match = text.match(/interaction:\s*([A-Za-z0-9._-]+)/);
  return match?.[1] ?? null;
}

export async function refreshDeepResearch(leadId: string) {
  await ensureDbSchema();
  const buyer = await db.query.buyers.findFirst({
    where: eq(buyers.id, leadId),
  });
  if (!buyer) return { ok: false, status: "missing_buyer" as const };

  const thread = await db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, leadId),
      eq(threads.title, "Deep Research Dossier"),
    ),
  });
  if (!thread) return { ok: false, status: "missing_thread" as const };

  const systemMsgs = await db.query.messages.findMany({
    where: eq(messages.threadId, thread.id),
    orderBy: (m, { desc }) => [desc(m.createdAt)],
  });

  const interactionId =
    systemMsgs
      .map((m) => m.content)
      .map((c) => extractInteractionId(c))
      .find(Boolean) ?? null;

  if (!interactionId)
    return { ok: false, status: "missing_interaction_id" as const };

  let interaction: InteractionResponse;
  try {
    interaction = await getDeepResearchInteraction(interactionId);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    await appendResearchLogLine({
      leadId,
      line: `Deep Research refresh failed: ${message}`,
    });

    revalidatePath("/dashboard");
    return { ok: false, status: "error" as const, message };
  }

  console.log("[deep-research] refreshDeepResearch payload", {
    leadId,
    interactionId: interaction.id,
    status: interaction.status ?? "unknown",
    outputsCount: interaction.outputs?.length ?? 0,
    latestTextLength:
      (interaction.outputs?.[interaction.outputs.length - 1]?.text?.length ??
        0) ||
      0,
  });

  await appendResearchLogLine({
    leadId,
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
      where: eq(buyers.id, leadId),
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
        .where(eq(buyers.id, leadId));
    }

    // Ensure there's an enrichment thread ready for the post-dossier step.
    const existingEnrichmentThread = await db.query.threads.findFirst({
      where: and(
        eq(threads.buyerId, leadId),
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
                  buyerId: leadId,
                  title: "Profile Enrichment",
                  type: "enrichment",
                })
                .returning();
            } catch {
              // Back-compat: some DBs may not have the enum value yet.
              return await db
                .insert(threads)
                .values({
                  buyerId: leadId,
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

    if (
      shouldBackfillBuyerName({
        currentFirstName: buyer.firstName,
        currentLastName: buyer.lastName,
      })
    ) {
      const backfill = getBackfillFromDeepResearchReport({
        email: buyer.email,
        reportText: finalText,
      });

      await db
        .update(buyers)
        .set({
          firstName: backfill.firstName,
          lastName: backfill.lastName,
          status:
            backfill.verdictYes === true && buyer.status === "lead"
              ? "qualified"
              : buyer.status,
          updatedAt: new Date(),
        })
        .where(eq(buyers.id, leadId));
    }

    revalidatePath("/dashboard");
    return { ok: true, status: "completed" as const };
  }

  return { ok: true, status: interaction.status ?? "unknown" };
}
