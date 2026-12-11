// Spec 047 — mecânica pura de correlação de Spearman exata.
// Postos médios em empates, dobrados (2×posto) para ficar inteiro;
// rho = Pearson sobre os postos dobrados: A/sqrt(Bx*By), sem float.
// r² racional reduzido exato; rho escalado por 10^scaleDigits com raiz
// Newton inteiro e arredondamento por comparação exata contra (k+½)².
// Nenhuma regra legal hardcoded; amostra/janela/escala/arredondamento
// oficiais são gate V-01..V-06 (spec). Entradas nunca mutadas.
export type SpearmanRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface SpearmanInput { xValuesCents: bigint[]; yValuesCents: bigint[]; scaleDigits: number; rounding: SpearmanRounding; }
export interface SpearmanResult {
  correlationScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  rSquaredNumerator: bigint; rSquaredDenominator: bigint; sign: -1|0|1;
  crossTerm: bigint; xRankDispersion: bigint; yRankDispersion: bigint;
  xDoubledRanks: bigint[]; yDoubledRanks: bigint[];
  xTieGroups: number; yTieGroups: number;
  count: number; rounding: SpearmanRounding;
}
export const MAX_PAIRS = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function isqrt(v: bigint): bigint {
  if (v<2n) return v;
  let x = 1n << BigInt(Math.ceil(v.toString(2).length/2));
  let y = (x + v/x) >> 1n;
  while (y<x){ x=y; y=(x+v/x)>>1n; }
  return x;
}
function readSeries(name: string, values: bigint[]): void {
  if (!Array.isArray(values)||values.length<2) throw new TypeError(`${name} must be an array with at least 2 values`);
  if (values.length>MAX_PAIRS) throw new RangeError(`${name} exceeds MAX_PAIRS=${MAX_PAIRS}`);
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`${name}[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`${name}[${i}] exceeds ${MAX_VALUE_BITS} bits`);
  }
}
// Postos médios dobrados: grupo empatado nas posições i..j (0-based)
// tem posto médio ((i+1)+(j+1))/2, logo dobrado = i+j+2 (inteiro).
function doubledRanks(values: bigint[]): { ranks: bigint[]; tieGroups: number } {
  const order = values.map((_,i)=>i).sort((a,b)=> values[a]<values[b]?-1:values[a]>values[b]?1:a-b);
  const ranks = new Array<bigint>(values.length);
  let tieGroups = 0;
  for (let i=0;i<order.length;){
    let j=i;
    while (j+1<order.length && values[order[j+1]]===values[order[i]]) j++;
    if (j>i) tieGroups++;
    const doubled = BigInt(i+j+2);
    for (let k=i;k<=j;k++) ranks[order[k]] = doubled;
    i=j+1;
  }
  return { ranks, tieGroups };
}
export function spearmanCorrelation(input: SpearmanInput): SpearmanResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","xValuesCents","yValuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { xValuesCents, yValuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  readSeries("xValuesCents", input.xValuesCents);
  readSeries("yValuesCents", input.yValuesCents);
  if (input.xValuesCents.length!==input.yValuesCents.length) throw new RangeError("x and y must have the same length");
  const n = input.xValuesCents.length, bn = BigInt(n);
  const xr = doubledRanks(input.xValuesCents);
  const yr = doubledRanks(input.yValuesCents);
  let sumX=0n, sumY=0n, sumX2=0n, sumY2=0n, sumXY=0n;
  for (let i=0;i<n;i++){
    const a=xr.ranks[i], b=yr.ranks[i];
    sumX+=a; sumY+=b; sumX2+=a*a; sumY2+=b*b; sumXY+=a*b;
  }
  const cross = bn*sumXY - sumX*sumY;
  const bx = bn*sumX2 - sumX*sumX;
  const by = bn*sumY2 - sumY*sumY;
  if (bx===0n||by===0n) throw new RangeError("correlation undefined when x or y is constant");
  let r2num = cross*cross, r2den = bx*by;
  const g = gcd(r2num,r2den); if (g>0n){ r2num/=g; r2den/=g; }
  const sign: -1|0|1 = cross>0n?1:cross<0n?-1:0;
  const scale = 10n**BigInt(input.scaleDigits);
  const p = cross*cross*scale*scale, q = bx*by; // t² = p/q, t=|rho|·scale
  const k = isqrt(p/q); // piso de t
  const isExactScaled = k*k*q===p;
  const r = input.rounding;
  let mag: bigint;
  if (isExactScaled||r==="truncate"||(r==="floor"&&sign>=0)||(r==="ceil"&&sign<=0)) mag=k;
  else if (r==="floor"||r==="ceil") mag=k+1n;
  else {
    const lhs=4n*p, rhs=q*(2n*k+1n)*(2n*k+1n);
    if (lhs<rhs) mag=k;
    else if (lhs>rhs) mag=k+1n;
    else mag = r==="half-up" ? k+1n : (k%2n===0n?k:k+1n); // half-up: longe de zero
  }
  return { correlationScaled: BigInt(sign)*mag, scaleDigits: input.scaleDigits, isExactScaled,
    rSquaredNumerator: r2num, rSquaredDenominator: r2den, sign,
    crossTerm: cross, xRankDispersion: bx, yRankDispersion: by,
    xDoubledRanks: xr.ranks, yDoubledRanks: yr.ranks,
    xTieGroups: xr.tieGroups, yTieGroups: yr.tieGroups,
    count: n, rounding: r };
}
