// Spec 097 — Odds ratio diagnostica (DOR) exata, modulo puro.
// DOR = (TP*TN)/(FP*FN) >= 0. Fracao reduzida, sem float.
// FP*FN=0 => infinita/indefinida: RangeError, nunca infinito.
// Estatistica descritiva apenas (gate V-01..V-06).
export type DorRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface DorInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: DorRounding;
}
export interface DorResult {
  numerator: bigint; denominator: bigint; // DOR reduzida, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "zero"|"below-one"|"one"|"above-one";
  concordantProduct: bigint; discordantProduct: bigint;
  positivesTotal: bigint; negativesTotal: bigint; total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: DorRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { while(b){[a,b]=[b,a%b];} return a; }
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: DorRounding): [bigint, boolean] {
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
export function dorExata(input: DorInput): DorResult {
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
  const roundings: DorRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  if (fp===0n||fn===0n) throw new RangeError("falsePositives and falseNegatives must be > 0 (DOR infinite/undefined otherwise)");
  const concordantProduct = tp*tn, discordantProduct = fp*fn;
  const [num, den] = concordantProduct===0n ? [0n,1n] as const
    : (()=>{ const g=gcd(concordantProduct,discordantProduct);
             return [concordantProduct/g, discordantProduct/g] as const; })();
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===0n?"zero":num===den?"one":num>den?"above-one":"below-one",
    concordantProduct, discordantProduct,
    positivesTotal: tp+fn, negativesTotal: tn+fp, total: tp+tn+fp+fn,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
