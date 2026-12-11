// Spec 022 — mecânica pura de contagem de prazos (módulo puro).
//
// Mecânica de cálculo apenas: tipo de contagem, inclusão do dia
// inicial, prorrogação do vencimento, dias de fim de semana e
// calendário de feriados são TODOS parâmetros obrigatórios fornecidos
// pelo chamador, sem padrão. Nenhuma regra legal está hardcoded aqui
// (nenhum prazo, regime ou calendário oficial embutido ou buscado):
// qual combinação vale para um prazo real é decisão do gate de
// verificação V-01..V-07 registrado em
// specs/022-contagem-prazos-mecanica/spec.md (fonte oficial + revisão
// de contador). Ver também .agents/skills/tax-rule-verification/SKILL.md:
// separar mecânica de cálculo da seleção da regra.
//
// Datas são civis ISO "YYYY-MM-DD", sem hora nem fuso: a aritmética é
// inteira sobre o número do dia civil (algoritmo days-from-civil), sem
// Date, sem Date.now e sem fuso implícito — mesmo resultado em
// qualquer máquina e horário. Complementa a spec 016 (feriados/dias
// úteis, branch paralela): lá o calendário brasileiro é dado com
// fonte; aqui o calendário entra como dado do chamador.

/**
 * Tipo de contagem, obrigatório e sem padrão:
 * - "calendar": todo dia civil conta;
 * - "business": só conta dia útil, isto é, dia fora de
 *   `weekendWeekdays` e fora de `holidays` (ambos do chamador — o
 *   módulo não presume quais dias são úteis).
 */
export type DeadlineCounting = "calendar" | "business";

/**
 * Tratamento do dia inicial, obrigatório e sem padrão:
 * - "exclude": a contagem começa no dia seguinte ao inicial;
 * - "include": a contagem começa no próprio dia inicial, que consome
 *   1 da contagem se for um dia que conta (em "business", um dia
 *   inicial não útil não consome contagem; o primeiro dia útil a
 *   partir dele é o que conta).
 * Com `dayCount` 0, o vencimento nominal é o próprio dia inicial nos
 * dois modos (identidade; `endAdjustment` ainda pode prorrogar).
 */
export type DeadlineStartDay = "include" | "exclude";

/**
 * Ajuste do vencimento nominal quando ele cai em dia não útil,
 * obrigatório e sem padrão:
 * - "none": mantém a data nominal, mesmo em dia não útil;
 * - "postpone-to-next-business-day": avança até o próximo dia útil
 *   (fora de `weekendWeekdays` e de `holidays`).
 * Antecipação não é modelada nesta fatia (ver gate V-04 da spec).
 */
export type DeadlineEndAdjustment = "none" | "postpone-to-next-business-day";

export interface DeadlineCountingInput {
  /** Data inicial civil ISO "YYYY-MM-DD" (anos 0001–9999). */
  startDate: string;
  /** Quantidade de dias a contar (inteiro >= 0). */
  dayCount: number;
  /** Tipo de contagem (obrigatório, sem padrão). */
  counting: DeadlineCounting;
  /** Inclui/exclui o dia inicial (obrigatório, sem padrão). */
  startDay: DeadlineStartDay;
  /** Prorroga ou não o vencimento em dia não útil (obrigatório). */
  endAdjustment: DeadlineEndAdjustment;
  /**
   * Dias da semana não úteis, 0 = domingo … 6 = sábado, fornecidos
   * pelo chamador sem padrão (pode ser vazio; duplicados lançam
   * erro). Se a contagem é "business" ou há prorrogação, não pode
   * conter os 7 dias (não existiria dia útil).
   */
  weekendWeekdays: readonly number[];
  /**
   * Calendário de feriados/dias não úteis como dado do chamador:
   * datas civis ISO "YYYY-MM-DD", sem padrão (pode ser vazio).
   * Duplicados são deduplicados; toda data é validada mesmo quando
   * a combinação de parâmetros não a usa.
   */
  holidays: readonly string[];
}

export interface DeadlineCountingResult {
  startDate: string;
  dayCount: number;
  counting: DeadlineCounting;
  startDay: DeadlineStartDay;
  endAdjustment: DeadlineEndAdjustment;
  /** Cópia ordenada dos dias de semana não úteis fornecidos. */
  weekendWeekdays: number[];
  /** Cópia ordenada e deduplicada do calendário fornecido. */
  holidays: string[];
  /** Datas que consumiram a contagem, em ordem (vazio se dayCount 0). */
  countedDates: string[];
  /** Vencimento antes do ajuste de fim (nominal). */
  nominalEndDate: string;
  /** Vencimento final, após `endAdjustment`. */
  endDate: string;
  /** Dias civis que a prorrogação deslocou o vencimento (>= 0). */
  adjustmentDays: number;
  /** Dias civis de `startDate` até `endDate` (>= 0). */
  elapsedCalendarDays: number;
}

/**
 * Teto de sanidade da contagem (100 anos de dias): protege contra
 * entrada malformada/descontrolada, não é regra legal — o prazo real
 * é do gate V-01.
 */
export const MAX_DEADLINE_DAY_COUNT = 36500;

/**
 * Teto de sanidade do calendário fornecido (100 anos de dias): idem,
 * proteção mecânica, não regra legal.
 */
export const MAX_DEADLINE_HOLIDAYS = 36500;

// Teto da caminhada de prorrogação: um calendário adversarial que
// bloqueie mais de 10 anos seguidos lança erro em vez de travar.
const MAX_ADJUSTMENT_WALK_DAYS = 3660;

const COUNTINGS: readonly DeadlineCounting[] = ["calendar", "business"];
const START_DAYS: readonly DeadlineStartDay[] = ["include", "exclude"];
const END_ADJUSTMENTS: readonly DeadlineEndAdjustment[] = [
  "none",
  "postpone-to-next-business-day",
];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Número do dia civil (days-from-civil de Howard Hinnant): dias desde
 * 1970-01-01, aritmética inteira exata para anos 0001–9999.
 */
function dayNumber(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const monthPrime = month > 2 ? month - 3 : month + 9;
  const dayOfYear = Math.floor((153 * monthPrime + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

const MIN_DAY_NUMBER = dayNumber(1, 1, 1);
const MAX_DAY_NUMBER = dayNumber(9999, 12, 31);

/** Inverso de dayNumber (civil-from-days), sem Date. */
function civilFromDayNumber(z: number): { year: number; month: number; day: number } {
  const shifted = z + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const year = yearOfEra + era * 400;
  const dayOfYear =
    dayOfEra -
    (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthPrime = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthPrime + 2) / 5) + 1;
  const month = monthPrime < 10 ? monthPrime + 3 : monthPrime - 9;
  return { year: month <= 2 ? year + 1 : year, month, day };
}

function formatIso(z: number): string {
  const { year, month, day } = civilFromDayNumber(z);
  const yyyy = String(year).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Valida data civil ISO real e devolve seu número de dia. */
function parseIsoDate(name: string, value: unknown): number {
  if (typeof value !== "string") {
    throw new Error(`invalid ${name}: expected ISO date string "YYYY-MM-DD"`);
  }
  const match = ISO_DATE.exec(value);
  if (!match) {
    throw new Error(`invalid ${name}: expected ISO date "YYYY-MM-DD", got "${value}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12) {
    throw new Error(`invalid ${name}: not a real calendar date: "${value}"`);
  }
  const monthLength =
    month === 2 && isLeapYear(year) ? 29 : MONTH_LENGTHS[month - 1];
  if (day < 1 || day > monthLength) {
    // Rejeita overflow como 2026-02-30 em vez de normalizar.
    throw new Error(`invalid ${name}: not a real calendar date: "${value}"`);
  }
  return dayNumber(year, month, day);
}

/** Dia da semana do número de dia: 0 = domingo … 6 = sábado. */
function weekdayOf(z: number): number {
  // 1970-01-01 (z = 0) foi quinta-feira (4).
  return (((z + 4) % 7) + 7) % 7;
}

function requireDayInRange(z: number, what: string): number {
  if (z < MIN_DAY_NUMBER || z > MAX_DAY_NUMBER) {
    throw new Error(
      `invalid result: ${what} overflows supported civil dates 0001-01-01..9999-12-31`,
    );
  }
  return z;
}

export function computeDeadlineDate(
  input: DeadlineCountingInput,
): DeadlineCountingResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("invalid input: expected object");
  }
  const knownInputKeys = new Set([
    "startDate",
    "dayCount",
    "counting",
    "startDay",
    "endAdjustment",
    "weekendWeekdays",
    "holidays",
  ]);
  for (const key of Object.keys(input)) {
    if (!knownInputKeys.has(key)) {
      throw new Error(`invalid input.${key}: unknown field`);
    }
  }
  const { counting, startDay, endAdjustment } = input;
  // Normaliza -0 para 0 no breakdown (Object.is/deepEqual distinguem).
  const dayCount = input.dayCount === 0 ? 0 : input.dayCount;

  const startZ = parseIsoDate("startDate", input.startDate);

  if (
    !Number.isInteger(dayCount) ||
    dayCount < 0 ||
    dayCount > MAX_DEADLINE_DAY_COUNT
  ) {
    throw new Error(
      `invalid dayCount: expected integer in [0, ${MAX_DEADLINE_DAY_COUNT}]`,
    );
  }
  if (!COUNTINGS.includes(counting)) {
    throw new Error('invalid counting: expected "calendar" or "business" (no default)');
  }
  if (!START_DAYS.includes(startDay)) {
    throw new Error('invalid startDay: expected "include" or "exclude" (no default)');
  }
  if (!END_ADJUSTMENTS.includes(endAdjustment)) {
    throw new Error(
      'invalid endAdjustment: expected "none" or ' +
        '"postpone-to-next-business-day" (no default)',
    );
  }

  if (!Array.isArray(input.weekendWeekdays)) {
    throw new Error(
      "invalid weekendWeekdays: expected array of weekday numbers 0-6 (no default)",
    );
  }
  const weekend = new Set<number>();
  for (const [index, weekday] of input.weekendWeekdays.entries()) {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      throw new Error(
        `invalid weekendWeekdays[${index}]: expected integer in [0, 6]`,
      );
    }
    if (weekend.has(weekday)) {
      throw new Error(`invalid weekendWeekdays[${index}]: duplicate weekday ${weekday}`);
    }
    weekend.add(weekday);
  }
  const needsBusinessDay =
    counting === "business" || endAdjustment === "postpone-to-next-business-day";
  if (needsBusinessDay && weekend.size === 7) {
    throw new Error(
      "invalid weekendWeekdays: all 7 weekdays are non-business, " +
        "so no business day exists for this counting/adjustment",
    );
  }

  if (!Array.isArray(input.holidays)) {
    throw new Error(
      'invalid holidays: expected array of ISO dates "YYYY-MM-DD" (no default)',
    );
  }
  if (input.holidays.length > MAX_DEADLINE_HOLIDAYS) {
    throw new Error(
      `invalid holidays: ${input.holidays.length} entries exceeds sanity ` +
        `limit of ${MAX_DEADLINE_HOLIDAYS}`,
    );
  }
  // Valida o calendário inteiro antes de calcular: data malformada
  // lança mesmo quando a combinação de parâmetros não a usaria.
  const holidayZ = new Set<number>();
  for (const [index, holiday] of input.holidays.entries()) {
    holidayZ.add(parseIsoDate(`holidays[${index}]`, holiday));
  }

  const isBusinessDay = (z: number): boolean =>
    !weekend.has(weekdayOf(z)) && !holidayZ.has(z);
  const counts = (z: number): boolean =>
    counting === "calendar" ? true : isBusinessDay(z);

  const countedZ: number[] = [];
  let nominalZ: number;
  if (dayCount === 0) {
    nominalZ = startZ;
  } else {
    let cursor = startDay === "include" ? startZ : startZ + 1;
    // Terminação garantida: feriados são finitos e, em "business",
    // ao menos um dia da semana conta. O teto abaixo é só trava
    // mecânica contra regressão, nunca o caminho normal.
    const walkLimit = dayCount * 7 + holidayZ.size + 7;
    let walked = 0;
    while (countedZ.length < dayCount) {
      requireDayInRange(cursor, "deadline date");
      if (counts(cursor)) countedZ.push(cursor);
      if (countedZ.length < dayCount) {
        cursor += 1;
        walked += 1;
        if (walked > walkLimit) {
          throw new Error("invalid result: counting walk exceeded sanity limit");
        }
      }
    }
    nominalZ = cursor;
  }

  let endZ = nominalZ;
  if (endAdjustment === "postpone-to-next-business-day") {
    let walked = 0;
    while (!isBusinessDay(endZ)) {
      endZ += 1;
      walked += 1;
      requireDayInRange(endZ, "postponed deadline date");
      if (walked > MAX_ADJUSTMENT_WALK_DAYS) {
        throw new Error(
          `invalid result: no business day within ${MAX_ADJUSTMENT_WALK_DAYS} ` +
            "days after the nominal deadline (calendar blocks too long)",
        );
      }
    }
  }

  return {
    startDate: formatIso(startZ),
    dayCount,
    counting,
    startDay,
    endAdjustment,
    weekendWeekdays: [...weekend].sort((a, b) => a - b),
    holidays: [...holidayZ].sort((a, b) => a - b).map(formatIso),
    countedDates: countedZ.map(formatIso),
    nominalEndDate: formatIso(nominalZ),
    endDate: formatIso(endZ),
    adjustmentDays: endZ - nominalZ,
    elapsedCalendarDays: endZ - startZ,
  };
}
