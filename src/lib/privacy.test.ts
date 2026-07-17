import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createBuyerPrivacyExport } from "./privacy";

describe("privacy export", () => {
  test("exports the complete graph without internal authorization identifiers", () => {
    const timestamp = new Date("2026-01-02T03:04:05.000Z");
    const exported = createBuyerPrivacyExport(
      {
        buyer: {
          id: "10000000-0000-4000-8000-000000000001",
          workspaceId: "10000000-0000-4000-8000-000000000002",
          ownerUserId: "10000000-0000-4000-8000-000000000003",
          email: "demo@example.invalid",
          status: "lead",
          intent: "buy",
          firstName: "Demo",
          lastName: "Buyer",
          marriageStatus: false,
          spouseName: null,
          placeOfWork: "Example Holdings",
          jobTitle: "Fictional role",
          assets: null,
          strategy: null,
          researchProgress: null,
          socialInfo: null,
          enrichmentStatus: "idle",
          enrichmentDraft: null,
          enrichmentAppliedAt: null,
          createdAt: timestamp,
          updatedAt: timestamp,
          properties: [],
          familyMembers: [],
          socialPosts: [],
          threads: [
            {
              id: "10000000-0000-4000-8000-000000000004",
              buyerId: "10000000-0000-4000-8000-000000000001",
              title: "Synthetic dossier",
              type: "chat",
              createdAt: timestamp,
              updatedAt: timestamp,
              messages: [],
            },
          ],
          timelineEvents: [],
        },
        operationRuns: [
          {
            id: "10000000-0000-4000-8000-000000000005",
            idempotencyKey: "test-operation",
            operation: "synthetic-test",
            actorId: "internal-actor",
            workspaceId: "internal-workspace",
            buyerId: "10000000-0000-4000-8000-000000000001",
            status: "succeeded",
            budgetPeriodStartedAt: null,
            reservedUnits: 0,
            actualUnits: 0,
            result: { fixture: true },
            errorCode: null,
            leaseExpiresAt: timestamp,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        ],
      },
      timestamp,
    );

    assert.equal(exported.exportedAt, timestamp.toISOString());
    assert.deepEqual(exported.buyer.threads[0]?.messages, []);
    assert.deepEqual(exported.operationRuns[0]?.result, { fixture: true });
    assert.equal("workspaceId" in exported.buyer, false);
    assert.equal("ownerUserId" in exported.buyer, false);
    assert.equal("actorId" in (exported.operationRuns[0] ?? {}), false);
    assert.equal("workspaceId" in (exported.operationRuns[0] ?? {}), false);
  });
});
