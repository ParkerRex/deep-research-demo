import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "./passwords";

test("hashPassword creates a verifiable salted scrypt hash", async () => {
  const password = "correct horse battery staple";
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword("wrong password", firstHash), false);
});

test("verifyPassword rejects malformed hashes", async () => {
  assert.equal(await verifyPassword("any password", "not-a-hash"), false);
  assert.equal(
    await verifyPassword("any password", "scrypt$1$8$1$salt$key"),
    false,
  );
});

test("hashPassword rejects passwords outside the supported range", async () => {
  await assert.rejects(() => hashPassword("too short"));
  await assert.rejects(() => hashPassword("x".repeat(1025)));
});
