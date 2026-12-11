import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { signAccessToken, verifyAccessToken } from "../src/core/jwt.js";

const SECRET = "test-secret-with-at-least-32-characters!!";
const originalSecret = process.env.JWT_SECRET;
const originalPrevious = process.env.JWT_SECRET_PREVIOUS;

before(() => {
  process.env.JWT_SECRET = SECRET;
  delete process.env.JWT_SECRET_PREVIOUS;
});
after(() => {
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
  if (originalPrevious === undefined) delete process.env.JWT_SECRET_PREVIOUS;
  else process.env.JWT_SECRET_PREVIOUS = originalPrevious;
});

test("normally issued tokens still verify", () => {
  assert.equal(verifyAccessToken(signAccessToken({ sub: "user-1" })).sub, "user-1");
});

test("oversized tokens are rejected before verification", () => {
  assert.throws(() => verifyAccessToken("x".repeat(8193)), /invalid token/);
  assert.throws(() => verifyAccessToken(""), /invalid token/);
});

test("tokens without iat are rejected even with a valid signature", () => {
  const token = jwt.sign({ sub: "user-1", exp: Math.floor(Date.now() / 1000) + 3600 }, SECRET, {
    algorithm: "HS256",
    noTimestamp: true,
  });
  assert.throws(() => verifyAccessToken(token), /issued-at/);
});

test("tokens with a lifetime beyond the issued TTL are rejected", () => {
  const token = jwt.sign({ sub: "user-1" }, SECRET, { algorithm: "HS256", expiresIn: 30 * 24 * 3600 });
  assert.throws(() => verifyAccessToken(token), /lifetime too long/);
});

test("tokens issued in the future are rejected", () => {
  const now = Math.floor(Date.now() / 1000);
  const token = jwt.sign({ sub: "user-1", iat: now + 3600, exp: now + 7200 }, SECRET, {
    algorithm: "HS256",
  });
  assert.throws(() => verifyAccessToken(token), /future/);
});

test("tokens with an oversized or empty subject are rejected", () => {
  const long = jwt.sign({ sub: "u".repeat(129) }, SECRET, { algorithm: "HS256", expiresIn: 3600 });
  assert.throws(() => verifyAccessToken(long), /subject/);
  const empty = jwt.sign({ sub: "" }, SECRET, { algorithm: "HS256", expiresIn: 3600 });
  assert.throws(() => verifyAccessToken(empty), /subject/);
});
