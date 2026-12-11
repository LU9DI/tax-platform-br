// Spec 111 — NNT exato, modulo puro.
// NNT assinado = 1/RD, RD = TP/(TP+FN) - FP/(FP+TN) em [-1,1]
// (spec 110); |NNT| >= 1 quando definido. Indefinido se grupo
// vazio ou RD=0: RangeError, nunca 0/infinito disfarcado.
// Sinal preservado; beneficio/dano nao assumido (gate).
export type NntRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface NntInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: NntRounding;
}
export interface NntResult {
  numerator: bigint; denominator: bigint;
  absoluteNumerator: bigint; absoluteDenominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"positive";
  riskDifferenceNumerator: bigint; riskDifferenceDenominator: bigint;
  riskPositiveNumerator: bigint; riskPositiveDenominator: bigint;
  riskNegativeNumerator: bigint; riskNegativeDenominator: bigint;
  rawRiskDifferenceNumerator: bigint; rawRiskDifferenceDenominator: bigint;
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: NntRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  // den pode vir negativo (reciproco de RD negativo): normaliza.
  if (den<0n) { num=-num; den=-den; }
  if (num===0n) return [0n,1n];
  const g=gcd(num<0n?-num:num,den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: NntRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den; // q truncado p/ zero
  if (rem===0n) return [q, true];
  if (r==="truncate") return [q, false];
  if (r==="floor") return [rem<0n?q-1n:q, false];
  if (r==="ceil") return [rem>0n?q+1n:q, false];
  const sign = rem<0n?-1n:1n;
  const twice = 2n*(rem<0n?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [q+sign, false];
  if (r==="half-up") return [q+sign, false]; // empate p/ longe de zero
  return [q%2n===0n?q:q+sign, false];
}
export function nntExato(input: NntInput): NntResult {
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
  const roundings: NntRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  if (tp+fn===0n) throw new RangeError("TP+FN must be > 0 (positive risk undefined otherwise)");
  if (fp+tn===0n) throw new RangeError("FP+TN must be > 0 (negative risk undefined otherwise)");
  const rawRdNum = tp*(fp+tn) - fp*(tp+fn);
  const rawRdDen = (tp+fn)*(fp+tn);
  if (rawRdNum===0n) throw new RangeError("risk difference is 0 (NNT undefined, not 0 or infinity)");
  const [num, den] = reduce(rawRdDen, rawRdNum); // 1/RD
  const [rdNum, rdDen] = reduce(rawRdNum, rawRdDen);
  const [rpNum, rpDen] = reduce(tp, tp+fn);
  const [rnNum, rnDen] = reduce(fp, fp+tn);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den,
    absoluteNumerator: num<0n?-num:num, absoluteDenominator: den,
    scaled, isExactScaled,
    classification: num<0n?"negative":"positive",
    riskDifferenceNumerator: rdNum, riskDifferenceDenominator: rdDen,
    riskPositiveNumerator: rpNum, riskPositiveDenominator: rpDen,
    riskNegativeNumerator: rnNum, riskNegativeDenominator: rnDen,
    rawRiskDifferenceNumerator: rawRdNum, rawRiskDifferenceDenominator: rawRdDen,
    total: tp+tn+fp+fn,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
