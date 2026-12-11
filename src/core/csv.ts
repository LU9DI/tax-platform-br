/**
 * Escapes one CSV cell. Besides RFC 4180 quoting, cells whose first
 * character could start a spreadsheet formula (=, +, -, @, tab, CR)
 * are prefixed with a single quote so exported audits cannot execute
 * as formulas when opened in Excel/Sheets (CSV injection).
 */
export function escapeCsvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[\s\u00a0\ufeff]*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
