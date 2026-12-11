import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import {
  createGithubOidcAuthorizer,
  isCronSecretAuthorized,
} from "../src/core/cronAuth.js";

const NOW = 1_800_000_000;

test("cron secret fails closed when not configured", () => {
  assert.equal(isCronSecretAuthorized("anything", undefined), false);
  assert.equal(isCronSecretAuthorized("anything", ""), false);
  assert.equal(isCronSecretAuthorized("", ""), false);
  assert.equal(isCronSecretAuthorized(undefined, "configured-secret"), false);
});

test("cron secret accepts only the exact configured value", () => {
  assert.equal(isCronSecretAuthorized("configured-secret", "configured-secret"), true);
  assert.equal(isCronSecretAuthorized("configured-secre", "configured-secret"), false);
  assert.equal(isCronSecretAuthorized("configured-secret-x", "configured-secret"), false);
  assert.equal(isCronSecretAuthorized("CONFIGURED-SECRET", "configured-secret"), false);
});

test("cron secret rejects oversized inputs on either side", () => {
  const long = "x".repeat(513);
  assert.equal(isCronSecretAuthorized(long, long), false);
  assert.equal(isCronSecretAuthorized("x".repeat(512), "x".repeat(512)), true);
});

// --- GitHub OIDC -----------------------------------------------------------

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key-1", alg: "RS256", use: "sig" };

function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function mintToken(overrides: Record<string, unknown> = {}, header: Record<string, unknown> = {}): string {
  const head = b64url({ alg: "RS256", kid: "test-key-1", typ: "JWT", ...header });
  const payload = b64url({
    iss: "https://token.actions.githubusercontent.com",
    aud: "filtra-acquisition",
    repository: "LU9DI/tax-platform-br",
    repository_owner: "LU9DI",
    ref: "refs/heads/main",
    event_name: "schedule",
    iat: NOW - 60,
    nbf: NOW - 60,
    exp: NOW + 600,
    // Real GitHub tokens carry many claims; this also pushes the token
    // well past the old 500-character header truncation.
    workflow_ref: "LU9DI/tax-platform-br/.github/workflows/acquisition-cron.yml@refs/heads/main",
    job_workflow_ref: "LU9DI/tax-platform-br/.github/workflows/acquisition-cron.yml@refs/heads/main",
    runner_environment: "github-hosted",
    ...overrides,
  });
  const signature = sign("RSA-SHA256", Buffer.from(`${head}.${payload}`), privateKey);
  return `${head}.${payload}.${signature.toString("base64url")}`;
}

function authorizer(jwksBody: unknown = { keys: [jwk] }, ok = true) {
  return createGithubOidcAuthorizer({
    nowSeconds: () => NOW,
    fetchImpl: (async () =>
      new Response(typeof jwksBody === "string" ? jwksBody : JSON.stringify(jwksBody), {
        status: ok ? 200 : 503,
      })) as typeof fetch,
  });
}

test("valid GitHub OIDC schedule token longer than 500 chars is accepted", async () => {
  const token = mintToken();
  assert.ok(token.length > 500, `token should exceed old truncation, got ${token.length}`);
  assert.equal(await authorizer()(`Bearer ${token}`), true);
});

test("OIDC token with wrong repository, ref, event or audience is rejected", async () => {
  const authorize = authorizer();
  for (const overrides of [
    { repository: "LU9DI/other-repo" },
    { repository_owner: "someone-else" },
    { ref: "refs/heads/feature" },
    { event_name: "push" },
    { aud: "some-other-audience" },
    { iss: "https://example.com" },
  ]) {
    assert.equal(await authorize(`Bearer ${mintToken(overrides)}`), false, JSON.stringify(overrides));
  }
});

test("expired, future-issued and over-long-lived OIDC tokens are rejected", async () => {
  const authorize = authorizer();
  assert.equal(await authorize(`Bearer ${mintToken({ exp: NOW })}`), false);
  assert.equal(await authorize(`Bearer ${mintToken({ exp: NOW - 1 })}`), false);
  assert.equal(await authorize(`Bearer ${mintToken({ iat: NOW + 3600, exp: NOW + 4200 })}`), false);
  assert.equal(await authorize(`Bearer ${mintToken({ iat: NOW - 7200, exp: NOW + 7200 })}`), false);
  assert.equal(await authorize(`Bearer ${mintToken({ nbf: NOW + 3600 })}`), false);
});

test("non-RS256, tampered and unknown-kid OIDC tokens are rejected", async () => {
  const authorize = authorizer();
  assert.equal(await authorize(`Bearer ${mintToken({}, { alg: "HS256" })}`), false);
  assert.equal(await authorize(`Bearer ${mintToken({}, { alg: "none" })}`), false);
  assert.equal(await authorize(`Bearer ${mintToken({}, { kid: "unknown-key" })}`), false);
  const [head, , signature] = mintToken().split(".");
  const forgedPayload = b64url({ iss: "https://token.actions.githubusercontent.com" });
  assert.equal(await authorize(`Bearer ${head}.${forgedPayload}.${signature}`), false);
});

test("OIDC verification fails closed when JWKS is unavailable or oversized", async () => {
  const token = mintToken();
  assert.equal(await authorizer({ keys: [jwk] }, false)(`Bearer ${token}`), false);
  assert.equal(await authorizer("x".repeat(70 * 1024))(`Bearer ${token}`), false);
  assert.equal(await authorizer({ keys: [] })(`Bearer ${token}`), false);
});

test("malformed authorization headers are rejected", async () => {
  const authorize = authorizer();
  assert.equal(await authorize(undefined), false);
  assert.equal(await authorize(""), false);
  assert.equal(await authorize("Basic abc"), false);
  assert.equal(await authorize("Bearer not-a-jwt"), false);
  assert.equal(await authorize(`Bearer ${"a".repeat(9000)}`), false);
});
