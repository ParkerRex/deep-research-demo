import AgentDashboard from "@/components/AgentDashboard";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import type { Buyer, ClientIntent, LeadStatus, TimelineEvent } from "@/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await ensureDbSchema();
  const buyersData = await db.query.buyers.findMany({
    orderBy: (buyers, { desc }) => [desc(buyers.createdAt)],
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

  const leads: Buyer[] = buyersData.map((b) => ({
    id: b.id,
    email: b.email,
    status: b.status as LeadStatus,
    intent: b.intent as ClientIntent,
    firstName: b.firstName,
    lastName: b.lastName,
    marriageStatus: b.marriageStatus ?? false,
    spouseName: b.spouseName ?? undefined,
    placeOfWork: b.placeOfWork ?? "",
    jobTitle: b.jobTitle ?? undefined, // Ensure jobTitle is handled if null
    currentProperties: b.properties.map((p) => ({
      address: p.address,
      estimatedValue: p.estimatedValue ?? "",
      type: p.type ?? "",
    })),
    kids: b.familyMembers.map((f) => ({
      relation: f.relation as "child" | "spouse",
      age: f.age ?? undefined,
      notes: f.notes ?? undefined,
    })),
    social: {
      handle: b.socialInfo?.handle,
      recentLocation: b.socialInfo?.recentLocation,
      posts: b.socialPosts.map((p) => ({
        platform: p.platform,
        content: p.content,
        date: p.date.toISOString(), // Assuming date is Date in DB
        sentiment: p.sentiment as "positive" | "neutral" | "negative",
      })),
    },
    assets: {
      estimatedNetWorth: b.assets?.estimatedNetWorth ?? "Unknown",
      buyingPower:
        (b.assets?.buyingPower as "High" | "Medium" | "Low") ?? "Medium",
      vehicles: b.assets?.vehicles ?? [],
    },
    strategy: {
      compliment: b.strategy?.compliment ?? "",
      commonGround: b.strategy?.commonGround ?? "",
      suggestedApproach: b.strategy?.suggestedApproach ?? "",
    },
    timeline: b.timelineEvents.map((t) => ({
      id: t.id,
      type: t.type as TimelineEvent["type"],
      description: t.description,
      timestamp: t.createdAt.toISOString(),
    })),
    threads: b.threads.map((t) => ({
      id: t.id,
      title: t.title,
      type: t.type as "research" | "chat" | "cma" | "enrichment",
      messages: t.messages.map((m) => ({
        id: m.id,
        role: m.role as "user" | "model" | "system",
        text: m.content,
        timestamp: m.createdAt,
      })),
    })),
    researchProgress: {
      osint:
        (b.researchProgress?.osint as "pending" | "scanning" | "complete") ??
        "pending",
      gemini:
        (b.researchProgress?.gemini as "pending" | "analyzing" | "complete") ??
        "pending",
      logs: b.researchProgress?.logs ?? [],
    },
    enrichmentStatus:
      (b.enrichmentStatus as Buyer["enrichmentStatus"]) ?? "idle",
    enrichmentDraft:
      (b.enrichmentDraft as Buyer["enrichmentDraft"]) ?? undefined,
    enrichmentAppliedAt: b.enrichmentAppliedAt
      ? b.enrichmentAppliedAt.toISOString()
      : null,
    createdAt: b.createdAt.toISOString(),
  }));

  return <AgentDashboard leads={leads} />;
}
