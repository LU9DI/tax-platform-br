// Spec 083 — coeficiente de concentracao exato (modulo puro).
// C do tributo ordenado pela renda pre: pares ordenados por
// preCents asc (empate: taxCents asc, deterministico),
// C = 2*soma(posto*tributo)/(n*somaTributo) - (n+1)/n.
// C>0 tributo concentrado nos de maior renda pre; C=0 igual por
// pessoa; C<0 concentrado nos de menor renda pre. Tambem devolve
// G_pre e Kakwani K=C-G_pre (conferencia). Fracao reduzida, sem
// float. Estatistica descritiva apenas: nao e regra, aliquota
// nem definicao oficial (gate V-01..V-06).
export type ConcentracaoRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ConcentracaoInput {
  preCents: bigint[]; taxCents: bigint[];
  scaleDigits: number; rounding: ConcentracaoRounding;
}
export interface ConcentracaoResult {
  numerator: bigint; denominator: bigint; // C reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "positive"|"zero"|"negative";
  giniPreNumerator: bigint; giniPreDenominator: bigint;
  kakwaniNumerator: bigint; kakwaniDenominator: bigint;
  preSumCents: bigint; taxSumCents: bigint;
  count: number; scaleDigits: number; rounding: ConcentracaoRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ConcentracaoRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  const neg = scaled<0n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [neg?q-1n:q, false];
  if (r==="ceil") return [neg?q:q+1n, false];
  const twice = 2n*(neg?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [neg?q-1n:q+1n, false];
  if (r==="half-up") return [neg?q:q+1n, false];
  return [q%2n===0n?q:(neg?q-1n:q+1n), false];
}
function checkValues(name: string, values: unknown): bigint[] {
  if (!Array.isArray(values)||values.length<2) throw new TypeError(`${name} must be an array with at least 2 values`);
  if (values.length>MAX_VALUES) throw new RangeError(`${name} exceeds MAX_VALUES=${MAX_VALUES}`);
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`${name}[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`${name}[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`${name}[${i}] exceeds ${MAX_VALUE_BITS} bits`);
  }
  return values as bigint[];
}
export function concentracao(input: ConcentracaoInput): ConcentracaoResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["preCents","rounding","scaleDigits","taxCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { preCents, taxCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const pre = checkValues("preCents", input.preCents);
  const tax = checkValues("taxCents", input.taxCents);
  if (pre.length!==tax.length) throw new TypeError("preCents and taxCents must have the same length");
  const pairs = pre.map((p,i)=>({p, t: tax[i]}))
    .sort((a,b)=> a.p!==b.p ? (a.p<b.p?-1:1) : (a.t<b.t?-1:a.t>b.t?1:0));
  const n = BigInt(pairs.length);
  let preSum=0n, taxSum=0n, sTax=0n, sPre=0n;
  for (let i=0;i<pairs.length;i++){
    const rank = BigInt(i+1);
    preSum+=pairs[i].p; taxSum+=pairs[i].t;
    sTax+=rank*pairs[i].t; sPre+=rank*pairs[i].p;
  }
  if (preSum===0n) throw new RangeError("pre sum must be > 0 (index undefined)");
  if (taxSum===0n) throw new RangeError("tax sum must be > 0 (index undefined)");
  const [numerator, denominator] = reduce(2n*sTax-(n+1n)*taxSum, n*taxSum);
  const [gNum, gDen] = reduce(2n*sPre-(n+1n)*preSum, n*preSum);
  const [kNum, kDen] = reduce(numerator*gDen-gNum*denominator, denominator*gDen);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return {
    numerator, denominator, scaled, isExactScaled,
    classification: numerator>0n?"positive":numerator<0n?"negative":"zero",
    giniPreNumerator: gNum, giniPreDenominator: gDen,
    kakwaniNumerator: kNum, kakwaniDenominator: kDen,
    preSumCents: preSum, taxSumCents: taxSum,
    count: pre.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
