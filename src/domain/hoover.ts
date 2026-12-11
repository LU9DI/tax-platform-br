// Spec 056 — mecânica pura do índice de Hoover (Robin Hood) exato.
// Série não-negativa, S=Σx, média μ=S/n:
// H = Σ|xi−μ| / (2S) = Σ|n·xi−S| / (2n·S), racional exato em
// [0,(n−1)/n]; fração da soma a redistribuir p/ igualdade perfeita.
// Sem float, nenhuma regra legal hardcoded; população/janela/escala/
// arredondamento oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada (ordenação sobre cópia).
export type HooverRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface HooverInput { valuesCents: bigint[]; scaleDigits: number; rounding: HooverRounding; }
export interface HooverResult {
  hooverScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  hooverNumerator: bigint; hooverDenominator: bigint;
  absDeviationNumerator: bigint; absDeviationDenominator: bigint;
  excessNumerator: bigint; excessDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; scaledAbsDeviationSum: bigint;
  aboveMeanCount: number; belowMeanCount: number; atMeanCount: number;
  sortedValues: bigint[]; min: bigint; max: bigint;
  count: number; rounding: HooverRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: HooverRounding): [bigint, boolean] {
  // t = num/den · 10^scaleDigits, num >= 0, den > 0.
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
export function hoover(input: HooverInput): HooverResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be an array with at least 1 value");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for hoover`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  if (sum===0n) throw new RangeError("hoover undefined when the sum is zero");
  const n = values.length, bn = BigInt(n);
  let scaledAbsDeviationSum=0n, aboveMeanCount=0, belowMeanCount=0, atMeanCount=0;
  for (const v of values){
    const d = bn*v - sum; // n·(v−μ), sinal = posição vs média
    scaledAbsDeviationSum += d<0n?-d:d;
    if (d>0n) aboveMeanCount++; else if (d<0n) belowMeanCount++; else atMeanCount++;
  }
  const [hooverNumerator, hooverDenominator] = reduce(scaledAbsDeviationSum, 2n*bn*sum);
  const [absDeviationNumerator, absDeviationDenominator] = reduce(scaledAbsDeviationSum, bn);
  // Excesso acima da média = H·S = Σ|n·xi−S|/(2n), montante a redistribuir.
  const [excessNumerator, excessDenominator] = reduce(scaledAbsDeviationSum, 2n*bn);
  const [meanNumerator, meanDenominator] = reduce(sum, bn);
  const [hooverScaled, isExactScaled] = roundScaled(hooverNumerator, hooverDenominator, input.scaleDigits, input.rounding);
  const sortedValues = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  return { hooverScaled, scaleDigits: input.scaleDigits, isExactScaled,
    hooverNumerator, hooverDenominator,
    absDeviationNumerator, absDeviationDenominator,
    excessNumerator, excessDenominator,
    meanNumerator, meanDenominator, sum, scaledAbsDeviationSum,
    aboveMeanCount, belowMeanCount, atMeanCount,
    sortedValues, min: sortedValues[0], max: sortedValues[n-1],
    count: n, rounding: input.rounding };
}
