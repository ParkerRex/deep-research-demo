import { isAuthorizedSyntheticTestRequest } from "@/config/env";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers, messages, threads } from "@/db/schema";
import {
  type Actor,
  AuthenticationRequiredError,
  InsufficientRoleError,
  requireActor,
} from "@/lib/security/auth";
import { createSyntheticIdentity } from "@/lib/synthetic-data";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAuthorizedSyntheticTestRequest(req)) {
    return new Response("Not found", { status: 404 });
  }

  let actor: Actor;
  try {
    actor = await requireActor("admin");
  } catch (error) {
    if (
      error instanceof AuthenticationRequiredError ||
      error instanceof InsufficientRoleError
    ) {
      return new Response("Not found", { status: 404 });
    }
    throw error;
  }
  await ensureDbSchema();

  const { email, firstName, lastName } =
    createSyntheticIdentity("enrichment-e2e");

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
      workspaceId: actor.workspaceId,
      ownerUserId: actor.userId,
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
      "## Synthetic Test Report\n\nThis deterministic fixture does not describe a real person.",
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
    content: "Ready to review synthetic profile updates.",
  });

  return Response.json({ ok: true, email, firstName, lastName, id: buyer.id });
}
