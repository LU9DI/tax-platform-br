import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNewPassword } from "../src/core/credentials.js";
import { parseProfileUpdate } from "../src/core/profile.js";

test("new password enforces 10+ chars and the 72-byte bcrypt cap", () => {
  assert.equal(parseNewPassword("short"), null);
  assert.equal(parseNewPassword("123456789"), null);
  assert.equal(parseNewPassword("1234567890"), "1234567890");
  assert.equal(parseNewPassword("x".repeat(72)), "x".repeat(72));
  assert.equal(parseNewPassword("x".repeat(73)), null);
  // 40 two-byte characters = 80 bytes: over the cap despite few chars.
  assert.equal(parseNewPassword("á".repeat(40)), null);
  assert.equal(parseNewPassword(1234567890), null);
  assert.equal(parseNewPassword(undefined), null);
});

test("profile update keeps defaults for omitted fields", () => {
  assert.deepEqual(parseProfileUpdate({}), {
    displayName: null,
    timezone: "America/Sao_Paulo",
    locale: "pt-BR",
    email: null,
  });
});

test("profile update accepts valid typed fields and normalizes email", () => {
  assert.deepEqual(
    parseProfileUpdate({
      displayName: "  Lucas  ",
      timezone: "America/Sao_Paulo",
      locale: "pt-BR",
      email: "  Lucas@Example.COM ",
    }),
    {
      displayName: "Lucas",
      timezone: "America/Sao_Paulo",
      locale: "pt-BR",
      email: "lucas@example.com",
    },
  );
});

test("profile update rejects mistyped or invalid fields instead of storing them", () => {
  assert.equal(parseProfileUpdate({ displayName: { x: 1 } }), null);
  assert.equal(parseProfileUpdate({ displayName: 42 }), null);
  assert.equal(parseProfileUpdate({ timezone: "Not/AZone" }), null);
  assert.equal(parseProfileUpdate({ timezone: 123 }), null);
  assert.equal(parseProfileUpdate({ locale: "pt_BR!" }), null);
  assert.equal(parseProfileUpdate({ locale: "x".repeat(21) }), null);
  assert.equal(parseProfileUpdate({ email: "not-an-email" }), null);
  assert.equal(parseProfileUpdate({ email: `${"a".repeat(250)}@example.com` }), null);
  assert.equal(parseProfileUpdate(null), null);
  assert.equal(parseProfileUpdate([]), null);
});
