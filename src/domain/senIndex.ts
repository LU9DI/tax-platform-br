// Spec 066 — índice de Sen exato.
// Sen = H*[I + (1-I)*Gp], racional exato reduzido, sem float.
// Linha z explícita do chamador, nenhum limiar hardcoded;
// xi = z não conta como abaixo. Valores não-negativos.
// Forma fechada: [q^2*z + 2W - (2q+1)S] / (n*q*z), S/W dos abaixo.
// População/janela/linha oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada.
export type SenRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface SenInput {
  valuesCents: bigint[]; povertyLineCents: bigint;
  scaleDigits: number; rounding: SenRounding;
}
export interface SenResult {
  numerator: bigint; denominator: bigint; // Sen reduzido, adimensional
  scaled: bigint; isExactScaled: boolean; // Sen * 10^scaleDigits arredondado
  headcountNumerator: bigint; headcountDenominator: bigint; // H = q/n
  incomeGapNumerator: bigint|null; incomeGapDenominator: bigint|null; // I, null se q=0
  poorGiniNumerator: bigint|null; poorGiniDenominator: bigint|null; // Gp, null se q=0 ou S=0
  belowCount: number; atOrAboveCount: number;
  poorSumCents: bigint; poorRankWeightedSumCents: bigint; gapSumCents: bigint;
  sum: bigint; sortedAscending: bigint[];
  min: bigint; max: bigint;
  count: number; povertyLineCents: bigint;
  scaleDigits: number; rounding: SenRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] { // den > 0, num >= 0
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: SenRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den, rem = scaled%den;
  if (rem===0n) return [q, true];
  if (r==="truncate"||r==="floor") return [q, false];
  if (r==="ceil") return [q+1n, false];
  const twice = 2n*rem;
  if (twice<den) return [q, false];
  if (twice>den) return [q+1n, false];
  if (r==="half-up") return [q+1n, false];
  return [q%2n===0n?q:q+1n, false];
}
export function senIndex(input: SenInput): SenResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["povertyLineCents","rounding","scaleDigits","valuesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, povertyLineCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const z = input.povertyLineCents;
  if (typeof z!=="bigint") throw new TypeError("povertyLineCents must be a bigint (no default)");
  if (z<=0n) throw new RangeError("povertyLineCents must be > 0");
  if (bitLength(z)>MAX_VALUE_BITS) throw new RangeError(`povertyLineCents exceeds ${MAX_VALUE_BITS} bits`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sum=0n;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
  }
  const n = values.length, nb = BigInt(n);
  const sortedAscending = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const poor = sortedAscending.filter(v=>v<z);
  const q = poor.length, qb = BigInt(q);
  let poorSumCents=0n, poorRankWeightedSumCents=0n;
  poor.forEach((v,i)=>{ poorSumCents+=v; poorRankWeightedSumCents+=BigInt(i+1)*v; });
  const gapSumCents = qb*z - poorSumCents;
  const [numerator, denominator] = q===0 ? [0n,1n] as [bigint,bigint]
    : reduce(qb*qb*z + 2n*poorRankWeightedSumCents - (2n*qb+1n)*poorSumCents, nb*qb*z);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const [headcountNumerator, headcountDenominator] = reduce(qb, nb);
  const [incomeGapNumerator, incomeGapDenominator] = q===0 ? [null,null] as [null,null]
    : reduce(gapSumCents, qb*z);
  // Gp = [2W - (q+1)S] / (q*S); indefinido se q=0 ou S=0.
  const [poorGiniNumerator, poorGiniDenominator] = (q===0||poorSumCents===0n) ? [null,null] as [null,null]
    : reduce(2n*poorRankWeightedSumCents - (qb+1n)*poorSumCents, qb*poorSumCents);
  return { numerator, denominator, scaled, isExactScaled,
    headcountNumerator, headcountDenominator,
    incomeGapNumerator, incomeGapDenominator,
    poorGiniNumerator, poorGiniDenominator,
    belowCount: q, atOrAboveCount: n-q,
    poorSumCents, poorRankWeightedSumCents, gapSumCents,
    sum, sortedAscending, min: sortedAscending[0], max: sortedAscending[n-1],
    count: n, povertyLineCents: z,
    scaleDigits: input.scaleDigits, rounding: input.rounding };
}
