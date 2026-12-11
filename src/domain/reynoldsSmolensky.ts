// Spec 070 — Reynolds-Smolensky exato (modulo puro).
// RS = G_pre - C_pos: G_pre = Gini da renda pre-tributo, C_pos =
// concentracao da renda pos-tributo ordenada pela renda pre.
// Tambem RE = G_pre - G_pos (efeito redistributivo efetivo) e
// reranking R = G_pos - C_pos, com RE = RS - R exato.
// Empates usam posto medio do grupo de ordenacao. Fracoes exatas
// reduzidas, sem float. Populacao/tributo oficiais: gate V-01..V-06.
// Entrada nunca mutada.
export type ReynoldsSmolenskyRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ReynoldsSmolenskyEntry { incomeCents: bigint; taxCents: bigint; }
export interface ReynoldsSmolenskyInput {
  entries: ReynoldsSmolenskyEntry[]; scaleDigits: number; rounding: ReynoldsSmolenskyRounding;
}
export interface ReynoldsSmolenskyResult {
  numerator: bigint; denominator: bigint; // RS reduzido (denominador > 0)
  scaled: bigint; isExactScaled: boolean;
  redistributiveNumerator: bigint; redistributiveDenominator: bigint; // RE
  rerankingNumerator: bigint; rerankingDenominator: bigint; // R
  giniPreNumerator: bigint; giniPreDenominator: bigint;
  concentrationPostNumerator: bigint; concentrationPostDenominator: bigint;
  giniPostNumerator: bigint; giniPostDenominator: bigint;
  classification: "equalizing"|"neutral"|"disequalizing"; // pelo sinal exato de RS
  incomeSumCents: bigint; taxSumCents: bigint; postSumCents: bigint;
  sortedByIncome: ReynoldsSmolenskyEntry[];
  count: number; scaleDigits: number; rounding: ReynoldsSmolenskyRounding;
}
export const MAX_ENTRIES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function sub(a: [bigint,bigint], b: [bigint,bigint]): [bigint,bigint] {
  return reduce(a[0]*b[1]-b[0]*a[1], a[1]*b[1]);
}
// Arredonda num/den (den>0, num pode ser negativo) * 10^scaleDigits.
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ReynoldsSmolenskyRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  let q = scaled/den; const rem = scaled%den;
  if (rem===0n) return [q, true];
  const down = rem<0n ? q-1n : q;
  const up = down+1n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [down, false];
  if (r==="ceil") return [up, false];
  const twiceAbs = 2n*(rem<0n?-rem:rem);
  if (twiceAbs<den) return [q, false];
  if (twiceAbs>den) return [rem<0n?down:up, false];
  if (r==="half-up") return [up, false];
  return [down%2n===0n?down:up, false];
}
// Coeficiente (Gini/concentracao) de values ordenados por keys, posto
// medio dobrado R2 nos empates de keys: sum(R2*v)/(n*sumV) - (n+1)/n.
function coefficient(keys: bigint[], values: bigint[], sum: bigint): [bigint,bigint] {
  const n = keys.length, nb = BigInt(n);
  const idx = keys.map((_,i)=>i).sort((a,b)=>keys[a]<keys[b]?-1:keys[a]>keys[b]?1:0);
  let rankSum = 0n;
  for (let i=0;i<n;){
    let j=i;
    while (j+1<n && keys[idx[j+1]]===keys[idx[i]]) j++;
    const r2 = BigInt(i+1)+BigInt(j+1);
    for (let k=i;k<=j;k++) rankSum += r2*values[idx[k]];
    i=j+1;
  }
  return reduce(rankSum-(nb+1n)*sum, nb*sum);
}
export function reynoldsSmolensky(input: ReynoldsSmolenskyInput): ReynoldsSmolenskyResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["entries","rounding","scaleDigits"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { entries, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const entries = input.entries;
  if (!Array.isArray(entries)||entries.length<1) throw new TypeError("entries must be a non-empty array");
  if (entries.length>MAX_ENTRIES) throw new RangeError(`entries exceeds MAX_ENTRIES=${MAX_ENTRIES}`);
  let incomeSumCents=0n, taxSumCents=0n;
  for (let i=0;i<entries.length;i++){
    const e = entries[i];
    if (e===null||typeof e!=="object"||Array.isArray(e)) throw new TypeError(`entries[${i}] must be an object`);
    const ek = Object.keys(e).sort();
    if (ek.length!==2||ek[0]!=="incomeCents"||ek[1]!=="taxCents") throw new TypeError(`entries[${i}] must have exactly { incomeCents, taxCents }`);
    for (const k of ["incomeCents","taxCents"] as const){
      const v = e[k];
      if (typeof v!=="bigint") throw new TypeError(`entries[${i}].${k} must be a bigint`);
      if (v<0n) throw new RangeError(`entries[${i}].${k} must be >= 0`);
      if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`entries[${i}].${k} exceeds ${MAX_VALUE_BITS} bits`);
    }
    if (e.taxCents>e.incomeCents) throw new RangeError(`entries[${i}].taxCents must be <= incomeCents (post-tax income >= 0 in this slice)`);
    incomeSumCents+=e.incomeCents; taxSumCents+=e.taxCents;
  }
  const postSumCents = incomeSumCents-taxSumCents;
  if (incomeSumCents===0n) throw new RangeError("income sum must be > 0 (Gini undefined)");
  if (postSumCents===0n) throw new RangeError("post-tax sum must be > 0 (concentration undefined)");
  const incomes = entries.map(e=>e.incomeCents);
  const posts = entries.map(e=>e.incomeCents-e.taxCents);
  const giniPre = coefficient(incomes, incomes, incomeSumCents);
  const concentrationPost = coefficient(incomes, posts, postSumCents);
  const giniPost = coefficient(posts, posts, postSumCents);
  const [numerator, denominator] = sub(giniPre, concentrationPost);
  const [redistributiveNumerator, redistributiveDenominator] = sub(giniPre, giniPost);
  const [rerankingNumerator, rerankingDenominator] = sub(giniPost, concentrationPost);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const sortedByIncome = entries.map(e=>({incomeCents:e.incomeCents,taxCents:e.taxCents}))
    .sort((a,b)=>a.incomeCents<b.incomeCents?-1:a.incomeCents>b.incomeCents?1:0);
  return { numerator, denominator, scaled, isExactScaled,
    redistributiveNumerator, redistributiveDenominator,
    rerankingNumerator, rerankingDenominator,
    giniPreNumerator: giniPre[0], giniPreDenominator: giniPre[1],
    concentrationPostNumerator: concentrationPost[0], concentrationPostDenominator: concentrationPost[1],
    giniPostNumerator: giniPost[0], giniPostDenominator: giniPost[1],
    classification: numerator>0n?"equalizing":numerator<0n?"disequalizing":"neutral",
    incomeSumCents, taxSumCents, postSumCents, sortedByIncome,
    count: entries.length, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
