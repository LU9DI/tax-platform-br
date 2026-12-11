// Spec 055 — mecânica pura do índice de Gini exato.
// Série não-negativa ordenada x_(1)≤…≤x_(n):
// G = (2·Σ i·x_(i) − (n+1)·Σx) / (n·Σx), racional exato em [0,(n−1)/n].
// Correção amostral (kind="sample"): G* = n/(n−1)·G ∈ [0,1], exige n≥2.
// Sem float, nenhuma regra legal hardcoded; população/janela/tipo/
// escala/arredondamento oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada (ordenação sobre cópia).
export type GiniRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export type GiniKind = "population"|"sample";
export interface GiniInput { valuesCents: bigint[]; kind: GiniKind; scaleDigits: number; rounding: GiniRounding; }
export interface GiniResult {
  giniScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  giniNumerator: bigint; giniDenominator: bigint;
  populationNumerator: bigint; populationDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; rankWeightedSum: bigint;
  sortedValues: bigint[]; min: bigint; max: bigint;
  count: number; kind: GiniKind; rounding: GiniRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: GiniRounding): [bigint, boolean] {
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
export function gini(input: GiniInput): GiniResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["kind","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, kind, scaleDigits, rounding }");
  if (!["population","sample"].includes(input.kind)) throw new TypeError("kind must be population|sample (no default)");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be an array with at least 1 value");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  if (input.kind==="sample"&&values.length<2) throw new RangeError("sample-corrected gini requires at least 2 values");
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for gini`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  if (sum===0n) throw new RangeError("gini undefined when the sum is zero");
  const sortedValues = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = values.length, bn = BigInt(n);
  let rankWeightedSum=0n;
  for (let i=0;i<n;i++) rankWeightedSum += BigInt(i+1)*sortedValues[i];
  const num = 2n*rankWeightedSum - (bn+1n)*sum; // >= 0
  const [populationNumerator, populationDenominator] = reduce(num, bn*sum);
  let giniNumerator: bigint, giniDenominator: bigint;
  if (input.kind==="population") {
    giniNumerator = populationNumerator; giniDenominator = populationDenominator;
  } else {
    [giniNumerator, giniDenominator] = reduce(bn*populationNumerator, (bn-1n)*populationDenominator);
  }
  const [meanNumerator, meanDenominator] = reduce(sum, bn);
  const [giniScaled, isExactScaled] = roundScaled(giniNumerator, giniDenominator, input.scaleDigits, input.rounding);
  return { giniScaled, scaleDigits: input.scaleDigits, isExactScaled,
    giniNumerator, giniDenominator, populationNumerator, populationDenominator,
    meanNumerator, meanDenominator, sum, rankWeightedSum,
    sortedValues, min: sortedValues[0], max: sortedValues[n-1],
    count: n, kind: input.kind, rounding: input.rounding };
}
