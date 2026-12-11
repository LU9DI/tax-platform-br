// Spec 098 — Razao de verossimilhanca positiva (LR+) exata, modulo puro.
// LR+ = [TP/(TP+FN)]/[FP/(TN+FP)] = TP*(TN+FP)/(FP*(TP+FN)) >= 0.
// FP=0 ou TP+FN=0 => infinita/indefinida: RangeError, nunca infinito.
// Estatistica descritiva apenas (gate V-01..V-06).
export type LrPositivoRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface LrPositivoInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: LrPositivoRounding;
}
export interface LrPositivoResult {
  numerator: bigint; denominator: bigint; // LR+ reduzida, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"below-one"|"one"|"above-one";
  sensitivityNumerator: bigint; sensitivityDenominator: bigint;
  falsePositiveRateNumerator: bigint; falsePositiveRateDenominator: bigint;
  numeratorProduct: bigint; denominatorProduct: bigint;
  positivesTotal: bigint; negativesTotal: bigint; total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: LrPositivoRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n,1n];
  const g=gcd(num,den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: LrPositivoRounding): [bigint, boolean] {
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
export function lrPositivoExato(input: LrPositivoInput): LrPositivoResult {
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
  const roundings: LrPositivoRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  if (fp===0n) throw new RangeError("falsePositives must be > 0 (LR+ infinite/undefined otherwise)");
  if (tp+fn===0n) throw new RangeError("truePositives+falseNegatives must be > 0 (sensitivity undefined otherwise)");
  const numeratorProduct = tp*(tn+fp), denominatorProduct = fp*(tp+fn);
  const [num, den] = reduce(numeratorProduct, denominatorProduct);
  const [sNum, sDen] = reduce(tp, tp+fn);
  const [fNum, fDen] = reduce(fp, tn+fp);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"one":num>den?"above-one":"below-one",
    sensitivityNumerator: sNum, sensitivityDenominator: sDen,
    falsePositiveRateNumerator: fNum, falsePositiveRateDenominator: fDen,
    numeratorProduct, denominatorProduct,
    positivesTotal: tp+fn, negativesTotal: tn+fp, total: tp+tn+fp+fn,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
