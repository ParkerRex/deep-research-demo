"use server";

import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import {
  buyerProperties,
  buyers,
  familyMembers,
  messages,
  threads,
  timelineEvents,
} from "@/db/schema";

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) return null;
  return value as UnknownRecord;
}

function asString(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function asBoolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined;
}

function asIntent(value: unknown) {
  return value === "buy" || value === "sell" || value === "invest"
    ? value
    : undefined;
}

function asBuyingPower(value: unknown) {
  return value === "High" || value === "Medium" || value === "Low"
    ? value
    : undefined;
}

function asStringArray(value: unknown) {
  return Array.isArray(value) && value.every((v) => typeof v === "string")
    ? (value as string[])
    : undefined;
}

function asKids(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((k) => {
      const kid = asRecord(k);
      if (!kid) return null;
      return {
        name: asString(kid.name),
        age: typeof kid.age === "number" ? (kid.age as number) : undefined,
        notes: asString(kid.notes),
      };
    })
    .filter(Boolean) as Array<{ name?: string; age?: number; notes?: string }>;
}

function asProperties(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((p) => {
      const prop = asRecord(p);
      if (!prop) return null;
      const address = asString(prop.address);
      if (!address) return null;
      return {
        address,
        estimatedValue: asString(prop.estimatedValue),
        type: asString(prop.type),
      };
    })
    .filter(Boolean) as Array<{
    address: string;
    estimatedValue?: string;
    type?: string;
  }>;
}

function parsePathTokens(path: string): Array<string | number> {
  const tokens: Array<string | number> = [];
  let i = 0;
  while (i < path.length) {
    const ch = path[i];
    if (ch === ".") {
      i += 1;
      continue;
    }
    if (ch === "[") {
      const closeIdx = path.indexOf("]", i);
      if (closeIdx === -1) break;
      const raw = path.slice(i + 1, closeIdx).trim();
      const n = Number(raw);
      if (Number.isFinite(n)) tokens.push(n);
      i = closeIdx + 1;
      continue;
    }
    let j = i;
    while (j < path.length && path[j] !== "." && path[j] !== "[") j += 1;
    const key = path.slice(i, j);
    if (key) tokens.push(key);
    i = j;
  }
  return tokens;
}

function setAtPath(
  root: Record<string, unknown>,
  path: string,
  value: unknown,
) {
  const tokens = parsePathTokens(path);
  if (tokens.length === 0) return;

  let cur: unknown = root;
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    const isLast = i === tokens.length - 1;
    const next = tokens[i + 1];

    if (typeof t === "string") {
      const obj = asRecord(cur);
      if (!obj) return;
      if (isLast) {
        obj[t] = value;
        return;
      }
      if (!(t in obj)) {
        obj[t] = typeof next === "number" ? [] : {};
      }
      cur = obj[t];
      continue;
    }

    // number index
    if (!Array.isArray(cur)) return;
    const idx = t;
    if (isLast) {
      cur[idx] = value;
      return;
    }
    if (cur[idx] === undefined) {
      cur[idx] = typeof next === "number" ? [] : {};
    }
    cur = cur[idx];
  }
}

function parseValueString(raw: string) {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

async function ensureEnrichmentThread(leadId: string) {
  const existing = await db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, leadId),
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
}

export async function applyEnrichmentDraft(leadId: string, draftId: string) {
  await ensureDbSchema();
  const buyer = await db.query.buyers.findFirst({
    where: eq(buyers.id, leadId),
  });
  if (!buyer) return { ok: false, status: "missing_buyer" as const };

  const draft = buyer.enrichmentDraft;
  if (!draft || draft.draftId !== draftId) {
    return { ok: false, status: "missing_draft" as const };
  }

  const extracted = asRecord(draft.extractedFields) ?? {};

  const nextFirstName = asString(extracted.firstName);
  const nextLastName = asString(extracted.lastName);
  const nextIntent = asIntent(extracted.intent);
  const nextMarriageStatus = asBoolean(extracted.marriageStatus);
  const nextSpouseName = asString(extracted.spouseName);
  const nextPlaceOfWork = asString(extracted.placeOfWork);
  const nextJobTitle = asString(extracted.jobTitle);

  const extractedAssets = asRecord(extracted.assets) ?? {};
  const nextAssets = {
    estimatedNetWorth:
      asString(extractedAssets.estimatedNetWorth) ??
      buyer.assets?.estimatedNetWorth ??
      "Unknown",
    buyingPower:
      asBuyingPower(extractedAssets.buyingPower) ??
      buyer.assets?.buyingPower ??
      "Medium",
    vehicles:
      asStringArray(extractedAssets.vehicles) ?? buyer.assets?.vehicles ?? [],
  };

  const extractedStrategy = asRecord(extracted.strategy) ?? {};
  const nextStrategy = {
    compliment:
      asString(extractedStrategy.compliment) ??
      buyer.strategy?.compliment ??
      "",
    commonGround:
      asString(extractedStrategy.commonGround) ??
      buyer.strategy?.commonGround ??
      "",
    suggestedApproach:
      asString(extractedStrategy.suggestedApproach) ??
      buyer.strategy?.suggestedApproach ??
      "",
  };

  const extractedSocial = asRecord(extracted.socialInfo) ?? {};
  const nextSocialInfo = {
    handle: asString(extractedSocial.handle) ?? buyer.socialInfo?.handle,
    recentLocation:
      asString(extractedSocial.recentLocation) ??
      buyer.socialInfo?.recentLocation,
  };

  const hasKids = Array.isArray(extracted.kids);
  const hasProps = Array.isArray(extracted.currentProperties);
  const kids = hasKids ? asKids(extracted.kids) : null;
  const props = hasProps ? asProperties(extracted.currentProperties) : null;

  await db
    .update(buyers)
    .set({
      firstName: nextFirstName ?? buyer.firstName,
      lastName: nextLastName ?? buyer.lastName,
      intent: nextIntent ?? buyer.intent,
      marriageStatus: nextMarriageStatus ?? buyer.marriageStatus ?? false,
      spouseName: nextSpouseName ?? buyer.spouseName,
      placeOfWork: nextPlaceOfWork ?? buyer.placeOfWork ?? "",
      jobTitle: nextJobTitle ?? buyer.jobTitle,
      assets: nextAssets,
      strategy: nextStrategy,
      socialInfo: nextSocialInfo,
      enrichmentStatus: "applied",
      enrichmentDraft: { ...draft, status: "applied" },
      enrichmentAppliedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(buyers.id, leadId));

  // Replace related tables only if they were explicitly extracted.
  if (props) {
    await db.delete(buyerProperties).where(eq(buyerProperties.buyerId, leadId));
    if (props.length > 0) {
      await db.insert(buyerProperties).values(
        props.map((p) => ({
          buyerId: leadId,
          address: p.address,
          estimatedValue: p.estimatedValue,
          type: p.type,
        })),
      );
    }
  }

  if (kids) {
    await db.delete(familyMembers).where(eq(familyMembers.buyerId, leadId));
    if (kids.length > 0) {
      await db.insert(familyMembers).values(
        kids.map((k) => ({
          buyerId: leadId,
          relation: "child",
          name: k.name,
          age: typeof k.age === "number" ? Math.floor(k.age) : undefined,
          notes: k.notes,
        })),
      );
    }
  }

  // Social posts are not extracted right now (we keep them from Deep Research if already present).

  await db.insert(timelineEvents).values({
    buyerId: leadId,
    type: "research",
    description: "Profile enriched from dossier",
  });

  const thread = await ensureEnrichmentThread(leadId);
  await db.insert(messages).values({
    threadId: thread.id,
    role: "system",
    content: "Applied enrichment changes to the lead record.",
  });

  revalidatePath("/dashboard");
  return { ok: true, status: "applied" as const };
}

export async function applyEnrichmentDraftSelection(
  leadId: string,
  draftId: string,
  selected: Array<{ path: string; value: string }>,
) {
  await ensureDbSchema();
  const buyer = await db.query.buyers.findFirst({
    where: eq(buyers.id, leadId),
  });
  if (!buyer) return { ok: false, status: "missing_buyer" as const };

  const draft = buyer.enrichmentDraft;
  if (!draft || draft.draftId !== draftId) {
    return { ok: false, status: "missing_draft" as const };
  }

  const extractedSelected: Record<string, unknown> = {};
  for (const item of selected) {
    if (!item?.path) continue;
    setAtPath(extractedSelected, item.path, parseValueString(item.value));
  }

  const extracted = asRecord(extractedSelected) ?? {};

  const nextFirstName = asString(extracted.firstName);
  const nextLastName = asString(extracted.lastName);
  const nextIntent = asIntent(extracted.intent);
  const nextMarriageStatus = asBoolean(extracted.marriageStatus);
  const nextSpouseName = asString(extracted.spouseName);
  const nextPlaceOfWork = asString(extracted.placeOfWork);
  const nextJobTitle = asString(extracted.jobTitle);

  const extractedAssets = asRecord(extracted.assets) ?? {};
  const nextAssets = {
    estimatedNetWorth:
      asString(extractedAssets.estimatedNetWorth) ??
      buyer.assets?.estimatedNetWorth ??
      "Unknown",
    buyingPower:
      asBuyingPower(extractedAssets.buyingPower) ??
      buyer.assets?.buyingPower ??
      "Medium",
    vehicles:
      asStringArray(extractedAssets.vehicles) ?? buyer.assets?.vehicles ?? [],
  };

  const extractedStrategy = asRecord(extracted.strategy) ?? {};
  const nextStrategy = {
    compliment:
      asString(extractedStrategy.compliment) ??
      buyer.strategy?.compliment ??
      "",
    commonGround:
      asString(extractedStrategy.commonGround) ??
      buyer.strategy?.commonGround ??
      "",
    suggestedApproach:
      asString(extractedStrategy.suggestedApproach) ??
      buyer.strategy?.suggestedApproach ??
      "",
  };

  const extractedSocial = asRecord(extracted.socialInfo) ?? {};
  const nextSocialInfo = {
    handle: asString(extractedSocial.handle) ?? buyer.socialInfo?.handle,
    recentLocation:
      asString(extractedSocial.recentLocation) ??
      buyer.socialInfo?.recentLocation,
  };

  const hasKids = Array.isArray(extracted.kids);
  const hasProps = Array.isArray(extracted.currentProperties);
  const kids = hasKids ? asKids(extracted.kids) : null;
  const props = hasProps ? asProperties(extracted.currentProperties) : null;

  await db
    .update(buyers)
    .set({
      firstName: nextFirstName ?? buyer.firstName,
      lastName: nextLastName ?? buyer.lastName,
      intent: nextIntent ?? buyer.intent,
      marriageStatus: nextMarriageStatus ?? buyer.marriageStatus ?? false,
      spouseName: nextSpouseName ?? buyer.spouseName,
      placeOfWork: nextPlaceOfWork ?? buyer.placeOfWork ?? "",
      jobTitle: nextJobTitle ?? buyer.jobTitle,
      assets: nextAssets,
      strategy: nextStrategy,
      socialInfo: nextSocialInfo,
      updatedAt: new Date(),
    })
    .where(eq(buyers.id, leadId));

  if (props) {
    await db.delete(buyerProperties).where(eq(buyerProperties.buyerId, leadId));
    if (props.length > 0) {
      await db.insert(buyerProperties).values(
        props.map((p) => ({
          buyerId: leadId,
          address: p.address,
          estimatedValue: p.estimatedValue,
          type: p.type,
        })),
      );
    }
  }

  if (kids) {
    await db.delete(familyMembers).where(eq(familyMembers.buyerId, leadId));
    if (kids.length > 0) {
      await db.insert(familyMembers).values(
        kids.map((k) => ({
          buyerId: leadId,
          relation: "child",
          name: k.name,
          age: typeof k.age === "number" ? Math.floor(k.age) : undefined,
          notes: k.notes,
        })),
      );
    }
  }

  await db.insert(timelineEvents).values({
    buyerId: leadId,
    type: "research",
    description: `Applied ${selected.length} enrichment update${selected.length === 1 ? "" : "s"}`,
  });

  const thread = await ensureEnrichmentThread(leadId);
  await db.insert(messages).values({
    threadId: thread.id,
    role: "system",
    content: `Applied ${selected.length} suggested profile update${selected.length === 1 ? "" : "s"}.`,
  });

  revalidatePath("/dashboard");
  return { ok: true, status: "applied_selection" as const };
}

export async function discardEnrichmentDraft(leadId: string, draftId: string) {
  await ensureDbSchema();
  const buyer = await db.query.buyers.findFirst({
    where: eq(buyers.id, leadId),
  });
  if (!buyer) return { ok: false, status: "missing_buyer" as const };

  const draft = buyer.enrichmentDraft;
  if (!draft || draft.draftId !== draftId) {
    return { ok: false, status: "missing_draft" as const };
  }

  await db
    .update(buyers)
    .set({
      enrichmentStatus: "idle",
      enrichmentDraft: null,
      updatedAt: new Date(),
    })
    .where(eq(buyers.id, leadId));

  const thread = await ensureEnrichmentThread(leadId);
  await db.insert(messages).values({
    threadId: thread.id,
    role: "system",
    content: "Discarded the proposed enrichment changes.",
  });

  revalidatePath("/dashboard");
  return { ok: true, status: "discarded" as const };
}
