// Spec 078 — indice de Wolfson exato (modulo puro).
// Polarizacao bipolar W = (2*media/mediana) * [1 - 2*L(0,5) - G],
// L(0,5) ordenada de Lorenz da metade inferior (divisao
// fracionaria exata da observacao central se n impar) e G Gini
// exato. W em [0,1]; =0 igualdade. Fracao exata reduzida, sem
// float. Estatistica descritiva apenas: nao e regra, aliquota
// nem definicao oficial de renda (gate V-01..V-06).
export type WolfsonRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface WolfsonIndexInput {
  valuesCents: bigint[]; scaleDigits: number; rounding: WolfsonRounding;
}
export interface WolfsonIndexResult {
  numerator: bigint; denominator: bigint; // W reduzido, den > 0, 0<=W<=1
  scaled: bigint; isExactScaled: boolean;
  classification: "equal"|"polarized";
  meanNumerator: bigint; meanDenominator: bigint;
  medianNumerator: bigint; medianDenominator: bigint;
  lorenzHalfNumerator: bigint; lorenzHalfDenominator: bigint;
  giniNumerator: bigint; giniDenominator: bigint;
  bottomHalfSumTimes2: bigint;
  sumCents: bigint; zeroCount: number;
  count: number; scaleDigits: number; rounding: WolfsonRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; b=b<0n?-b:b; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (den<0n){ num=-num; den=-den; }
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: WolfsonRounding): [bigint, boolean] {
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
export function wolfsonIndex(input: WolfsonIndexInput): WolfsonIndexResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<2) throw new TypeError("valuesCents must be an array with at least 2 values");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sumCents=0n, zeroCount=0;
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sumCents += v; if (v===0n) zeroCount++;
  }
  if (sumCents===0n) throw new RangeError("sum must be > 0 (index undefined)");
  const sorted = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = sorted.length; const nb = BigInt(n);
  // Mediana como fracao: n impar central/1; n par (a+b)/2.
  const [medNumRaw, medDenRaw]: [bigint, bigint] = n%2===1
    ? [sorted[(n-1)/2], 1n]
    : [sorted[n/2-1]+sorted[n/2], 2n];
  if (medNumRaw===0n) throw new RangeError("median must be > 0 (index undefined)");
  // Soma da metade inferior x2 (fracionario exato se n impar).
  let bottom2=0n;
  for (let i=0;i<Math.floor(n/2);i++) bottom2 += 2n*sorted[i];
  if (n%2===1) bottom2 += sorted[(n-1)/2];
  // L(0,5) = bottom2/(2*sum); G = (2*sum_i (i+1)*x_i - (n+1)*sum)/(n*sum)
  let weighted=0n;
  for (let i=0;i<n;i++) weighted += BigInt(i+1)*sorted[i];
  const giniNumRaw = 2n*weighted-(nb+1n)*sumCents;
  const giniDenRaw = nb*sumCents;
  // T = 1 - bottom2/sum - G ; W = (2*(sum/n)/mediana) * T
  // T = (sum*giniDenRaw - bottom2*giniDenRaw - giniNumRaw*sum)/(sum*giniDenRaw)
  const tNum = sumCents*giniDenRaw - bottom2*giniDenRaw - giniNumRaw*sumCents;
  const tDen = sumCents*giniDenRaw;
  // 2*media/mediana = 2*sum*medDenRaw/(n*medNumRaw)
  const [numerator, denominator] = reduce(
    2n*sumCents*medDenRaw*tNum, nb*medNumRaw*tDen);
  const [meanNumerator, meanDenominator] = reduce(sumCents, nb);
  const [medianNumerator, medianDenominator] = reduce(medNumRaw, medDenRaw);
  const [lorenzHalfNumerator, lorenzHalfDenominator] = reduce(bottom2, 2n*sumCents);
  const [giniNumerator, giniDenominator] = reduce(giniNumRaw, giniDenRaw);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return { numerator, denominator, scaled, isExactScaled,
    classification: numerator===0n?"equal":"polarized",
    meanNumerator, meanDenominator, medianNumerator, medianDenominator,
    lorenzHalfNumerator, lorenzHalfDenominator,
    giniNumerator, giniDenominator,
    bottomHalfSumTimes2: bottom2,
    sumCents, zeroCount,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding };
}
