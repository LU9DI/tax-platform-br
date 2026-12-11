// Spec 059 — mecânica pura da razão topo/base parametrizada (tipo Palma).
// R = (soma dos topCount maiores)/(soma dos bottomCount menores),
// grupos disjuntos (topCount+bottomCount<=n), racional exato >= topCount/bottomCount
// (média do topo >= média da base). Nenhum percentil/limiar hardcoded:
// contagens parametrizadas obrigatórias. Sem float; população/janela/
// contagens/escala/arredondamento oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada (ordenação sobre cópia).
export type TopBottomRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface TopBottomInput { valuesCents: bigint[]; topCount: number; bottomCount: number; scaleDigits: number; rounding: TopBottomRounding; }
export interface TopBottomResult {
  ratioScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  ratioNumerator: bigint; ratioDenominator: bigint;
  topShareNumerator: bigint; topShareDenominator: bigint;
  bottomShareNumerator: bigint; bottomShareDenominator: bigint;
  middleShareNumerator: bigint; middleShareDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  topSum: bigint; bottomSum: bigint; middleSum: bigint; sum: bigint;
  topValues: bigint[]; bottomValues: bigint[]; middleValues: bigint[]; sortedValues: bigint[];
  topCutoffValue: bigint; bottomCutoffValue: bigint;
  min: bigint; max: bigint;
  count: number; topCount: number; bottomCount: number; rounding: TopBottomRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: TopBottomRounding): [bigint, boolean] {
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
export function topBottomRatio(input: TopBottomInput): TopBottomResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["bottomCount","rounding","scaleDigits","topCount","valuesCents"];
  if (keys.length!==5||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, topCount, bottomCount, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.topCount)) throw new TypeError("topCount must be an integer (no default)");
  if (!Number.isInteger(input.bottomCount)) throw new TypeError("bottomCount must be an integer (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<2) throw new TypeError("valuesCents must be an array with at least 2 values");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  if (input.topCount<1||input.bottomCount<1) throw new RangeError("topCount and bottomCount must be >= 1");
  if (input.topCount+input.bottomCount>values.length) throw new RangeError("topCount+bottomCount must be <= valuesCents.length (disjoint groups)");
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be non-negative for top/bottom ratio`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  const sortedValues = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = values.length;
  const bottomValues = sortedValues.slice(0, input.bottomCount);
  const middleValues = sortedValues.slice(input.bottomCount, n-input.topCount);
  const topValues = sortedValues.slice(n-input.topCount).reverse();
  const bottomSum = bottomValues.reduce((a,v)=>a+v,0n);
  const middleSum = middleValues.reduce((a,v)=>a+v,0n);
  const topSum = topValues.reduce((a,v)=>a+v,0n);
  if (bottomSum===0n) throw new RangeError("top/bottom ratio undefined when the bottom sum is zero");
  const [ratioNumerator, ratioDenominator] = reduce(topSum, bottomSum);
  const [topShareNumerator, topShareDenominator] = reduce(topSum, sum);
  const [bottomShareNumerator, bottomShareDenominator] = reduce(bottomSum, sum);
  const [middleShareNumerator, middleShareDenominator] = reduce(middleSum, sum);
  const [meanNumerator, meanDenominator] = reduce(sum, BigInt(n));
  const [ratioScaled, isExactScaled] = roundScaled(ratioNumerator, ratioDenominator, input.scaleDigits, input.rounding);
  return { ratioScaled, scaleDigits: input.scaleDigits, isExactScaled,
    ratioNumerator, ratioDenominator,
    topShareNumerator, topShareDenominator,
    bottomShareNumerator, bottomShareDenominator,
    middleShareNumerator, middleShareDenominator,
    meanNumerator, meanDenominator,
    topSum, bottomSum, middleSum, sum,
    topValues, bottomValues, middleValues, sortedValues,
    topCutoffValue: topValues[input.topCount-1],
    bottomCutoffValue: bottomValues[input.bottomCount-1],
    min: sortedValues[0], max: sortedValues[n-1],
    count: n, topCount: input.topCount, bottomCount: input.bottomCount, rounding: input.rounding };
}
