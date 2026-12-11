// Spec 065 — índice FGT exato.
// FGT(alpha) = (1/n)*Σ_{xi<z} ((z-xi)/z)^alpha, alpha em {0,1,2},
// racional exato reduzido, sem float. Linha z explícita do chamador,
// nenhum limiar hardcoded; xi = z não conta como abaixo.
// Valores não-negativos; duplicados contam.
// População/janela/linha oficiais são gate V-01..V-06 (spec).
// Entrada nunca mutada.
export type FgtRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export type FgtAlpha = 0|1|2;
export interface FgtInput {
  valuesCents: bigint[]; povertyLineCents: bigint; alpha: FgtAlpha;
  scaleDigits: number; rounding: FgtRounding;
}
export interface FgtResult {
  numerator: bigint; denominator: bigint; // FGT reduzido, adimensional
  scaled: bigint; isExactScaled: boolean; // FGT * 10^scaleDigits arredondado
  belowCount: number; atOrAboveCount: number;
  gapSumCents: bigint; gapSquaredSumCents2: bigint;
  sum: bigint; sortedAscending: bigint[];
  min: bigint; max: bigint;
  count: number; povertyLineCents: bigint; alpha: FgtAlpha;
  scaleDigits: number; rounding: FgtRounding;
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
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: FgtRounding): [bigint, boolean] {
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
export function fosterGreerThorbecke(input: FgtInput): FgtResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["alpha","povertyLineCents","rounding","scaleDigits","valuesCents"];
  if (keys.length!==5||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, povertyLineCents, alpha, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  if (!Number.isInteger(input.alpha)) throw new TypeError("alpha must be an integer 0|1|2 (no default)");
  if (input.alpha!==0&&input.alpha!==1&&input.alpha!==2) throw new RangeError("alpha must be 0|1|2");
  const z = input.povertyLineCents;
  if (typeof z!=="bigint") throw new TypeError("povertyLineCents must be a bigint (no default)");
  if (z<=0n) throw new RangeError("povertyLineCents must be > 0");
  if (bitLength(z)>MAX_VALUE_BITS) throw new RangeError(`povertyLineCents exceeds ${MAX_VALUE_BITS} bits`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sum=0n, gapSumCents=0n, gapSquaredSumCents2=0n, belowCount=0;
  for (let i=0;i<values.length;i++){
    const v=values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    sum+=v;
    if (v<z){ belowCount++; const gap=z-v; gapSumCents+=gap; gapSquaredSumCents2+=gap*gap; }
  }
  const n = values.length, nb = BigInt(n);
  const sortedAscending = [...values].sort((a,b)=>a<b?-1:a>b?1:0);
  const [rawNum, rawDen] =
    input.alpha===0 ? [BigInt(belowCount), nb] :
    input.alpha===1 ? [gapSumCents, nb*z] :
                      [gapSquaredSumCents2, nb*z*z];
  const [numerator, denominator] = reduce(rawNum, rawDen);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return { numerator, denominator, scaled, isExactScaled,
    belowCount, atOrAboveCount: n-belowCount,
    gapSumCents, gapSquaredSumCents2,
    sum, sortedAscending, min: sortedAscending[0], max: sortedAscending[n-1],
    count: n, povertyLineCents: z, alpha: input.alpha,
    scaleDigits: input.scaleDigits, rounding: input.rounding };
}
