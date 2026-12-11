// Spec 096 — Indice J de Youden exato, modulo puro.
// J = sensibilidade + especificidade - 1
//   = TP/(TP+FN) + TN/(TN+FP) - 1 = (TP*TN-FP*FN)/((TP+FN)(TN+FP))
// em [-1,1]. Fracoes reduzidas, sem float. Estatistica descritiva
// apenas: nao e regra, aliquota nem limiar oficial (gate V-01..V-06).
export type YoudenRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface YoudenInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: YoudenRounding;
}
export interface YoudenResult {
  numerator: bigint; denominator: bigint; // J reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"zero"|"positive"|"perfect";
  sensitivityNumerator: bigint; sensitivityDenominator: bigint;
  specificityNumerator: bigint; specificityDenominator: bigint;
  positivesTotal: bigint; negativesTotal: bigint; total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: YoudenRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: YoudenRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  const neg = scaled<0n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [neg?q-1n:q, false];
  if (r==="ceil") return [neg?q:q+1n, false];
  const twice = 2n*(neg?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [neg?q-1n:q+1n, false];
  if (r==="half-up") return [neg?q:q+1n, false];
  return [q%2n===0n?q:(neg?q-1n:q+1n), false];
}
export function youdenExato(input: YoudenInput): YoudenResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["falseNegatives","falsePositives","rounding","scaleDigits","trueNegatives","truePositives"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  for (const k of ["truePositives","trueNegatives","falsePositives","falseNegatives"] as const){
    if (typeof input[k]!=="bigint") throw new TypeError(`${k} must be a bigint`);
    if (input[k]<0n) throw new RangeError(`${k} must be >= 0`);
    if (bitLength(input[k])>MAX_COUNT_BITS) throw new RangeError(`${k} exceeds ${MAX_COUNT_BITS} bits`);
  }
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: YoudenRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const positivesTotal = tp+fn, negativesTotal = tn+fp;
  if (positivesTotal===0n) throw new RangeError("positives total must be > 0 (sensitivity undefined)");
  if (negativesTotal===0n) throw new RangeError("negatives total must be > 0 (specificity undefined)");
  const [num, den] = reduce(tp*tn-fp*fn, positivesTotal*negativesTotal);
  const [sensitivityNumerator, sensitivityDenominator] = reduce(tp, positivesTotal);
  const [specificityNumerator, specificityDenominator] = reduce(tn, negativesTotal);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===den?"perfect":num>0n?"positive":num===0n?"zero":"negative",
    sensitivityNumerator, sensitivityDenominator,
    specificityNumerator, specificityDenominator,
    positivesTotal, negativesTotal, total: positivesTotal+negativesTotal,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
