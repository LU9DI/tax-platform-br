// Spec 078 — razao P90/P10 exata (modulo puro).
// Percentil 90 dividido pelo percentil 10, interpolacao linear
// exata sobre posicao p*(n-1) (definicao declarada desta fatia,
// nao oficial). Razao >= 1; =1 decis iguais. Fracao exata
// reduzida, sem float. Estatistica descritiva apenas: nao e
// regra, aliquota nem definicao oficial de renda (gate V-01..V-06).
export type DecileRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface DecileRatioInput {
  valuesCents: bigint[]; scaleDigits: number; rounding: DecileRounding;
}
export interface DecileRatioResult {
  numerator: bigint; denominator: bigint; // razao reduzida, den > 0, >= 1
  scaled: bigint; isExactScaled: boolean;
  classification: "equal-deciles"|"unequal-deciles";
  p10Numerator: bigint; p10Denominator: bigint; // centavos, reduzido
  p90Numerator: bigint; p90Denominator: bigint;
  sumCents: bigint; zeroCount: number;
  count: number; scaleDigits: number; rounding: DecileRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: DecileRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  if (r==="truncate"||r==="floor") return [q, false];
  if (r==="ceil") return [q+1n, false];
  const twice = 2n*rem;
  if (twice<den) return [q, false];
  if (twice>den) return [q+1n, false];
  if (r==="half-up") return [q+1n, false];
  return [q%2n===0n?q:q+1n, false];
}
// Percentil pNum/10: posicao p*(n-1), interpolacao linear exata.
// Retorna [numerador, 10] em centavos (sem reduzir).
function percentileTimes10(sorted: bigint[], pNum: number): bigint {
  const posNum = pNum * (sorted.length - 1); // sobre 10
  const lo = Math.floor(posNum / 10); const rem = posNum % 10;
  if (rem === 0) return 10n * sorted[lo];
  return BigInt(10 - rem) * sorted[lo] + BigInt(rem) * sorted[lo + 1];
}
export function decileRatio(input: DecileRatioInput): DecileRatioResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<10) throw new TypeError("valuesCents must be an array with at least 10 values (one per decile)");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sumCents=0n, zeroCount=0;
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumCents += v; if (v===0n) zeroCount++;
  }
  const sorted = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const p10x10 = percentileTimes10(sorted, 1);
  const p90x10 = percentileTimes10(sorted, 9);
  if (p10x10===0n) throw new RangeError("P10 must be > 0 (ratio undefined/infinite)");
  const [numerator, denominator] = reduce(p90x10, p10x10);
  const [p10Numerator, p10Denominator] = reduce(p10x10, 10n);
  const [p90Numerator, p90Denominator] = reduce(p90x10, 10n);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return { numerator, denominator, scaled, isExactScaled,
    classification: numerator===denominator?"equal-deciles":"unequal-deciles",
    p10Numerator, p10Denominator, p90Numerator, p90Denominator,
    sumCents, zeroCount,
    count: sorted.length, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
