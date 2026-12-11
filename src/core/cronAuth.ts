import { createHash, createPublicKey, timingSafeEqual, verify } from "node:crypto";

/**
 * Authentication for the scheduled acquisition cron boundary (T009).
 *
 * Two callers are accepted by POST /api/acquisition-automation/cron:
 * 1. GitHub Actions schedule runs, authenticated with a GitHub OIDC JWT
 *    pinned to this repository, owner, main branch and schedule event.
 * 2. A shared secret header, for schedulers that cannot mint OIDC tokens.
 *
 * Both paths fail closed: unset configuration, malformed tokens, unknown
 * signing keys and oversized inputs are all rejected.
 */

const GITHUB_OIDC_ISSUER = "https://token.actions.githubusercontent.com";
const GITHUB_OIDC_AUDIENCE = "filtra-acquisition";
const EXPECTED_REPOSITORY = "LU9DI/tax-platform-br";
const EXPECTED_REPOSITORY_OWNER = "LU9DI";
const EXPECTED_REF = "refs/heads/main";
const EXPECTED_EVENT = "schedule";

// GitHub OIDC JWTs are routinely longer than 500 characters once the
// standard claims are present; bounding the header below that silently
// truncated real tokens and broke this path. 8 KiB stays well under
// common proxy header limits while rejecting abuse.
const MAX_AUTHORIZATION_HEADER_LENGTH = 8192;
const MAX_KID_LENGTH = 128;
const MAX_JWKS_BYTES = 64 * 1024;
const MAX_JWKS_KEYS = 32;
const JWKS_CACHE_SECONDS = 3600;
const CLOCK_SKEW_SECONDS = 60;
const MAX_TOKEN_LIFETIME_SECONDS = 2 * 3600;

const MAX_CRON_SECRET_LENGTH = 512;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Constant-time comparison of the shared cron secret. Fails closed when
 * the secret is not configured or the provided value is missing/oversized.
 */
export function isCronSecretAuthorized(
  provided: unknown,
  configured: string | undefined = process.env.ACQUISITION_CRON_SECRET,
): boolean {
  const expected = typeof configured === "string" ? configured.trim() : "";
  if (!expected || expected.length > MAX_CRON_SECRET_LENGTH) return false;
  if (typeof provided !== "string") return false;
  const candidate = provided.trim();
  if (!candidate || candidate.length > MAX_CRON_SECRET_LENGTH) return false;
  return timingSafeEqual(sha256(candidate), sha256(expected));
}

function b64urlJson(value: string): any {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
}

export type GithubOidcAuthorizerDeps = {
  fetchImpl?: typeof fetch;
  nowSeconds?: () => number;
};

export function createGithubOidcAuthorizer(deps: GithubOidcAuthorizerDeps = {}) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const nowSeconds = deps.nowSeconds ?? (() => Math.floor(Date.now() / 1000));
  let jwksCache: { expiresAt: number; keys: Record<string, any> } | null = null;

  async function loadJwks(now: number): Promise<Record<string, any> | null> {
    if (jwksCache && jwksCache.expiresAt >= now) return jwksCache.keys;
    try {
      const response = await fetchImpl(GITHUB_OIDC_ISSUER + "/.well-known/jwks", {
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      const reader = response.body?.getReader();
      if (!reader) return null;
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_JWKS_BYTES) { await reader.cancel().catch(() => undefined); return null; }
        chunks.push(value);
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      const data: any = JSON.parse(raw);
      if (!Array.isArray(data?.keys) || data.keys.length > MAX_JWKS_KEYS) return null;
      const keys: Record<string, any> = {};
      for (const key of data.keys) {
        if (key && typeof key.kid === "string" && key.kty === "RSA") keys[key.kid] = key;
      }
      jwksCache = { expiresAt: now + JWKS_CACHE_SECONDS, keys };
      return keys;
    } catch {
      return null;
    }
  }

  return async function githubOidcAuthorized(
    authorizationHeader: unknown,
  ): Promise<boolean> {
    if (typeof authorizationHeader !== "string") return false;
    if (authorizationHeader.length > MAX_AUTHORIZATION_HEADER_LENGTH) return false;
    if (!authorizationHeader.startsWith("Bearer ")) return false;
    const token = authorizationHeader.slice(7).trim();
    const parts = token.split(".");
    if (parts.length !== 3) return false;

    let head: any, payload: any;
    try {
      head = b64urlJson(parts[0]);
      payload = b64urlJson(parts[1]);
    } catch {
      return false;
    }

    if (head?.alg !== "RS256") return false;
    if (typeof head?.kid !== "string" || !head.kid || head.kid.length > MAX_KID_LENGTH) {
      return false;
    }
    if (payload?.iss !== GITHUB_OIDC_ISSUER) return false;

    const now = nowSeconds();
    if (typeof payload.exp !== "number" || payload.exp <= now) return false;
    if (typeof payload.iat !== "number" || payload.iat > now + CLOCK_SKEW_SECONDS) {
      return false;
    }
    if (payload.exp - payload.iat > MAX_TOKEN_LIFETIME_SECONDS) return false;
    if (
      payload.nbf !== undefined &&
      (typeof payload.nbf !== "number" || payload.nbf > now + CLOCK_SKEW_SECONDS)
    ) {
      return false;
    }

    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audiences.includes(GITHUB_OIDC_AUDIENCE)) return false;
    if (
      payload.repository !== EXPECTED_REPOSITORY ||
      payload.repository_owner !== EXPECTED_REPOSITORY_OWNER ||
      payload.ref !== EXPECTED_REF ||
      payload.event_name !== EXPECTED_EVENT
    ) {
      return false;
    }

    const keys = await loadJwks(now);
    const jwk = keys?.[head.kid];
    if (!jwk) return false;
    try {
      const key = createPublicKey({ key: jwk, format: "jwk" });
      const signed = Buffer.from(parts[0] + "." + parts[1]);
      const signature = Buffer.from(parts[2], "base64url");
      return verify("RSA-SHA256", signed, key, signature);
    } catch {
      return false;
    }
  };
}

export const githubOidcAuthorized = createGithubOidcAuthorizer();
