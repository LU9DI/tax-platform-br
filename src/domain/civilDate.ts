// Spec 029 — mecânica pura de data civil ISO "YYYY-MM-DD"
// (módulo puro).
//
// Mecânica de calendário civil apenas: parse/validação estrita,
// ordinal inteiro, ordenação, soma/subtração de dias corridos,
// diferença assinada, dia da semana ISO, e enumeração de faixa
// inclusiva. Nenhuma regra legal está hardcoded aqui: se um dia é
// útil ou feriado (spec 016), como um prazo é contado ou prorrogado
// (spec 022), e qual data vale para um fato ou vencimento qualquer é
// decisão do gate V-01..V-06 em
// specs/029-data-civil-mecanica/spec.md (fonte oficial + contador).
// Em especial, somar dias aqui é só aritmética civil — não é contagem
// de prazo, não pula fim de semana/feriado e não ajusta vencimento.
// Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Tudo em BigInt, sem float e sem Date/fuso em nenhum ponto: a data é
// um ordinal inteiro de dias corridos desde 0001-01-01 (ordinal 0,
// convenção mecânica, não marco legal), com regra gregoriana
// proléptica de ano bissexto. Entrada malformada lança — nada é
// convertido, aparado ou "corrigido" por chute (2026-02-30 não vira
// 2026-03-02, como `Date` faria).

/** Data civil decomposta; ano 1..9999, mês 1..12, dia válido no mês. */
export interface CivilDate {
  year: bigint;
  month: bigint;
  day: bigint;
}

/**
 * Sentido da enumeração de faixa, obrigatório e sem padrão:
 * - "ascending": de `start` até `end`, exigindo start <= end;
 * - "descending": de `start` até `end`, exigindo start >= end.
 * Faixa invertida para o sentido pedido lança — nunca é invertida
 * em silêncio no lugar do chamador.
 */
export type CivilDateRangeDirection = "ascending" | "descending";

export interface EnumerateCivilDatesInput {
  /** Primeira data da faixa (incluída), "YYYY-MM-DD". */
  start: string;
  /** Última data da faixa (incluída), "YYYY-MM-DD". */
  end: string;
  /** Sentido da enumeração (obrigatório, sem padrão). */
  direction: CivilDateRangeDirection;
}

/** Ordinal de 9999-12-31; também é o teto de magnitude de deslocamento. */
export const MAX_CIVIL_DATE_ORDINAL = 3_652_058n;

/** Teto de sanidade anti-DoS para |offset| em dias corridos. */
export const MAX_CIVIL_DAY_OFFSET = MAX_CIVIL_DATE_ORDINAL;

/** Teto anti-DoS de datas por enumeração (~10 anos com bissextos). */
export const MAX_ENUMERATED_CIVIL_DATES = 3_660n;

const CIVIL_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function isLeapYear(year: bigint): boolean {
  return year % 4n === 0n && (year % 100n !== 0n || year % 400n === 0n);
}

function daysInMonth(year: bigint, month: bigint): bigint {
  switch (month) {
    case 2n:
      return isLeapYear(year) ? 29n : 28n;
    case 4n:
    case 6n:
    case 9n:
    case 11n:
      return 30n;
    default:
      return 31n;
  }
}

function requireCivilDateComponents(date: CivilDate): CivilDate {
  if (date === null || typeof date !== "object") {
    throw new TypeError("civil date must be an object { year, month, day }");
  }
  const { year, month, day } = date;
  for (const [name, value] of [
    ["year", year],
    ["month", month],
    ["day", day],
  ] as const) {
    if (typeof value !== "bigint") {
      throw new TypeError(`civil date ${name} must be a bigint`);
    }
  }
  if (year < 1n || year > 9999n) {
    throw new RangeError(`civil date year out of range 1..9999: ${year}`);
  }
  if (month < 1n || month > 12n) {
    throw new RangeError(`civil date month out of range 1..12: ${month}`);
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1n || day > maxDay) {
    throw new RangeError(
      `civil date day out of range 1..${maxDay} for ${year}-${month}: ${day}`,
    );
  }
  return { year, month, day };
}

/**
 * Parse estrito de "YYYY-MM-DD": exatamente 4 dígitos, hífen, 2
 * dígitos, hífen, 2 dígitos, com dia existente no calendário
 * gregoriano proléptico. Não-`string` lança `TypeError`; formato ou
 * faixa inválidos lançam `RangeError`. Nada é aparado ou convertido.
 */
export function parseCivilDateValue(value: string): CivilDate {
  if (typeof value !== "string") {
    throw new TypeError("civil date must be a string \"YYYY-MM-DD\"");
  }
  if (!CIVIL_DATE_PATTERN.test(value)) {
    throw new RangeError(`invalid civil date format: ${JSON.stringify(value)}`);
  }
  return requireCivilDateComponents({
    year: BigInt(value.slice(0, 4)),
    month: BigInt(value.slice(5, 7)),
    day: BigInt(value.slice(8, 10)),
  });
}

/** Formata componentes validados como "YYYY-MM-DD" canônico. */
export function formatCivilDate(date: CivilDate): string {
  const { year, month, day } = requireCivilDateComponents(date);
  const yyyy = year.toString().padStart(4, "0");
  const mm = month.toString().padStart(2, "0");
  const dd = day.toString().padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function ordinalOfComponents({ year, month, day }: CivilDate): bigint {
  const yearsBefore = year - 1n;
  let ordinal =
    yearsBefore * 365n +
    yearsBefore / 4n -
    yearsBefore / 100n +
    yearsBefore / 400n;
  for (let m = 1n; m < month; m += 1n) {
    ordinal += daysInMonth(year, m);
  }
  return ordinal + (day - 1n);
}

/**
 * Ordinal inteiro da data: dias corridos desde 0001-01-01 (= 0) até
 * 9999-12-31 (= MAX_CIVIL_DATE_ORDINAL). Convenção mecânica para
 * compor com mecânicas sobre inteiros — não é marco legal nem época
 * Unix.
 */
export function civilDateOrdinal(value: string): bigint {
  return ordinalOfComponents(parseCivilDateValue(value));
}

/** Inverso exato de `civilDateOrdinal`; fora da faixa lança. */
export function civilDateFromOrdinal(ordinal: bigint): string {
  if (typeof ordinal !== "bigint") {
    throw new TypeError("civil date ordinal must be a bigint");
  }
  if (ordinal < 0n || ordinal > MAX_CIVIL_DATE_ORDINAL) {
    throw new RangeError(
      `civil date ordinal out of range 0..${MAX_CIVIL_DATE_ORDINAL}: ${ordinal}`,
    );
  }
  // Busca binária do ano: maior ano cujo 01-01 tem ordinal <= alvo.
  let low = 1n;
  let high = 9999n;
  while (low < high) {
    const mid = (low + high + 1n) / 2n;
    if (ordinalOfComponents({ year: mid, month: 1n, day: 1n }) <= ordinal) {
      low = mid;
    } else {
      high = mid - 1n;
    }
  }
  const year = low;
  let remaining =
    ordinal - ordinalOfComponents({ year, month: 1n, day: 1n });
  let month = 1n;
  while (remaining >= daysInMonth(year, month)) {
    remaining -= daysInMonth(year, month);
    month += 1n;
  }
  return formatCivilDate({ year, month, day: remaining + 1n });
}

/** Comparação cronológica validada: -1, 0 ou 1. */
export function compareCivilDates(a: string, b: string): -1 | 0 | 1 {
  const ordinalA = civilDateOrdinal(a);
  const ordinalB = civilDateOrdinal(b);
  if (ordinalA < ordinalB) return -1;
  if (ordinalA > ordinalB) return 1;
  return 0;
}

/**
 * Soma `offsetDays` dias corridos (pode ser negativo ou zero), com
 * virada de mês/ano e bissexto exatos. Não-`bigint` lança `TypeError`
 * (sem conversão de `number`). Resultado fora de
 * 0001-01-01..9999-12-31 lança `RangeError` — nunca dá a volta nem
 * satura. Não pula fim de semana/feriado: isso é 016/022 + gate.
 */
export function addCivilDays(value: string, offsetDays: bigint): string {
  if (typeof offsetDays !== "bigint") {
    throw new TypeError("civil day offset must be a bigint");
  }
  if (offsetDays > MAX_CIVIL_DAY_OFFSET || offsetDays < -MAX_CIVIL_DAY_OFFSET) {
    throw new RangeError(
      `civil day offset magnitude above ${MAX_CIVIL_DAY_OFFSET}: ${offsetDays}`,
    );
  }
  return civilDateFromOrdinal(civilDateOrdinal(value) + offsetDays);
}

/**
 * Diferença assinada em dias corridos, `to - from`. Vale
 * `addCivilDays(from, civilDaysBetween(from, to)) === to`.
 */
export function civilDaysBetween(from: string, to: string): bigint {
  return civilDateOrdinal(to) - civilDateOrdinal(from);
}

/**
 * Dia da semana ISO 8601 como dado mecânico: 1 = segunda … 7 =
 * domingo (0001-01-01 gregoriano proléptico é segunda). Não diz se o
 * dia é útil, feriado ou qualquer coisa legal — isso é 016 + gate.
 */
export function civilWeekdayIso(value: string): bigint {
  return (civilDateOrdinal(value) % 7n) + 1n;
}

/**
 * Enumera a faixa inclusiva nos dois extremos, um item por dia
 * corrido, sem buracos nem duplicatas. `direction` é obrigatória, sem
 * padrão: faixa incompatível com o sentido pedido lança `RangeError`
 * (nunca é invertida em silêncio); outro valor lança `TypeError`.
 */
export function enumerateCivilDates(
  input: EnumerateCivilDatesInput,
): string[] {
  if (input === null || typeof input !== "object") {
    throw new TypeError("enumerate input must be an object");
  }
  const { start, end, direction } = input;
  if (direction !== "ascending" && direction !== "descending") {
    throw new TypeError(
      "enumerate direction must be \"ascending\" or \"descending\"",
    );
  }
  const startOrdinal = civilDateOrdinal(start);
  const endOrdinal = civilDateOrdinal(end);
  const step = direction === "ascending" ? 1n : -1n;
  const span = (endOrdinal - startOrdinal) * step;
  if (span < 0n) {
    throw new RangeError(
      `civil date range incompatible with direction ${direction}: ${start}..${end}`,
    );
  }
  const count = span + 1n;
  if (count > MAX_ENUMERATED_CIVIL_DATES) {
    throw new RangeError(
      `civil date enumeration above ${MAX_ENUMERATED_CIVIL_DATES} dates: ${count}`,
    );
  }
  const dates: string[] = [];
  for (let i = 0n; i < count; i += 1n) {
    dates.push(civilDateFromOrdinal(startOrdinal + i * step));
  }
  return dates;
}
