// Spec 092 — indice eta-quadrado de segregacao exato, modulo puro.
// Grupos i com contagens a_i (populacao A) e b_i (populacao B),
// A=sum(a_i) > 0, B=sum(b_i) > 0, t_i=a_i+b_i, T=A+B:
// eta2 = [sum_i t_i(p_i-p)^2] / [T*p*(1-p)], p=A/T, p_i=a_i/t_i
//      = sum_i (a_i*B - A*b_i)^2 / (t_i*T*A*B), termo 0 se t_i=0.
// eta2 em [0,1]: 0 = todo grupo proporcional, 1 = segregacao
// completa (todo grupo homogeneo). Fracao reduzida, sem float.
// Estatistica descritiva apenas: nao e regra, aliquota nem
// definicao oficial de grupos/populacoes (gate V-01..V-06).
export type EtaQuadradoRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface EtaQuadradoGroup { countA: bigint; countB: bigint; }
export interface EtaQuadradoInput {
  groups: EtaQuadradoGroup[];
  scaleDigits: number; rounding: EtaQuadradoRounding;
}
export interface EtaQuadradoResult {
  numerator: bigint; denominator: bigint; // eta2 reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"partial"|"complete";
  proportionNumerator: bigint; proportionDenominator: bigint; // A/(A+B) reduzido
  totalA: bigint; totalB: bigint;
  groupCount: number; scaleDigits: number; rounding: EtaQuadradoRounding;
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
// eta2 >= 0: floor=truncate, ceil sobe se houver resto, half-up
// longe de zero no empate, half-even simetrico (par mais proximo).
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: EtaQuadradoRounding): [bigint, boolean] {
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
function checkGroups(groups: unknown): EtaQuadradoGroup[] {
  if (!Array.isArray(groups)||groups.length<1) throw new TypeError("groups must be an array with at least 1 group");
  if (groups.length>MAX_GROUPS) throw new RangeError(`groups exceeds MAX_GROUPS=${MAX_GROUPS}`);
  for (let i=0;i<groups.length;i++){
    const g = groups[i] as EtaQuadradoGroup;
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
  return groups as EtaQuadradoGroup[];
}
export function etaQuadrado(input: EtaQuadradoInput): EtaQuadradoResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["groups","rounding","scaleDigits"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  const groups = checkGroups(input.groups);
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: EtaQuadradoRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  let totalA = 0n; let totalB = 0n;
  for (const g of groups){ totalA+=g.countA; totalB+=g.countB; }
  if (totalA===0n) throw new RangeError("groups totalA must be > 0");
  if (totalB===0n) throw new RangeError("groups totalB must be > 0");
  const total = totalA + totalB;
  // Soma exata termo a termo, reduzindo a cada passo.
  let num = 0n; let den = 1n;
  for (const g of groups){
    const t = g.countA + g.countB;
    if (t===0n) continue;
    const diff = g.countA*totalB - totalA*g.countB;
    if (diff===0n) continue;
    const termNum = diff*diff;
    const termDen = t*total*totalA*totalB;
    [num, den] = reduce(num*termDen + termNum*den, den*termDen);
  }
  const [proportionNumerator, proportionDenominator] = reduce(totalA, total);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"complete":"partial",
    proportionNumerator, proportionDenominator, totalA, totalB,
    groupCount: groups.length, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
