import jwt from "jsonwebtoken";
import crypto from "node:crypto";

export type AuthPayload = { sub: string; role?: string };

/** Only HS256 is issued or accepted; pinning prevents algorithm confusion. */
const ALGORITHM = "HS256" as const;
/** Issued lifetime; verification rejects anything materially longer. */
export const ACCESS_TOKEN_TTL_SECONDS = 604800;
const MAX_TOKEN_LENGTH = 8192;
const MAX_SUBJECT_LENGTH = 128;
const CLOCK_SKEW_SECONDS = 60;

const secrets = () =>
  [process.env.JWT_SECRET, process.env.JWT_SECRET_PREVIOUS]
    .filter((v): v is string => !!v?.trim())
    .map((v) => v.trim());

export function requireJwtSecret() {
  const s = secrets()[0];
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  return s;
}

export function signAccessToken(payload: AuthPayload) {
  return jwt.sign(payload, requireJwtSecret(), { algorithm: ALGORITHM, expiresIn: ACCESS_TOKEN_TTL_SECONDS });
}

export function verifyAccessToken(token: string) {
  requireJwtSecret();
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    throw new Error("invalid token");
  }
  let last: unknown;
  for (const s of secrets()) {
    if (s.length < 32) continue;
    try {
      const payload = jwt.verify(token, s, { algorithms: [ALGORITHM] }) as jwt.JwtPayload &
        AuthPayload;
      // jsonwebtoken only enforces expiry when `exp` exists; a token without
      // it would never expire, so fail closed.
      if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
        throw new Error("token without expiration");
      }
      // Tokens we issue always carry iat and live at most the TTL above;
      // anything else was not minted by signAccessToken, so fail closed
      // instead of honouring a far-future or backdated lifetime.
      const now = Math.floor(Date.now() / 1000);
      if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat)) {
        throw new Error("token without issued-at");
      }
      if (payload.iat > now + CLOCK_SKEW_SECONDS) throw new Error("token issued in the future");
      if (payload.exp - payload.iat > ACCESS_TOKEN_TTL_SECONDS + CLOCK_SKEW_SECONDS) {
        throw new Error("token lifetime too long");
      }
      if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > MAX_SUBJECT_LENGTH) {
        throw new Error("invalid token subject");
      }
      return payload;
    } catch (e) {
      last = e;
    }
  }
  throw last || new Error("invalid token");
}

export function generateJwtSecret() {
  return crypto.randomBytes(48).toString("base64url");
}
