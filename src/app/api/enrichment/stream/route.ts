import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers, messages, threads } from "@/db/schema";
import { ENRICHMENT_MODEL, enrichmentProposalSchema } from "@/lib/enrichment";
import { geminiGenerateContent } from "@/lib/gemini";

export const runtime = "nodejs";

function sseEvent(args: { event: string; data: unknown }) {
  return `event: ${args.event}\ndata: ${JSON.stringify(args.data)}\n\n`;
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) return null;
  return value as UnknownRecord;
}

function isNonNull<T>(value: T): value is NonNullable<T> {
  return value !== null && value !== undefined;
}

function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

async function ensureEnrichmentThread(args: { leadId: string }) {
  const existing = await db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, args.leadId),
      or(
        eq(threads.type, "enrichment"),
        eq(threads.title, "Profile Enrichment"),
      ),
    ),
  });
  if (existing) return existing;

  const [created] = await (async () => {
    try {
      return await db
        .insert(threads)
        .values({
          buyerId: args.leadId,
          title: "Profile Enrichment",
          type: "enrichment",
        })
        .returning();
    } catch {
      // Back-compat: some DBs may not have the enum value yet.
      return await db
        .insert(threads)
        .values({
          buyerId: args.leadId,
          title: "Profile Enrichment",
          type: "chat",
        })
        .returning();
    }
  })();

  return created;
}

async function getLatestDossierText(args: { leadId: string }) {
  const thread = await db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, args.leadId),
      eq(threads.title, "Deep Research Dossier"),
    ),
  });
  if (!thread) return null;

  const report = await db.query.messages.findFirst({
    where: and(eq(messages.threadId, thread.id), eq(messages.role, "model")),
    orderBy: (m, { desc }) => [desc(m.createdAt)],
  });

  return report?.content ?? null;
}

function safeJsonStringify(value: unknown) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export async function GET(req: Request) {
  await ensureDbSchema();
  const url = new URL(req.url);
  const leadId = url.searchParams.get("leadId");
  if (!leadId) {
    return new Response("Missing leadId", { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start: async (controller) => {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(sseEvent({ event, data })));
      };

      try {
        const buyer = await db.query.buyers.findFirst({
          where: eq(buyers.id, leadId),
        });
        if (!buyer) {
          send("error", { message: "Buyer not found" });
          controller.close();
          return;
        }

        // Guard: if already applied, do nothing.
        if (buyer.enrichmentStatus === "applied") {
          send("done", { status: "applied" });
          controller.close();
          return;
        }

        // Guard: if draft exists awaiting confirmation, just return it.
        if (
          buyer.enrichmentStatus === "needs_confirmation" &&
          buyer.enrichmentDraft
        ) {
          send("final_proposal", buyer.enrichmentDraft);
          controller.close();
          return;
        }

        const dossierText = await getLatestDossierText({ leadId });
        if (!dossierText) {
          send("error", {
            message:
              "No dossier found yet. Wait for Deep Research to complete.",
          });
          // Persist error state so the UI can react to DB-backed status.
          await db
            .update(buyers)
            .set({ enrichmentStatus: "error", updatedAt: new Date() })
            .where(eq(buyers.id, leadId));

          const enrichmentThread = await ensureEnrichmentThread({ leadId });
          await db.insert(messages).values({
            threadId: enrichmentThread.id,
            role: "system",
            content:
              "Enrichment could not start because the dossier has not been saved yet.",
          });
          controller.close();
          return;
        }

        await db
          .update(buyers)
          .set({ enrichmentStatus: "running", updatedAt: new Date() })
          .where(eq(buyers.id, leadId));

        const enrichmentThread = await ensureEnrichmentThread({ leadId });
        await db.insert(messages).values({
          threadId: enrichmentThread.id,
          role: "system",
          content: "Starting profile enrichment from the dossier…",
        });

        send("progress", { line: "Starting profile enrichment…" });

        send("progress", { line: "Analyzing dossier and extracting fields…" });
        await db.insert(messages).values({
          threadId: enrichmentThread.id,
          role: "system",
          content: "Analyzing dossier and extracting fields…",
        });

        const prompt = `You are Aura's data enrichment agent.

Goal: read the Deep Research dossier and propose a strict, structured enrichment of the lead record.

Rules:
- Prefer accuracy over completeness.
- If the dossier does not support a field, omit it (do not guess).
- Use evidenceCites based on any [cite: N] markers present in the dossier.
- proposedChanges should be a concise diff list. oldValue/newValue must be JSON-stringified scalars/objects.

Input dossier (markdown):\n\n${dossierText}`;

        // Use the same service-account OAuth flow as Deep Research (no API keys).
        const result = await geminiGenerateContent({
          model: ENRICHMENT_MODEL,
          contents: prompt,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: enrichmentProposalSchema,
          },
          abortSignal: req.signal,
        });

        const jsonText = result.text || "{}";
        send("delta", { text: jsonText });

        const parsed: unknown = JSON.parse(jsonText);

        const parsedRec = asRecord(parsed) ?? {};
        const extracted = asRecord(parsedRec.extracted) ?? {};
        const proposedChangesRaw = asArray(parsedRec.proposedChanges) ?? [];
        const proposedChanges = proposedChangesRaw.map((c) => {
          const r = asRecord(c) ?? {};
          return {
            path: typeof r.path === "string" ? (r.path as string) : "",
            oldValue:
              typeof r.oldValue === "string"
                ? (r.oldValue as string)
                : safeJsonStringify(r.oldValue),
            newValue:
              typeof r.newValue === "string"
                ? (r.newValue as string)
                : safeJsonStringify(r.newValue),
            confidence:
              typeof r.confidence === "number" ? (r.confidence as number) : 0.5,
            evidenceCites: (asArray(r.evidenceCites) ?? [])
              .map((n) => (typeof n === "number" ? n : Number(n)))
              .filter((n) => Number.isFinite(n)),
          };
        });

        const citationsRaw = asArray(parsedRec.citations) ?? [];
        const citationMap =
          citationsRaw.length > 0
            ? Object.fromEntries(
                citationsRaw
                  .map((c) => asRecord(c))
                  .filter(isNonNull)
                  .filter((c) => typeof c.citeNumber === "number")
                  .map((c) => [
                    String(c.citeNumber),
                    {
                      title: typeof c.title === "string" ? c.title : undefined,
                      url: typeof c.url === "string" ? c.url : undefined,
                      snippet:
                        typeof c.snippet === "string" ? c.snippet : undefined,
                    },
                  ]),
              )
            : undefined;

        const draftId = `${leadId}-${Date.now()}`;
        const draft = {
          draftId,
          createdAt: new Date().toISOString(),
          status: "needs_confirmation" as const,
          proposedChanges,
          extractedFields: extracted,
          citationMap,
          model: ENRICHMENT_MODEL,
        };

        await db
          .update(buyers)
          .set({
            enrichmentStatus: "needs_confirmation",
            enrichmentDraft: draft,
            updatedAt: new Date(),
          })
          .where(eq(buyers.id, leadId));

        await db.insert(messages).values({
          threadId: enrichmentThread.id,
          role: "model",
          content:
            "I extracted structured updates from the dossier. Review the proposed changes and click Apply to update the lead record.",
        });

        send("final_proposal", draft);
        send("done", { status: "needs_confirmation" });
        controller.close();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        controller.enqueue(
          encoder.encode(sseEvent({ event: "error", data: { message } })),
        );
        try {
          await db
            .update(buyers)
            .set({ enrichmentStatus: "error", updatedAt: new Date() })
            .where(eq(buyers.id, leadId));
        } catch {
          // ignore
        }
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
