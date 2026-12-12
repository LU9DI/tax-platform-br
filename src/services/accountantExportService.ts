// Spec 138 — endpoint de exportação CSV para contador (fatia de leitura/
// formatação). Os lançamentos vêm declarados no corpo pelo chamador: não
// há tabela de lançamentos nem classificação/sinal inferido de receitas
// ou pagamentos. amountCents viaja como string inteira (JSON não tem
// bigint) e é convertido exato, sem float. Formato sem padrão algum.
import {
  exportacaoContadorCsv,
  type AccountantExportResult,
} from "../domain/exportacaoContadorCsv.js";

const BODY_KEYS = ["entries", "delimiter", "decimalSeparator", "lineEnding", "includeTotals"];
const ENTRY_KEYS = ["competence", "date", "description", "category", "documentRef", "amountCents"];

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}

export function buildAccountantExport(body: unknown): AccountantExportResult {
  if (body === null || typeof body !== "object" || Array.isArray(body))
    throw new TypeError("invalid body: expected object");
  exactKeys(body, BODY_KEYS, "body");
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.entries)) throw new TypeError("invalid entries: expected array");
  const entries = b.entries.map((e, i) => {
    if (e === null || typeof e !== "object" || Array.isArray(e))
      throw new TypeError(`invalid entries[${i}]`);
    exactKeys(e, ENTRY_KEYS, `entries[${i}]`);
    const r = e as Record<string, unknown>;
    if (typeof r.amountCents !== "string" || !/^-?(0|[1-9]\d*)$/.test(r.amountCents))
      throw new TypeError(`invalid entries[${i}].amountCents: expected integer string (cents)`);
    return {
      competence: r.competence as string,
      date: r.date as string,
      description: r.description as string,
      category: r.category as string,
      documentRef: r.documentRef as string,
      amountCents: BigInt(r.amountCents),
    };
  });
  // Demais validações (formato, textos, tetos, anti-injeção) são da spec 134.
  return exportacaoContadorCsv({
    entries,
    delimiter: b.delimiter as "," | ";",
    decimalSeparator: b.decimalSeparator as "." | ",",
    lineEnding: b.lineEnding as "\n" | "\r\n",
    includeTotals: b.includeTotals as boolean,
  });
}
