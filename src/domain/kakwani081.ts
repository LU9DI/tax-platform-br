// Spec 081 — indice de Kakwani exato (modulo puro).
// K = C - G: C = concentracao do tributo ordenado pela renda
// crescente, G = Gini da renda. K>0 progressivo, K=0 proporcional,
// K<0 regressivo. Empates de renda usam posto medio do grupo.
// Fracao reduzida, sem float. Estatistica descritiva apenas:
// nao e regra, aliquota nem definicao oficial (gate V-01..V-06).
export type KakwaniRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface KakwaniInput {
  incomesCents: bigint[]; taxesCents: bigint[];
  scaleDigits: number; rounding: KakwaniRounding;
}
export interface KakwaniResult {
  numerator: bigint; denominator: bigint; // K reduzido, den > 0
  scaled: bigint; isExactScaled: boolean;
  classification: "progressive"|"proportional"|"regressive";
  concentrationNumerator: bigint; concentrationDenominator: bigint; // C
  giniNumerator: bigint; giniDenominator: bigint; // G
  incomeSumCents: bigint; taxSumCents: bigint;
  count: number; scaleDigits: number; rounding: KakwaniRounding;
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
// Arredondamento com sinal: den > 0. truncate->zero, floor->baixo,
// ceil->cima, half-up empate->cima (+infinito), half-even empate par.
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: KakwaniRounding): [bigint, boolean] {
  const scaled = num * 10n**BigInt(scaleDigits);
  const q = scaled/den; const rem = scaled%den; // q truncado p/ zero
  if (rem===0n) return [q, true];
  const neg = scaled<0n;
  if (r==="truncate") return [q, false];
  if (r==="floor") return [neg?q-1n:q, false];
  if (r==="ceil") return [neg?q:q+1n, false];
  const twice = 2n*(neg?-rem:rem);
  if (twice<den) return [q, false];
  if (twice>den) return [neg?q-1n:q+1n, false];
  // empate exato
  if (r==="half-up") return [neg?q:q+1n, false];
  return [q%2n===0n?q:(neg?q-1n:q+1n), false];
}
function checkValues(name: string, values: unknown): bigint[] {
  if (!Array.isArray(values)||values.length<2) throw new TypeError(`${name} must be an array with at least 2 values`);
  if (values.length>MAX_VALUES) throw new RangeError(`${name} exceeds MAX_VALUES=${MAX_VALUES}`);
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`${name}[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`${name}[${i}] must be >= 0`);
    if (bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`${name}[${i}] exceeds ${MAX_VALUE_BITS} bits`);
  }
  return values as bigint[];
}
export function kakwani(input: KakwaniInput): KakwaniResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["incomesCents","rounding","scaleDigits","taxesCents"];
  if (keys.length!==4||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { incomesCents, taxesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const incomes = checkValues("incomesCents", input.incomesCents);
  const taxes = checkValues("taxesCents", input.taxesCents);
  if (incomes.length!==taxes.length) throw new TypeError("incomesCents and taxesCents must have the same length");
  const n = incomes.length;
  const pairs = incomes.map((y,i)=>({ y, t: taxes[i] }))
    .sort((a,b)=>a.y<b.y?-1:a.y>b.y?1:0);
  let incomeSumCents=0n, taxSumCents=0n;
  // S2 = soma (posto_inicial+posto_final do grupo de empate) * valor
  //    = 2 * soma posto_medio * valor, inteiro exato.
  let s2Income=0n, s2Tax=0n;
  for (let i=0;i<n;){
    let j=i;
    while (j+1<n && pairs[j+1].y===pairs[i].y) j++;
    const rankSum = BigInt(i+1)+BigInt(j+1); // postos 1-based
    for (let k=i;k<=j;k++){
      incomeSumCents+=pairs[k].y; taxSumCents+=pairs[k].t;
      s2Income+=rankSum*pairs[k].y; s2Tax+=rankSum*pairs[k].t;
    }
    i=j+1;
  }
  if (incomeSumCents===0n) throw new RangeError("income sum must be > 0 (index undefined)");
  if (taxSumCents===0n) throw new RangeError("tax sum must be > 0 (index undefined)");
  const bn = BigInt(n);
  // C = S2t/(n*T) - (n+1)/n ; G = S2y/(n*Y) - (n+1)/n
  const [concentrationNumerator, concentrationDenominator] =
    reduce(s2Tax-(bn+1n)*taxSumCents, bn*taxSumCents);
  const [giniNumerator, giniDenominator] =
    reduce(s2Income-(bn+1n)*incomeSumCents, bn*incomeSumCents);
  const [numerator, denominator] = reduce(
    concentrationNumerator*giniDenominator-giniNumerator*concentrationDenominator,
    concentrationDenominator*giniDenominator);
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return {
    numerator, denominator, scaled, isExactScaled,
    classification: numerator>0n?"progressive":numerator<0n?"regressive":"proportional",
    concentrationNumerator, concentrationDenominator,
    giniNumerator, giniDenominator,
    incomeSumCents, taxSumCents,
    count: n, scaleDigits: input.scaleDigits, rounding: input.rounding,
  };
}
