// Spec 134 — exportação CSV determinística para contador (módulo puro).
// Só formatação de lançamentos já declarados: nenhuma regra, alíquota,
// classificação fiscal ou garantia legal é inferida. Layout aceito pelo
// contador/ERP e uso real seguem no gate V-01..V-06.
import { parseCivilDateValue } from "./civilDate.js";
import { parseCompetenceMonthValue } from "./competenceMonth.js";
import { formatCentsToDecimal } from "./decimalCents.js";

export interface AccountantExportEntry {
  competence: string; // YYYY-MM, deve coincidir com date
  date: string; // YYYY-MM-DD civil válida
  description: string;
  category: string;
  documentRef: string; // pode ser ""
  amountCents: bigint; // sinal como declarado; sem float
}
export interface AccountantExportInput {
  entries: readonly AccountantExportEntry[];
  delimiter: "," | ";";
  decimalSeparator: "." | ",";
  lineEnding: "\n" | "\r\n";
  includeTotals: boolean;
}
export interface CompetenceTotal {
  competence: string;
  count: number;
  totalCents: bigint;
  positiveCents: bigint;
  negativeCents: bigint;
}
export interface AccountantExportResult {
  csv: string;
  entryCount: number;
  totalsByCompetence: CompetenceTotal[];
  grandTotalCents: bigint;
  positiveCents: bigint;
  negativeCents: bigint;
  neutralizedFieldCount: number;
}
export const MAX_EXPORT_ENTRIES = 10_000;
export const MAX_EXPORT_TEXT_LENGTH = 500;
const ENTRY_KEYS = ["competence","date","description","category","documentRef","amountCents"];
const INPUT_KEYS = ["entries","delimiter","decimalSeparator","lineEnding","includeTotals"];

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}
function text(value: unknown, name: string, allowEmpty: boolean): string {
  if (typeof value !== "string") throw new TypeError(`invalid ${name}: expected string`);
  if (!allowEmpty && value.length === 0) throw new RangeError(`invalid ${name}: empty`);
  if (value.length > MAX_EXPORT_TEXT_LENGTH) throw new RangeError(`invalid ${name}: above ${MAX_EXPORT_TEXT_LENGTH} chars`);
  if (value !== value.trim()) throw new RangeError(`invalid ${name}: leading/trailing space`);
  if (/[\u0000-\u001f\u007f]/.test(value)) throw new RangeError(`invalid ${name}: control character`);
  return value;
}

export function exportacaoContadorCsv(input: AccountantExportInput): AccountantExportResult {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { entries, delimiter, decimalSeparator, lineEnding, includeTotals } = input;
  if (!Array.isArray(entries)) throw new TypeError("invalid entries: expected array");
  if (entries.length > MAX_EXPORT_ENTRIES) throw new RangeError(`invalid entries: above ${MAX_EXPORT_ENTRIES}`);
  if (delimiter !== "," && delimiter !== ";") throw new TypeError('invalid delimiter: expected "," | ";" (no default)');
  if (decimalSeparator !== "." && decimalSeparator !== ",") throw new TypeError('invalid decimalSeparator: expected "." | "," (no default)');
  if (delimiter === "," && decimalSeparator === ",")
    throw new RangeError("invalid format: comma delimiter with comma decimal is ambiguous");
  if (lineEnding !== "\n" && lineEnding !== "\r\n") throw new TypeError("invalid lineEnding: no default");
  if (typeof includeTotals !== "boolean") throw new TypeError("invalid includeTotals: expected boolean (no default)");

  // Valida e copia (entrada nunca mutada).
  const rows = entries.map((e, i) => {
    if (e === null || typeof e !== "object" || Array.isArray(e)) throw new TypeError(`invalid entries[${i}]`);
    exactKeys(e, ENTRY_KEYS, `entries[${i}]`);
    parseCompetenceMonthValue(e.competence);
    parseCivilDateValue(e.date);
    if (e.date.slice(0, 7) !== e.competence)
      throw new RangeError(`invalid entries[${i}]: competence ${e.competence} != date month ${e.date.slice(0,7)}`);
    if (typeof e.amountCents !== "bigint") throw new TypeError(`invalid entries[${i}].amountCents: expected bigint`);
    formatCentsToDecimal(e.amountCents); // teto de bits da spec 025
    return {
      competence: e.competence, date: e.date,
      description: text(e.description, `entries[${i}].description`, false),
      category: text(e.category, `entries[${i}].category`, false),
      documentRef: text(e.documentRef, `entries[${i}].documentRef`, true),
      amountCents: e.amountCents,
    };
  });
  // Ordem determinística independente da ordem de entrada.
  rows.sort((a, b) =>
    a.date.localeCompare(b.date) || a.description.localeCompare(b.description) ||
    a.category.localeCompare(b.category) || a.documentRef.localeCompare(b.documentRef) ||
    (a.amountCents < b.amountCents ? -1 : a.amountCents > b.amountCents ? 1 : 0));

  let neutralized = 0;
  const field = (v: string): string => {
    // Anti CSV/formula injection: planilha não deve executar texto do usuário.
    let s = v;
    if (/^[=+\-@|%]/.test(s)) { s = "'" + s; neutralized += 1; }
    return s.includes(delimiter) || s.includes('"') ? '"' + s.replaceAll('"', '""') + '"' : s;
  };
  const money = (c: bigint): string => {
    const s = formatCentsToDecimal(c);
    return decimalSeparator === "," ? s.replace(".", ",") : s;
  };
  const line = (cells: string[]) => cells.join(delimiter);
  const lines = [line(["competencia","data","tipo","descricao","categoria","documento","valor"])];
  const totals = new Map<string, CompetenceTotal>();
  let grand = 0n, pos = 0n, neg = 0n;
  for (const r of rows) {
    lines.push(line([r.competence, r.date, "lancamento", field(r.description), field(r.category), field(r.documentRef), money(r.amountCents)]));
    grand += r.amountCents;
    if (r.amountCents > 0n) pos += r.amountCents; else if (r.amountCents < 0n) neg += r.amountCents;
    const t = totals.get(r.competence) ?? { competence: r.competence, count: 0, totalCents: 0n, positiveCents: 0n, negativeCents: 0n };
    t.count += 1; t.totalCents += r.amountCents;
    if (r.amountCents > 0n) t.positiveCents += r.amountCents;
    else if (r.amountCents < 0n) t.negativeCents += r.amountCents;
    totals.set(r.competence, t);
  }
  const totalsByCompetence = [...totals.values()].sort((a,b) => a.competence.localeCompare(b.competence));
  if (includeTotals) {
    for (const t of totalsByCompetence)
      lines.push(line([t.competence, "", "total_competencia", "", "", "", money(t.totalCents)]));
    lines.push(line(["", "", "total_geral", "", "", "", money(grand)]));
  }
  return {
    csv: lines.join(lineEnding) + lineEnding,
    entryCount: rows.length, totalsByCompetence,
    grandTotalCents: grand, positiveCents: pos, negativeCents: neg,
    neutralizedFieldCount: neutralized,
  };
}
