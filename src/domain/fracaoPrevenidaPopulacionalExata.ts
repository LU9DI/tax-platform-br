// Spec 116 — Fracao prevenida populacional exata, modulo puro.
// PFpop = (riscoNeg-riscoPop)/riscoNeg = 1-riscoPop/riscoNeg;
// PFpop < 1 estrito, sem piso. Indefinido se grupo vazio ou
// FP=0 (riscoNeg=0): RangeError, nunca 0/infinito disfarcado.
// TP=0 e valido (PFpop < 1, difere da spec 115).
// Sinal preservado; causalidade/beneficio/dano nao assumidos (gate).
export type FracaoPrevenidaPopulacionalRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface FracaoPrevenidaPopulacionalInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: FracaoPrevenidaPopulacionalRounding;
}
export interface FracaoPrevenidaPopulacionalResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"zero"|"positive";
  relativeRiskNumerator: bigint; relativeRiskDenominator: bigint;
  prevalenceNumerator: bigint; prevalenceDenominator: bigint;
  populationRiskNumerator: bigint; populationRiskDenominator: bigint;
  riskPositiveNumerator: bigint; riskPositiveDenominator: bigint;
  riskNegativeNumerator: bigint; riskNegativeDenominator: bigint;
  rawNumerator: bigint; rawDenominator: bigint;
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: FracaoPrevenidaPopulacionalRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: FracaoPrevenidaPopulacionalRounding): [bigint, boolean] {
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
export function fracaoPrevenidaPopulacionalExata(input: FracaoPrevenidaPopulacionalInput): FracaoPrevenidaPopulacionalResult {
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
  const roundings: FracaoPrevenidaPopulacionalRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  if (tp+fn===0n) throw new RangeError("TP+FN must be > 0 (positive risk undefined otherwise)");
  if (fp+tn===0n) throw new RangeError("FP+TN must be > 0 (negative risk undefined otherwise)");
  if (fp===0n) throw new RangeError("FP must be > 0 (negative risk is 0, population prevented fraction undefined, not 0 or infinity)");
  const total = tp+tn+fp+fn;
  // 1 - (TP+FP)(FP+TN) / (FP*total)
  const rawNum = fp*total - (tp+fp)*(fp+tn);
  const rawDen = fp*total;
  const [num, den] = reduce(rawNum, rawDen);
  const [rrNum, rrDen] = reduce(tp*(fp+tn), fp*(tp+fn));
  const [peNum, peDen] = reduce(tp+fn, total);
  const [rpopNum, rpopDen] = reduce(tp+fp, total);
  const [rpNum, rpDen] = reduce(tp, tp+fn);
  const [rnNum, rnDen] = reduce(fp, fp+tn);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den,
    scaled, isExactScaled,
    classification: num<0n?"negative":num===0n?"zero":"positive",
    relativeRiskNumerator: rrNum, relativeRiskDenominator: rrDen,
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
