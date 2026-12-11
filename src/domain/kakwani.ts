// Spec 069 — indice de Kakwani exato de progressividade (modulo puro).
// K = C - G: C = coeficiente de concentracao do tributo ordenado pela
// renda, G = Gini da renda. K>0 progressivo, K=0 proporcional,
// K<0 regressivo. Empates de renda usam posto medio do grupo (ordem
// arbitraria nao pode mudar o resultado). Fracoes exatas reduzidas,
// sem float. Populacao/tributo oficiais: gate V-01..V-06.
// Entrada nunca mutada.
export type KakwaniRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface KakwaniEntry { incomeCents: bigint; taxCents: bigint; }
export interface KakwaniInput {
  entries: KakwaniEntry[]; scaleDigits: number; rounding: KakwaniRounding;
}
export interface KakwaniResult {
  numerator: bigint; denominator: bigint; // K reduzido (denominador > 0)
  scaled: bigint; isExactScaled: boolean;
  concentrationNumerator: bigint; concentrationDenominator: bigint; // C
  giniNumerator: bigint; giniDenominator: bigint; // G
  classification: "progressive"|"proportional"|"regressive";
  effectiveRateNumerator: bigint; effectiveRateDenominator: bigint; // soma tributo/soma renda
  incomeSumCents: bigint; taxSumCents: bigint;
  sortedByIncome: KakwaniEntry[];
  count: number; scaleDigits: number; rounding: KakwaniRounding;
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
// Arredonda num/den (den>0, num pode ser negativo) * 10^scaleDigits.
// truncate = p/ zero; floor = p/ -inf; ceil = p/ +inf;
// half-up empate p/ +inf; half-even empate par.
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: KakwaniRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  let q = scaled/den; const rem = scaled%den; // rem tem sinal de num
  if (rem===0n) return [q, true];
  const down = rem<0n ? q-1n : q; // floor
  const up = down+1n; // ceil
  if (r==="truncate") return [q, false];
  if (r==="floor") return [down, false];
  if (r==="ceil") return [up, false];
  const twiceAbs = 2n*(rem<0n?-rem:rem);
  if (twiceAbs<den) return [q, false];
  if (twiceAbs>den) return [rem<0n?down:up, false];
  if (r==="half-up") return [up, false];
  return [down%2n===0n?down:up, false];
}
export function kakwani(input: KakwaniInput): KakwaniResult {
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
    incomeSumCents+=e.incomeCents; taxSumCents+=e.taxCents;
  }
  if (incomeSumCents===0n) throw new RangeError("income sum must be > 0 (Gini undefined)");
  if (taxSumCents===0n) throw new RangeError("tax sum must be > 0 (concentration undefined)");
  const n = entries.length, nb = BigInt(n);
  const sortedByIncome = entries.map(e=>({incomeCents:e.incomeCents,taxCents:e.taxCents}))
    .sort((a,b)=>a.incomeCents<b.incomeCents?-1:a.incomeCents>b.incomeCents?1:0);
  // Posto medio dobrado R2 = inicio+fim do grupo de empate (1-indexado).
  // C = sum(R2*t)/(n*sumT) - (n+1)/n ; idem G com renda.
  let rankTax=0n, rankIncome=0n;
  for (let i=0;i<n;){
    let j=i;
    while (j+1<n && sortedByIncome[j+1].incomeCents===sortedByIncome[i].incomeCents) j++;
    const r2 = BigInt(i+1)+BigInt(j+1);
    for (let k=i;k<=j;k++){ rankTax+=r2*sortedByIncome[k].taxCents; rankIncome+=r2*sortedByIncome[k].incomeCents; }
    i=j+1;
  }
  const [concentrationNumerator, concentrationDenominator] =
    reduce(rankTax-(nb+1n)*taxSumCents, nb*taxSumCents);
  const [giniNumerator, giniDenominator] =
    reduce(rankIncome-(nb+1n)*incomeSumCents, nb*incomeSumCents);
  const [numerator, denominator] = reduce(
    concentrationNumerator*giniDenominator-giniNumerator*concentrationDenominator,
    concentrationDenominator*giniDenominator);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const [effectiveRateNumerator, effectiveRateDenominator] = reduce(taxSumCents, incomeSumCents);
  return { numerator, denominator, scaled, isExactScaled,
    concentrationNumerator, concentrationDenominator,
    giniNumerator, giniDenominator,
    classification: numerator>0n?"progressive":numerator<0n?"regressive":"proportional",
    effectiveRateNumerator, effectiveRateDenominator,
    incomeSumCents, taxSumCents, sortedByIncome,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
