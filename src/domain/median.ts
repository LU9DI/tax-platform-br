// Spec 033 — mecânica pura de mediana exata (módulo puro).
//
// Só estatística descritiva exata: mediana de valores em centavos
// (BigInt, sinal permitido) fornecidos pelo chamador, sem float e sem
// padrão para contagem par nem para arredondamento. Nenhum valor ou
// regra legal está hardcoded: o que entra na amostra, em que janela,
// com que exclusões e com que convenção oficial é decisão do gate
// V-01..V-06 em specs/033-mediana-exata/spec.md (fonte oficial +
// contador). Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// O resultado exato é exposto como fração reduzida
// exactNumerator/exactDenominator (denominador > 0) além do valor
// arredondado e da amostra ordenada, para auditoria sem re-derivar.
// Entrada malformada lança — nada é convertido, descartado ou
// "corrigido", e a entrada do chamador nunca é mutada.

export type MedianRounding =
  | "truncate"
  | "ceil"
  | "floor"
  | "half-up"
  | "half-even";

/** Convenção obrigatória para contagem par; sem padrão. */
export type MedianEvenStrategy = "mean" | "lower" | "upper";

export interface MedianInput {
  valuesCents: bigint[];
  evenStrategy: MedianEvenStrategy;
  rounding: MedianRounding;
}

export interface MedianResult {
  /** Mediana arredondada no modo explícito, em centavos. */
  medianCents: bigint;
  /** Mediana exata = exactNumerator / exactDenominator, fração reduzida. */
  exactNumerator: bigint;
  exactDenominator: bigint;
  count: number;
  evenStrategy: MedianEvenStrategy;
  rounding: MedianRounding;
  /** Cópia ordenada crescente da amostra (entrada não é mutada). */
  sortedValuesCents: bigint[];
  /** Valor(es) central(is) usados: 1 (ímpar/lower/upper) ou 2 (mean). */
  middleValuesCents: bigint[];
}

export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;

function bitLength(value: bigint): bigint {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0n : BigInt(abs.toString(2).length);
}

function roundHalf(numerator: bigint, rounding: MedianRounding): bigint {
  // numerator/2 exato; denominador 2 > 0. Semântica com sinal:
  // truncate = direção a zero; ceil = +infinito; floor = -infinito;
  // half-up = mais próximo, empate longe de zero; half-even = empate par.
  const quotient = numerator / 2n;
  const remainder = numerator % 2n;
  if (remainder === 0n || rounding === "truncate") return quotient;
  const step = numerator > 0n ? 1n : -1n;
  if (rounding === "ceil") return numerator > 0n ? quotient + 1n : quotient;
  if (rounding === "floor") return numerator > 0n ? quotient : quotient - 1n;
  // |remainder| = 1 com denominador 2 é sempre empate exato em meio.
  if (rounding === "half-up") return quotient + step;
  return quotient % 2n === 0n ? quotient : quotient + step;
}

export function medianCents(input: MedianInput): MedianResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  if (
    keys.length !== 3 ||
    keys[0] !== "evenStrategy" ||
    keys[1] !== "rounding" ||
    keys[2] !== "valuesCents"
  ) {
    throw new TypeError(
      "input must have exactly { valuesCents, evenStrategy, rounding }",
    );
  }
  if (!["mean", "lower", "upper"].includes(input.evenStrategy)) {
    throw new TypeError("evenStrategy must be mean|lower|upper (no default)");
  }
  if (
    !["truncate", "ceil", "floor", "half-up", "half-even"].includes(
      input.rounding,
    )
  ) {
    throw new TypeError(
      "rounding must be truncate|ceil|floor|half-up|half-even (no default)",
    );
  }
  if (!Array.isArray(input.valuesCents) || input.valuesCents.length === 0) {
    throw new TypeError("valuesCents must be a non-empty array");
  }
  if (input.valuesCents.length > MAX_VALUES) {
    throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  }
  for (let i = 0; i < input.valuesCents.length; i++) {
    const value = input.valuesCents[i];
    if (typeof value !== "bigint") {
      throw new TypeError(`valuesCents[${i}] must be a bigint`);
    }
    if (bitLength(value) > MAX_VALUE_BITS) {
      throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    }
  }

  const sorted = [...input.valuesCents].sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  const count = sorted.length;
  const mid = Math.floor(count / 2);

  let middleValuesCents: bigint[];
  let exactNumerator: bigint;
  let exactDenominator: bigint;
  let median: bigint;
  if (count % 2 === 1) {
    middleValuesCents = [sorted[mid] as bigint];
    exactNumerator = middleValuesCents[0] as bigint;
    exactDenominator = 1n;
    median = exactNumerator;
  } else if (input.evenStrategy === "lower") {
    middleValuesCents = [sorted[mid - 1] as bigint];
    exactNumerator = middleValuesCents[0] as bigint;
    exactDenominator = 1n;
    median = exactNumerator;
  } else if (input.evenStrategy === "upper") {
    middleValuesCents = [sorted[mid] as bigint];
    exactNumerator = middleValuesCents[0] as bigint;
    exactDenominator = 1n;
    median = exactNumerator;
  } else {
    const a = sorted[mid - 1] as bigint;
    const b = sorted[mid] as bigint;
    middleValuesCents = [a, b];
    const sum = a + b;
    if (sum % 2n === 0n) {
      exactNumerator = sum / 2n;
      exactDenominator = 1n;
    } else {
      exactNumerator = sum;
      exactDenominator = 2n;
    }
    median = roundHalf(sum, input.rounding);
  }

  return {
    medianCents: median,
    exactNumerator,
    exactDenominator,
    count,
    evenStrategy: input.evenStrategy,
    rounding: input.rounding,
    sortedValuesCents: sorted,
    middleValuesCents,
  };
}
