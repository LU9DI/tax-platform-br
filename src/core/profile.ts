import { parseEmail } from "./credentials.js";

export type ProfileUpdate = {
  displayName: string | null;
  timezone: string;
  locale: string;
  email: string | null;
};

const LOCALE_PATTERN = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

function isValidTimezone(value: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates a PATCH /me body. Omitted fields keep the route's existing
 * defaults; present fields must be correctly typed and in range, so
 * objects/numbers cannot be stringified into stored profile values and
 * invalid timezones/locales/emails are rejected instead of persisted.
 * Returns null on any invalid field.
 */
export function parseProfileUpdate(body: unknown): ProfileUpdate | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;

  let displayName: string | null = null;
  if (b.displayName != null) {
    if (typeof b.displayName !== "string") return null;
    displayName = b.displayName.trim().slice(0, 120) || null;
  }

  let timezone = "America/Sao_Paulo";
  if (b.timezone != null) {
    if (typeof b.timezone !== "string") return null;
    timezone = b.timezone.trim();
    if (!timezone || timezone.length > 80 || !isValidTimezone(timezone)) return null;
  }

  let locale = "pt-BR";
  if (b.locale != null) {
    if (typeof b.locale !== "string") return null;
    locale = b.locale.trim();
    if (!locale || locale.length > 20 || !LOCALE_PATTERN.test(locale)) return null;
  }

  let email: string | null = null;
  if (b.email != null) {
    email = parseEmail(b.email);
    if (!email) return null;
  }

  return { displayName, timezone, locale, email };
}
