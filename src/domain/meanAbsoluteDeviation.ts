// Spec 044 — mecânica pura de desvio médio absoluto exato (em torno da média).
// Só estatística descritiva: MAD = Σ|xi − média|/n sem float —
// |xi − soma/n| = |n·xi − soma|/n, logo MAD = Σ|n·xi − soma|/n²,
// fração exata reduzida (gcd). Nenhuma regra legal hardcoded; amostra/
// janela/centro/arredondamento oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada; malformado lança, nada corrigido/saturado.
export type MeanAbsoluteDeviationRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface MeanAbsoluteDeviationInput { valuesCents: bigint[]; rounding: MeanAbsoluteDeviationRounding; }
export interface MeanAbsoluteDeviationResult {
  madCents: bigint; madNumerator: bigint; madDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sumScaledAbsoluteDeviations: bigint; // Σ|n·xi − soma| (auditoria)
  minCents: bigint; maxCents: bigint;
  count: number; rounding: MeanAbsoluteDeviationRounding;
}
export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length); // v>=0 aqui
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
export function meanAbsoluteDeviation(input: MeanAbsoluteDeviationInput): MeanAbsoluteDeviationResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","valuesCents"];
  if (keys.length!==2||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Array.isArray(input.valuesCents)||input.valuesCents.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (input.valuesCents.length>MAX_VALUES) throw new RangeError(`values exceed MAX_VALUES=${MAX_VALUES}`);
  let min=0n, max=0n, sum=0n;
  for (let i=0;i<input.valuesCents.length;i++){
    const v=input.valuesCents[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum += v;
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  const n = input.valuesCents.length;
  const bn = BigInt(n);
  let scaled = 0n;
  for (const v of input.valuesCents){ const d = bn*v - sum; scaled += d<0n?-d:d; }
  let num = scaled, den = bn*bn;
  const g = gcd(num,den); if (g>0n){ num/=g; den/=g; }
  let meanNum = sum, meanDen = bn;
  const gm = gcd(meanNum,meanDen); if (gm>0n){ meanNum/=gm; meanDen/=gm; }
  const q = num/den, rem = num%den; // MAD >= 0
  const r = input.rounding;
  let mad: bigint;
  if (rem===0n || r==="truncate" || r==="floor") mad=q;
  else if (r==="ceil") mad=q+1n;
  else if (2n*rem<den) mad=q;
  else if (2n*rem>den) mad=q+1n;
  else mad = r==="half-up" ? q+1n : (q%2n===0n?q:q+1n);
  return { madCents: mad, madNumerator: num, madDenominator: den,
    meanNumerator: meanNum, meanDenominator: meanDen,
    sumScaledAbsoluteDeviations: scaled,
    minCents: min, maxCents: max, count: n, rounding: r };
}
