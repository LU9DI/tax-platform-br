// Spec 052 — mecânica pura de coeficiente de variação exato.
// CV = desvio-padrão/|média| >= 0; CV² racional reduzido sem float,
// CV escalado por raiz inteira (Newton) + comparação exata contra o
// meio. Nenhuma regra legal hardcoded; amostra/janela/tipo/escala/
// arredondamento oficiais são gate V-01..V-06 (spec). Sem mutação.
export type CvRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export type CvKind = "population"|"sample";
export interface CvInput { valuesCents: bigint[]; kind: CvKind; scaleDigits: number; rounding: CvRounding; }
export interface CvResult {
  cvScaled: bigint; scaleDigits: number; isExactScaled: boolean;
  cvSquaredNumerator: bigint; cvSquaredDenominator: bigint;
  meanNumerator: bigint; meanDenominator: bigint; meanSign: -1|1;
  varianceNumerator: bigint; varianceDenominator: bigint;
  sum: bigint; sumSquares: bigint; min: bigint; max: bigint;
  count: number; kind: CvKind; rounding: CvRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function isqrt(n: bigint): bigint { // n >= 0, Newton inteiro
  if (n<2n) return n;
  let x = 1n<<BigInt(Math.ceil(n.toString(2).length/2));
  let y = (x+n/x)/2n;
  while (y<x){ x=y; y=(x+n/x)/2n; }
  return x;
}
export function coefficientOfVariation(input: CvInput): CvResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["kind","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, kind, scaleDigits, rounding }");
  if (!["population","sample"].includes(input.kind)) throw new TypeError("kind must be population|sample (no default)");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be an array with at least 1 value");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  if (input.kind==="sample"&&values.length<2) throw new RangeError("sample coefficient of variation requires at least 2 values");
  let sum=0n, sumSquares=0n, min=0n, max=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v<0n?-v:v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v; sumSquares+=v*v;
    if (i===0||v<min) min=v;
    if (i===0||v>max) max=v;
  }
  if (sum===0n) throw new RangeError("coefficient of variation undefined when the mean is zero");
  const n = values.length, bn = BigInt(n);
  const meanSign: -1|1 = sum>0n?1:-1;
  const gm = gcd(sum,bn);
  const meanNumerator = sum/gm, meanDenominator = bn/gm;
  // variância = (n·Σx² − (Σx)²) / (n² | n(n−1)), numerador >= 0
  const spread = bn*sumSquares - sum*sum;
  const varDenRaw = input.kind==="population" ? bn*bn : bn*(bn-1n);
  const gv = gcd(spread,varDenRaw);
  const varianceNumerator = spread/gv, varianceDenominator = varDenRaw/gv;
  // CV² = variância/média², racional reduzido
  const cv2NumRaw = varianceNumerator*meanDenominator*meanDenominator;
  const cv2DenRaw = varianceDenominator*meanNumerator*meanNumerator;
  const g2 = gcd(cv2NumRaw,cv2DenRaw);
  const cvSquaredNumerator = cv2NumRaw/g2, cvSquaredDenominator = cv2DenRaw/g2;
  // CV escalado: t = sqrt(A/B)·S, piso exato + meio exato, sem float
  const scale = 10n**BigInt(input.scaleDigits);
  const scaledNum = cvSquaredNumerator*scale*scale; // t² = scaledNum/B
  const k = isqrt(scaledNum/cvSquaredDenominator);
  const isExactScaled = k*k*cvSquaredDenominator===scaledNum;
  const r = input.rounding;
  let cvScaled: bigint;
  if (isExactScaled||r==="truncate"||r==="floor") cvScaled=k;
  else if (r==="ceil") cvScaled=k+1n;
  else {
    const lhs = 4n*scaledNum, rhs = (2n*k+1n)*(2n*k+1n)*cvSquaredDenominator;
    if (lhs<rhs) cvScaled=k;
    else if (lhs>rhs) cvScaled=k+1n;
    else cvScaled = r==="half-up" ? k+1n : (k%2n===0n?k:k+1n);
  }
  return { cvScaled, scaleDigits: input.scaleDigits, isExactScaled,
    cvSquaredNumerator, cvSquaredDenominator,
    meanNumerator, meanDenominator, meanSign,
    varianceNumerator, varianceDenominator,
    sum, sumSquares, min, max,
    count: n, kind: input.kind, rounding: r };
}
