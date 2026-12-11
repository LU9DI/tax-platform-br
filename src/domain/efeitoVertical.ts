// Spec 085 — efeito vertical (AJL) exato, modulo puro.
// V = G_pre - C_post: G_pre e o Gini da renda pre ordenada por si
// mesma; C_post e a concentracao da renda pos ordenada pela renda
// pre (empate de pre: post asc, deterministico). Com R = G_post -
// C_post (spec 084) e RS = G_pre - G_post (spec 070), vale a
// identidade RS = V - R, conferida nos golden. V > 0: efeito
// equalizador sem reordenamento; V < 0: desequalizador. Fracao
// reduzida, sem float. Estatistica descritiva apenas: nao e regra,
// aliquota nem definicao oficial (gate V-01..V-06).
export type EfeitoVerticalRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface EfeitoVerticalInput {
  preCents: bigint[]; postCents: bigint[];
  scaleDigits: number; rounding: EfeitoVerticalRounding;
}
export interface EfeitoVerticalResult {
  numerator: bigint; denominator: bigint; // V reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"zero"|"positive";
  giniPreNumerator: bigint; giniPreDenominator: bigint;
  concentracaoPostNumerator: bigint; concentracaoPostDenominator: bigint;
  giniPostNumerator: bigint; giniPostDenominator: bigint;
  rerankingNumerator: bigint; rerankingDenominator: bigint;
  reynoldsSmolenskyNumerator: bigint; reynoldsSmolenskyDenominator: bigint;
  preSumCents: bigint; postSumCents: bigint;
  count: number; scaleDigits: number; rounding: EfeitoVerticalRounding;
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
// Arredondamento com sinal: floor/ceil matematicos, truncate em
// direcao a zero, half-up para longe de zero no empate, half-even
// simetrico (par mais proximo).
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: EfeitoVerticalRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den; // den > 0; rem tem o sinal de num
  if (rem===0n) return [q, true];
  const away = num<0n ? q-1n : q+1n; // um passo para longe de zero
  if (r==="truncate") return [q, false];
  if (r==="floor") return [num<0n?away:q, false];
  if (r==="ceil") return [num<0n?q:away, false];
  const twice = 2n*(rem<0n?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [away, false];
  if (r==="half-up") return [away, false];
  return [q%2n===0n?q:away, false];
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
// Indice (Gini/concentracao) de y na ordem dada:
// [2*sum((i+1)*y_i) - (n+1)*sum(y)] / (n*sum(y)), reduzido.
function indexInOrder(y: bigint[]): [bigint, bigint] {
  const n = BigInt(y.length);
  let sum = 0n; let weighted = 0n;
  for (let i=0;i<y.length;i++){ sum+=y[i]; weighted+=BigInt(i+1)*y[i]; }
  return reduce(2n*weighted-(n+1n)*sum, n*sum);
}
const sub = (a: [bigint,bigint], b: [bigint,bigint]): [bigint,bigint] =>
  reduce(a[0]*b[1]-b[0]*a[1], a[1]*b[1]);
export function efeitoVertical(input: EfeitoVerticalInput): EfeitoVerticalResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["postCents","preCents","rounding","scaleDigits"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  const pre = checkValues("preCents", input.preCents);
  const post = checkValues("postCents", input.postCents);
  if (pre.length!==post.length) throw new RangeError("preCents and postCents must have the same length");
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: EfeitoVerticalRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const preSum = pre.reduce((a,b)=>a+b,0n);
  const postSum = post.reduce((a,b)=>a+b,0n);
  if (preSum===0n) throw new RangeError("preCents sum must be > 0");
  if (postSum===0n) throw new RangeError("postCents sum must be > 0");
  const byPre = pre.map((p,i)=>({p, q: post[i]}))
    .sort((a,b)=> a.p<b.p?-1 : a.p>b.p?1 : a.q<b.q?-1 : a.q>b.q?1 : 0);
  const gPre = indexInOrder([...pre].sort((a,b)=>a<b?-1:a>b?1:0));
  const cPost = indexInOrder(byPre.map(x=>x.q));
  const gPost = indexInOrder([...post].sort((a,b)=>a<b?-1:a>b?1:0));
  const [num, den] = sub(gPre, cPost);
  const [rNum, rDen] = sub(gPost, cPost);
  const [rsNum, rsDen] = sub(gPre, gPost);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num>0n?"positive":"negative",
    giniPreNumerator: gPre[0], giniPreDenominator: gPre[1],
    concentracaoPostNumerator: cPost[0], concentracaoPostDenominator: cPost[1],
    giniPostNumerator: gPost[0], giniPostDenominator: gPost[1],
    rerankingNumerator: rNum, rerankingDenominator: rDen,
    reynoldsSmolenskyNumerator: rsNum, reynoldsSmolenskyDenominator: rsDen,
    preSumCents: preSum, postSumCents: postSum,
    count: pre.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
