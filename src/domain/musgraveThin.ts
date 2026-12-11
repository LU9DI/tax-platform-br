// Spec 071 — Musgrave-Thin exato (modulo puro).
// MT = (1 - G_pos) / (1 - G_pre): G_pre/G_pos = Gini da renda
// pre/pos-tributo. MT > 1 equalizante, = 1 neutro, < 1
// desequalizante (sinal exato de MT - 1). Com n finito,
// G <= (n-1)/n < 1, logo o denominador nunca zera. Empates usam
// posto medio. Fracoes exatas reduzidas, sem float.
// Populacao/tributo oficiais: gate V-01..V-06. Entrada nao mutada.
export type MusgraveThinRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface MusgraveThinEntry { incomeCents: bigint; taxCents: bigint; }
export interface MusgraveThinInput {
  entries: MusgraveThinEntry[]; scaleDigits: number; rounding: MusgraveThinRounding;
}
export interface MusgraveThinResult {
  numerator: bigint; denominator: bigint; // MT reduzido (ambos > 0)
  scaled: bigint; isExactScaled: boolean;
  excessNumerator: bigint; excessDenominator: bigint; // MT - 1 reduzido
  giniPreNumerator: bigint; giniPreDenominator: bigint;
  giniPostNumerator: bigint; giniPostDenominator: bigint;
  classification: "equalizing"|"neutral"|"disequalizing"; // MT vs 1 exato
  incomeSumCents: bigint; taxSumCents: bigint; postSumCents: bigint;
  sortedByIncome: MusgraveThinEntry[];
  count: number; scaleDigits: number; rounding: MusgraveThinRounding;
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
// Arredonda num/den (den>0) * 10^scaleDigits, com sinal.
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: MusgraveThinRounding): [bigint, boolean] {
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
// Gini de values com posto medio dobrado R2 nos empates:
// sum(R2*v)/(n*sumV) - (n+1)/n.
function gini(values: bigint[], sum: bigint): [bigint,bigint] {
  const n = values.length, nb = BigInt(n);
  const idx = values.map((_,i)=>i).sort((a,b)=>values[a]<values[b]?-1:values[a]>values[b]?1:0);
  let rankSum = 0n;
  for (let i=0;i<n;){
    let j=i;
    while (j+1<n && values[idx[j+1]]===values[idx[i]]) j++;
    const r2 = BigInt(i+1)+BigInt(j+1);
    for (let k=i;k<=j;k++) rankSum += r2*values[idx[k]];
    i=j+1;
  }
  return reduce(rankSum-(nb+1n)*sum, nb*sum);
}
export function musgraveThin(input: MusgraveThinInput): MusgraveThinResult {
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
  if (postSumCents===0n) throw new RangeError("post-tax sum must be > 0 (Gini undefined)");
  const incomes = entries.map(e=>e.incomeCents);
  const posts = entries.map(e=>e.incomeCents-e.taxCents);
  const giniPre = gini(incomes, incomeSumCents);
  const giniPost = gini(posts, postSumCents);
  // MT = ((dPos-nPos)/dPos) / ((dPre-nPre)/dPre); fatores > 0 pois G < 1.
  const [numerator, denominator] = reduce(
    (giniPost[1]-giniPost[0])*giniPre[1], giniPost[1]*(giniPre[1]-giniPre[0]));
  const [excessNumerator, excessDenominator] = reduce(numerator-denominator, denominator);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const sortedByIncome = entries.map(e=>({incomeCents:e.incomeCents,taxCents:e.taxCents}))
    .sort((a,b)=>a.incomeCents<b.incomeCents?-1:a.incomeCents>b.incomeCents?1:0);
  return { numerator, denominator, scaled, isExactScaled,
    excessNumerator, excessDenominator,
    giniPreNumerator: giniPre[0], giniPreDenominator: giniPre[1],
    giniPostNumerator: giniPost[0], giniPostDenominator: giniPost[1],
    classification: excessNumerator>0n?"equalizing":excessNumerator<0n?"disequalizing":"neutral",
    incomeSumCents, taxSumCents, postSumCents, sortedByIncome,
    count: entries.length, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
