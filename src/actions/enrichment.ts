"use server";

import { and, eq, or, sql } from "drizzle-orm";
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
import { validateAndSelectEnrichmentChanges } from "@/lib/enrichment";
import { requireActor } from "@/lib/security/auth";
import { requireBuyerAccess } from "@/lib/security/authorization";

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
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
  if (!Array.isArray(value)) return undefined;
  return value.every((item) => typeof item === "string")
    ? (value as string[])
    : undefined;
}

function asKids(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const kid = asRecord(item);
      if (!kid) return null;
      return {
        name: asString(kid.name),
        age: typeof kid.age === "number" ? kid.age : undefined,
        notes: asString(kid.notes),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

function asProperties(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const property = asRecord(item);
      const address = asString(property?.address);
      if (!property || !address) return null;
      return {
        address,
        estimatedValue: asString(property.estimatedValue),
        type: asString(property.type),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

async function findEnrichmentThread(leadId: string) {
  return db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, leadId),
      or(
        eq(threads.type, "enrichment"),
        eq(threads.title, "Profile Enrichment"),
      ),
    ),
  });
}

function notAvailable() {
  return { ok: false, status: "not_available" as const };
}

export async function applyEnrichmentDraftSelection(
  leadId: string,
  draftId: string,
  selectedPaths: string[],
  confirmedIdentityPaths: string[],
) {
  const actor = await requireActor("agent");
  await ensureDbSchema();
  if (
    typeof leadId !== "string" ||
    leadId.length > 128 ||
    typeof draftId !== "string" ||
    draftId.length > 128 ||
    !Array.isArray(selectedPaths) ||
    !Array.isArray(confirmedIdentityPaths)
  ) {
    return notAvailable();
  }
  const buyer = await requireBuyerAccess({
    actor,
    buyerId: leadId,
    permission: "mutate",
  });
  const draft = buyer.enrichmentDraft;
  if (
    buyer.enrichmentStatus !== "needs_confirmation" ||
    !draft ||
    draft.status !== "needs_confirmation" ||
    draft.draftId !== draftId
  ) {
    return notAvailable();
  }

  let selection: ReturnType<typeof validateAndSelectEnrichmentChanges>;
  try {
    selection = validateAndSelectEnrichmentChanges({
      proposedChanges: draft.proposedChanges,
      selectedPaths,
      confirmedIdentityPaths,
    });
  } catch {
    return notAvailable();
  }

  const extracted = selection.extracted;
  const extractedAssets = asRecord(extracted.assets) ?? {};
  const selectedVehicles = asStringArray(extractedAssets.vehicles);
  const currentVehicles = buyer.assets?.vehicles ?? [];
  const nextVehicles = selectedVehicles
    ? Array.from(
        { length: Math.max(currentVehicles.length, selectedVehicles.length) },
        (_, index) => selectedVehicles[index] ?? currentVehicles[index],
      ).filter((item): item is string => typeof item === "string")
    : currentVehicles;
  const nextAssets = {
    estimatedNetWorth:
      asString(extractedAssets.estimatedNetWorth) ??
      buyer.assets?.estimatedNetWorth ??
      "Unknown",
    buyingPower:
      asBuyingPower(extractedAssets.buyingPower) ??
      buyer.assets?.buyingPower ??
      "Medium",
    vehicles: nextVehicles,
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
  const hasProperties = Array.isArray(extracted.currentProperties);
  const kids = hasKids ? asKids(extracted.kids) : [];
  const properties = hasProperties
    ? asProperties(extracted.currentProperties)
    : [];
  const thread = await findEnrichmentThread(leadId);
  const appliedDraft = JSON.stringify({ ...draft, status: "applied" });

  const result = await db.execute<{ id: string }>(sql`
WITH applied AS (
  UPDATE ${buyers}
  SET first_name = ${asString(extracted.firstName) ?? buyer.firstName},
      last_name = ${asString(extracted.lastName) ?? buyer.lastName},
      intent = ${asIntent(extracted.intent) ?? buyer.intent},
      marriage_status = ${asBoolean(extracted.marriageStatus) ?? buyer.marriageStatus ?? false},
      spouse_name = ${asString(extracted.spouseName) ?? buyer.spouseName},
      place_of_work = ${asString(extracted.placeOfWork) ?? buyer.placeOfWork ?? ""},
      job_title = ${asString(extracted.jobTitle) ?? buyer.jobTitle},
      assets = ${JSON.stringify(nextAssets)}::jsonb,
      strategy = ${JSON.stringify(nextStrategy)}::jsonb,
      social_info = ${JSON.stringify(nextSocialInfo)}::jsonb,
      enrichment_status = 'applied',
      enrichment_draft = ${appliedDraft}::jsonb,
      enrichment_applied_at = now(),
      updated_at = now()
  WHERE id = ${leadId}::uuid
    AND workspace_id = ${actor.workspaceId}::uuid
    AND (${actor.role === "admin"} OR owner_user_id = ${actor.userId}::uuid)
    AND enrichment_status = 'needs_confirmation'
    AND enrichment_draft->>'draftId' = ${draftId}
  RETURNING id
), deleted_properties AS (
  DELETE FROM ${buyerProperties}
  WHERE buyer_id IN (SELECT id FROM applied) AND ${hasProperties}
), inserted_properties AS (
  INSERT INTO ${buyerProperties} (buyer_id, address, estimated_value, type)
  SELECT applied.id, property.address, property."estimatedValue", property.type
  FROM applied
  CROSS JOIN jsonb_to_recordset(${JSON.stringify(properties)}::jsonb)
    AS property(address text, "estimatedValue" text, type text)
  WHERE ${hasProperties}
), deleted_kids AS (
  DELETE FROM ${familyMembers}
  WHERE buyer_id IN (SELECT id FROM applied)
    AND relation = 'child'
    AND ${hasKids}
), inserted_kids AS (
  INSERT INTO ${familyMembers} (buyer_id, relation, name, age, notes)
  SELECT applied.id, 'child', kid.name, kid.age, kid.notes
  FROM applied
  CROSS JOIN jsonb_to_recordset(${JSON.stringify(kids)}::jsonb)
    AS kid(name text, age integer, notes text)
  WHERE ${hasKids}
), timeline AS (
  INSERT INTO ${timelineEvents} (buyer_id, type, description)
  SELECT id, 'research', ${`Applied ${selection.selectedPaths.length} reviewed enrichment update${selection.selectedPaths.length === 1 ? "" : "s"}`}
  FROM applied
), audit_message AS (
  INSERT INTO ${messages} (thread_id, role, content)
  SELECT ${thread?.id ?? null}::uuid, 'system', ${`Applied ${selection.selectedPaths.length} reviewed profile update${selection.selectedPaths.length === 1 ? "" : "s"}.`}
  FROM applied
  WHERE ${thread?.id ?? null}::uuid IS NOT NULL
)
SELECT id FROM applied;
`);

  if (result.rows.length !== 1) return notAvailable();
  revalidatePath("/dashboard");
  return {
    ok: true,
    status: "applied_selection" as const,
    appliedCount: selection.selectedPaths.length,
    identityConfirmed: selection.requiresIdentityConfirmation,
  };
}

export async function discardEnrichmentDraft(leadId: string, draftId: string) {
  const actor = await requireActor("agent");
  await ensureDbSchema();
  if (
    typeof leadId !== "string" ||
    leadId.length > 128 ||
    typeof draftId !== "string" ||
    draftId.length > 128
  ) {
    return notAvailable();
  }
  const buyer = await requireBuyerAccess({
    actor,
    buyerId: leadId,
    permission: "mutate",
  });
  const draft = buyer.enrichmentDraft;
  if (
    buyer.enrichmentStatus !== "needs_confirmation" ||
    !draft ||
    draft.status !== "needs_confirmation" ||
    draft.draftId !== draftId
  ) {
    return notAvailable();
  }
  const thread = await findEnrichmentThread(leadId);

  const result = await db.execute<{ id: string }>(sql`
WITH discarded AS (
  UPDATE ${buyers}
  SET enrichment_status = 'idle', enrichment_draft = NULL, updated_at = now()
  WHERE id = ${leadId}::uuid
    AND workspace_id = ${actor.workspaceId}::uuid
    AND (${actor.role === "admin"} OR owner_user_id = ${actor.userId}::uuid)
    AND enrichment_status = 'needs_confirmation'
    AND enrichment_draft->>'draftId' = ${draftId}
  RETURNING id
), audit_message AS (
  INSERT INTO ${messages} (thread_id, role, content)
  SELECT ${thread?.id ?? null}::uuid, 'system', 'Discarded the proposed enrichment changes.'
  FROM discarded
  WHERE ${thread?.id ?? null}::uuid IS NOT NULL
)
SELECT id FROM discarded;
`);

  if (result.rows.length !== 1) return notAvailable();
  revalidatePath("/dashboard");
  return { ok: true, status: "discarded" as const };
}
