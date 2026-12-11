// Spec 060 — mecânica pura do índice de Rosenbluth/Hall–Tideman exato.
// R = S/(2W - S), S = soma, W = Σ posto_i·x_(i) com x ordenado decrescente
// e postos 1..n. Racional exato, 1/n <= R <= 1. Nenhum limiar hardcoded;
// sem float; população/janela/escala/arredondamento oficiais são gate
// V-01..V-06 (spec). Entrada nunca mutada (ordenação sobre cópia).
export type RosenbluthRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface RosenbluthInput { valuesCents: bigint[]; scaleDigits: number; rounding: RosenbluthRounding; }
export interface RosenbluthResult {
  indexScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  indexNumerator: bigint; indexDenominator: bigint;
  reciprocalNumerator: bigint; reciprocalDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; weightedRankSum: bigint;
  sortedDescending: bigint[];
  min: bigint; max: bigint;
  count: number; rounding: RosenbluthRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: RosenbluthRounding): [bigint, boolean] {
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
export function rosenbluthIndex(input: RosenbluthInput): RosenbluthResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for Rosenbluth index`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  if (sum===0n) throw new RangeError("Rosenbluth index undefined when the sum is zero");
  const sortedDescending = [...values].sort((a,b)=>a>b?-1:a<b?1:0);
  const n = values.length;
  let weightedRankSum=0n;
  for (let i=0;i<n;i++) weightedRankSum += BigInt(i+1)*sortedDescending[i];
  const den = 2n*weightedRankSum - sum; // > 0 pois W >= S (posto >= 1)
  const [indexNumerator, indexDenominator] = reduce(sum, den);
  const [reciprocalNumerator, reciprocalDenominator] = reduce(den, sum);
  const [meanNumerator, meanDenominator] = reduce(sum, BigInt(n));
  const [indexScaled, isExactScaled] = roundScaled(indexNumerator, indexDenominator, input.scaleDigits, input.rounding);
  return { indexScaled, scaleDigits: input.scaleDigits, isExactScaled,
    indexNumerator, indexDenominator,
    reciprocalNumerator, reciprocalDenominator,
    meanNumerator, meanDenominator,
    sum, weightedRankSum, sortedDescending,
    min: sortedDescending[n-1], max: sortedDescending[0],
    count: n, rounding: input.rounding };
}
