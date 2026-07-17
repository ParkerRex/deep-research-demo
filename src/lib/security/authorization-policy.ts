import type { Actor } from "./auth";

export function canAccessBuyerOwner(
  actor: Actor,
  workspaceId: string | null,
  ownerUserId: string | null,
) {
  return (
    workspaceId === actor.workspaceId &&
    (actor.role === "admin" || ownerUserId === actor.userId)
  );
}
