// Spec 036 — mecânica pura de covariância exata (módulo puro).
//
// Só estatística descritiva exata: covariância de pares em centavos
// (BigInt, sinal permitido) fornecidos pelo chamador, sem float e sem
// padrão para tipo (populacional/amostral) nem arredondamento. Nenhum
// valor ou regra legal está hardcoded: pares, janela, exclusões,
// tipo e convenção oficial são decisões do gate V-01..V-06 em
// specs/036-covariancia-exata/spec.md (fonte oficial + contador).
//
// Resultado exato exposto como fração reduzida (centavos², com sinal)
// além do arredondado, das médias exatas e das somas, para auditoria.
// Entrada malformada lança — nada é convertido/descartado/corrigido
// e as entradas nunca são mutadas.

export type CovarianceRounding =
  | "truncate" | "ceil" | "floor" | "half-up" | "half-even";
/** Convenção obrigatória; sem padrão. */
export type CovarianceKind = "population" | "sample";

export interface CovarianceInput {
  xsCents: bigint[];
  ysCents: bigint[];
  kind: CovarianceKind;
  rounding: CovarianceRounding;
}

export interface CovarianceResult {
  /** Covariância exata arredondada ao inteiro, em centavos² (com sinal). */
  covarianceCentsSquared: bigint;
  exactNumerator: bigint;
  exactDenominator: bigint;
  meanXNumerator: bigint;
  meanXDenominator: bigint;
  meanYNumerator: bigint;
  meanYDenominator: bigint;
  count: number;
  kind: CovarianceKind;
  rounding: CovarianceRounding;
  sumXCents: bigint;
  sumYCents: bigint;
  sumCrossCents: bigint;
}

export const MAX_PAIRS = 1_000;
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
function roundRational(num: bigint, den: bigint, rounding: CovarianceRounding): bigint {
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

export function covarianceCentsSquared(input: CovarianceInput): CovarianceResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  const expected = ["kind", "rounding", "xsCents", "ysCents"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new TypeError("input must have exactly { xsCents, ysCents, kind, rounding }");
  }
  if (!["population", "sample"].includes(input.kind)) {
    throw new TypeError("kind must be population|sample (no default)");
  }
  if (!["truncate", "ceil", "floor", "half-up", "half-even"].includes(input.rounding)) {
    throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  }
  if (!Array.isArray(input.xsCents) || input.xsCents.length === 0) {
    throw new TypeError("xsCents must be a non-empty array");
  }
  if (!Array.isArray(input.ysCents) || input.ysCents.length !== input.xsCents.length) {
    throw new TypeError("ysCents must have the same length as xsCents (paired series)");
  }
  if (input.xsCents.length > MAX_PAIRS) {
    throw new RangeError(`pairs exceed MAX_PAIRS=${MAX_PAIRS}`);
  }
  if (input.kind === "sample" && input.xsCents.length < 2) {
    throw new RangeError("sample covariance requires at least 2 pairs");
  }
  let sumX = 0n;
  let sumY = 0n;
  let sumCross = 0n;
  for (let i = 0; i < input.xsCents.length; i++) {
    const x = input.xsCents[i];
    const y = input.ysCents[i];
    if (typeof x !== "bigint") throw new TypeError(`xsCents[${i}] must be a bigint`);
    if (typeof y !== "bigint") throw new TypeError(`ysCents[${i}] must be a bigint`);
    if (bitLength(x) > MAX_VALUE_BITS) throw new RangeError(`xsCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    if (bitLength(y) > MAX_VALUE_BITS) throw new RangeError(`ysCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumX += x;
    sumY += y;
    sumCross += x * y;
  }

  const n = BigInt(input.xsCents.length);
  // n·Sxy − Sx·Sy com sinal, exato; sem cancelamento de float.
  const common = n * sumCross - sumX * sumY;
  const denominator = input.kind === "population" ? n * n : n * (n - 1n);
  const [exactNumerator, exactDenominator] = reduce(common, denominator);
  const [meanXNumerator, meanXDenominator] = reduce(sumX, n);
  const [meanYNumerator, meanYDenominator] = reduce(sumY, n);

  return {
    covarianceCentsSquared: roundRational(exactNumerator, exactDenominator, input.rounding),
    exactNumerator, exactDenominator,
    meanXNumerator, meanXDenominator,
    meanYNumerator, meanYDenominator,
    count: input.xsCents.length,
    kind: input.kind, rounding: input.rounding,
    sumXCents: sumX, sumYCents: sumY, sumCrossCents: sumCross,
  };
}
