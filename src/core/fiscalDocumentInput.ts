/**
 * Bounds for free-text fiscal document fields. Values are persisted and
 * later exported/rendered, so non-strings are rejected instead of being
 * stringified by the database driver, and lengths are capped.
 */
export const FISCAL_TEXT_LIMITS = {
  documentType: 60,
  accessKey: 100,
  documentNumber: 60,
  series: 20,
  classificationCode: 80,
  classificationBasis: 500,
  source: 80,
  externalId: 160,
} as const;

export type FiscalTextField = keyof typeof FISCAL_TEXT_LIMITS;

/** Trimmed bounded string, null when absent/empty, undefined when invalid. */
export function parseFiscalText(
  value: unknown,
  field: FiscalTextField,
): string | null | undefined {
  if (value == null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length <= FISCAL_TEXT_LIMITS[field] ? trimmed : undefined;
}

export const MAX_RAW_DATA_BYTES = 65536;

/**
 * raw_data must be a JSON object within a byte cap; arrays/scalars and
 * oversized payloads are rejected (undefined) instead of persisted.
 */
export function parseRawData(value: unknown): Record<string, unknown> | undefined {
  if (value == null) return {};
  if (typeof value !== "object" || Array.isArray(value)) return undefined;
  const json = JSON.stringify(value);
  if (Buffer.byteLength(json, "utf8") > MAX_RAW_DATA_BYTES) return undefined;
  return value as Record<string, unknown>;
}
