import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers, messages, threads } from "@/db/schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  await ensureDbSchema();

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email =
    typeof body.email === "string" && body.email.trim()
      ? body.email.trim()
      : `enrich-${Date.now()}@example.com`;
  const firstName =
    typeof body.firstName === "string" && body.firstName.trim()
      ? body.firstName.trim()
      : `E2E${Date.now()}`;
  const lastName =
    typeof body.lastName === "string" && body.lastName.trim()
      ? body.lastName.trim()
      : "Enrichment";

  const enrichmentDraft = {
    draftId: `draft-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: "needs_confirmation" as const,
    proposedChanges: [
      {
        path: "firstName",
        oldValue: JSON.stringify(firstName),
        newValue: JSON.stringify("Alex"),
        confidence: 0.92,
        evidenceCites: [] as number[],
      },
      {
        path: "assets.estimatedNetWorth",
        oldValue: JSON.stringify("$1M"),
        newValue: JSON.stringify("$2M"),
        confidence: 0.71,
        evidenceCites: [] as number[],
      },
      {
        path: "strategy.compliment",
        oldValue: JSON.stringify("Solid buyer."),
        newValue: JSON.stringify("NEW compliment (should NOT apply)"),
        confidence: 0.6,
        evidenceCites: [] as number[],
      },
    ],
    extractedFields: {},
    citationMap: {},
    model: "test",
  };

  const [buyer] = await db
    .insert(buyers)
    .values({
      email,
      status: "qualified",
      intent: "buy",
      firstName,
      lastName,
      assets: {
        estimatedNetWorth: "$1M",
        buyingPower: "Medium",
        vehicles: [],
      },
      strategy: {
        compliment: "Solid buyer.",
        commonGround: "Architecture",
        suggestedApproach: "Keep it simple.",
      },
      researchProgress: {
        osint: "complete",
        gemini: "complete",
        logs: [],
      },
      enrichmentStatus: "needs_confirmation",
      enrichmentDraft,
    })
    .returning({ id: buyers.id });

  const [researchThread] = await db
    .insert(threads)
    .values({
      buyerId: buyer.id,
      title: "Deep Research Dossier",
      type: "chat",
    })
    .returning({ id: threads.id });

  await db.insert(messages).values({
    threadId: researchThread.id,
    role: "model",
    content:
      "## Deep Research Report (test)\n\nThis is a deterministic test dossier.",
  });

  const [enrichmentThread] = await db
    .insert(threads)
    .values({
      buyerId: buyer.id,
      title: "Profile Enrichment",
      type: "enrichment",
    })
    .returning({ id: threads.id });

  await db.insert(messages).values({
    threadId: enrichmentThread.id,
    role: "system",
    content: "Ready to review suggested profile updates.",
  });

  return Response.json({ ok: true, email, firstName, lastName, id: buyer.id });
}
