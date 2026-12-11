// Spec 093 — F1 exato, modulo puro.
// P = TP/(TP+FP), R = TP/(TP+FN), F1 = 2TP/(2TP+FP+FN) em [0,1]:
// 0 quando TP=0, 1 quando FP=FN=0. Fracoes reduzidas, sem float.
// Estatistica descritiva apenas: nao e regra, aliquota nem
// definicao oficial de classe/limiar (gate V-01..V-06).
export type F1Rounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface F1Input {
  truePositives: bigint; falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: F1Rounding;
}
export interface F1Result {
  numerator: bigint; denominator: bigint; // F1 reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"partial"|"perfect";
  precisionNumerator: bigint; precisionDenominator: bigint;
  recallNumerator: bigint; recallDenominator: bigint;
  truePositives: bigint; falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: F1Rounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: F1Rounding): [bigint, boolean] {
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
export function f1Exato(input: F1Input): F1Result {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["falseNegatives","falsePositives","rounding","scaleDigits","truePositives"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  for (const k of ["truePositives","falsePositives","falseNegatives"] as const){
    if (typeof input[k]!=="bigint") throw new TypeError(`${k} must be a bigint`);
    if (input[k]<0n) throw new RangeError(`${k} must be >= 0`);
    if (bitLength(input[k])>MAX_COUNT_BITS) throw new RangeError(`${k} exceeds ${MAX_COUNT_BITS} bits`);
  }
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: F1Rounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp = input.truePositives, fp = input.falsePositives, fn = input.falseNegatives;
  if (tp+fp===0n) throw new RangeError("truePositives+falsePositives must be > 0 (precision undefined)");
  if (tp+fn===0n) throw new RangeError("truePositives+falseNegatives must be > 0 (recall undefined)");
  const [num, den] = reduce(2n*tp, 2n*tp+fp+fn);
  const [precisionNumerator, precisionDenominator] = reduce(tp, tp+fp);
  const [recallNumerator, recallDenominator] = reduce(tp, tp+fn);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"perfect":"partial",
    precisionNumerator, precisionDenominator,
    recallNumerator, recallDenominator,
    truePositives: tp, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
