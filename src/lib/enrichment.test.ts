import { describe, expect, test } from "bun:test";
import { shouldBackfillBuyerName } from "./deepResearchReport";
import {
  type EnrichmentProposedChange,
  parseWritableEnrichmentPath,
  sanitizeEnrichmentCitation,
  sanitizeEnrichmentProposedChanges,
  validateAndSelectEnrichmentChanges,
} from "./enrichment";

function proposal(path: string, value: unknown): EnrichmentProposedChange {
  return {
    path,
    oldValue: JSON.stringify(null),
    newValue: JSON.stringify(value),
    confidence: 0.8,
    evidenceCites: [],
  };
}

describe("parseWritableEnrichmentPath", () => {
  test("accepts explicit scalar and bounded collection paths", () => {
    expect(parseWritableEnrichmentPath("firstName")).toEqual(["firstName"]);
    expect(parseWritableEnrichmentPath("assets.vehicles[19]")).toEqual([
      "assets",
      "vehicles",
      19,
    ]);
  });

  test("rejects magic keys, unsupported paths, and unsafe indices", () => {
    for (const path of [
      "__proto__.polluted",
      "strategy.constructor.prototype.polluted",
      "kids[-1].age",
      "kids[0].age",
      "currentProperties[0].address",
      "kids[20].age",
      "kids[4294967294].age",
      "kids[1e1].age",
      "status",
    ]) {
      expect(parseWritableEnrichmentPath(path)).toBeNull();
    }
  });
});

describe("validateAndSelectEnrichmentChanges", () => {
  test("uses only the exact stored proposal value", () => {
    const result = validateAndSelectEnrichmentChanges({
      proposedChanges: [proposal("firstName", "Verified Name")],
      selectedPaths: ["firstName"],
      confirmedIdentityPaths: ["firstName"],
    });

    expect(result.extracted).toEqual({ firstName: "Verified Name" });
    expect(result.requiresIdentityConfirmation).toBeTrue();
  });

  test("rejects off-draft, duplicate, oversized, and non-finite values", () => {
    expect(() =>
      validateAndSelectEnrichmentChanges({
        proposedChanges: [proposal("firstName", "Alex")],
        selectedPaths: ["lastName"],
        confirmedIdentityPaths: ["lastName"],
      }),
    ).toThrow();
    expect(() =>
      validateAndSelectEnrichmentChanges({
        proposedChanges: [proposal("firstName", "Alex")],
        selectedPaths: ["firstName", "firstName"],
        confirmedIdentityPaths: ["firstName"],
      }),
    ).toThrow();
    expect(() =>
      validateAndSelectEnrichmentChanges({
        proposedChanges: [proposal("assets.vehicles", Array(21).fill("car"))],
        selectedPaths: ["assets.vehicles"],
        confirmedIdentityPaths: [],
      }),
    ).toThrow();
    expect(() =>
      validateAndSelectEnrichmentChanges({
        proposedChanges: [
          {
            ...proposal("assets.vehicles[0]", "car"),
            newValue: "1e309",
          },
        ],
        selectedPaths: ["assets.vehicles[0]"],
        confirmedIdentityPaths: [],
      }),
    ).toThrow();
  });

  test("requires a separate confirmation for identity and qualification paths", () => {
    expect(() =>
      validateAndSelectEnrichmentChanges({
        proposedChanges: [proposal("firstName", "Alex")],
        selectedPaths: ["firstName"],
        confirmedIdentityPaths: [],
      }),
    ).toThrow();
  });
});

describe("sanitizeEnrichmentCitation", () => {
  test("keeps bounded http and https citations visibly unverified", () => {
    expect(
      sanitizeEnrichmentCitation({
        citeNumber: 1,
        title: "Public record",
        url: "https://example.com/source",
      }),
    ).toEqual({
      citeNumber: 1,
      title: "Public record",
      url: "https://example.com/source",
      snippet: undefined,
      verified: false,
    });
  });

  test("rejects unsafe schemes and credential-bearing URLs", () => {
    expect(
      sanitizeEnrichmentCitation({ citeNumber: 1, url: "javascript:alert(1)" }),
    ).toBeNull();
    expect(
      sanitizeEnrichmentCitation({
        citeNumber: 1,
        url: "https://u:p@example.com",
      }),
    ).toBeNull();
  });
});

describe("sanitizeEnrichmentProposedChanges", () => {
  test("accepts a bounded allowlisted proposal", () => {
    expect(
      sanitizeEnrichmentProposedChanges([
        {
          ...proposal("strategy.compliment", "Good follow-through"),
          evidenceCites: [1],
        },
      ]),
    ).toHaveLength(1);
  });

  test("rejects duplicate paths, non-finite confidence, and unsafe values", () => {
    const valid = proposal("firstName", "Alex");
    expect(() => sanitizeEnrichmentProposedChanges([valid, valid])).toThrow();
    expect(() =>
      sanitizeEnrichmentProposedChanges([
        { ...valid, confidence: Number.POSITIVE_INFINITY },
      ]),
    ).toThrow();
    expect(() =>
      sanitizeEnrichmentProposedChanges([
        { ...proposal("assets.vehicles", ["safe"]), newValue: "1e309" },
      ]),
    ).toThrow();
  });
});

describe("model-driven identity persistence", () => {
  test("never auto-applies a researched name", () => {
    expect(
      shouldBackfillBuyerName({
        currentFirstName: "Researching...",
        currentLastName: "",
      }),
    ).toBeFalse();
  });
});
