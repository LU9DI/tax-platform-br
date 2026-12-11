// Spec 062 — participações exatas por grupos de postos.
// Série não-negativa ordenada crescente, partida em grupos contíguos
// cujos tamanhos o chamador declara (groupSizes soma n; nenhum quintil/
// decil implícito). Por grupo: soma/S, tamanho/n, acumuladas nas
// fronteiras, média do grupo e razão de médias — racionais exatos
// reduzidos, sem float e sem limiar hardcoded. População/janela/
// partição/escala oficiais são gate V-01..V-06 (spec). Entrada nunca
// mutada (ordenação sobre cópia).
export type RankGroupRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface RankGroupInput { valuesCents: bigint[]; groupSizes: number[]; scaleDigits: number; rounding: RankGroupRounding; }
export interface RankGroup {
  index: number; startRank: number; endRank: number; size: number;
  groupSum: bigint; groupMin: bigint; groupMax: bigint;
  shareNumerator: bigint; shareDenominator: bigint;
  shareScaled: bigint; isExactScaled: boolean;
  populationNumerator: bigint; populationDenominator: bigint;
  cumulativeShareNumerator: bigint; cumulativeShareDenominator: bigint;
  cumulativePopulationNumerator: bigint; cumulativePopulationDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  meanRatioNumerator: bigint; meanRatioDenominator: bigint;
}
export interface RankGroupResult {
  groups: RankGroup[];
  meanNumerator: bigint; meanDenominator: bigint;
  sum: bigint; sortedAscending: bigint[];
  min: bigint; max: bigint;
  count: number; scaleDigits: number; rounding: RankGroupRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] { // den > 0
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: RankGroupRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den, rem = scaled%den;
  if (rem===0n) return [q, true];
  if (r==="truncate"||r==="floor") return [q, false];
  if (r==="ceil") return [q+1n, false];
  const twice = 2n*rem;
  if (twice<den) return [q, false];
  if (twice>den) return [q+1n, false];
  if (r==="half-up") return [q+1n, false];
  return [q%2n===0n?q:q+1n, false];
}
export function rankGroupShares(input: RankGroupInput): RankGroupResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["groupSizes","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, groupSizes, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for rank group shares`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  if (sum===0n) throw new RangeError("rank group shares undefined when the sum is zero");
  const sizes = input.groupSizes;
  if (!Array.isArray(sizes)||sizes.length<1) throw new TypeError("groupSizes must be a non-empty array");
  let sizeTotal=0;
  for (let i=0;i<sizes.length;i++){
    const s=sizes[i];
    if (!Number.isInteger(s)) throw new TypeError(`groupSizes[${i}] must be an integer`);
    if (s<1) throw new RangeError(`groupSizes[${i}] must be >= 1`);
    sizeTotal+=s;
  }
  const n = values.length;
  if (sizeTotal!==n) throw new RangeError(`groupSizes must sum to count=${n}, got ${sizeTotal}`);
  const sortedAscending = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const groups: RankGroup[] = [];
  let start=0, cumulativeSum=0n, cumulativeCount=0;
  for (let g=0;g<sizes.length;g++){
    const size=sizes[g], end=start+size;
    let groupSum=0n;
    for (let i=start;i<end;i++) groupSum+=sortedAscending[i];
    cumulativeSum+=groupSum; cumulativeCount+=size;
    const [shareNumerator, shareDenominator] = reduce(groupSum, sum);
    const [shareScaled, isExactScaled] = roundScaled(shareNumerator, shareDenominator, input.scaleDigits, input.rounding);
    const [populationNumerator, populationDenominator] = reduce(BigInt(size), BigInt(n));
    const [cumulativeShareNumerator, cumulativeShareDenominator] = reduce(cumulativeSum, sum);
    const [cumulativePopulationNumerator, cumulativePopulationDenominator] = reduce(BigInt(cumulativeCount), BigInt(n));
    const [meanNumerator, meanDenominator] = reduce(groupSum, BigInt(size));
    // (groupSum/size) / (sum/n) = groupSum*n / (size*sum)
    const [meanRatioNumerator, meanRatioDenominator] = reduce(groupSum*BigInt(n), BigInt(size)*sum);
    groups.push({ index: g, startRank: start+1, endRank: end, size,
      groupSum, groupMin: sortedAscending[start], groupMax: sortedAscending[end-1],
      shareNumerator, shareDenominator, shareScaled, isExactScaled,
      populationNumerator, populationDenominator,
      cumulativeShareNumerator, cumulativeShareDenominator,
      cumulativePopulationNumerator, cumulativePopulationDenominator,
      meanNumerator, meanDenominator, meanRatioNumerator, meanRatioDenominator });
    start=end;
  }
  const [meanNumerator, meanDenominator] = reduce(sum, BigInt(n));
  return { groups, meanNumerator, meanDenominator,
    sum, sortedAscending,
    min: sortedAscending[0], max: sortedAscending[n-1],
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
