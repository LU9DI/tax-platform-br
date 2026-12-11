// Spec 058 — mecânica pura da razão de concentração top-k (CRk) exata.
// CRk = (soma dos k maiores xi)/S ∈ (0,1], racional exato, S = Σxi > 0,
// k parametrizado obrigatório (1..n), nenhum k/limiar hardcoded.
// Sem float; população/janela/k/escala/arredondamento oficiais são
// gate V-01..V-06 (spec). Entrada nunca mutada (ordenação sobre cópia).
// Empate no corte não altera a soma; contagens do empate são auditáveis.
export type ConcentrationRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ConcentrationInput { valuesCents: bigint[]; k: number; scaleDigits: number; rounding: ConcentrationRounding; }
export interface ConcentrationResult {
  crScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  crNumerator: bigint; crDenominator: bigint;
  restNumerator: bigint; restDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  topKSum: bigint; restSum: bigint; sum: bigint;
  topValues: bigint[]; sortedValues: bigint[];
  cutoffValue: bigint; nextValue: bigint|null;
  countAboveCutoff: number; countAtCutoff: number;
  min: bigint; max: bigint;
  count: number; k: number; rounding: ConcentrationRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ConcentrationRounding): [bigint, boolean] {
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
export function concentrationRatio(input: ConcentrationInput): ConcentrationResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["k","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, k, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.k)) throw new TypeError("k must be an integer (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be an array with at least 1 value");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  if (input.k<1||input.k>values.length) throw new RangeError("k must be 1..valuesCents.length");
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for concentration ratio`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  if (sum===0n) throw new RangeError("concentration ratio undefined when the sum is zero");
  const sortedValues = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = values.length, bn = BigInt(n);
  const topValues = sortedValues.slice(n-input.k).reverse();
  const topKSum = topValues.reduce((a,v)=>a+v,0n);
  const restSum = sum-topKSum;
  const cutoffValue = topValues[input.k-1];
  const nextValue = input.k<n ? sortedValues[n-input.k-1] : null;
  let countAboveCutoff=0, countAtCutoff=0;
  for (const v of values) { if (v>cutoffValue) countAboveCutoff++; else if (v===cutoffValue) countAtCutoff++; }
  const [crNumerator, crDenominator] = reduce(topKSum, sum);
  const [restNumerator, restDenominator] = reduce(restSum, sum);
  const [meanNumerator, meanDenominator] = reduce(sum, bn);
  const [crScaled, isExactScaled] = roundScaled(crNumerator, crDenominator, input.scaleDigits, input.rounding);
  return { crScaled, scaleDigits: input.scaleDigits, isExactScaled,
    crNumerator, crDenominator, restNumerator, restDenominator,
    meanNumerator, meanDenominator, topKSum, restSum, sum,
    topValues, sortedValues, cutoffValue, nextValue,
    countAboveCutoff, countAtCutoff,
    min: sortedValues[0], max: sortedValues[n-1],
    count: n, k: input.k, rounding: input.rounding };
}
