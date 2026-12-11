// Spec 107 — Indice de vies de Byrt exato, modulo puro.
// BI = (FP-FN)/N, N=TP+TN+FP+FN, em [-1,1]: desequilibrio entre
// discordancias FP vs FN (companheiro do PI, spec 106). Positivo =
// excesso de FP (sobre-chamada), negativo = excesso de FN.
// N=0 => indefinido: RangeError, nunca disfarcado.
// Estatistica descritiva apenas (gate V-01..V-06).
export type ViesByrtRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface ViesByrtInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: ViesByrtRounding;
}
export interface ViesByrtResult {
  numerator: bigint; denominator: bigint;
  scaled: bigint; isExactScaled: boolean;
  classification: "minus-one"|"negative"|"zero"|"positive"|"one";
  difference: bigint;
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: ViesByrtRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n,1n];
  const g=gcd(num<0n?-num:num,den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: ViesByrtRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den; // BigInt: q truncado p/ zero, rem tem sinal de num
  if (rem===0n) return [q, true];
  const step = num<0n?-1n:1n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [num<0n?q-1n:q, false];
  if (r==="ceil") return [num<0n?q:q+1n, false];
  const twice = 2n*(rem<0n?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [q+step, false];
  if (r==="half-up") return [q+step, false]; // empate p/ longe de zero
  return [q%2n===0n?q:q+step, false];
}
export function viesByrtExato(input: ViesByrtInput): ViesByrtResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["falseNegatives","falsePositives","rounding","scaleDigits","trueNegatives","truePositives"];
  if (keys.length!==exp.length||keys.some((k,i)=>k!==exp[i]))
    throw new TypeError(`input keys must be exactly ${exp.join(",")}`);
  for (const k of ["truePositives","trueNegatives","falsePositives","falseNegatives"] as const){
    if (typeof input[k]!=="bigint") throw new TypeError(`${k} must be a bigint`);
    if (input[k]<0n) throw new RangeError(`${k} must be >= 0`);
    if (bitLength(input[k])>MAX_COUNT_BITS) throw new RangeError(`${k} exceeds ${MAX_COUNT_BITS} bits`);
  }
  if (!Number.isInteger(input.scaleDigits)||input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS)
    throw new RangeError(`scaleDigits must be an integer 0..${MAX_SCALE_DIGITS}`);
  const roundings: ViesByrtRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const total=tp+tn+fp+fn;
  if (total===0n) throw new RangeError("total must be > 0 (bias index undefined otherwise)");
  const [num, den] = reduce(fp-fn, total);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"one":num===-den?"minus-one":num>0n?"positive":"negative",
    difference: fp-fn, total,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
