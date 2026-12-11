// Spec 079 — entropia generalizada GE(2) exata (modulo puro).
// GE(2) = (1/(2n)) * sum((xi/media)^2 - 1)
//       = (n*sumSq - sum^2) / (2*sum^2) = CV^2 / 2.
// >= 0; =0 igualdade; teto (n-1)/2 (um detem tudo). Fracao exata
// reduzida, sem float. Estatistica descritiva apenas: nao e regra,
// aliquota nem definicao oficial de renda (gate V-01..V-06).
export type Ge2Rounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface Ge2Input {
  valuesCents: bigint[]; scaleDigits: number; rounding: Ge2Rounding;
}
export interface Ge2Result {
  numerator: bigint; denominator: bigint; // GE(2) reduzido, den > 0, >= 0
  scaled: bigint; isExactScaled: boolean;
  classification: "equal"|"unequal";
  cvSquaredNumerator: bigint; cvSquaredDenominator: bigint; // = 2*GE(2)
  meanNumerator: bigint; meanDenominator: bigint;
  sumCents: bigint; sumSquaresCents: bigint; zeroCount: number;
  count: number; scaleDigits: number; rounding: Ge2Rounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (den<0n){ num=-num; den=-den; }
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: Ge2Rounding): [bigint, boolean] {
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
export function generalizedEntropy2(input: Ge2Input): Ge2Result {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<2) throw new TypeError("valuesCents must be an array with at least 2 values");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sumCents=0n, sumSquaresCents=0n, zeroCount=0;
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumCents += v; sumSquaresCents += v*v; if (v===0n) zeroCount++;
  }
  if (sumCents===0n) throw new RangeError("sum must be > 0 (index undefined)");
  const n = values.length; const nb = BigInt(n);
  // Cauchy-Schwarz: n*sumSq >= sum^2, igualdade sse todos iguais.
  const diff = nb*sumSquaresCents - sumCents*sumCents;
  const [numerator, denominator] = reduce(diff, 2n*sumCents*sumCents);
  const [cvSquaredNumerator, cvSquaredDenominator] = reduce(diff, sumCents*sumCents);
  const [meanNumerator, meanDenominator] = reduce(sumCents, nb);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return {
    numerator, denominator, scaled, isExactScaled,
    classification: numerator===0n ? "equal" : "unequal",
    cvSquaredNumerator, cvSquaredDenominator,
    meanNumerator, meanDenominator,
    sumCents, sumSquaresCents, zeroCount,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
