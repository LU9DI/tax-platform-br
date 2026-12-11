// Spec 035 — mecânica pura de variância exata (módulo puro).
//
// Só estatística descritiva exata: variância de valores em centavos
// (BigInt, sinal permitido) fornecidos pelo chamador, sem float e sem
// padrão para tipo (populacional/amostral) nem arredondamento. Nenhum
// valor ou regra legal está hardcoded: amostra, janela, exclusões,
// tipo e convenção oficial são decisões do gate V-01..V-06 em
// specs/035-variancia-exata/spec.md (fonte oficial + contador).
//
// Resultado exato exposto como fração reduzida (centavos²) além do
// arredondado, da média exata e das somas, para auditoria. Entrada
// malformada lança — nada é convertido/descartado/corrigido e a
// entrada nunca é mutada.

export type VarianceRounding =
  | "truncate" | "ceil" | "floor" | "half-up" | "half-even";
/** Convenção obrigatória; sem padrão. */
export type VarianceKind = "population" | "sample";

export interface VarianceInput {
  valuesCents: bigint[];
  kind: VarianceKind;
  rounding: VarianceRounding;
}

export interface VarianceResult {
  /** Variância exata arredondada ao inteiro, em centavos². */
  varianceCentsSquared: bigint;
  exactNumerator: bigint;
  exactDenominator: bigint;
  meanNumerator: bigint;
  meanDenominator: bigint;
  count: number;
  kind: VarianceKind;
  rounding: VarianceRounding;
  sumCents: bigint;
  sumOfSquaresCents: bigint;
}

export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;

function bitLength(value: bigint): bigint {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0n : BigInt(abs.toString(2).length);
}
function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) { const t = x % y; x = y; y = t; }
  return x;
}
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num === 0n) return [0n, 1n];
  const g = gcd(num, den);
  return g > 1n ? [num / g, den / g] : [num, den];
}
function roundRational(num: bigint, den: bigint, rounding: VarianceRounding): bigint {
  const q = num / den; // trunc em direção a zero
  const r = num % den;
  if (r === 0n || rounding === "truncate") return q;
  const step = num > 0n ? 1n : -1n;
  if (rounding === "ceil") return r > 0n ? q + 1n : q;
  if (rounding === "floor") return r < 0n ? q - 1n : q;
  const twice = (r < 0n ? -r : r) * 2n;
  if (twice < den) return q;
  if (twice > den) return q + step;
  if (rounding === "half-up") return q + step; // empate longe de zero
  return q % 2n === 0n ? q : q + step; // half-even
}

export function varianceCentsSquared(input: VarianceInput): VarianceResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  const expected = ["kind", "rounding", "valuesCents"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new TypeError("input must have exactly { valuesCents, kind, rounding }");
  }
  if (!["population", "sample"].includes(input.kind)) {
    throw new TypeError("kind must be population|sample (no default)");
  }
  if (!["truncate", "ceil", "floor", "half-up", "half-even"].includes(input.rounding)) {
    throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  }
  if (!Array.isArray(input.valuesCents) || input.valuesCents.length === 0) {
    throw new TypeError("valuesCents must be a non-empty array");
  }
  if (input.valuesCents.length > MAX_VALUES) {
    throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  }
  if (input.kind === "sample" && input.valuesCents.length < 2) {
    throw new RangeError("sample variance requires at least 2 values");
  }
  let sum = 0n;
  let sumOfSquares = 0n;
  for (let i = 0; i < input.valuesCents.length; i++) {
    const value = input.valuesCents[i];
    if (typeof value !== "bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(value) > MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum += value;
    sumOfSquares += value * value;
  }

  const n = BigInt(input.valuesCents.length);
  // n·Q − S² ≥ 0 exato (Cauchy–Schwarz); sem cancelamento de float.
  const common = n * sumOfSquares - sum * sum;
  const denominator = input.kind === "population" ? n * n : n * (n - 1n);
  const [exactNumerator, exactDenominator] = reduce(common, denominator);
  const [meanNumerator, meanDenominator] = reduce(sum, n);

  return {
    varianceCentsSquared: roundRational(exactNumerator, exactDenominator, input.rounding),
    exactNumerator, exactDenominator,
    meanNumerator, meanDenominator,
    count: input.valuesCents.length,
    kind: input.kind, rounding: input.rounding,
    sumCents: sum, sumOfSquaresCents: sumOfSquares,
  };
}
