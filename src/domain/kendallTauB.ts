// Spec 048 — mecânica pura de Kendall tau-b exato.
// tau = (C-D)/sqrt((n0-n1)(n0-n2)), sem float. tau² racional reduzido;
// tau escalado por 10^scaleDigits com raiz Newton inteiro e
// arredondamento por comparação exata contra (k+½)².
// Nenhuma regra legal hardcoded; amostra/janela/escala/arredondamento
// oficiais são gate V-01..V-06 (spec). Entradas nunca mutadas.
export type KendallRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface KendallInput { xValuesCents: bigint[]; yValuesCents: bigint[]; scaleDigits: number; rounding: KendallRounding; }
export interface KendallResult {
  tauScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  tauSquaredNumerator: bigint; tauSquaredDenominator: bigint; sign: -1|0|1;
  score: bigint; concordant: bigint; discordant: bigint;
  tiedXOnly: bigint; tiedYOnly: bigint; tiedBoth: bigint;
  totalPairs: bigint; tieCorrectionX: bigint; tieCorrectionY: bigint;
  denominatorFactorX: bigint; denominatorFactorY: bigint;
  count: number; rounding: KendallRounding;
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
const cmp = (a: bigint, b: bigint): number => a<b?-1:a>b?1:0;
export function kendallTauB(input: KendallInput): KendallResult {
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
  let concordant=0n, discordant=0n, tiedXOnly=0n, tiedYOnly=0n, tiedBoth=0n;
  for (let i=0;i<n;i++) for (let j=i+1;j<n;j++){
    const cx = cmp(input.xValuesCents[i], input.xValuesCents[j]);
    const cy = cmp(input.yValuesCents[i], input.yValuesCents[j]);
    if (cx===0&&cy===0) tiedBoth++;
    else if (cx===0) tiedXOnly++;
    else if (cy===0) tiedYOnly++;
    else if (cx===cy) concordant++;
    else discordant++;
  }
  const totalPairs = bn*(bn-1n)/2n;
  // n1 = pares empatados em x (inclui ambos); n2 idem em y.
  const tieCorrectionX = tiedXOnly+tiedBoth;
  const tieCorrectionY = tiedYOnly+tiedBoth;
  const factorX = totalPairs-tieCorrectionX;
  const factorY = totalPairs-tieCorrectionY;
  if (factorX===0n||factorY===0n) throw new RangeError("tau-b undefined when x or y is constant");
  const score = concordant-discordant;
  let t2num = score*score, t2den = factorX*factorY;
  const g = gcd(t2num,t2den); if (g>0n){ t2num/=g; t2den/=g; }
  const sign: -1|0|1 = score>0n?1:score<0n?-1:0;
  const scale = 10n**BigInt(input.scaleDigits);
  const p = score*score*scale*scale, q = factorX*factorY; // t² = p/q, t=|tau|·scale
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
  return { tauScaled: BigInt(sign)*mag, scaleDigits: input.scaleDigits, isExactScaled,
    tauSquaredNumerator: t2num, tauSquaredDenominator: t2den, sign,
    score, concordant, discordant, tiedXOnly, tiedYOnly, tiedBoth,
    totalPairs, tieCorrectionX, tieCorrectionY,
    denominatorFactorX: factorX, denominatorFactorY: factorY,
    count: n, rounding: r };
}
