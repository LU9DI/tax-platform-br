// Spec 051 — mecânica pura de Stuart tau-c exato (retangular).
// tau-c = 2*m*(C-D)/(n^2*(m-1)), m = min(distintos x, distintos y),
// racional reduzido sem float. Nenhuma regra legal hardcoded;
// amostra/janela/categorias/escala/arredondamento oficiais são
// gate V-01..V-06 (spec). Sem mutação das entradas.
export type TauCRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface TauCInput { xValuesCents: bigint[]; yValuesCents: bigint[]; scaleDigits: number; rounding: TauCRounding; }
export interface TauCResult {
  tauScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  tauNumerator: bigint; tauDenominator: bigint; sign: -1|0|1;
  concordant: bigint; discordant: bigint;
  tiedXOnly: bigint; tiedYOnly: bigint; tiedBoth: bigint;
  distinctX: number; distinctY: number; m: number;
  rawDenominator: bigint; totalPairs: bigint;
  count: number; rounding: TauCRounding;
}
export const MAX_PAIRS = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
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
export function stuartTauC(input: TauCInput): TauCResult {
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
  const distinctX = new Set(input.xValuesCents).size;
  const distinctY = new Set(input.yValuesCents).size;
  const m = Math.min(distinctX, distinctY);
  if (m<2) throw new RangeError("Stuart tau-c undefined when x or y is constant (m<2)");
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
  const rawNumerator = 2n*BigInt(m)*(concordant-discordant);
  const rawDenominator = bn*bn*BigInt(m-1);
  const g = gcd(rawNumerator,rawDenominator);
  const tauNumerator = rawNumerator/g, tauDenominator = rawDenominator/g;
  const sign: -1|0|1 = rawNumerator>0n?1:rawNumerator<0n?-1:0;
  const scale = 10n**BigInt(input.scaleDigits);
  const num = (rawNumerator<0n?-rawNumerator:rawNumerator)*scale;
  const k = num/rawDenominator, rem = num%rawDenominator;
  const isExactScaled = rem===0n;
  const r = input.rounding;
  let mag: bigint;
  if (isExactScaled||r==="truncate"||(r==="floor"&&sign>=0)||(r==="ceil"&&sign<=0)) mag=k;
  else if (r==="floor"||r==="ceil") mag=k+1n;
  else {
    const twice = 2n*rem;
    if (twice<rawDenominator) mag=k;
    else if (twice>rawDenominator) mag=k+1n;
    else mag = r==="half-up" ? k+1n : (k%2n===0n?k:k+1n); // half-up: longe de zero
  }
  return { tauScaled: BigInt(sign)*mag, scaleDigits: input.scaleDigits, isExactScaled,
    tauNumerator, tauDenominator, sign,
    concordant, discordant, tiedXOnly, tiedYOnly, tiedBoth,
    distinctX, distinctY, m, rawDenominator,
    totalPairs: bn*(bn-1n)/2n, count: n, rounding: r };
}
