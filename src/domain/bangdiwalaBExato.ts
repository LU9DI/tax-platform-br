// Spec 130 — B de Bangdiwala exato (sem correcao pelo acaso,
// distinto de kappa 095 / Scott 128 / AC1 129).
// B=(TP^2+TN^2)/((TP+FN)(TP+FP)+(FP+TN)(FN+TN)) em [0,1].
// Indefinido se N=0 ou denominador 0 (ex.: so FP ou so FN): RangeError.
export type BangdiwalaBRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface BangdiwalaBInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: BangdiwalaBRounding;
}
export interface BangdiwalaBResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"positive";
  isPerfectAgreement: boolean;
  observedAgreementNumerator: bigint; observedAgreementDenominator: bigint;
  diagonalSquareSum: bigint; marginalProductSum: bigint;
  positiveMarginalProduct: bigint; negativeMarginalProduct: bigint;
  marginalActualPositive: bigint; marginalActualNegative: bigint;
  marginalPredictedPositive: bigint; marginalPredictedNegative: bigint;
  prevalenceNumerator: bigint; prevalenceDenominator: bigint;
  populationRiskNumerator: bigint; populationRiskDenominator: bigint;
  rawNumerator: bigint; rawDenominator: bigint;
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: BangdiwalaBRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: BangdiwalaBRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  const sign = scaled<0n?-1n:1n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [scaled<0n?q-1n:q, false];
  if (r==="ceil") return [scaled<0n?q:q+1n, false];
  const twice = 2n*(rem<0n?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [q+sign, false];
  if (r==="half-up") return [q+sign, false];
  return [q%2n===0n?q:q+sign, false];
}
export function bangdiwalaBExato(input: BangdiwalaBInput): BangdiwalaBResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["falseNegatives","falsePositives","rounding","scaleDigits","trueNegatives","truePositives"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  for (const k of ["truePositives","trueNegatives","falsePositives","falseNegatives"] as const){
    if (typeof input[k]!== "bigint") throw new TypeError(`${k} must be a bigint`);
    if (input[k]<0n) throw new RangeError(`${k} must be >= 0`);
    if (bitLength(input[k])>MAX_COUNT_BITS) throw new RangeError(`${k} exceeds ${MAX_COUNT_BITS} bits`);
  }
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: BangdiwalaBRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const total = tp+tn+fp+fn;
  const posProd = (tp+fn)*(tp+fp);
  const negProd = (fp+tn)*(fn+tn);
  const rawNum = tp*tp+tn*tn;
  const rawDen = posProd+negProd;
  if (total===0n||rawDen===0n) throw new RangeError("Bangdiwala B undefined (total/denominator zero)");
  const [num, den] = reduce(rawNum, rawDen);
  const [poNum, poDen] = reduce(tp+tn, total);
  const [prevNum, prevDen] = reduce(tp+fn, total);
  const [rpopNum, rpopDen] = reduce(tp+fp, total);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":"positive",
    isPerfectAgreement: num===den,
    observedAgreementNumerator: poNum, observedAgreementDenominator: poDen,
    diagonalSquareSum: rawNum, marginalProductSum: rawDen,
    positiveMarginalProduct: posProd, negativeMarginalProduct: negProd,
    marginalActualPositive: tp+fn, marginalActualNegative: fp+tn,
    marginalPredictedPositive: tp+fp, marginalPredictedNegative: fn+tn,
    prevalenceNumerator: prevNum, prevalenceDenominator: prevDen,
    populationRiskNumerator: rpopNum, populationRiskDenominator: rpopDen,
    rawNumerator: rawNum, rawDenominator: rawDen, total,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
