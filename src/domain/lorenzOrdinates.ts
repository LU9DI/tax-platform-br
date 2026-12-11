// Spec 061 — ordenadas exatas da curva de Lorenz.
// Série não-negativa ordenada crescente; L(k/n) = soma acumulada até k / S,
// racional exato reduzido, 0 <= L(k/n) <= k/n, L(1) = 1. Também o maior
// afastamento vertical da diagonal max_k (k/n - L(k/n)). Nenhum limiar
// hardcoded; sem float; população/janela/escala/arredondamento oficiais
// são gate V-01..V-06 (spec). Entrada nunca mutada (ordenação sobre cópia).
export type LorenzRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface LorenzInput { valuesCents: bigint[]; scaleDigits: number; rounding: LorenzRounding; }
export interface LorenzOrdinate {
  rank: number; value: bigint; cumulativeSum: bigint;
  populationNumerator: bigint; populationDenominator: bigint;
  ordinateNumerator: bigint; ordinateDenominator: bigint;
  ordinateScaled: bigint; isExactScaled: boolean;
}
export interface LorenzResult {
  ordinates: LorenzOrdinate[];
  maxGapNumerator: bigint; maxGapDenominator: bigint; maxGapRank: number;
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; sortedAscending: bigint[];
  min: bigint; max: bigint;
  count: number; scaleDigits: number; rounding: LorenzRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: LorenzRounding): [bigint, boolean] {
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
export function lorenzOrdinates(input: LorenzInput): LorenzResult {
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
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for Lorenz ordinates`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  if (sum===0n) throw new RangeError("Lorenz ordinates undefined when the sum is zero");
  const sortedAscending = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = values.length;
  const ordinates: LorenzOrdinate[] = [];
  let cumulativeSum=0n;
  // maior afastamento k/n - cum/S = (k*S - n*cum)/(n*S); numerador >= 0
  let maxGapNum=0n, maxGapRank=n;
  for (let i=0;i<n;i++){
    cumulativeSum += sortedAscending[i];
    const k = i+1;
    const [populationNumerator, populationDenominator] = reduce(BigInt(k), BigInt(n));
    const [ordinateNumerator, ordinateDenominator] = reduce(cumulativeSum, sum);
    const [ordinateScaled, isExactScaled] = roundScaled(ordinateNumerator, ordinateDenominator, input.scaleDigits, input.rounding);
    ordinates.push({ rank: k, value: sortedAscending[i], cumulativeSum,
      populationNumerator, populationDenominator,
      ordinateNumerator, ordinateDenominator,
      ordinateScaled, isExactScaled });
    const gapNum = BigInt(k)*sum - BigInt(n)*cumulativeSum;
    if (gapNum>maxGapNum){ maxGapNum=gapNum; maxGapRank=k; }
  }
  const [maxGapNumerator, maxGapDenominator] = reduce(maxGapNum, BigInt(n)*sum);
  if (maxGapNum===0n) maxGapRank=n; // igualdade total ou n=1: afastamento 0
  const [meanNumerator, meanDenominator] = reduce(sum, BigInt(n));
  return { ordinates,
    maxGapNumerator, maxGapDenominator, maxGapRank,
    meanNumerator, meanDenominator,
    sum, sortedAscending,
    min: sortedAscending[0], max: sortedAscending[n-1],
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
