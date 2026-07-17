"use server";

import { revalidatePath } from "next/cache";
import {
  createBuyerPrivacyExport,
  deleteBuyerPrivacyGraph,
  loadBuyerPrivacyGraph,
} from "@/lib/privacy";
import { requireActor } from "@/lib/security/auth";
import {
  ResourceNotFoundError,
  requireBuyerAccess,
} from "@/lib/security/authorization";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function exportBuyerData(buyerId: string) {
  const actor = await requireActor();
  if (!uuidPattern.test(buyerId)) throw new ResourceNotFoundError();
  await requireBuyerAccess({ actor, buyerId, permission: "read" });

  const graph = await loadBuyerPrivacyGraph(actor, buyerId);
  if (!graph) throw new ResourceNotFoundError();

  return {
    filename: `buyer-data-${buyerId}.json`,
    mediaType: "application/json",
    data: JSON.stringify(createBuyerPrivacyExport(graph), null, 2),
  };
}

export async function deleteBuyerData(
  buyerId: string,
  confirmationBuyerId: string,
) {
  const actor = await requireActor();
  if (confirmationBuyerId !== buyerId) {
    return { ok: false, error: "confirmation_required" as const };
  }
  if (!uuidPattern.test(buyerId)) return { ok: true };

  try {
    await requireBuyerAccess({ actor, buyerId, permission: "mutate" });
  } catch (error) {
    if (error instanceof ResourceNotFoundError) return { ok: true };
    throw error;
  }

  await deleteBuyerPrivacyGraph(actor, buyerId);
  revalidatePath("/dashboard");
  return { ok: true };
}
