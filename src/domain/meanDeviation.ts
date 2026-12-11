// Spec 064 — desvio absoluto médio em torno da média exato.
// D = (1/n)*Σ|xi-média|, racional exato reduzido, sem float.
// Com S = Σ|n*xi-soma|, D = S/n² (sem média fracionária intermediária).
// Série pode ter sinais (saldos); duplicados contam; n=1 => D=0.
// População/janela/escala oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada.
export type MeanDeviationRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface MeanDeviationInput { valuesCents: bigint[]; scaleDigits: number; rounding: MeanDeviationRounding; }
export interface MeanDeviationResult {
  numerator: bigint; denominator: bigint; // D reduzido, em centavos
  scaled: bigint; isExactScaled: boolean; // D * 10^scaleDigits arredondado
  scaledAbsoluteSum: bigint; // S = Σ|n*xi-soma|; D = S/n²
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; sortedAscending: bigint[];
  min: bigint; max: bigint; range: bigint;
  count: number; scaleDigits: number; rounding: MeanDeviationRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => { const a=v<0n?-v:v; return a===0n?0n:BigInt(a.toString(2).length); };
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] { // den > 0
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: MeanDeviationRounding): [bigint, boolean] {
  // num >= 0 aqui (D não-negativo)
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
export function meanDeviation(input: MeanDeviationInput): MeanDeviationResult {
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
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  const n = values.length, nb = BigInt(n);
  const sortedAscending = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  let scaledAbsoluteSum=0n;
  for (const v of values){ const d = nb*v - sum; scaledAbsoluteSum += d<0n?-d:d; }
  const [numerator, denominator] = reduce(scaledAbsoluteSum, nb*nb);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const [meanNumerator, meanDenominator] = reduce(sum, nb);
  const min = sortedAscending[0], max = sortedAscending[n-1];
  return { numerator, denominator, scaled, isExactScaled,
    scaledAbsoluteSum, meanNumerator, meanDenominator,
    sum, sortedAscending, min, max, range: max-min,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
