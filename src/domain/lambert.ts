// Spec 082 — indice de Lambert exato (modulo puro).
// L = (G_pre - G_post) / G_pre: redistribuicao relativa, fracao da
// desigualdade inicial (Gini pre) removida pos. L=1 igualacao total,
// L=0 neutro, L<0 desigulizador. Distinto de Reynolds-Smolensky
// (diferenca absoluta) e Musgrave-Thin. Fracao reduzida, sem float.
// Estatistica descritiva apenas: nao e regra, aliquota nem
// definicao oficial (gate V-01..V-06).
export type LambertRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface LambertInput {
  preCents: bigint[]; postCents: bigint[];
  scaleDigits: number; rounding: LambertRounding;
}
export interface LambertResult {
  numerator: bigint; denominator: bigint; // L reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "equalizing"|"neutral"|"disequalizing";
  giniPreNumerator: bigint; giniPreDenominator: bigint;
  giniPostNumerator: bigint; giniPostDenominator: bigint;
  preSumCents: bigint; postSumCents: bigint;
  count: number; scaleDigits: number; rounding: LambertRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: LambertRounding): [bigint, boolean] {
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
// Gini exato: ordenado crescente, G = S2/(n*sum) - (n+1)/n,
// S2 = 2*soma posto*valor (postos 1-based).
function gini(values: bigint[]): { num: bigint; den: bigint; sum: bigint } {
  const sorted = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = BigInt(sorted.length);
  let sum=0n, s2=0n;
  for (let i=0;i<sorted.length;i++){ sum+=sorted[i]; s2+=2n*BigInt(i+1)*sorted[i]; }
  const [num, den] = reduce(s2-(n+1n)*sum, n*sum);
  return { num, den, sum };
}
export function lambert(input: LambertInput): LambertResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["postCents","preCents","rounding","scaleDigits"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { preCents, postCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const pre = checkValues("preCents", input.preCents);
  const post = checkValues("postCents", input.postCents);
  if (pre.length!==post.length) throw new TypeError("preCents and postCents must have the same length");
  const preSumCheck = pre.reduce((a,v)=>a+v,0n);
  const postSumCheck = post.reduce((a,v)=>a+v,0n);
  if (preSumCheck===0n) throw new RangeError("pre sum must be > 0 (index undefined)");
  if (postSumCheck===0n) throw new RangeError("post sum must be > 0 (index undefined)");
  const gPre = gini(pre); const gPost = gini(post);
  if (gPre.num===0n) throw new RangeError("pre Gini must be > 0 (relative index undefined)");
  // L = (Gpre - Gpost)/Gpre = 1 - Gpost/Gpre
  const [numerator, denominator] = reduce(
    gPre.num*gPost.den - gPost.num*gPre.den,
    gPre.num*gPost.den);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return {
    numerator, denominator, scaled, isExactScaled,
    classification: numerator>0n?"equalizing":numerator<0n?"disequalizing":"neutral",
    giniPreNumerator: gPre.num, giniPreDenominator: gPre.den,
    giniPostNumerator: gPost.num, giniPostDenominator: gPost.den,
    preSumCents: gPre.sum, postSumCents: gPost.sum,
    count: pre.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
