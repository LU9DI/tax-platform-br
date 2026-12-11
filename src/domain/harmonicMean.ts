// Spec 042 — mecânica pura de média harmônica exata.
// Só estatística descritiva: H = n / soma(1/xi), fração exata BigInt
// reduzida a cada passo, sem float. Valores estritamente positivos
// (zero/negativo lança). Nenhuma regra legal hardcoded; amostra/janela/
// arredondamento oficiais são gate V-01..V-06 (spec). Entrada nunca
// mutada; malformado lança, nada corrigido/saturado/aproximado.
export type HarmonicMeanRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface HarmonicMeanInput { valuesCents: bigint[]; rounding: HarmonicMeanRounding; }
export interface HarmonicMeanResult {
  meanCents: bigint; exactNumerator: bigint; exactDenominator: bigint;
  reciprocalSumNumerator: bigint; reciprocalSumDenominator: bigint;
  minCents: bigint; maxCents: bigint;
  count: number; rounding: HarmonicMeanRounding;
}
export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const MAX_FRACTION_BITS = 16_384n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length); // v>=0 aqui
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function roundPositive(num: bigint, den: bigint, r: HarmonicMeanRounding): bigint {
  // num>0, den>0. truncate/floor→piso; ceil→teto; half-up empate p/ cima; half-even empate par.
  const q = num/den, rem = num%den;
  if (rem===0n || r==="truncate" || r==="floor") return q;
  if (r==="ceil") return q+1n;
  const twice = rem*2n;
  if (twice<den) return q;
  if (twice>den) return q+1n;
  if (r==="half-up") return q+1n;
  return q%2n===0n?q:q+1n;
}
export function harmonicMean(input: HarmonicMeanInput): HarmonicMeanResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","valuesCents"];
  if (keys.length!==2||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Array.isArray(input.valuesCents)||input.valuesCents.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (input.valuesCents.length>MAX_VALUES) throw new RangeError(`values exceed MAX_VALUES=${MAX_VALUES}`);
  let min=0n, max=0n;
  for (let i=0;i<input.valuesCents.length;i++){
    const v=input.valuesCents[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<=0n) throw new RangeError(`valuesCents[${i}] must be strictly positive`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  // Soma de recíprocos reduzida: num/den += 1/x, gcd a cada passo.
  let num=0n, den=1n;
  for (const x of input.valuesCents){
    num = num*x + den;
    den = den*x;
    const g = gcd(num,den);
    num/=g; den/=g;
    if (bitLength(num)>MAX_FRACTION_BITS||bitLength(den)>MAX_FRACTION_BITS)
      throw new RangeError(`reciprocal sum exceeds ${MAX_FRACTION_BITS} bits`);
  }
  const n = input.valuesCents.length;
  // H = n / (num/den) = n*den/num, reduzida.
  let hNum = BigInt(n)*den, hDen = num;
  const g = gcd(hNum,hDen); hNum/=g; hDen/=g;
  return { meanCents: roundPositive(hNum,hDen,input.rounding),
    exactNumerator: hNum, exactDenominator: hDen,
    reciprocalSumNumerator: num, reciprocalSumDenominator: den,
    minCents: min, maxCents: max, count: n, rounding: input.rounding };
}
