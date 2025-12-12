"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { buyers, messages, threads } from "@/db/schema";
import { getGeminiRequestAuthHeaders } from "@/lib/gcpAuth";

type InteractionOutput = { text?: string };
type InteractionResponse = {
  id: string;
  status?: string;
  outputs?: InteractionOutput[];
};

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

    if (buyer.researchProgress) {
      await db
        .update(buyers)
        .set({
          researchProgress: {
            ...buyer.researchProgress,
            logs: [
              ...buyer.researchProgress.logs,
              `Deep Research refresh failed: ${message}`,
            ],
          },
          updatedAt: new Date(),
        })
        .where(eq(buyers.id, leadId));
    }

    revalidatePath("/dashboard");
    return { ok: false, status: "error" as const, message };
  }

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

    if (buyer.researchProgress) {
      await db
        .update(buyers)
        .set({
          researchProgress: {
            ...buyer.researchProgress,
            gemini: "complete",
            logs: [...buyer.researchProgress.logs, "Deep Research complete"],
          },
          updatedAt: new Date(),
        })
        .where(eq(buyers.id, leadId));
    }

    revalidatePath("/dashboard");
    return { ok: true, status: "completed" as const };
  }

  return { ok: true, status: interaction.status ?? "unknown" };
}
