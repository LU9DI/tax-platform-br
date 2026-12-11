// Spec 027 — mecânica pura de intervalos inteiros semiabertos
// (módulo puro).
//
// Mecânica de conjuntos apenas: intervalos [start, end) sobre BigInt
// e a política de adjacência são parâmetros do chamador, sem padrão.
// Nenhuma regra de período (vigência, competência, prescrição ou
// outro) está hardcoded aqui: se algum período real vira intervalo
// inteiro, qual a convenção de extremos da fonte, como converter
// datas e se períodos que se encostam fundem é decisão do gate
// V-01..V-06 em specs/027-intervalos-inteiros-mecanica/spec.md
// (fonte oficial + contador).
// Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Tudo em BigInt, sem float e sem Date em nenhum ponto. Entrada
// malformada lança — nada é convertido, reordenado no lugar do
// chamador ou "corrigido" por chute.

/** Intervalo semiaberto [start, end): start incluído, end excluído. */
export interface IntegerInterval {
  start: bigint;
  end: bigint;
}

/**
 * O que fazer com intervalos adjacentes ([0,5) seguido de [5,9)),
 * obrigatório e sem padrão:
 * - "merge-adjacent": viram um intervalo só ([0,9));
 * - "keep-adjacent": permanecem dois intervalos vizinhos.
 * Sobreposição de verdade (next.start < atual.end) sempre funde.
 */
export type IntegerIntervalAdjacency = "merge-adjacent" | "keep-adjacent";

export interface MergeIntegerIntervalsInput {
  /** Qualquer ordem; sobreposição/aninhamento/duplicatas permitidos. */
  intervals: readonly IntegerInterval[];
  /** Política de adjacência (obrigatória, sem padrão). */
  adjacency: IntegerIntervalAdjacency;
}

export interface MergeIntegerIntervalsResult {
  /** Ordenados por start (desempate por end) e disjuntos. */
  intervals: IntegerInterval[];
  /** Comprimento total coberto: Σ (end - start) dos fundidos. */
  totalLength: bigint;
  /** Quantos intervalos entraram, para auditoria da fusão. */
  inputCount: number;
}

export interface IntegerIntervalGapsInput {
  intervals: readonly IntegerInterval[];
  /** Início da faixa examinada (incluído); deve ser < boundEnd. */
  boundStart: bigint;
  /** Fim da faixa examinada (excluído). */
  boundEnd: bigint;
}

export interface IntegerIntervalGapsResult {
  /** Trechos da faixa sem cobertura, ordenados e disjuntos. */
  gaps: IntegerInterval[];
  /** Comprimento coberto dentro da faixa (intervalos recortados). */
  coveredLength: bigint;
  /** Comprimento sem cobertura dentro da faixa. */
  gapLength: bigint;
  /** boundEnd - boundStart; coveredLength + gapLength === boundLength. */
  boundLength: bigint;
}

export interface IntegerCoverageInput {
  intervals: readonly IntegerInterval[];
  /** Ponto testado: coberto sse start <= point < end em algum intervalo. */
  point: bigint;
}

/** Teto de sanidade: no máximo 10_000 intervalos por chamada. */
export const MAX_INTEGER_INTERVALS = 10_000;

/**
 * Teto de sanidade: extremos, ponto e faixa com no máximo 256 bits
 * cada (valor absoluto), como nas specs 024/025.
 */
export const MAX_INTEGER_INTERVAL_BITS = 256;

const ADJACENCIES: readonly IntegerIntervalAdjacency[] = [
  "merge-adjacent",
  "keep-adjacent",
];

function bitLength(value: bigint): number {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0 : abs.toString(2).length;
}

function assertBigIntWithinCap(name: string, value: unknown): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new TypeError(`invalid ${name}: expected bigint, no implicit conversion`);
  }
  if (bitLength(value) > MAX_INTEGER_INTERVAL_BITS) {
    throw new RangeError(
      `invalid ${name}: exceeds sanity cap of ${MAX_INTEGER_INTERVAL_BITS} bits`,
    );
  }
}

function assertValidIntervals(
  intervals: readonly IntegerInterval[],
): asserts intervals is readonly IntegerInterval[] {
  if (!Array.isArray(intervals)) {
    throw new TypeError("invalid intervals: expected array");
  }
  if (intervals.length > MAX_INTEGER_INTERVALS) {
    throw new RangeError(
      `invalid intervals: exceeds sanity cap of ${MAX_INTEGER_INTERVALS} intervals`,
    );
  }
  for (let i = 0; i < intervals.length; i++) {
    const interval = intervals[i] as IntegerInterval | undefined;
    if (!interval || typeof interval !== "object" || Array.isArray(interval)) {
      throw new TypeError(`invalid intervals[${i}]: expected object`);
    }
    assertBigIntWithinCap(`intervals[${i}].start`, interval.start);
    assertBigIntWithinCap(`intervals[${i}].end`, interval.end);
    if (interval.start >= interval.end) {
      throw new RangeError(
        `invalid intervals[${i}]: start must be < end (empty or inverted interval)`,
      );
    }
  }
}

function assertInputObject(input: unknown): asserts input is object {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("invalid input: expected object");
  }
}

/** Cópias ordenadas por (start, end); a entrada nunca é mutada. */
function sortedCopies(
  intervals: readonly IntegerInterval[],
): IntegerInterval[] {
  return intervals
    .map((interval) => ({ start: interval.start, end: interval.end }))
    .sort((a, b) =>
      a.start !== b.start
        ? a.start < b.start
          ? -1
          : 1
        : a.end === b.end
          ? 0
          : a.end < b.end
            ? -1
            : 1,
    );
}

function mergeSorted(
  sorted: IntegerInterval[],
  adjacency: IntegerIntervalAdjacency,
): IntegerInterval[] {
  const merged: IntegerInterval[] = [];
  for (const interval of sorted) {
    const current = merged[merged.length - 1];
    const touches =
      current !== undefined &&
      (interval.start < current.end ||
        (adjacency === "merge-adjacent" && interval.start === current.end));
    if (current !== undefined && touches) {
      if (interval.end > current.end) {
        current.end = interval.end;
      }
    } else {
      merged.push({ start: interval.start, end: interval.end });
    }
  }
  return merged;
}

function totalLengthOf(intervals: readonly IntegerInterval[]): bigint {
  let total = 0n;
  for (const interval of intervals) {
    total += interval.end - interval.start;
  }
  return total;
}

export function mergeIntegerIntervals(
  input: MergeIntegerIntervalsInput,
): MergeIntegerIntervalsResult {
  assertInputObject(input);
  assertValidIntervals(input.intervals);
  if (!ADJACENCIES.includes(input.adjacency)) {
    throw new TypeError(
      `invalid adjacency: expected one of ${ADJACENCIES.join(", ")}`,
    );
  }
  const intervals = mergeSorted(sortedCopies(input.intervals), input.adjacency);
  return {
    intervals,
    totalLength: totalLengthOf(intervals),
    inputCount: input.intervals.length,
  };
}

export function findIntegerIntervalGaps(
  input: IntegerIntervalGapsInput,
): IntegerIntervalGapsResult {
  assertInputObject(input);
  assertValidIntervals(input.intervals);
  assertBigIntWithinCap("boundStart", input.boundStart);
  assertBigIntWithinCap("boundEnd", input.boundEnd);
  if (input.boundStart >= input.boundEnd) {
    throw new RangeError("invalid bound: boundStart must be < boundEnd");
  }

  // Recorta à faixa e funde com adjacência: [0,5)+[5,9) não deixa
  // lacuna em nenhuma política, então aqui não há escolha a fazer.
  const clipped: IntegerInterval[] = [];
  for (const interval of input.intervals) {
    const start = interval.start > input.boundStart ? interval.start : input.boundStart;
    const end = interval.end < input.boundEnd ? interval.end : input.boundEnd;
    if (start < end) {
      clipped.push({ start, end });
    }
  }
  const covered = mergeSorted(sortedCopies(clipped), "merge-adjacent");

  const gaps: IntegerInterval[] = [];
  let cursor = input.boundStart;
  for (const interval of covered) {
    if (interval.start > cursor) {
      gaps.push({ start: cursor, end: interval.start });
    }
    if (interval.end > cursor) {
      cursor = interval.end;
    }
  }
  if (cursor < input.boundEnd) {
    gaps.push({ start: cursor, end: input.boundEnd });
  }

  const boundLength = input.boundEnd - input.boundStart;
  const coveredLength = totalLengthOf(covered);
  return {
    gaps,
    coveredLength,
    gapLength: boundLength - coveredLength,
    boundLength,
  };
}

/**
 * true sse algum intervalo cobre `point` (start <= point < end).
 * A entrada inteira é validada antes: intervalo malformado lança
 * mesmo se outro já cobrisse o ponto.
 */
export function isIntegerCovered(input: IntegerCoverageInput): boolean {
  assertInputObject(input);
  assertValidIntervals(input.intervals);
  assertBigIntWithinCap("point", input.point);
  return input.intervals.some(
    (interval) => interval.start <= input.point && input.point < interval.end,
  );
}
