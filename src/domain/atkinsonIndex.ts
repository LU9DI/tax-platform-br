// Spec 074 — indice de Atkinson exato, epsilon=2 (modulo puro).
// A = 1 - EDE/media, com renda igualmente distribuida equivalente
// EDE = media harmonica quando epsilon=2 (unico epsilon inteiro >1
// com forma racional simples; epsilon e fixo nesta fatia, nao e
// parametro oficial). A=0 igualdade, A->1 desigualdade extrema;
// qualquer valor zero com soma > 0 da A=1 exato (limite, EDE=0).
// Fracao exata reduzida, sem float. Estatistica descritiva apenas:
// nao e regra, aliquota nem definicao oficial de renda (gate
// V-01..V-06). Entrada nao mutada.
export type AtkinsonRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface AtkinsonInput {
  valuesCents: bigint[]; scaleDigits: number; rounding: AtkinsonRounding;
}
export interface AtkinsonResult {
  numerator: bigint; denominator: bigint; // A reduzido, den > 0, 0<=A<=1
  scaled: bigint; isExactScaled: boolean;
  classification: "equal"|"unequal"|"maximal-inequality";
  edeNumerator: bigint; edeDenominator: bigint; // media harmonica reduzida
  meanNumerator: bigint; meanDenominator: bigint;
  sumCents: bigint; zeroCount: number;
  count: number; scaleDigits: number; rounding: AtkinsonRounding;
}
export const MAX_VALUES = 1_000;
export const MAX_SCALE_DIGITS = 18;
// Soma dos comprimentos em bits limitada: a soma de reciprocos exata
// tem denominador da ordem do produto dos valores; o teto evita
// explosao de BigInt (nada e saturado, exceder lanca RangeError).
export const MAX_TOTAL_BITS = 16_384;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => v===0n?0n:BigInt(v.toString(2).length);
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function reduce(num: bigint, den: bigint): [bigint, bigint] {
  if (num===0n) return [0n, 1n];
  const g = gcd(num, den); return [num/g, den/g];
}
function roundScaled(num: bigint, den: bigint, scaleDigits: number, r: AtkinsonRounding): [bigint, boolean] {
  // num >= 0 neste modulo (0<=A<=1).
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
export function atkinsonIndex(input: AtkinsonInput): AtkinsonResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","scaleDigits","valuesCents"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, scaleDigits, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Number.isInteger(input.scaleDigits)) throw new TypeError("scaleDigits must be an integer (no default)");
  if (input.scaleDigits<0||input.scaleDigits>MAX_SCALE_DIGITS) throw new RangeError(`scaleDigits must be 0..${MAX_SCALE_DIGITS}`);
  const values = input.valuesCents;
  if (!Array.isArray(values)||values.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (values.length>MAX_VALUES) throw new RangeError(`valuesCents exceeds MAX_VALUES=${MAX_VALUES}`);
  let sumCents=0n, zeroCount=0, totalBits=0n;
  for (let i=0;i<values.length;i++){
    const v = values[i];
    if (typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (v<0n) throw new RangeError(`valuesCents[${i}] must be >= 0`);
    const bits = bitLength(v);
    if (bits>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    totalBits += bits;
    if (totalBits>BigInt(MAX_TOTAL_BITS)) throw new RangeError(`total value bits exceeds MAX_TOTAL_BITS=${MAX_TOTAL_BITS}`);
    sumCents += v; if (v===0n) zeroCount++;
  }
  if (sumCents===0n) throw new RangeError("sum must be > 0 (Atkinson undefined)");
  const n = BigInt(values.length);
  const [meanNumerator, meanDenominator] = reduce(sumCents, n);
  let numerator: bigint, denominator: bigint, edeNumerator: bigint, edeDenominator: bigint;
  if (zeroCount>0){
    [numerator, denominator] = [1n, 1n];
    [edeNumerator, edeDenominator] = [0n, 1n];
  } else {
    // Soma de reciprocos exata reduzida a cada passo: p/q = sum(1/v).
    let p=0n, q=1n;
    for (const v of values){ p = p*v + q; q = q*v; const g=gcd(p,q); p/=g; q/=g; }
    // EDE = n / (p/q) = n*q/p ; A = 1 - EDE/(S/n) = 1 - n^2*q/(S*p)
    [edeNumerator, edeDenominator] = reduce(n*q, p);
    [numerator, denominator] = reduce(sumCents*p - n*n*q, sumCents*p);
  }
  const [scaled, isExactScaled] = roundScaled(numerator, denominator, input.scaleDigits, input.rounding);
  return { numerator, denominator, scaled, isExactScaled,
    classification: numerator===0n?"equal":numerator===denominator?"maximal-inequality":"unequal",
    edeNumerator, edeDenominator, meanNumerator, meanDenominator,
    sumCents, zeroCount, count: values.length,
    scaleDigits: input.scaleDigits, rounding: input.rounding };
}
