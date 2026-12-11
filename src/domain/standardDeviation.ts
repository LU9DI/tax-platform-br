// Spec 045 — mecânica pura de desvio-padrão exato (raiz da variância).
// Só estatística descritiva: variância racional exata (n·Q−S²)/n²
// populacional ou /(n·(n−1)) amostral, sem float; raiz por Newton
// inteiro e arredondamento por comparação exata contra (k+½)².
// Nenhuma regra legal hardcoded; amostra/janela/kind/arredondamento
// oficiais são gate V-01..V-06 (spec). Entrada nunca mutada.
export type StandardDeviationKind = "population"|"sample";
export type StandardDeviationRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface StandardDeviationInput { valuesCents: bigint[]; kind: StandardDeviationKind; rounding: StandardDeviationRounding; }
export interface StandardDeviationResult {
  stdDevCents: bigint; isExact: boolean;
  varianceNumerator: bigint; varianceDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint;
  sumCents: bigint; sumOfSquaresCents: bigint;
  minCents: bigint; maxCents: bigint;
  count: number; kind: StandardDeviationKind; rounding: StandardDeviationRounding;
}
export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function isqrt(v: bigint): bigint { // v>=0, piso da raiz
  if (v<2n) return v;
  let x = 1n << BigInt(Math.ceil(v.toString(2).length/2));
  let y = (x + v/x) >> 1n;
  while (y<x){ x=y; y=(x+v/x)>>1n; }
  return x;
}
export function standardDeviation(input: StandardDeviationInput): StandardDeviationResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["kind","rounding","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, kind, rounding }");
  if (!["population","sample"].includes(input.kind)) throw new TypeError("kind must be population|sample (no default)");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Array.isArray(input.valuesCents)||input.valuesCents.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (input.valuesCents.length>MAX_VALUES) throw new RangeError(`values exceed MAX_VALUES=${MAX_VALUES}`);
  if (input.kind==="sample"&&input.valuesCents.length<2) throw new RangeError("sample requires at least 2 values");
  let min=0n, max=0n, sum=0n, sumsq=0n;
  for (let i=0;i<input.valuesCents.length;i++){
    const v=input.valuesCents[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum += v; sumsq += v*v;
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  const n = input.valuesCents.length;
  const bn = BigInt(n);
  let num = bn*sumsq - sum*sum; // >=0
  let den = input.kind==="population" ? bn*bn : bn*(bn-1n);
  const g = gcd(num,den); if (g>0n){ num/=g; den/=g; }
  let meanNum = sum, meanDen = bn;
  const gm = gcd(meanNum,meanDen); if (gm>0n){ meanNum/=gm; meanDen/=gm; }
  const k = isqrt(num/den); // piso de sqrt(num/den)
  const isExact = k*k*den===num;
  const r = input.rounding;
  let sd: bigint;
  if (isExact || r==="truncate" || r==="floor") sd=k;
  else if (r==="ceil") sd=k+1n;
  else {
    const lhs = 4n*num, rhs = den*(2n*k+1n)*(2n*k+1n);
    if (lhs<rhs) sd=k;
    else if (lhs>rhs) sd=k+1n;
    else sd = r==="half-up" ? k+1n : (k%2n===0n?k:k+1n);
  }
  return { stdDevCents: sd, isExact, varianceNumerator: num, varianceDenominator: den,
    meanNumerator: meanNum, meanDenominator: meanDen, sumCents: sum, sumOfSquaresCents: sumsq,
    minCents: min, maxCents: max, count: n, kind: input.kind, rounding: r };
}
