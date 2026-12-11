// Spec 073 — indice de concentracao do tributo exato (modulo puro).
// Ordena por renda, agrupa empates de renda (invariante a ordem de
// entrada), curva de concentracao do tributo vs participacao na
// populacao: C = 1 - sum((Y_i+Y_{i-1})*k_i)/(n*T), Y_i tributo
// acumulado do grupo, k_i tamanho do grupo, n total, T soma do
// tributo. C>0 tributo concentrado nas rendas maiores, =0 igual
// per capita, <0 concentrado nas menores. Diferente do Suits (072),
// o eixo e populacao, nao renda; Kakwani = C - Gini(pre) fica fora.
// Fracao exata reduzida, sem float. Tributo pode exceder a renda.
// Populacao/tributo oficiais: gate V-01..V-06. Entrada nao mutada.
export type ConcentrationRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ConcentrationEntry { incomeCents: bigint; taxCents: bigint; }
export interface ConcentrationInput {
  entries: ConcentrationEntry[]; scaleDigits: number; rounding: ConcentrationRounding;
}
export interface ConcentrationResult {
  numerator: bigint; denominator: bigint; // C reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "concentrated-on-higher-income"|"equal-per-capita"|"concentrated-on-lower-income";
  incomeSumCents: bigint; taxSumCents: bigint;
  groupedByIncome: { incomeCents: bigint; taxCents: bigint; count: number }[];
  count: number; scaleDigits: number; rounding: ConcentrationRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ConcentrationRounding): [bigint, boolean] {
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
export function concentrationIndex(input: ConcentrationInput): ConcentrationResult {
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
  if (taxSumCents===0n) throw new RangeError("tax sum must be > 0 (concentration undefined)");
  const sorted = entries.map(e=>({incomeCents:e.incomeCents,taxCents:e.taxCents}))
    .sort((a,b)=>a.incomeCents<b.incomeCents?-1:a.incomeCents>b.incomeCents?1:0);
  const groupedByIncome: ConcentrationResult["groupedByIncome"] = [];
  for (const e of sorted){
    const last = groupedByIncome[groupedByIncome.length-1];
    if (last && last.incomeCents===e.incomeCents){ last.taxCents+=e.taxCents; last.count++; }
    else groupedByIncome.push({incomeCents:e.incomeCents,taxCents:e.taxCents,count:1});
  }
  // Grupo com k entries ocupa largura k/n no eixo da populacao.
  let area2 = 0n, cumTax = 0n;
  for (const g of groupedByIncome){
    const prev = cumTax; cumTax += g.taxCents;
    area2 += (cumTax+prev) * BigInt(g.count);
  }
  const nT = BigInt(entries.length) * taxSumCents;
  const [numerator, denominator] = reduce(nT-area2, nT);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return { numerator, denominator, scaled, isExactScaled,
    classification: numerator>0n?"concentrated-on-higher-income":numerator<0n?"concentrated-on-lower-income":"equal-per-capita",
    incomeSumCents, taxSumCents, groupedByIncome,
    count: entries.length, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
