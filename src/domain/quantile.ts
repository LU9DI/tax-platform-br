// Spec 034 — mecânica pura de quantil exato (módulo puro).
//
// Só estatística descritiva exata: quantil de valores em centavos
// (BigInt, sinal permitido) fornecidos pelo chamador, sem float e sem
// padrão para método nem arredondamento. Nenhum valor ou regra legal
// está hardcoded: amostra, janela, exclusões, p, método e convenção
// oficial são decisões do gate V-01..V-06 em
// specs/034-quantil-exato/spec.md (fonte oficial + contador).
//
// Resultado exato exposto como fração reduzida além do arredondado e
// da amostra ordenada, para auditoria. Entrada malformada lança —
// nada é convertido/descartado/corrigido e a entrada nunca é mutada.

export type QuantileRounding =
  | "truncate" | "ceil" | "floor" | "half-up" | "half-even";
/** Convenção obrigatória; sem padrão. */
export type QuantileMethod = "nearest-rank" | "linear";

export interface QuantileInput {
  valuesCents: bigint[];
  /** p = quantileNumerator/quantileDenominator, em [0,1]. */
  quantileNumerator: bigint;
  quantileDenominator: bigint;
  method: QuantileMethod;
  rounding: QuantileRounding;
}

export interface QuantileResult {
  quantileCents: bigint;
  exactNumerator: bigint;
  exactDenominator: bigint;
  count: number;
  method: QuantileMethod;
  rounding: QuantileRounding;
  sortedValuesCents: bigint[];
  /** Índices (0-based) na amostra ordenada que sustentam o exato. */
  lowerIndex: number;
  upperIndex: number;
}

export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const MAX_QUANTILE_BITS = 128n;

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
function roundRational(num: bigint, den: bigint, rounding: QuantileRounding): bigint {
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

export function quantileCents(input: QuantileInput): QuantileResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  const expected = ["method", "quantileDenominator", "quantileNumerator", "rounding", "valuesCents"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new TypeError("input must have exactly { valuesCents, quantileNumerator, quantileDenominator, method, rounding }");
  }
  if (!["nearest-rank", "linear"].includes(input.method)) {
    throw new TypeError("method must be nearest-rank|linear (no default)");
  }
  if (!["truncate", "ceil", "floor", "half-up", "half-even"].includes(input.rounding)) {
    throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  }
  if (typeof input.quantileNumerator !== "bigint" || typeof input.quantileDenominator !== "bigint") {
    throw new TypeError("quantileNumerator/quantileDenominator must be bigint");
  }
  if (input.quantileDenominator <= 0n) throw new RangeError("quantileDenominator must be > 0");
  if (input.quantileNumerator < 0n || input.quantileNumerator > input.quantileDenominator) {
    throw new RangeError("quantile must be in [0,1]");
  }
  if (bitLength(input.quantileNumerator) > MAX_QUANTILE_BITS ||
      bitLength(input.quantileDenominator) > MAX_QUANTILE_BITS) {
    throw new RangeError(`quantile parts exceed ${MAX_QUANTILE_BITS} bits`);
  }
  if (!Array.isArray(input.valuesCents) || input.valuesCents.length === 0) {
    throw new TypeError("valuesCents must be a non-empty array");
  }
  if (input.valuesCents.length > MAX_VALUES) {
    throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  }
  for (let i = 0; i < input.valuesCents.length; i++) {
    const value = input.valuesCents[i];
    if (typeof value !== "bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(value) > MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
  }

  const sorted = [...input.valuesCents].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const n = sorted.length;
  const pNum = input.quantileNumerator;
  const pDen = input.quantileDenominator;

  let lowerIndex: number;
  let upperIndex: number;
  let exactNumerator: bigint;
  let exactDenominator: bigint;

  if (input.method === "nearest-rank") {
    // Menor valor com pelo menos p da amostra <= ele; p=0 é o mínimo.
    const rank = pNum === 0n ? 1n : (pNum * BigInt(n) + pDen - 1n) / pDen;
    lowerIndex = upperIndex = Number(rank) - 1;
    exactNumerator = sorted[lowerIndex] as bigint;
    exactDenominator = 1n;
  } else {
    // linear: posição p*(n-1) sobre a ordenada, interpolação exata.
    const posNum = pNum * BigInt(n - 1);
    lowerIndex = Number(posNum / pDen);
    const frac = posNum % pDen;
    if (frac === 0n || lowerIndex >= n - 1) {
      upperIndex = lowerIndex;
      exactNumerator = sorted[lowerIndex] as bigint;
      exactDenominator = 1n;
    } else {
      upperIndex = lowerIndex + 1;
      const lo = sorted[lowerIndex] as bigint;
      const hi = sorted[upperIndex] as bigint;
      exactNumerator = lo * (pDen - frac) + hi * frac;
      exactDenominator = pDen;
      const g = gcd(exactNumerator, exactDenominator);
      if (g > 1n) { exactNumerator /= g; exactDenominator /= g; }
    }
  }

  return {
    quantileCents: roundRational(exactNumerator, exactDenominator, input.rounding),
    exactNumerator, exactDenominator, count: n,
    method: input.method, rounding: input.rounding,
    sortedValuesCents: sorted, lowerIndex, upperIndex,
  };
}
