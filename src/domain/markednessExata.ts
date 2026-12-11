// Spec 104 — Markedness (deltaP) exata, modulo puro.
// MK = TP/(TP+FP) + TN/(TN+FN) - 1 em [-1,1].
// TP+FP=0 ou TN+FN=0 => indefinida: RangeError, nunca disfarcado.
// Estatistica descritiva apenas (gate V-01..V-06).
export type MarkednessRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface MarkednessInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: MarkednessRounding;
}
export interface MarkednessResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "minus-one"|"negative"|"zero"|"positive"|"one";
  ppvNumerator: bigint; ppvDenominator: bigint;
  npvNumerator: bigint; npvDenominator: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: MarkednessRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n,1n];
  const g=gcd(num<0n?-num:num,den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: MarkednessRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den; // BigInt: q truncado p/ zero, rem tem sinal de num
  if (rem===0n) return [q, true];
  const step = num<0n?-1n:1n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [num<0n?q-1n:q, false];
  if (r==="ceil") return [num<0n?q:q+1n, false];
  const twice = 2n*(rem<0n?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [q+step, false];
  if (r==="half-up") return [q+step, false]; // empate p/ longe de zero
  return [q%2n===0n?q:q+step, false];
}
export function markednessExata(input: MarkednessInput): MarkednessResult {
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
  const roundings: MarkednessRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const predPos=tp+fp, predNeg=tn+fn;
  if (predPos===0n) throw new RangeError("truePositives+falsePositives must be > 0 (markedness undefined otherwise)");
  if (predNeg===0n) throw new RangeError("trueNegatives+falseNegatives must be > 0 (markedness undefined otherwise)");
  const [num, den] = reduce(tp*predNeg + tn*predPos - predPos*predNeg, predPos*predNeg);
  const [pNum, pDen] = reduce(tp, predPos);
  const [nNum, nDen] = reduce(tn, predNeg);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"one":num===-den?"minus-one":num>0n?"positive":"negative",
    ppvNumerator: pNum, ppvDenominator: pDen,
    npvNumerator: nNum, npvDenominator: nDen,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
