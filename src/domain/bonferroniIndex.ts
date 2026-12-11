// Spec 075 — indice de Bonferroni exato (modulo puro).
// Ordenados x1<=...<=xn, medias parciais mi=(x1+...+xi)/i, media mu:
// B = 1 - (sum mi)/(n*mu). B=0 igualdade; maximo (n-1)/n quando um
// so detem tudo. Pondera mais a base que Gini/Atkinson. Fracao exata
// reduzida, sem float. Estatistica descritiva apenas: nao e regra,
// aliquota nem definicao oficial de renda (gate V-01..V-06).
// Entrada nao mutada (ordenacao em copia).
export type BonferroniRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface BonferroniInput {
  valuesCents: bigint[]; scaleDigits: number; rounding: BonferroniRounding;
}
export interface BonferroniResult {
  numerator: bigint; denominator: bigint; // B reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "equal"|"unequal"|"maximal-inequality";
  maxNumerator: bigint; maxDenominator: bigint; // (n-1)/n reduzido
  partialMeansSumNumerator: bigint; partialMeansSumDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sumCents: bigint; zeroCount: number;
  count: number; scaleDigits: number; rounding: BonferroniRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: BonferroniRounding): [bigint, boolean] {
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
export function bonferroniIndex(input: BonferroniInput): BonferroniResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sumCents=0n, zeroCount=0;
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumCents += v; if (v===0n) zeroCount++;
  }
  if (sumCents===0n) throw new RangeError("sum must be > 0 (Bonferroni undefined)");
  const n = BigInt(values.length);
  const sorted = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  // p/q = sum mi = sum(prefix_i / i), reduzido a cada passo.
  let p=0n, q=1n, prefix=0n;
  for (let i=0;i<sorted.length;i++){
    prefix += sorted[i];
    const d = BigInt(i+1);
    p = p*d + prefix*q; q = q*d;
    const g=gcd(p,q); if (g>1n){ p/=g; q/=g; }
  }
  // B = 1 - (p/q)/S, pois n*mu = S.
  const [numerator, denominator] = reduce(sumCents*q - p, sumCents*q);
  const [maxNumerator, maxDenominator] = reduce(n-1n, n);
  const [meanNumerator, meanDenominator] = reduce(sumCents, n);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const isMax = values.length>1 && numerator*maxDenominator===maxNumerator*denominator;
  return { numerator, denominator, scaled, isExactScaled,
    classification: numerator===0n?"equal":isMax?"maximal-inequality":"unequal",
    maxNumerator, maxDenominator,
    partialMeansSumNumerator: p, partialMeansSumDenominator: q,
    meanNumerator, meanDenominator,
    sumCents, zeroCount, count: values.length,
    scaleDigits: input.scaleDigits, rounding: input.rounding };
}
