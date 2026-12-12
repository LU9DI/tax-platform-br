// Spec 127 — contingencia ajustada de Sakoda ao quadrado exata.
// Cmax = sqrt((k-1)/k) = sqrt(1/2) no 2x2 (k=min(linhas,colunas)=2);
// C_adj^2 = C^2/Cmax^2 = 2*C^2 = 2*chi2/(chi2+N)
//         = 2*(TP*TN-FP*FN)^2/(prod. marginais+(TP*TN-FP*FN)^2), em [0,1].
// Normaliza o teto 1/2 do C^2 (spec 126) para 1; sinal exposto a parte.
// Raiz (C_adj) nao entregue: irracional em geral. Indefinido se qualquer
// marginal for zero: RangeError, sem Haldane-Anscombe implicito.
export type ContingenciaAjustadaQuadradoRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ContingenciaAjustadaQuadradoInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: ContingenciaAjustadaQuadradoRounding;
}
export interface ContingenciaAjustadaQuadradoResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"zero"|"positive";
  isPerfectAssociation: boolean;
  crossDifference: bigint; crossDifferenceSquared: bigint;
  marginalActualPositive: bigint; marginalActualNegative: bigint;
  marginalPredictedPositive: bigint; marginalPredictedNegative: bigint;
  chiSquareNumerator: bigint; chiSquareDenominator: bigint;
  phiSquareNumerator: bigint; phiSquareDenominator: bigint;
  cSquareNumerator: bigint; cSquareDenominator: bigint;
  prevalenceNumerator: bigint; prevalenceDenominator: bigint;
  populationRiskNumerator: bigint; populationRiskDenominator: bigint;
  riskPositiveNumerator: bigint; riskPositiveDenominator: bigint;
  riskNegativeNumerator: bigint; riskNegativeDenominator: bigint;
  rawNumerator: bigint; rawDenominator: bigint;
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: ContingenciaAjustadaQuadradoRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ContingenciaAjustadaQuadradoRounding): [bigint, boolean] {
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
export function contingenciaAjustadaQuadradoExato(input: ContingenciaAjustadaQuadradoInput): ContingenciaAjustadaQuadradoResult {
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
  const roundings: ContingenciaAjustadaQuadradoRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const mActualPos = tp+fn, mActualNeg = fp+tn;
  const mPredPos = tp+fp, mPredNeg = fn+tn;
  if (mActualPos===0n||mActualNeg===0n||mPredPos===0n||mPredNeg===0n)
    throw new RangeError("all four marginals must be > 0 (C_adj^2 undefined otherwise)");
  const crossDifference = tp*tn - fp*fn;
  const rawNum = crossDifference*crossDifference;
  const rawDen = mActualPos*mActualNeg*mPredPos*mPredNeg;
  const total = tp+tn+fp+fn;
  const [phiNum, phiDen] = reduce(rawNum, rawDen);
  const [cNum, cDen] = reduce(rawNum, rawDen + rawNum);
  const [num, den] = reduce(2n*rawNum, rawDen + rawNum);
  const [chiNum, chiDen] = reduce(total*phiNum, phiDen);
  const [peNum, peDen] = reduce(tp+fn, total);
  const [rpopNum, rpopDen] = reduce(tp+fp, total);
  const [rpNum, rpDen] = reduce(tp, tp+fn);
  const [rnNum, rnDen] = reduce(fp, fp+tn);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den,
    scaled, isExactScaled,
    classification: crossDifference<0n?"negative":crossDifference===0n?"zero":"positive",
    isPerfectAssociation: num===den,
    crossDifference, crossDifferenceSquared: rawNum,
    marginalActualPositive: mActualPos, marginalActualNegative: mActualNeg,
    marginalPredictedPositive: mPredPos, marginalPredictedNegative: mPredNeg,
    chiSquareNumerator: chiNum, chiSquareDenominator: chiDen,
    phiSquareNumerator: phiNum, phiSquareDenominator: phiDen,
    cSquareNumerator: cNum, cSquareDenominator: cDen,
    prevalenceNumerator: peNum, prevalenceDenominator: peDen,
    populationRiskNumerator: rpopNum, populationRiskDenominator: rpopDen,
    riskPositiveNumerator: rpNum, riskPositiveDenominator: rpDen,
    riskNegativeNumerator: rnNum, riskNegativeDenominator: rnDen,
    rawNumerator: 2n*rawNum, rawDenominator: rawDen + rawNum,
    total,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
