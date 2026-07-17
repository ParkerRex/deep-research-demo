import assert from "node:assert/strict";
import test from "node:test";
import type { Actor } from "./auth";
import { canAccessBuyerOwner } from "./authorization-policy";

const agent: Actor = {
  userId: "agent-a",
  workspaceId: "workspace-a",
  sessionId: "session-a",
  role: "agent",
};

test("agents can access only buyers they own in their workspace", () => {
  assert.equal(canAccessBuyerOwner(agent, "workspace-a", "agent-a"), true);
  assert.equal(canAccessBuyerOwner(agent, "workspace-a", "agent-b"), false);
  assert.equal(canAccessBuyerOwner(agent, "workspace-b", "agent-a"), false);
  assert.equal(canAccessBuyerOwner(agent, null, null), false);
});

test("admins can access all buyers in their workspace only", () => {
  const admin: Actor = { ...agent, role: "admin" };
  assert.equal(canAccessBuyerOwner(admin, "workspace-a", "agent-b"), true);
  assert.equal(canAccessBuyerOwner(admin, "workspace-b", "agent-b"), false);
});
