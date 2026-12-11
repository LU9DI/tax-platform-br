/**
 * Brazilian business-day calendar for tax due dates (spec 016).
 *
 * Pure module: no database, no network. Legal bases are recorded per entry
 * so a reviewer can trace every non-business day to its source. Reviewed
 * 2026-12-11; this is not a legal validation (see AGENTS.md).
 *
 * - Fixed national holidays: Lei nº 662/1949 art. 1º (redação da Lei
 *   nº 10.607/2002), Lei nº 6.802/1980 (12/10) and Lei nº 14.759/2023
 *   (20/11, in force from publication on 2023-12-22, so the first national
 *   holiday was 2024-11-20 — earlier years are NOT holidays here).
 * - Good Friday (Paixão de Cristo) is listed as a national holiday in the
 *   annual federal calendar (e.g. Portaria MGI nº 11.460/2025 for 2026),
 *   although Lei nº 9.093/1995 art. 2º places it among municipal religious
 *   holidays. Banks do not open; treated as non-business with that caveat.
 * - Carnival Monday/Tuesday and Corpus Christi are NOT national holidays
 *   (annual federal ponto facultativo), but there is no bank business.
 *   Due-date rules such as Resolução CGSN nº 140/2018 art. 40 refer to a
 *   business day with bank service, so they count as non-business by
 *   default, in a separate kind, and can be disabled per call.
 * - Ash Wednesday has partial bank service and counts as a business day.
 * - State/municipal holidays are not embedded; pass `extraHolidays`.
 */

export type HolidayKind =
  | "feriado_nacional"
  | "ponto_facultativo_sem_expediente_bancario";

export interface CalendarHoliday {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  name: string;
  kind: HolidayKind;
  legalBasis: string;
}

export interface BusinessDayOptions {
  /** Include Carnival/Corpus Christi (no bank business). Default true. */
  includeBankHolidays?: boolean;
  /** Extra ISO dates (e.g. state/municipal holidays for this taxpayer). */
  extraHolidays?: readonly string[];
}

const MIN_YEAR = 1900;
const MAX_YEAR = 2200;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function assertYear(year: number): void {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`year out of supported range: ${year}`);
  }
}

function toIso(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toISOString().slice(0, 10);
}

function parseIso(iso: string): { year: number; month: number; day: number } {
  const m = ISO_DATE.exec(iso);
  if (!m) throw new RangeError(`invalid ISO date: ${iso}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  assertYear(year);
  // Reject overflow dates such as 2026-02-30 instead of normalizing them.
  if (toIso(year, month, day) !== iso) {
    throw new RangeError(`invalid calendar date: ${iso}`);
  }
  return { year, month, day };
}

function addDays(iso: string, days: number): string {
  const { year, month, day } = parseIso(iso);
  return toIso(year, month, day + days);
}

/** Easter Sunday for a Gregorian year (anonymous computus / Meeus). */
export function easterSunday(year: number): string {
  assertYear(year);
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toIso(year, month, day);
}

const LEI_662 = "Lei nº 662/1949, art. 1º (redação da Lei nº 10.607/2002)";

const FIXED_NATIONAL: ReadonlyArray<{
  month: number;
  day: number;
  name: string;
  legalBasis: string;
  /** First year the date is a national holiday (effective dating). */
  sinceYear?: number;
}> = [
  { month: 1, day: 1, name: "Confraternização Universal", legalBasis: LEI_662 },
  { month: 4, day: 21, name: "Tiradentes", legalBasis: LEI_662 },
  { month: 5, day: 1, name: "Dia Mundial do Trabalho", legalBasis: LEI_662 },
  { month: 9, day: 7, name: "Independência do Brasil", legalBasis: LEI_662 },
  {
    month: 10,
    day: 12,
    name: "Nossa Senhora Aparecida",
    legalBasis: "Lei nº 6.802/1980, art. 1º",
  },
  { month: 11, day: 2, name: "Finados", legalBasis: LEI_662 },
  { month: 11, day: 15, name: "Proclamação da República", legalBasis: LEI_662 },
  {
    month: 11,
    day: 20,
    name: "Dia Nacional de Zumbi e da Consciência Negra",
    legalBasis: "Lei nº 14.759/2023, art. 1º (vigência desde 22/12/2023)",
    sinceYear: 2024,
  },
  { month: 12, day: 25, name: "Natal", legalBasis: LEI_662 },
];

/** National holidays (fixed + Good Friday) for a year, sorted by date. */
export function brazilNationalHolidays(year: number): CalendarHoliday[] {
  assertYear(year);
  const holidays: CalendarHoliday[] = FIXED_NATIONAL.filter(
    (h) => h.sinceYear === undefined || year >= h.sinceYear,
  ).map((h) => ({
    date: toIso(year, h.month, h.day),
    name: h.name,
    kind: "feriado_nacional" as const,
    legalBasis: h.legalBasis,
  }));
  holidays.push({
    date: addDays(easterSunday(year), -2),
    name: "Paixão de Cristo",
    kind: "feriado_nacional",
    legalBasis:
      "Calendário federal anual (ex.: Portaria MGI nº 11.460/2025); " +
      "Lei nº 9.093/1995, art. 2º (feriado religioso municipal)",
  });
  return holidays.sort((x, y) => x.date.localeCompare(y.date));
}

/**
 * Days with no bank business that are not national holidays:
 * Carnival Monday/Tuesday and Corpus Christi (annual federal
 * ponto facultativo). Sorted by date.
 */
export function brazilBankNonBusinessDays(year: number): CalendarHoliday[] {
  assertYear(year);
  const easter = easterSunday(year);
  const basis =
    "Ponto facultativo federal anual (ex.: Portaria MGI nº 11.460/2025); " +
    "sem expediente bancário";
  return [
    { date: addDays(easter, -48), name: "Carnaval (segunda-feira)" },
    { date: addDays(easter, -47), name: "Carnaval (terça-feira)" },
    { date: addDays(easter, 60), name: "Corpus Christi" },
  ].map((h) => ({
    ...h,
    kind: "ponto_facultativo_sem_expediente_bancario" as const,
    legalBasis: basis,
  }));
}

function nonBusinessDates(
  year: number,
  options: BusinessDayOptions,
): Set<string> {
  const dates = new Set(brazilNationalHolidays(year).map((h) => h.date));
  if (options.includeBankHolidays !== false) {
    for (const h of brazilBankNonBusinessDays(year)) dates.add(h.date);
  }
  for (const extra of options.extraHolidays ?? []) {
    parseIso(extra); // validate caller-supplied dates too
    dates.add(extra);
  }
  return dates;
}

/** True when the ISO date is a business day (Mon–Fri, not a holiday). */
export function isBusinessDay(
  iso: string,
  options: BusinessDayOptions = {},
): boolean {
  const { year, month, day } = parseIso(iso);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !nonBusinessDates(year, options).has(iso);
}

function shiftToBusinessDay(
  iso: string,
  direction: 1 | -1,
  options: BusinessDayOptions,
): string {
  parseIso(iso);
  let current = iso;
  // Bounded walk: the longest real stretch (holiday + weekend) is < 10 days.
  for (let steps = 0; steps < 31; steps++) {
    if (isBusinessDay(current, options)) return current;
    current = addDays(current, direction);
  }
  throw new RangeError(`no business day within 31 days of ${iso}`);
}

/** The date itself if a business day, else the next business day. */
export function nextBusinessDay(
  iso: string,
  options: BusinessDayOptions = {},
): string {
  return shiftToBusinessDay(iso, 1, options);
}

/** The date itself if a business day, else the previous business day. */
export function previousBusinessDay(
  iso: string,
  options: BusinessDayOptions = {},
): string {
  return shiftToBusinessDay(iso, -1, options);
}

/**
 * Adjust a nominal due date. "next" postpones (e.g. DAS, Resolução CGSN
 * nº 140/2018 art. 40); "previous" anticipates (some federal DARFs).
 * The direction is the caller's legal choice, never guessed here.
 */
export function adjustDueDate(
  iso: string,
  direction: "next" | "previous",
  options: BusinessDayOptions = {},
): string {
  return direction === "next"
    ? nextBusinessDay(iso, options)
    : previousBusinessDay(iso, options);
}

/** Last business day of a month (e.g. carnê-leão DARF due date). */
export function lastBusinessDayOfMonth(
  year: number,
  month: number,
  options: BusinessDayOptions = {},
): string {
  assertYear(year);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`invalid month: ${month}`);
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return previousBusinessDay(toIso(year, month, lastDay), options);
}

/**
 * DAS-MEI due date for a competence month: day 20 of the following month,
 * postponed to the next business day when day 20 has no bank service
 * (Resolução CGSN nº 140/2018, art. 40). Never anticipated.
 */
export function dasMeiDueDate(
  competenceYear: number,
  competenceMonth: number,
  options: BusinessDayOptions = {},
): string {
  assertYear(competenceYear);
  if (
    !Number.isInteger(competenceMonth) ||
    competenceMonth < 1 ||
    competenceMonth > 12
  ) {
    throw new RangeError(`invalid competence month: ${competenceMonth}`);
  }
  const nominal = toIso(competenceYear, competenceMonth + 1, 20);
  return nextBusinessDay(nominal, options);
}
