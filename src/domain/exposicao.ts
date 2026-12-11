// Spec 091 — indice de exposicao (interacao) exato, modulo puro.
// Grupos i com contagens a_i (populacao A) e b_i (populacao B),
// A=sum(a_i) > 0, B=sum(b_i) >= 0:
// E = sum_i (a_i/A) * (b_i/(a_i+b_i)), termo 0 quando a_i=0.
// E em [0,1) e E <= B/(A+B) (baseline proporcional); E=0 = nenhum
// grupo com A contem B. Complementar exato do isolamento (spec
// 090): E + I = 1 nos mesmos grupos. Fracao reduzida, sem float.
// Estatistica descritiva apenas: nao e regra, aliquota nem
// definicao oficial de grupos/populacoes (gate V-01..V-06).
export type ExposicaoRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ExposicaoGroup { countA: bigint; countB: bigint; }
export interface ExposicaoInput {
  groups: ExposicaoGroup[];
  scaleDigits: number; rounding: ExposicaoRounding;
}
export interface ExposicaoResult {
  numerator: bigint; denominator: bigint; // E reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"proportional"|"below-proportional";
  baselineNumerator: bigint; baselineDenominator: bigint; // B/(A+B) reduzido
  totalA: bigint; totalB: bigint;
  groupCount: number; scaleDigits: number; rounding: ExposicaoRounding;
}
export const MAX_GROUPS = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
// E >= 0: floor=truncate, ceil sobe se houver resto, half-up longe
// de zero no empate, half-even simetrico (par mais proximo).
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ExposicaoRounding): [bigint, boolean] {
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
function checkGroups(groups: unknown): ExposicaoGroup[] {
  if (!Array.isArray(groups)||groups.length<1) throw new TypeError("groups must be an array with at least 1 group");
  if (groups.length>MAX_GROUPS) throw new RangeError(`groups exceeds MAX_GROUPS=${MAX_GROUPS}`);
  for (let i=0;i<groups.length;i++){
    const g = groups[i] as ExposicaoGroup;
    if (g===null||typeof g!=="object"||Array.isArray(g)) throw new TypeError(`groups[${i}] must be an object`);
    const keys = Object.keys(g).sort();
    if (keys.length!==2||keys[0]!=="countA"||keys[1]!=="countB")
      throw new TypeError(`groups[${i}] keys must be exactly countA,countB`);
    for (const k of ["countA","countB"] as const){
      if (typeof g[k]!=="bigint") throw new TypeError(`groups[${i}].${k} must be a bigint`);
      if (g[k]<0n) throw new RangeError(`groups[${i}].${k} must be >= 0`);
      if (bitLength(g[k])>MAX_COUNT_BITS) throw new RangeError(`groups[${i}].${k} exceeds ${MAX_COUNT_BITS} bits`);
    }
  }
  return groups as ExposicaoGroup[];
}
export function exposicao(input: ExposicaoInput): ExposicaoResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["groups","rounding","scaleDigits"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  const groups = checkGroups(input.groups);
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: ExposicaoRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  let totalA = 0n; let totalB = 0n;
  for (const g of groups){ totalA+=g.countA; totalB+=g.countB; }
  if (totalA===0n) throw new RangeError("groups totalA must be > 0");
  // Soma exata termo a termo, reduzindo a cada passo.
  let num = 0n; let den = 1n;
  for (const g of groups){
    if (g.countA===0n||g.countB===0n) continue;
    const termNum = g.countA*g.countB;
    const termDen = totalA*(g.countA+g.countB);
    [num, den] = reduce(num*termDen + termNum*den, den*termDen);
  }
  const [baselineNumerator, baselineDenominator] = reduce(totalB, totalA+totalB);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  const isBaseline = num*baselineDenominator === baselineNumerator*den;
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":isBaseline?"proportional":"below-proportional",
    baselineNumerator, baselineDenominator, totalA, totalB,
    groupCount: groups.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
