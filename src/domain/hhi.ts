// Spec 057 — mecânica pura do HHI exato.
// H = Σ (xi/S)² = Σxi²/S² ∈ [1/n,1], racional exato, S = Σxi > 0.
// Normalizado (kind="normalized"): H* = (n·Σxi²−S²)/((n−1)·S²) ∈ [0,1].
// Sem float, nenhum limiar hardcoded; população/janela/tipo/escala/
// arredondamento oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada (ordenação sobre cópia).
export type HhiRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export type HhiKind = "raw"|"normalized";
export interface HhiInput { valuesCents: bigint[]; kind: HhiKind; scaleDigits: number; rounding: HhiRounding; }
export interface HhiResult {
  hhiScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  hhiNumerator: bigint; hhiDenominator: bigint;
  rawNumerator: bigint; rawDenominator: bigint;
  effectiveNumerator: bigint; effectiveDenominator: bigint;
  largestShareNumerator: bigint; largestShareDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; sumSquares: bigint;
  sortedValues: bigint[]; min: bigint; max: bigint;
  count: number; kind: HhiKind; rounding: HhiRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] { // den > 0
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: HhiRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den, rem = scaled%den;
  if (rem===0n) return [q, true];
  if (r==="truncate"||r==="floor") return [q, false];
  if (r==="ceil") return [q+1n, false];
  const twice = 2n*rem;
  if (twice<den) return [q, false];
  if (twice>den) return [q+1n, false];
  if (r==="half-up") return [q+1n, false];
  return [q%2n===0n?q:q+1n, false];
}
export function hhi(input: HhiInput): HhiResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["kind","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, kind, scaleDigits, rounding }");
  if (!["raw","normalized"].includes(input.kind)) throw new TypeError("kind must be raw|normalized (no default)");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be an array with at least 1 value");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  if (input.kind==="normalized"&&values.length<2) throw new RangeError("normalized hhi requires at least 2 values");
  let sum=0n, sumSquares=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for hhi`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v; sumSquares+=v*v;
  }
  if (sum===0n) throw new RangeError("hhi undefined when the sum is zero");
  const sortedValues = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = values.length, bn = BigInt(n);
  const [rawNumerator, rawDenominator] = reduce(sumSquares, sum*sum);
  let hhiNumerator: bigint, hhiDenominator: bigint;
  if (input.kind==="raw") {
    hhiNumerator = rawNumerator; hhiDenominator = rawDenominator;
  } else {
    [hhiNumerator, hhiDenominator] = reduce(bn*sumSquares - sum*sum, (bn-1n)*sum*sum);
  }
  const [effectiveNumerator, effectiveDenominator] = reduce(sum*sum, sumSquares);
  const [largestShareNumerator, largestShareDenominator] = reduce(sortedValues[n-1], sum);
  const [meanNumerator, meanDenominator] = reduce(sum, bn);
  const [hhiScaled, isExactScaled] = roundScaled(hhiNumerator, hhiDenominator, input.scaleDigits, input.rounding);
  return { hhiScaled, scaleDigits: input.scaleDigits, isExactScaled,
    hhiNumerator, hhiDenominator, rawNumerator, rawDenominator,
    effectiveNumerator, effectiveDenominator,
    largestShareNumerator, largestShareDenominator,
    meanNumerator, meanDenominator, sum, sumSquares,
    sortedValues, min: sortedValues[0], max: sortedValues[n-1],
    count: n, kind: input.kind, rounding: input.rounding };
}
