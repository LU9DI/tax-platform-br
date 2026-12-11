// Spec 038 — mecânica pura de R² exato (coeficiente de determinação).
//
// Só estatística descritiva exata: R² = A²/(Bx·By) de pares em centavos
// (BigInt, sinal permitido) fornecidos pelo chamador, sem float e sem
// padrão de arredondamento. Nenhum valor ou regra legal está hardcoded:
// pares, janela, exclusões, limiar e convenção oficial são decisões do
// gate V-01..V-06 em specs/038-r2-exato/spec.md (fonte oficial +
// contador). Correlação r fica fora (raiz em geral irracional); o sinal
// da associação é exposto à parte.
//
// Fração exata reduzida em [0,1] além do ppm arredondado e das somas,
// p/ auditoria. Entrada malformada lança — nada convertido/descartado/
// corrigido; entradas nunca mutadas. Série constante lança (0/0).

export type RSquaredRounding =
  | "truncate" | "ceil" | "floor" | "half-up" | "half-even";

export interface RSquaredInput {
  xsCents: bigint[];
  ysCents: bigint[];
  rounding: RSquaredRounding;
}

export interface RSquaredResult {
  /** R² exato ×1.000.000, arredondado (0..1.000.000, adimensional). */
  rSquaredPpm: bigint;
  rSquaredNumerator: bigint;
  rSquaredDenominator: bigint;
  /** Sinal de A = n·Sxy − Sx·Sy: -1, 0 ou 1. */
  associationSign: -1 | 0 | 1;
  count: number;
  rounding: RSquaredRounding;
  sumXCents: bigint;
  sumYCents: bigint;
  sumXXCents: bigint;
  sumYYCents: bigint;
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
function roundRational(num: bigint, den: bigint, rounding: RSquaredRounding): bigint {
  // num ≥ 0 e den > 0 sempre neste módulo (R² ≥ 0).
  const q = num / den;
  const r = num % den;
  if (r === 0n || rounding === "truncate" || rounding === "floor") return q;
  if (rounding === "ceil") return q + 1n;
  const twice = r * 2n;
  if (twice < den) return q;
  if (twice > den) return q + 1n;
  if (rounding === "half-up") return q + 1n; // empate para cima
  return q % 2n === 0n ? q : q + 1n; // half-even
}

export function rSquared(input: RSquaredInput): RSquaredResult {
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
  let sumYY = 0n;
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
    sumYY += y * y;
    sumCross += x * y;
  }

  const n = BigInt(input.xsCents.length);
  const a = n * sumCross - sumX * sumY;
  const bx = n * sumXX - sumX * sumX; // ≥ 0, zero sse x constante
  const by = n * sumYY - sumY * sumY; // ≥ 0, zero sse y constante
  if (bx === 0n) throw new RangeError("xsCents is constant: R² is undefined");
  if (by === 0n) throw new RangeError("ysCents is constant: R² is undefined");

  const numRaw = a * a;
  const denRaw = bx * by; // A² ≤ Bx·By (Cauchy–Schwarz) ⇒ R² ∈ [0,1]
  let rSquaredNumerator = 0n;
  let rSquaredDenominator = 1n;
  if (numRaw !== 0n) {
    const g = gcd(numRaw, denRaw);
    rSquaredNumerator = numRaw / g;
    rSquaredDenominator = denRaw / g;
  }

  return {
    rSquaredPpm: roundRational(rSquaredNumerator * PPM, rSquaredDenominator, input.rounding),
    rSquaredNumerator,
    rSquaredDenominator,
    associationSign: a > 0n ? 1 : a < 0n ? -1 : 0,
    count: input.xsCents.length,
    rounding: input.rounding,
    sumXCents: sumX, sumYCents: sumY,
    sumXXCents: sumXX, sumYYCents: sumYY,
    sumCrossCents: sumCross,
  };
}
