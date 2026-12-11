// Spec 103 — Acuracia balanceada exata, modulo puro.
// BA = (TP/(TP+FN) + TN/(TN+FP))/2 em [0,1]; complemento = 1-BA.
// TP+FN=0 ou TN+FP=0 => indefinida: RangeError, nunca disfarcado.
// Estatistica descritiva apenas (gate V-01..V-06).
export type AcuraciaBalanceadaRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface AcuraciaBalanceadaInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: AcuraciaBalanceadaRounding;
}
export interface AcuraciaBalanceadaResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"below-half"|"half"|"above-half"|"one";
  complementNumerator: bigint; complementDenominator: bigint;
  sensitivityNumerator: bigint; sensitivityDenominator: bigint;
  specificityNumerator: bigint; specificityDenominator: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: AcuraciaBalanceadaRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n,1n];
  const g=gcd(num,den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: AcuraciaBalanceadaRounding): [bigint, boolean] {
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
export function acuraciaBalanceadaExata(input: AcuraciaBalanceadaInput): AcuraciaBalanceadaResult {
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
  const roundings: AcuraciaBalanceadaRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const pos=tp+fn, neg=tn+fp;
  if (pos===0n) throw new RangeError("truePositives+falseNegatives must be > 0 (balanced accuracy undefined otherwise)");
  if (neg===0n) throw new RangeError("trueNegatives+falsePositives must be > 0 (balanced accuracy undefined otherwise)");
  const [num, den] = reduce(tp*neg + tn*pos, 2n*pos*neg);
  const [cNum, cDen] = reduce(den-num, den);
  const [sNum, sDen] = reduce(tp, pos);
  const [eNum, eDen] = reduce(tn, neg);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"one":2n*num===den?"half":2n*num>den?"above-half":"below-half",
    complementNumerator: cNum, complementDenominator: cDen,
    sensitivityNumerator: sNum, sensitivityDenominator: sDen,
    specificityNumerator: eNum, specificityDenominator: eDen,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
