import jwt from "jsonwebtoken";
import crypto from "node:crypto";

export type AuthPayload = { sub: string; role?: string };

/** Only HS256 is issued or accepted; pinning prevents algorithm confusion. */
const ALGORITHM = "HS256" as const;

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
  return jwt.sign(payload, requireJwtSecret(), { algorithm: ALGORITHM, expiresIn: 604800 });
}

export function verifyAccessToken(token: string) {
  requireJwtSecret();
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
