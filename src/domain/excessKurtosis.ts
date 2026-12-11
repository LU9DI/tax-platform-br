// Spec 053 — mecânica pura de curtose em excesso exata.
// Populacional g2 = m4/m2² − 3; amostral Fisher G2 =
// (n−1)/((n−2)(n−3))·((n+1)g2 + 6). Racional reduzido sem float:
// com A = n·Σx²−(Σx)² e B = n³Σx⁴−4n²(Σx)(Σx³)+6n(Σx)²Σx²−3(Σx)⁴,
// m2 = A/n², m4 = B/n⁴, logo g2 = (B−3A²)/A². Nenhuma regra legal
// hardcoded; amostra/janela/tipo/escala/arredondamento oficiais são
// gate V-01..V-06 (spec). Entrada nunca mutada.
export type KurtosisRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export type KurtosisKind = "population"|"sample";
export interface KurtosisInput { valuesCents: bigint[]; kind: KurtosisKind; scaleDigits: number; rounding: KurtosisRounding; }
export interface KurtosisResult {
  kurtosisScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  kurtosisNumerator: bigint; kurtosisDenominator: bigint;
  populationNumerator: bigint; populationDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  m2Numerator: bigint; m2Denominator: bigint;
  m4Numerator: bigint; m4Denominator: bigint;
  sum: bigint; sumSquares: bigint; sumCubes: bigint; sumFourthPowers: bigint;
  min: bigint; max: bigint;
  count: number; kind: KurtosisKind; rounding: KurtosisRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] { // den > 0
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: KurtosisRounding): [bigint, boolean] {
  // t = num/den · 10^scaleDigits, den > 0; divisão BigInt trunca p/ zero.
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den, rem = scaled%den; // rem tem o sinal de scaled
  if (rem===0n) return [q, true];
  const sign = scaled>0n?1n:-1n, absRem = rem>0n?rem:-rem;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [sign>0n?q:q-1n, false];
  if (r==="ceil") return [sign>0n?q+1n:q, false];
  const twice = 2n*absRem;
  if (twice<den) return [q, false];
  if (twice>den) return [q+sign, false];
  // empate exato: half-up longe de zero; half-even p/ par
  if (r==="half-up") return [q+sign, false];
  return [q%2n===0n?q:q+sign, false];
}
export function excessKurtosis(input: KurtosisInput): KurtosisResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["kind","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, kind, scaleDigits, rounding }");
  if (!["population","sample"].includes(input.kind)) throw new TypeError("kind must be population|sample (no default)");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<2) throw new TypeError("valuesCents must be an array with at least 2 values");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  if (input.kind==="sample"&&values.length<4) throw new RangeError("sample excess kurtosis requires at least 4 values");
  let sum=0n, sumSquares=0n, sumCubes=0n, sumFourthPowers=0n, min=0n, max=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    const v2=v*v;
    sum+=v; sumSquares+=v2; sumCubes+=v2*v; sumFourthPowers+=v2*v2;
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  const n = values.length, bn = BigInt(n);
  const a = bn*sumSquares - sum*sum; // n²·m2 >= 0
  if (a===0n) throw new RangeError("excess kurtosis undefined when the variance is zero");
  const b = bn*bn*bn*sumFourthPowers - 4n*bn*bn*sum*sumCubes
    + 6n*bn*sum*sum*sumSquares - 3n*sum*sum*sum*sum; // n⁴·m4 >= 0
  const [populationNumerator, populationDenominator] = reduce(b-3n*a*a, a*a);
  let kurtosisNumerator: bigint, kurtosisDenominator: bigint;
  if (input.kind==="population") {
    kurtosisNumerator = populationNumerator; kurtosisDenominator = populationDenominator;
  } else {
    // G2 = (n−1)/((n−2)(n−3)) · ((n+1)g2 + 6)
    const innerNum = (bn+1n)*populationNumerator + 6n*populationDenominator;
    [kurtosisNumerator, kurtosisDenominator] = reduce(
      (bn-1n)*innerNum, (bn-2n)*(bn-3n)*populationDenominator);
  }
  const [meanNumerator, meanDenominator] = reduce(sum, bn);
  const [m2Numerator, m2Denominator] = reduce(a, bn*bn);
  const [m4Numerator, m4Denominator] = reduce(b, bn*bn*bn*bn);
  const [kurtosisScaled, isExactScaled] = roundScaled(
    kurtosisNumerator, kurtosisDenominator, input.scaleDigits, input.rounding);
  return { kurtosisScaled, scaleDigits: input.scaleDigits, isExactScaled,
    kurtosisNumerator, kurtosisDenominator,
    populationNumerator, populationDenominator,
    meanNumerator, meanDenominator,
    m2Numerator, m2Denominator, m4Numerator, m4Denominator,
    sum, sumSquares, sumCubes, sumFourthPowers, min, max,
    count: n, kind: input.kind, rounding: input.rounding };
}
