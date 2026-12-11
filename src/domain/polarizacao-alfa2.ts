// Spec 088 — polarizacao Esteban-Ray (alpha=2) exata, modulo puro.
// Grupos i com contagem n_i e valor y_i (centavos), N=sum(n_i),
// S=sum(n_i*y_i), mu=S/N. P = (1/mu) * sum_i sum_j (n_i/N)^3
// (n_j/N) |y_i-y_j| = T/(N^3*S), T=sum_i sum_j n_i^3 n_j |y_i-y_j|.
// Alfa=2 pondera identificacao mais forte que alfa=1 (spec 087,
// branch paralela, nao empilhada); ambos exatos racionais.
// P=0 sem alienacao entre grupos; fundir grupos de mesmo valor
// eleva P (identificacao). Grupos de mesmo valor NAO sao fundidos:
// a particao dada faz parte da definicao. Fracao reduzida, sem
// float. Estatistica descritiva apenas: nao e regra, aliquota nem
// definicao oficial (gate V-01..V-06).
export type PolarizacaoAlfa2Rounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface PolarizacaoAlfa2Group { count: bigint; valueCents: bigint; }
export interface PolarizacaoAlfa2Input {
  groups: PolarizacaoAlfa2Group[];
  scaleDigits: number; rounding: PolarizacaoAlfa2Rounding;
}
export interface PolarizacaoAlfa2Result {
  numerator: bigint; denominator: bigint; // P reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"positive";
  alienationNumerator: bigint; // T, numerador nao reduzido auditavel
  totalCount: bigint; sumCents: bigint;
  meanNumerator: bigint; meanDenominator: bigint; // mu reduzido
  groupCount: number; scaleDigits: number; rounding: PolarizacaoAlfa2Rounding;
}
export const MAX_GROUPS = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
// P >= 0: floor=truncate, ceil sobe se houver resto, half-up longe
// de zero no empate, half-even simetrico (par mais proximo).
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: PolarizacaoAlfa2Rounding): [bigint, boolean] {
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
function checkGroups(groups: unknown): PolarizacaoAlfa2Group[] {
  if (!Array.isArray(groups)||groups.length<1) throw new TypeError("groups must be an array with at least 1 group");
  if (groups.length>MAX_GROUPS) throw new RangeError(`groups exceeds MAX_GROUPS=${MAX_GROUPS}`);
  for (let i=0;i<groups.length;i++){
    const g = groups[i] as PolarizacaoAlfa2Group;
    if (g===null||typeof g!=="object"||Array.isArray(g)) throw new TypeError(`groups[${i}] must be an object`);
    const keys = Object.keys(g).sort();
    if (keys.length!==2||keys[0]!=="count"||keys[1]!=="valueCents")
      throw new TypeError(`groups[${i}] keys must be exactly count,valueCents`);
    if (typeof g.count!=="bigint") throw new TypeError(`groups[${i}].count must be a bigint`);
    if (g.count<1n) throw new RangeError(`groups[${i}].count must be >= 1`);
    if (bitLength(g.count)>MAX_COUNT_BITS) throw new RangeError(`groups[${i}].count exceeds ${MAX_COUNT_BITS} bits`);
    if (typeof g.valueCents!=="bigint") throw new TypeError(`groups[${i}].valueCents must be a bigint`);
    if (g.valueCents<0n) throw new RangeError(`groups[${i}].valueCents must be >= 0`);
    if (bitLength(g.valueCents)>MAX_VALUE_BITS) throw new RangeError(`groups[${i}].valueCents exceeds ${MAX_VALUE_BITS} bits`);
  }
  return groups as PolarizacaoAlfa2Group[];
}
export function polarizacaoAlfa2(input: PolarizacaoAlfa2Input): PolarizacaoAlfa2Result {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["groups","rounding","scaleDigits"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  const groups = checkGroups(input.groups);
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: PolarizacaoAlfa2Rounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  let totalCount = 0n; let sumCents = 0n;
  for (const g of groups){ totalCount+=g.count; sumCents+=g.count*g.valueCents; }
  if (sumCents===0n) throw new RangeError("groups weighted sum must be > 0");
  let t = 0n;
  for (const a of groups) for (const b of groups){
    const diff = a.valueCents>b.valueCents ? a.valueCents-b.valueCents : b.valueCents-a.valueCents;
    t += a.count*a.count*a.count*b.count*diff;
  }
  const [num, den] = reduce(t, totalCount*totalCount*totalCount*sumCents);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  const [meanNum, meanDen] = reduce(sumCents, totalCount);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":"positive",
    alienationNumerator: t, totalCount, sumCents,
    meanNumerator: meanNum, meanDenominator: meanDen,
    groupCount: groups.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
