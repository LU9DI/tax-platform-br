// Spec 037 — mecânica pura de regressão linear exata (mínimos quadrados).
//
// Só estatística descritiva exata: inclinação/intercepto OLS de pares em
// centavos (BigInt, sinal permitido) fornecidos pelo chamador, sem float
// e sem padrão de arredondamento. Nenhum valor ou regra legal está
// hardcoded: pares, janela, exclusões e convenção oficial são decisões
// do gate V-01..V-06 em specs/037-regressao-linear-exata/spec.md
// (fonte oficial + contador). Tipo populacional/amostral não entra:
// cancela na razão covariância/variância.
//
// Frações exatas reduzidas expostas além dos inteiros arredondados
// (inclinação em ppm, intercepto em centavos) e das somas, p/ auditoria.
// Entrada malformada lança — nada convertido/descartado/corrigido;
// entradas nunca mutadas. x constante (denominador zero) lança.

export type RegressionRounding =
  | "truncate" | "ceil" | "floor" | "half-up" | "half-even";

export interface LinearRegressionInput {
  xsCents: bigint[];
  ysCents: bigint[];
  rounding: RegressionRounding;
}

export interface LinearRegressionResult {
  /** Inclinação exata ×1.000.000, arredondada (com sinal, adimensional). */
  slopePpm: bigint;
  /** Intercepto exato arredondado ao inteiro, em centavos (com sinal). */
  interceptCents: bigint;
  slopeNumerator: bigint;
  slopeDenominator: bigint;
  interceptNumerator: bigint;
  interceptDenominator: bigint;
  meanXNumerator: bigint;
  meanXDenominator: bigint;
  meanYNumerator: bigint;
  meanYDenominator: bigint;
  count: number;
  rounding: RegressionRounding;
  sumXCents: bigint;
  sumYCents: bigint;
  sumXXCents: bigint;
  sumCrossCents: bigint;
}

export const MAX_PAIRS = 1_000;
const MAX_VALUE_BITS = 256n;
const PPM = 1_000_000n;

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
function roundRational(num: bigint, den: bigint, rounding: RegressionRounding): bigint {
  const q = num / den; // trunc em direção a zero; den > 0 sempre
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

export function linearRegression(input: LinearRegressionInput): LinearRegressionResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  const expected = ["rounding", "xsCents", "ysCents"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new TypeError("input must have exactly { xsCents, ysCents, rounding }");
  }
  if (!["truncate", "ceil", "floor", "half-up", "half-even"].includes(input.rounding)) {
    throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  }
  if (!Array.isArray(input.xsCents) || input.xsCents.length < 2) {
    throw new TypeError("xsCents must be an array with at least 2 pairs");
  }
  if (!Array.isArray(input.ysCents) || input.ysCents.length !== input.xsCents.length) {
    throw new TypeError("ysCents must have the same length as xsCents (paired series)");
  }
  if (input.xsCents.length > MAX_PAIRS) {
    throw new RangeError(`pairs exceed MAX_PAIRS=${MAX_PAIRS}`);
  }
  let sumX = 0n;
  let sumY = 0n;
  let sumXX = 0n;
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
    sumXX += x * x;
    sumCross += x * y;
  }

  const n = BigInt(input.xsCents.length);
  // slope = (n·Sxy − Sx·Sy) / (n·Sxx − Sx²); denominador ≥ 0 (Cauchy–Schwarz),
  // zero sse x constante — inclinação indefinida, nunca inventada.
  const slopeNumRaw = n * sumCross - sumX * sumY;
  const slopeDenRaw = n * sumXX - sumX * sumX;
  if (slopeDenRaw === 0n) {
    throw new RangeError("xsCents is constant: slope is undefined");
  }
  const [slopeNumerator, slopeDenominator] = reduce(slopeNumRaw, slopeDenRaw);
  // intercepto = ȳ − slope·x̄ = (Sy·den − num·Sx) / (n·den), exato.
  const [interceptNumerator, interceptDenominator] = reduce(
    sumY * slopeDenominator - slopeNumerator * sumX,
    n * slopeDenominator,
  );
  const [meanXNumerator, meanXDenominator] = reduce(sumX, n);
  const [meanYNumerator, meanYDenominator] = reduce(sumY, n);

  return {
    slopePpm: roundRational(slopeNumerator * PPM, slopeDenominator, input.rounding),
    interceptCents: roundRational(interceptNumerator, interceptDenominator, input.rounding),
    slopeNumerator, slopeDenominator,
    interceptNumerator, interceptDenominator,
    meanXNumerator, meanXDenominator,
    meanYNumerator, meanYDenominator,
    count: input.xsCents.length,
    rounding: input.rounding,
    sumXCents: sumX, sumYCents: sumY,
    sumXXCents: sumXX, sumCrossCents: sumCross,
  };
}
