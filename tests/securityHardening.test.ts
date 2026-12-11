import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { signAccessToken, verifyAccessToken } from "../src/core/jwt.js";
import {
  parseEmail,
  parseLoginPassword,
  parseRegistrationPassword,
  verifyPassword,
} from "../src/core/credentials.js";
import { isMetricsRequestAuthorized } from "../src/core/metrics.js";
import { sanitizeRequestId } from "../src/middleware/requestId.js";

const SECRET = "test-secret-with-at-least-32-characters-123";
const originalSecret = process.env.JWT_SECRET;
const originalPrevious = process.env.JWT_SECRET_PREVIOUS;

beforeEach(() => {
  process.env.JWT_SECRET = SECRET;
  delete process.env.JWT_SECRET_PREVIOUS;
});
afterEach(() => {
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
  if (originalPrevious === undefined) delete process.env.JWT_SECRET_PREVIOUS;
  else process.env.JWT_SECRET_PREVIOUS = originalPrevious;
});

test("issued tokens use HS256 and carry an expiration", () => {
  const token = signAccessToken({ sub: "user-1" });
  const decoded = jwt.decode(token, { complete: true });
  assert.equal(decoded?.header.alg, "HS256");
  assert.equal(typeof (decoded?.payload as jwt.JwtPayload).exp, "number");
  assert.equal(verifyAccessToken(token).sub, "user-1");
});

test("tokens signed with a different HMAC algorithm are rejected", () => {
  const token = jwt.sign({ sub: "user-1" }, SECRET, { algorithm: "HS384", expiresIn: 3600 });
  assert.throws(() => verifyAccessToken(token));
});

test("unsigned (alg=none) tokens are rejected", () => {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: "user-1", exp: 9999999999 })}.`;
  assert.throws(() => verifyAccessToken(token));
});

test("tokens without expiration are rejected even with a valid signature", () => {
  const token = jwt.sign({ sub: "user-1" }, SECRET, { algorithm: "HS256" });
  assert.throws(() => verifyAccessToken(token), /without expiration/);
});

test("expired tokens are rejected", () => {
  const token = jwt.sign({ sub: "user-1" }, SECRET, { algorithm: "HS256", expiresIn: -60 });
  assert.throws(() => verifyAccessToken(token));
});

test("parseEmail normalizes and bounds input", () => {
  assert.equal(parseEmail("  User@Example.COM "), "user@example.com");
  assert.equal(parseEmail("not-an-email"), null);
  assert.equal(parseEmail(""), null);
  assert.equal(parseEmail(42), null);
  assert.equal(parseEmail(null), null);
  assert.equal(parseEmail(`${"a".repeat(250)}@example.com`), null);
});

test("registration passwords are bounded to bcrypt's 72-byte limit", () => {
  assert.equal(parseRegistrationPassword("short"), null);
  assert.equal(parseRegistrationPassword("a".repeat(72)), "a".repeat(72));
  assert.equal(parseRegistrationPassword("a".repeat(73)), null);
  // Multibyte characters count by bytes, not characters: 37 x 2 bytes > 72.
  assert.equal(parseRegistrationPassword("á".repeat(36)), "á".repeat(36));
  assert.equal(parseRegistrationPassword("á".repeat(37)), null);
  assert.equal(parseRegistrationPassword(12345678), null);
});

test("login passwords stay compatible with pre-cap accounts but are bounded", () => {
  assert.equal(parseLoginPassword("a".repeat(100)), "a".repeat(100));
  assert.equal(parseLoginPassword("a".repeat(257)), null);
  assert.equal(parseLoginPassword(""), null);
  assert.equal(parseLoginPassword(undefined), null);
});

test("verifyPassword matches real hashes and never matches a missing account", async () => {
  const hash = await bcrypt.hash("correct horse battery", 4);
  assert.equal(await verifyPassword("correct horse battery", hash), true);
  assert.equal(await verifyPassword("wrong password", hash), false);
  // Missing account: comparison still runs against the dummy hash.
  assert.equal(await verifyPassword("correct horse battery", null), false);
  assert.equal(await verifyPassword("correct horse battery", undefined), false);
});

test("metrics authorization fails closed in production", () => {
  const prod = { NODE_ENV: "production", METRICS_TOKEN: "s3cret-token" };
  assert.equal(isMetricsRequestAuthorized(prod, "s3cret-token"), true);
  assert.equal(isMetricsRequestAuthorized(prod, "wrong"), false);
  assert.equal(isMetricsRequestAuthorized(prod, undefined), false);
  // Regression: unset token + absent header used to compare equal (open).
  assert.equal(isMetricsRequestAuthorized({ NODE_ENV: "production" }, undefined), false);
  assert.equal(isMetricsRequestAuthorized({ NODE_ENV: "production", METRICS_TOKEN: "  " }, undefined), false);
  assert.equal(isMetricsRequestAuthorized({ NODE_ENV: "production" }, "anything"), false);
});

test("metrics stay open outside production for local development", () => {
  assert.equal(isMetricsRequestAuthorized({ NODE_ENV: "development" }, undefined), true);
  assert.equal(isMetricsRequestAuthorized({}, undefined), true);
});

test("request IDs accept a conservative charset and replace anything else", () => {
  assert.equal(sanitizeRequestId("req-123_ABC.def"), "req-123_ABC.def");
  for (const bad of ["", "has space", "line\nbreak", "carriage\rreturn", "a".repeat(129), "<script>"]) {
    const sanitized = sanitizeRequestId(bad);
    assert.notEqual(sanitized, bad);
    assert.match(sanitized, /^[0-9a-f-]{36}$/);
  }
  assert.match(sanitizeRequestId(undefined), /^[0-9a-f-]{36}$/);
});
