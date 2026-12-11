// Spec 028 — mecânica pura de competência mensal "YYYY-MM"
// (módulo puro).
//
// Mecânica de calendário civil apenas: parse/validação estrita,
// ordenação, soma/subtração de meses, diferença, enumeração de faixa
// inclusiva e primeiro/último dia civil do mês. Nenhuma regra legal
// está hardcoded aqui: se uma obrigação é mensal, qual competência
// vale para um fato, quando vence e o que acontece em feriado/fim de
// semana é decisão do gate V-01..V-06 em
// specs/028-competencia-mensal-mecanica/spec.md (fonte oficial +
// contador). Em especial, último dia CIVIL não é dia útil nem
// vencimento (isso é da spec 016) e nada aqui conta prazo (spec 022).
// Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Tudo em BigInt, sem float e sem Date/fuso em nenhum ponto: o mês é
// um índice inteiro (ano * 12 + mês - 1) e o comprimento do mês sai
// da regra gregoriana proléptica de ano bissexto. Entrada malformada
// lança — nada é convertido, aparado ou "corrigido" por chute.

/** Competência mensal decomposta; ano 1..9999, mês 1..12. */
export interface CompetenceMonth {
  year: bigint;
  month: bigint;
}

/**
 * Sentido da enumeração de faixa, obrigatório e sem padrão:
 * - "ascending": de `start` até `end`, exigindo start <= end;
 * - "descending": de `start` até `end`, exigindo start >= end.
 * Faixa invertida para o sentido pedido lança — nunca é invertida
 * em silêncio no lugar do chamador.
 */
export type CompetenceRangeDirection = "ascending" | "descending";

export interface EnumerateCompetenceMonthsInput {
  /** Primeira competência da faixa (incluída), "YYYY-MM". */
  start: string;
  /** Última competência da faixa (incluída), "YYYY-MM". */
  end: string;
  /** Sentido da enumeração (obrigatório, sem padrão). */
  direction: CompetenceRangeDirection;
}

export interface CompetenceMonthCivilBounds {
  /** Primeiro dia civil do mês, "YYYY-MM-01". */
  firstDay: string;
  /** Último dia civil do mês, "YYYY-MM-DD" (bissexto correto). */
  lastDay: string;
  /** Comprimento civil do mês em dias (28..31). */
  daysInMonth: bigint;
}

/** Teto de sanidade: no máximo 1_200 competências (100 anos) por faixa. */
export const MAX_ENUMERATED_COMPETENCE_MONTHS = 1_200;

/**
 * Teto de sanidade do deslocamento em meses numa soma: 119_988
 * (9999 anos), o maior deslocamento que ainda pode cair dentro de
 * 0001-01..9999-12. O resultado fora dessa janela lança RangeError.
 */
export const MAX_COMPETENCE_MONTH_OFFSET = 119_988n;

const MIN_YEAR = 1n;
const MAX_YEAR = 9999n;
const MONTHS_PER_YEAR = 12n;
const MIN_INDEX = MIN_YEAR * MONTHS_PER_YEAR; // 0001-01
const MAX_INDEX = MAX_YEAR * MONTHS_PER_YEAR + 11n; // 9999-12

const DIRECTIONS: readonly CompetenceRangeDirection[] = [
  "ascending",
  "descending",
];

// Comprimentos civis de janeiro..dezembro; fevereiro ganha +1 em
// ano bissexto gregoriano (divisível por 4, exceto séculos não
// divisíveis por 400).
const MONTH_LENGTHS: readonly bigint[] = [
  31n, 28n, 31n, 30n, 31n, 30n, 31n, 31n, 30n, 31n, 30n, 31n,
];

function parseCompetenceMonth(value: string, name: string): CompetenceMonth {
  if (typeof value !== "string") {
    throw new TypeError(
      `invalid ${name}: expected competence month string "YYYY-MM"`,
    );
  }
  // Estrito: exatamente 4 dígitos, hífen, 2 dígitos. Sem espaços,
  // sinal, ano de 2 dígitos, mês de 1 dígito nem separador alternativo.
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (match === null) {
    throw new RangeError(
      `invalid ${name}: expected competence month "YYYY-MM", got "${value}"`,
    );
  }
  const year = BigInt(match[1]);
  const month = BigInt(match[2]);
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(
      `invalid ${name}: year out of 0001..9999 in "${value}"`,
    );
  }
  if (month < 1n || month > MONTHS_PER_YEAR) {
    throw new RangeError(
      `invalid ${name}: month out of 01..12 in "${value}"`,
    );
  }
  return { year, month };
}

function toIndex({ year, month }: CompetenceMonth): bigint {
  return year * MONTHS_PER_YEAR + (month - 1n);
}

function fromIndex(index: bigint, name: string): CompetenceMonth {
  if (index < MIN_INDEX || index > MAX_INDEX) {
    throw new RangeError(
      `invalid ${name}: competence month outside 0001-01..9999-12`,
    );
  }
  // index >= 12 > 0, então divisão/resto BigInt truncados coincidem
  // com piso aqui — sem caso negativo a tratar.
  return {
    year: index / MONTHS_PER_YEAR,
    month: (index % MONTHS_PER_YEAR) + 1n,
  };
}

function format({ year, month }: CompetenceMonth): string {
  const yyyy = year.toString().padStart(4, "0");
  const mm = month.toString().padStart(2, "0");
  return `${yyyy}-${mm}`;
}

function assertOffset(offsetMonths: bigint): void {
  if (typeof offsetMonths !== "bigint") {
    throw new TypeError(
      "invalid offsetMonths: expected bigint (no implicit conversion)",
    );
  }
  if (
    offsetMonths > MAX_COMPETENCE_MONTH_OFFSET ||
    offsetMonths < -MAX_COMPETENCE_MONTH_OFFSET
  ) {
    throw new RangeError(
      `invalid offsetMonths: magnitude above ${MAX_COMPETENCE_MONTH_OFFSET}`,
    );
  }
}

/** Parse/validação estrita de "YYYY-MM" (anos 0001..9999). */
export function parseCompetenceMonthValue(value: string): CompetenceMonth {
  return parseCompetenceMonth(value, "competenceMonth");
}

/**
 * Formata { year, month } como "YYYY-MM", validando os componentes
 * (bigint, ano 1..9999, mês 1..12) — nada é normalizado por chute:
 * mês 13 lança em vez de virar janeiro do ano seguinte.
 */
export function formatCompetenceMonth(value: CompetenceMonth): string {
  if (value === null || typeof value !== "object") {
    throw new TypeError("invalid competenceMonth: expected { year, month }");
  }
  const { year, month } = value;
  if (typeof year !== "bigint" || typeof month !== "bigint") {
    throw new TypeError(
      "invalid competenceMonth: year and month must be bigint",
    );
  }
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`invalid competenceMonth: year out of 1..9999`);
  }
  if (month < 1n || month > MONTHS_PER_YEAR) {
    throw new RangeError(`invalid competenceMonth: month out of 1..12`);
  }
  return format({ year, month });
}

/**
 * Índice inteiro do mês (ano * 12 + mês - 1), para o chamador
 * compor com mecânicas sobre inteiros (ex.: spec 027) sem reinventar
 * a conversão. A origem é convenção mecânica, não marco legal.
 */
export function competenceMonthIndex(value: string): bigint {
  return toIndex(parseCompetenceMonth(value, "competenceMonth"));
}

/** Inverso de competenceMonthIndex; fora de 0001-01..9999-12 lança. */
export function competenceMonthFromIndex(index: bigint): string {
  if (typeof index !== "bigint") {
    throw new TypeError("invalid index: expected bigint");
  }
  return format(fromIndex(index, "index"));
}

/** Comparação cronológica: -1, 0 ou 1. Ambas são validadas. */
export function compareCompetenceMonths(a: string, b: string): number {
  const left = toIndex(parseCompetenceMonth(a, "a"));
  const right = toIndex(parseCompetenceMonth(b, "b"));
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Soma `offsetMonths` (pode ser negativo ou zero) à competência,
 * com virada de ano exata. Resultado fora de 0001-01..9999-12 lança
 * RangeError — nunca dá a volta nem satura.
 */
export function addCompetenceMonths(
  value: string,
  offsetMonths: bigint,
): string {
  const base = parseCompetenceMonth(value, "competenceMonth");
  assertOffset(offsetMonths);
  return format(fromIndex(toIndex(base) + offsetMonths, "result"));
}

/**
 * Diferença assinada em meses: `to - from` (positiva se `to` é
 * posterior). monthsBetween(a, b) === -monthsBetween(b, a) e
 * addCompetenceMonths(from, monthsBetween(from, to)) === to.
 */
export function competenceMonthsBetween(from: string, to: string): bigint {
  return (
    toIndex(parseCompetenceMonth(to, "to")) -
    toIndex(parseCompetenceMonth(from, "from"))
  );
}

/**
 * Enumera a faixa inclusiva [start, end] no sentido obrigatório
 * pedido, uma competência por mês, sem buracos nem duplicatas.
 * Teto MAX_ENUMERATED_COMPETENCE_MONTHS por chamada.
 */
export function enumerateCompetenceMonths(
  input: EnumerateCompetenceMonthsInput,
): string[] {
  if (input === null || typeof input !== "object") {
    throw new TypeError("invalid input: expected { start, end, direction }");
  }
  const { start, end, direction } = input;
  if (!DIRECTIONS.includes(direction)) {
    throw new TypeError(
      'invalid direction: expected "ascending" | "descending" (no default)',
    );
  }
  const startIndex = toIndex(parseCompetenceMonth(start, "start"));
  const endIndex = toIndex(parseCompetenceMonth(end, "end"));
  const span =
    direction === "ascending" ? endIndex - startIndex : startIndex - endIndex;
  if (span < 0n) {
    throw new RangeError(
      `invalid range: start ${start} is after end ${end} for "${direction}"`,
    );
  }
  const count = span + 1n;
  if (count > BigInt(MAX_ENUMERATED_COMPETENCE_MONTHS)) {
    throw new RangeError(
      `invalid range: ${count} competence months above cap ${MAX_ENUMERATED_COMPETENCE_MONTHS}`,
    );
  }
  const step = direction === "ascending" ? 1n : -1n;
  const result: string[] = [];
  for (let i = 0n; i < count; i += 1n) {
    result.push(format(fromIndex(startIndex + step * i, "range")));
  }
  return result;
}

function isLeapYear(year: bigint): boolean {
  return year % 4n === 0n && (year % 100n !== 0n || year % 400n === 0n);
}

/**
 * Primeiro/último dia CIVIL do mês e seu comprimento, como dado
 * calculado (gregoriano proléptico, bissexto correto, sem Date/fuso).
 * Não é dia útil, não é vencimento e não ajusta feriado/fim de
 * semana — qualquer uso assim passa pelo gate V-01..V-06.
 */
export function competenceMonthCivilBounds(
  value: string,
): CompetenceMonthCivilBounds {
  const { year, month } = parseCompetenceMonth(value, "competenceMonth");
  const base = MONTH_LENGTHS[Number(month) - 1];
  const daysInMonth = month === 2n && isLeapYear(year) ? base + 1n : base;
  const yyyyMm = format({ year, month });
  const dd = daysInMonth.toString().padStart(2, "0");
  return {
    firstDay: `${yyyyMm}-01`,
    lastDay: `${yyyyMm}-${dd}`,
    daysInMonth,
  };
}
