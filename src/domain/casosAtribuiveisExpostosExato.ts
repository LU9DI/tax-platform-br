// Spec 121 — Casos atribuiveis nos expostos exatos, modulo puro.
// casos = (TP+FN) * AR_e, AR_e = TP/(TP+FN) - FP/(FP+TN),
// ou seja TP - (TP+FN)*FP/(FP+TN) = (TP*TN - FN*FP)/(FP+TN).
// Distinto dos casos populacionais (119, escala com a populacao
// total) e do EIN (120, reciproco do AR_e): aqui e a contagem
// (fracionaria exata) de casos atribuiveis entre os expostos;
// escala com os expostos, |casos| <= TP+FN, zero e valido.
// Sinal preservado; causalidade nao assumida (gate).
export type CasosAtribuiveisExpostosRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface CasosAtribuiveisExpostosInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: CasosAtribuiveisExpostosRounding;
}
export interface CasosAtribuiveisExpostosResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"zero"|"positive";
  attributableRiskExposedNumerator: bigint; attributableRiskExposedDenominator: bigint;
  expectedExposedNumerator: bigint; expectedExposedDenominator: bigint;
  exposed: bigint;
  prevalenceNumerator: bigint; prevalenceDenominator: bigint;
  populationRiskNumerator: bigint; populationRiskDenominator: bigint;
  riskPositiveNumerator: bigint; riskPositiveDenominator: bigint;
  riskNegativeNumerator: bigint; riskNegativeDenominator: bigint;
  rawNumerator: bigint; rawDenominator: bigint;
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: CasosAtribuiveisExpostosRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (den<0n) { num=-num; den=-den; }
  if (num===0n) return [0n,1n];
  const g=gcd(num<0n?-num:num,den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: CasosAtribuiveisExpostosRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  if (r==="truncate") return [q, false];
  if (r==="floor") return [rem<0n?q-1n:q, false];
  if (r==="ceil") return [rem>0n?q+1n:q, false];
  const sign = rem<0n?-1n:1n;
  const twice = 2n*(rem<0n?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [q+sign, false];
  if (r==="half-up") return [q+sign, false];
  return [q%2n===0n?q:q+sign, false];
}
export function casosAtribuiveisExpostosExato(input: CasosAtribuiveisExpostosInput): CasosAtribuiveisExpostosResult {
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
  const roundings: CasosAtribuiveisExpostosRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  if (tp+fn===0n) throw new RangeError("TP+FN must be > 0 (positive risk undefined otherwise)");
  if (fp+tn===0n) throw new RangeError("FP+TN must be > 0 (negative risk undefined otherwise)");
  const total = tp+tn+fp+fn;
  const exposed = tp+fn;
  // casos = exposed*AR_e = (TP*TN - FN*FP)/(FP+TN)
  const rawNum = tp*tn - fn*fp;
  const rawDen = fp+tn;
  const [num, den] = reduce(rawNum, rawDen);
  const arRawNum = tp*(fp+tn) - fp*(tp+fn);
  const arRawDen = (tp+fn)*(fp+tn);
  const [arNum, arDen] = reduce(arRawNum, arRawDen);
  const [expNum, expDen] = reduce(exposed*fp, fp+tn);
  const [peNum, peDen] = reduce(tp+fn, total);
  const [rpopNum, rpopDen] = reduce(tp+fp, total);
  const [rpNum, rpDen] = reduce(tp, tp+fn);
  const [rnNum, rnDen] = reduce(fp, fp+tn);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den,
    scaled, isExactScaled,
    classification: num<0n?"negative":num===0n?"zero":"positive",
    attributableRiskExposedNumerator: arNum, attributableRiskExposedDenominator: arDen,
    expectedExposedNumerator: expNum, expectedExposedDenominator: expDen,
    exposed,
    prevalenceNumerator: peNum, prevalenceDenominator: peDen,
    populationRiskNumerator: rpopNum, populationRiskDenominator: rpopDen,
    riskPositiveNumerator: rpNum, riskPositiveDenominator: rpDen,
    riskNegativeNumerator: rnNum, riskNegativeDenominator: rnDen,
    rawNumerator: rawNum, rawDenominator: rawDen,
    total,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
