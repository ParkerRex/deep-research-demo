import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createSyntheticIdentity,
  isReservedEmail,
  syntheticDemoBuyer,
  syntheticDemoDossier,
} from "./synthetic-data";

describe("synthetic data", () => {
  test("accepts only reserved example domains", () => {
    assert.equal(isReservedEmail("demo@example.com"), true);
    assert.equal(isReservedEmail("demo@example.org"), true);
    assert.equal(isReservedEmail("demo@example.net"), true);
    assert.equal(isReservedEmail("demo@example.invalid"), true);
    assert.equal(isReservedEmail("person@not-example.test"), false);
    assert.equal(isReservedEmail("not-an-email"), false);
  });

  test("generates visibly synthetic identities", () => {
    const identity = createSyntheticIdentity("Enrichment E2E");
    assert.match(identity.email, /^enrichment-e2e-[\w-]+@example\.invalid$/);
    assert.equal(identity.firstName, "Demo");
    assert.equal(identity.lastName.startsWith("Buyer "), true);
  });

  test("demo fixtures identify themselves as fictional", () => {
    assert.equal(isReservedEmail(syntheticDemoBuyer.email), true);
    assert.equal(
      syntheticDemoBuyer.strategy.compliment.includes("fictional"),
      true,
    );
    assert.equal(syntheticDemoDossier.includes("entirely fictional"), true);
    assert.equal(
      syntheticDemoDossier.includes("No external research provider"),
      true,
    );
  });
});
