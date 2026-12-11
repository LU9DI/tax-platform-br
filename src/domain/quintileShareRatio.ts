// Spec 077 — razao S80/S20 exata (modulo puro).
// Participacao do quintil superior dividida pela do quintil
// inferior, com divisao fracionaria exata da observacao de
// fronteira quando n nao e multiplo de 5 (ordenadas de Lorenz
// em 1/5 e 4/5). Razao >= 1; =1 igualdade entre quintis.
// Fracao exata reduzida, sem float. Estatistica descritiva
// apenas: nao e regra, aliquota nem definicao oficial de
// renda (gate V-01..V-06).
export type QuintileRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface QuintileShareRatioInput {
  valuesCents: bigint[]; scaleDigits: number; rounding: QuintileRounding;
}
export interface QuintileShareRatioResult {
  numerator: bigint; denominator: bigint; // razao reduzida, den > 0, >= 1
  scaled: bigint; isExactScaled: boolean;
  classification: "equal-quintiles"|"unequal-quintiles";
  bottomShareNumerator: bigint; bottomShareDenominator: bigint;
  topShareNumerator: bigint; topShareDenominator: bigint;
  bottomQuintileSumTimes5: bigint; topQuintileSumTimes5: bigint;
  fullPerQuintile: number; boundaryFractionNumerator: number; // (n mod 5)/5
  sumCents: bigint; zeroCount: number;
  count: number; scaleDigits: number; rounding: QuintileRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: QuintileRounding): [bigint, boolean] {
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
export function quintileShareRatio(input: QuintileShareRatioInput): QuintileShareRatioResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<5) throw new TypeError("valuesCents must be an array with at least 5 values (one per quintile)");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sumCents=0n, zeroCount=0;
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumCents += v; if (v===0n) zeroCount++;
  }
  if (sumCents===0n) throw new RangeError("sum must be > 0 (ratio undefined)");
  const sorted = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = sorted.length;
  const full = Math.floor(n/5); const rem = n%5;
  // Quintile sum * 5: 5*sum(full obs) + rem*boundary obs.
  let bottom5=0n, top5=0n;
  for (let i=0;i<full;i++){ bottom5 += 5n*sorted[i]; top5 += 5n*sorted[n-1-i]; }
  if (rem>0){ bottom5 += BigInt(rem)*sorted[full]; top5 += BigInt(rem)*sorted[n-1-full]; }
  if (bottom5===0n) throw new RangeError("bottom quintile sum must be > 0 (ratio undefined/infinite)");
  const [numerator, denominator] = reduce(top5, bottom5);
  const [bottomShareNumerator, bottomShareDenominator] = reduce(bottom5, 5n*sumCents);
  const [topShareNumerator, topShareDenominator] = reduce(top5, 5n*sumCents);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return { numerator, denominator, scaled, isExactScaled,
    classification: numerator===denominator?"equal-quintiles":"unequal-quintiles",
    bottomShareNumerator, bottomShareDenominator,
    topShareNumerator, topShareDenominator,
    bottomQuintileSumTimes5: bottom5, topQuintileSumTimes5: top5,
    fullPerQuintile: full, boundaryFractionNumerator: rem,
    sumCents, zeroCount,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
