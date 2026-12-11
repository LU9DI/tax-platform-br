// Spec 043 — mecânica pura de média quadrática (RMS) exata.
// Só estatística descritiva: sqrt(soma(xi^2)/n) sem float — quadrado
// médio como fração reduzida, sqrt inteiro e arredondamento por
// comparação inteira exata. Nenhuma regra legal hardcoded; amostra/
// janela/arredondamento oficiais são gate V-01..V-06 (spec). Entrada
// nunca mutada; malformado lança, nada corrigido/saturado/aproximado.
export type RootMeanSquareRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface RootMeanSquareInput { valuesCents: bigint[]; rounding: RootMeanSquareRounding; }
export interface RootMeanSquareResult {
  rmsCents: bigint; meanSquareNumerator: bigint; meanSquareDenominator: bigint;
  sumSquares: bigint; isExact: boolean;
  minCents: bigint; maxCents: bigint;
  count: number; rounding: RootMeanSquareRounding;
}
export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length); // v>=0 aqui
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function isqrt(v: bigint): bigint { // piso da raiz, v>=0, Newton BigInt
  if (v<2n) return v;
  let x = 1n << BigInt(Math.ceil(v.toString(2).length/2));
  let y = (x + v/x) >> 1n;
  while (y<x){ x=y; y=(x+v/x)>>1n; }
  return x;
}
export function rootMeanSquare(input: RootMeanSquareInput): RootMeanSquareResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","valuesCents"];
  if (keys.length!==2||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Array.isArray(input.valuesCents)||input.valuesCents.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (input.valuesCents.length>MAX_VALUES) throw new RangeError(`values exceed MAX_VALUES=${MAX_VALUES}`);
  let min=0n, max=0n, sumSquares=0n;
  for (let i=0;i<input.valuesCents.length;i++){
    const v=input.valuesCents[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumSquares += v*v;
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  const n = input.valuesCents.length;
  let num = sumSquares, den = BigInt(n);
  const g = gcd(num,den); if (g>0n){ num/=g; den/=g; }
  const k = isqrt(num/den); // piso do RMS
  const isExact = k*k*den===num;
  let rms: bigint;
  const r = input.rounding;
  if (isExact || r==="truncate" || r==="floor") rms=k;
  else if (r==="ceil") rms=k+1n;
  else {
    const mid = (2n*k+1n)*(2n*k+1n)*den; // (k+1/2)^2 * 4 * den
    const lhs = 4n*num;
    if (lhs<mid) rms=k;
    else if (lhs>mid) rms=k+1n;
    else rms = r==="half-up" ? k+1n : (k%2n===0n?k:k+1n);
  }
  return { rmsCents: rms, meanSquareNumerator: num, meanSquareDenominator: den,
    sumSquares, isExact, minCents: min, maxCents: max, count: n, rounding: r };
}
