// Spec 054 — mecânica pura de assimetria ao quadrado exata.
// g1 = m3/m2^(3/2) é em geral irracional; o quadrado é racional exato:
// com A = n·Σx²−(Σx)² (= n²·m2) e
// C = n²·Σx³−3n(Σx)(Σx²)+2(Σx)³ (= n³·m3), g1² = C²/A³ e o sinal de
// g1 é o sinal de C. Amostral Fisher G1 = √(n(n−1))/(n−2)·g1, logo
// G1² = n(n−1)/(n−2)²·g1², mesmo sinal. Sem float, nenhuma regra legal
// hardcoded; amostra/janela/tipo/escala/arredondamento oficiais são
// gate V-01..V-06 (spec). Entrada nunca mutada.
export type SkewnessRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export type SkewnessKind = "population"|"sample";
export interface SkewnessInput { valuesCents: bigint[]; kind: SkewnessKind; scaleDigits: number; rounding: SkewnessRounding; }
export interface SkewnessResult {
  skewnessSquaredScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  sign: -1|0|1;
  skewnessSquaredNumerator: bigint; skewnessSquaredDenominator: bigint;
  populationNumerator: bigint; populationDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  m2Numerator: bigint; m2Denominator: bigint;
  m3Numerator: bigint; m3Denominator: bigint;
  sum: bigint; sumSquares: bigint; sumCubes: bigint;
  min: bigint; max: bigint;
  count: number; kind: SkewnessKind; rounding: SkewnessRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: SkewnessRounding): [bigint, boolean] {
  // t = num/den · 10^scaleDigits, num >= 0, den > 0.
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
export function skewnessSquared(input: SkewnessInput): SkewnessResult {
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
  if (input.kind==="sample"&&values.length<3) throw new RangeError("sample skewness requires at least 3 values");
  let sum=0n, sumSquares=0n, sumCubes=0n, min=0n, max=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    const v2=v*v;
    sum+=v; sumSquares+=v2; sumCubes+=v2*v;
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  const n = values.length, bn = BigInt(n);
  const a = bn*sumSquares - sum*sum; // n²·m2 >= 0
  if (a===0n) throw new RangeError("skewness undefined when the variance is zero");
  const c = bn*bn*sumCubes - 3n*bn*sum*sumSquares + 2n*sum*sum*sum; // n³·m3
  const sign: -1|0|1 = c>0n?1:c<0n?-1:0;
  const [populationNumerator, populationDenominator] = reduce(c*c, a*a*a);
  let skewnessSquaredNumerator: bigint, skewnessSquaredDenominator: bigint;
  if (input.kind==="population") {
    skewnessSquaredNumerator = populationNumerator; skewnessSquaredDenominator = populationDenominator;
  } else {
    // G1² = n(n−1)/(n−2)² · g1²
    [skewnessSquaredNumerator, skewnessSquaredDenominator] = reduce(
      bn*(bn-1n)*populationNumerator, (bn-2n)*(bn-2n)*populationDenominator);
  }
  const [meanNumerator, meanDenominator] = reduce(sum, bn);
  const [m2Numerator, m2Denominator] = reduce(a, bn*bn);
  const [m3Numerator, m3Denominator] = reduce(c, bn*bn*bn);
  const [skewnessSquaredScaled, isExactScaled] = roundScaled(
    skewnessSquaredNumerator, skewnessSquaredDenominator, input.scaleDigits, input.rounding);
  return { skewnessSquaredScaled, scaleDigits: input.scaleDigits, isExactScaled, sign,
    skewnessSquaredNumerator, skewnessSquaredDenominator,
    populationNumerator, populationDenominator,
    meanNumerator, meanDenominator,
    m2Numerator, m2Denominator, m3Numerator, m3Denominator,
    sum, sumSquares, sumCubes, min, max,
    count: n, kind: input.kind, rounding: input.rounding };
}
