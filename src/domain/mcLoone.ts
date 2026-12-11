// Spec 080 — indice de McLoone exato (modulo puro).
// McLoone = soma dos valores abaixo da mediana /
//           (n_abaixo * mediana), em [0,1]; 1 = metade inferior
// na mediana. Mediana exata racional (media dos dois centrais se
// n par). Fracao reduzida, sem float. Estatistica descritiva
// apenas: nao e regra, aliquota nem definicao oficial (gate).
export type McLooneRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface McLooneInput {
  valuesCents: bigint[]; scaleDigits: number; rounding: McLooneRounding;
}
export interface McLooneResult {
  numerator: bigint; denominator: bigint; // McLoone reduzido, den > 0, [0,1]
  scaled: bigint; isExactScaled: boolean;
  classification: "at-median"|"below-median-gap";
  gapNumerator: bigint; gapDenominator: bigint; // 1 - McLoone
  medianNumerator: bigint; medianDenominator: bigint;
  belowCount: number; belowSumCents: bigint;
  deficitNumerator: bigint; deficitDenominator: bigint; // n_abaixo*mediana - soma_abaixo
  count: number; scaleDigits: number; rounding: McLooneRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: McLooneRounding): [bigint, boolean] {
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
export function mcLoone(input: McLooneInput): McLooneResult {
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
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
  }
  const sorted = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = sorted.length; const mid = Math.floor(n/2);
  const [medianNumerator, medianDenominator] = n%2===1
    ? reduce(sorted[mid], 1n)
    : reduce(sorted[mid-1]+sorted[mid], 2n);
  if (medianNumerator===0n) throw new RangeError("median must be > 0 (index undefined)");
  let belowCount=0; let belowSumCents=0n;
  for (const v of sorted) {
    if (v*medianDenominator < medianNumerator) { belowCount++; belowSumCents += v; }
  }
  // Ninguem abaixo da mediana (>0): metade inferior na mediana => 1.
  const [numerator, denominator] = belowCount===0
    ? [1n, 1n] as [bigint, bigint]
    : reduce(belowSumCents*medianDenominator, BigInt(belowCount)*medianNumerator);
  const [gapNumerator, gapDenominator] = reduce(denominator-numerator, denominator);
  const [deficitNumerator, deficitDenominator] = belowCount===0
    ? [0n, 1n] as [bigint, bigint]
    : reduce(BigInt(belowCount)*medianNumerator - belowSumCents*medianDenominator, medianDenominator);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return {
    numerator, denominator, scaled, isExactScaled,
    classification: numerator===denominator ? "at-median" : "below-median-gap",
    gapNumerator, gapDenominator,
    medianNumerator, medianDenominator,
    belowCount, belowSumCents,
    deficitNumerator, deficitDenominator,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
