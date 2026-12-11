import bcrypt from "bcrypt";

/**
 * Credential input validation and password verification helpers.
 *
 * Bounds exist for two reasons:
 * - bcrypt silently truncates inputs past 72 bytes, so accepting longer
 *   registration passwords would make distinct passwords equivalent.
 * - Unbounded inputs let a caller force expensive hashing of huge bodies.
 */
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
/** bcrypt's effective input limit, in bytes (not characters). */
export const MAX_PASSWORD_BYTES = 72;
/**
 * Login accepts more than the registration cap so accounts created before
 * the cap existed can still authenticate (bcrypt compares the truncated
 * form), while still bounding hashing cost.
 */
export const MAX_LOGIN_PASSWORD_BYTES = 256;

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/** Returns the normalized email, or null when the input is not a valid email. */
export function parseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

const byteLength = (value: string) => Buffer.byteLength(value, "utf8");

/** Returns the password when acceptable for registration, otherwise null. */
export function parseRegistrationPassword(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value.length < MIN_PASSWORD_LENGTH || byteLength(value) > MAX_PASSWORD_BYTES) return null;
  return value;
}

/** Returns the password when acceptable for a login attempt, otherwise null. */
export function parseLoginPassword(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  if (byteLength(value) > MAX_LOGIN_PASSWORD_BYTES) return null;
  return value;
}

/**
 * Precomputed bcrypt hash (cost 12, matching registration) of a random
 * throwaway value. Comparing against it when the account does not exist
 * keeps login latency independent of whether the email is registered,
 * closing the user-enumeration timing oracle.
 */
const DUMMY_PASSWORD_HASH = "$2b$12$ywN6oEa2bIgmCpLrYXwQK.p4QaAvew8IYYBXjaZDyeFTK1AACAbiC";

/**
 * Verifies a password against a stored hash. Pass `null`/`undefined` when
 * the account does not exist: the comparison still runs (against the dummy
 * hash) and always returns false.
 */
export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  const matches = await bcrypt.compare(password, storedHash || DUMMY_PASSWORD_HASH);
  return Boolean(storedHash) && matches;
}

/**
 * Returns the password when acceptable as a *new* password on change,
 * otherwise null. The change route requires 10+ characters (stricter
 * than registration) and the same 72-byte bcrypt cap, so a changed
 * password cannot silently truncate into equivalence with another.
 */
export function parseNewPassword(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value.length < 10 || byteLength(value) > MAX_PASSWORD_BYTES) return null;
  return value;
}
