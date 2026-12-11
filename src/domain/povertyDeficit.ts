// Spec 068 — deficit agregado de pobreza exato (custo minimo de
// erradicacao por transferencia perfeita, sem vazamento/custo adm).
// deficit = sum_{xi<z} (z-xi), z explicita do chamador (xi=z nao
// conta). Razoes exatas reduzidas, sem float. Valores nao-negativos.
// Linha/populacao oficiais e desenho de transferencia: gate V-01..V-06.
// Entrada nunca mutada.
export type DeficitRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface PovertyDeficitInput {
  valuesCents: bigint[]; povertyLineCents: bigint;
  scaleDigits: number; rounding: DeficitRounding;
}
export interface PovertyDeficitResult {
  deficitCents: bigint; // sum (z-xi) dos abaixo, em centavos
  numerator: bigint; denominator: bigint; // deficit/(n*z) reduzido (= hiato medio)
  scaled: bigint; isExactScaled: boolean;
  perCapitaNumerator: bigint; perCapitaDenominator: bigint; // deficit/n (centavos)
  perPoorNumerator: bigint|null; perPoorDenominator: bigint|null; // deficit/q, null se q=0
  headcountNumerator: bigint; headcountDenominator: bigint; // H=q/n
  incomeGapNumerator: bigint|null; incomeGapDenominator: bigint|null; // I, null se q=0
  shareOfSumNumerator: bigint|null; shareOfSumDenominator: bigint|null; // deficit/sum, null se sum=0
  belowCount: number; atOrAboveCount: number;
  poorSumCents: bigint;
  sum: bigint; sortedAscending: bigint[];
  min: bigint; max: bigint;
  count: number; povertyLineCents: bigint;
  scaleDigits: number; rounding: DeficitRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: DeficitRounding): [bigint, boolean] {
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
export function povertyDeficit(input: PovertyDeficitInput): PovertyDeficitResult {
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
  let poorSumCents=0n, deficitCents=0n;
  for (const v of poor){ poorSumCents+=v; deficitCents+=z-v; }
  const [numerator, denominator] = reduce(deficitCents, nb*z);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  const [perCapitaNumerator, perCapitaDenominator] = reduce(deficitCents, nb);
  const [perPoorNumerator, perPoorDenominator] = q===0 ? [null,null] as [null,null]
    : reduce(deficitCents, qb);
  const [headcountNumerator, headcountDenominator] = reduce(qb, nb);
  const [incomeGapNumerator, incomeGapDenominator] = q===0 ? [null,null] as [null,null]
    : reduce(deficitCents, qb*z);
  const [shareOfSumNumerator, shareOfSumDenominator] = sum===0n ? [null,null] as [null,null]
    : reduce(deficitCents, sum);
  return { deficitCents, numerator, denominator, scaled, isExactScaled,
    perCapitaNumerator, perCapitaDenominator,
    perPoorNumerator, perPoorDenominator,
    headcountNumerator, headcountDenominator,
    incomeGapNumerator, incomeGapDenominator,
    shareOfSumNumerator, shareOfSumDenominator,
    belowCount: q, atOrAboveCount: n-q, poorSumCents,
    sum, sortedAscending, min: sortedAscending[0], max: sortedAscending[n-1],
    count: n, povertyLineCents: z,
    scaleDigits: input.scaleDigits, rounding: input.rounding };
}
