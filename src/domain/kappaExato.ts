// Spec 095 — Kappa de Cohen exato, modulo puro.
// kappa = (po-pe)/(1-pe) em [-1,1], po=(TP+TN)/N,
// pe=[(TP+FP)(TP+FN)+(TN+FN)(TN+FP)]/N^2. Fracoes reduzidas,
// sem float. Estatistica descritiva apenas: nao e regra,
// aliquota nem definicao oficial de classe/limiar (gate V-01..V-06).
export type KappaRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface KappaInput {
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: KappaRounding;
}
export interface KappaResult {
  numerator: bigint; denominator: bigint; // kappa reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "negative"|"chance"|"positive"|"perfect";
  observedNumerator: bigint; observedDenominator: bigint; // po
  expectedNumerator: bigint; expectedDenominator: bigint; // pe
  total: bigint;
  truePositives: bigint; trueNegatives: bigint;
  falsePositives: bigint; falseNegatives: bigint;
  scaleDigits: number; rounding: KappaRounding;
}
export const MAX_SCALE_DIGITS = 18;
const MAX_COUNT_BITS = 64n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: KappaRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den; // truncado p/ zero
  if (rem===0n) return [q, true];
  const neg = scaled<0n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [neg?q-1n:q, false];
  if (r==="ceil") return [neg?q:q+1n, false];
  const twice = 2n*(neg?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [neg?q-1n:q+1n, false];
  if (r==="half-up") return [neg?q:q+1n, false]; // empate p/ +infinito
  return [q%2n===0n?q:(neg?q-1n:q+1n), false];
}
export function kappaExato(input: KappaInput): KappaResult {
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
  const roundings: KappaRounding[] = ["truncate","ceil","floor","half-up","half-even"];
  if (!roundings.includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even");
  const tp=input.truePositives, tn=input.trueNegatives, fp=input.falsePositives, fn=input.falseNegatives;
  const n = tp+tn+fp+fn;
  if (n===0n) throw new RangeError("total must be > 0 (kappa undefined)");
  const peNum = (tp+fp)*(tp+fn)+(tn+fn)*(tn+fp);
  const denRaw = n*n-peNum; // (1-pe)*N^2
  if (denRaw===0n) throw new RangeError("expected agreement pe = 1 (kappa undefined)");
  const [num, den] = reduce((tp+tn)*n-peNum, denRaw);
  const [observedNumerator, observedDenominator] = reduce(tp+tn, n);
  const [expectedNumerator, expectedDenominator] = reduce(peNum, n*n);
  const [scaled, isExactScaled] = roundScaled(num, den, input.scaleDigits, input.rounding);
  return {
    numerator: num, denominator: den, scaled, isExactScaled,
    classification: num===den?"perfect":num>0n?"positive":num===0n?"chance":"negative",
    observedNumerator, observedDenominator,
    expectedNumerator, expectedDenominator, total: n,
    truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn,
    scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
