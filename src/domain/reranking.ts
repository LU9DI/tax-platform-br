// Spec 084 — reranking (reordenamento) exato, modulo puro.
// R = G_post - C_post, onde G_post e o Gini da renda pos ordenada
// por si mesma e C_post e a concentracao da renda pos ordenada
// pela renda pre (empate de pre: post asc, deterministico).
// R = 0 sem reordenamento; R > 0 quando a ordem pos difere da pre
// (componente de reranking da decomposicao AJL). R >= 0 sempre:
// G_post maximiza a soma ponderada por posto entre permutacoes.
// Fracao reduzida, sem float. Estatistica descritiva apenas: nao
// e regra, aliquota nem definicao oficial (gate V-01..V-06).
export type RerankingRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface RerankingInput {
  preCents: bigint[]; postCents: bigint[];
  scaleDigits: number; rounding: RerankingRounding;
}
export interface RerankingResult {
  numerator: bigint; denominator: bigint; // R reduzido, den > 0, num >= 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"positive";
  giniPostNumerator: bigint; giniPostDenominator: bigint;
  concentracaoPostNumerator: bigint; concentracaoPostDenominator: bigint;
  preSumCents: bigint; postSumCents: bigint;
  count: number; scaleDigits: number; rounding: RerankingRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: RerankingRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  if (r==="truncate"||r==="floor") return [q, false]; // num >= 0
  if (r==="ceil") return [q+1n, false];
  const twice = 2n*rem;
  if (twice<den) return [q, false];
  if (twice>den) return [q+1n, false];
  if (r==="half-up") return [q+1n, false];
  return [q%2n===0n?q:q+1n, false];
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
export function reranking(input: RerankingInput): RerankingResult {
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
  const n = BigInt(pre.length);
  let preSum=0n, postSum=0n;
  for (const v of pre) preSum+=v;
  for (const v of post) postSum+=v;
  if (preSum===0n) throw new RangeError("pre sum must be > 0 (index undefined)");
  if (postSum===0n) throw new RangeError("post sum must be > 0 (index undefined)");
  // C_post: pares ordenados por pre asc (empate: post asc)
  const pairs = pre.map((p,i)=>({p, q: post[i]}))
    .sort((a,b)=> a.p!==b.p ? (a.p<b.p?-1:1) : (a.q<b.q?-1:a.q>b.q?1:0));
  let sC=0n;
  for (let i=0;i<pairs.length;i++) sC+=BigInt(i+1)*pairs[i].q;
  const [cNum, cDen] = reduce(2n*sC-(n+1n)*postSum, n*postSum);
  // G_post: post ordenado por si mesmo
  const sortedPost = [...post].sort((a,b)=> a<b?-1:a>b?1:0);
  let sG=0n;
  for (let i=0;i<sortedPost.length;i++) sG+=BigInt(i+1)*sortedPost[i];
  const [gNum, gDen] = reduce(2n*sG-(n+1n)*postSum, n*postSum);
  const [numerator, denominator] = reduce(gNum*cDen-cNum*gDen, gDen*cDen);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return {
    numerator, denominator, scaled, isExactScaled,
    classification: numerator===0n?"zero":"positive",
    giniPostNumerator: gNum, giniPostDenominator: gDen,
    concentracaoPostNumerator: cNum, concentracaoPostDenominator: cDen,
    preSumCents: preSum, postSumCents: postSum,
    count: pre.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
