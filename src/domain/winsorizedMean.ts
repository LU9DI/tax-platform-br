// Spec 041 — mecânica pura de média winsorizada exata.
// Só estatística descritiva: os t menores viram sorted[t] e os t maiores
// viram sorted[n-t-1] (contagem explícita do chamador, sem % implícito),
// média exata BigInt dos n valores. Nenhuma regra legal hardcoded;
// amostra/janela/winsorização/arredondamento oficiais são gate V-01..V-06
// (spec). Entrada nunca mutada; malformado lança, nada corrigido/saturado.
export type WinsorizedMeanRounding = "truncate"|"ceil"|"floor"|"half-up"|"half-even";
export interface WinsorizedMeanInput { valuesCents: bigint[]; winsorizeEachSideCount: number; rounding: WinsorizedMeanRounding; }
export interface WinsorizedMeanResult {
  meanCents: bigint; exactNumerator: bigint; exactDenominator: bigint;
  sumWinsorizedCents: bigint; winsorizedValuesCents: bigint[];
  lowBoundCents: bigint; highBoundCents: bigint;
  count: number; winsorizeEachSideCount: number; rounding: WinsorizedMeanRounding;
}
export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const bitLength = (v: bigint) => { const a = v<0n?-v:v; return a===0n?0n:BigInt(a.toString(2).length); };
function gcd(a: bigint, b: bigint): bigint { a=a<0n?-a:a; while(b){[a,b]=[b,a%b];} return a; }
function roundRational(num: bigint, den: bigint, r: WinsorizedMeanRounding): bigint {
  // den>0. truncate→zero; ceil→+inf; floor→-inf; half-up empate longe de zero; half-even empate par.
  const q = num/den, rem = num%den;
  if (rem===0n || r==="truncate") return q;
  const step = num>0n?1n:-1n;
  if (r==="ceil") return num>0n?q+1n:q;
  if (r==="floor") return num>0n?q:q-1n;
  const twice = (rem<0n?-rem:rem)*2n;
  if (twice<den) return q;
  if (twice>den) return q+step;
  if (r==="half-up") return q+step;
  return q%2n===0n?q:q+step;
}
export function winsorizedMean(input: WinsorizedMeanInput): WinsorizedMeanResult {
  if (input===null||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object");
  const keys = Object.keys(input).sort();
  const exp = ["rounding","valuesCents","winsorizeEachSideCount"];
  if (keys.length!==3||keys.some((k,i)=>k!==exp[i])) throw new TypeError("input must have exactly { valuesCents, winsorizeEachSideCount, rounding }");
  if (!["truncate","ceil","floor","half-up","half-even"].includes(input.rounding)) throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  if (!Array.isArray(input.valuesCents)||input.valuesCents.length<1) throw new TypeError("valuesCents must be a non-empty array");
  if (input.valuesCents.length>MAX_VALUES) throw new RangeError(`values exceed MAX_VALUES=${MAX_VALUES}`);
  if (typeof input.winsorizeEachSideCount!=="number"||!Number.isSafeInteger(input.winsorizeEachSideCount)) throw new TypeError("winsorizeEachSideCount must be a safe integer (no default)");
  const n = input.valuesCents.length, t = input.winsorizeEachSideCount;
  if (t<0||2*t>=n) throw new RangeError("winsorizeEachSideCount must satisfy 2*t < count");
  for (let i=0;i<n;i++){ const v=input.valuesCents[i]; if(typeof v!=="bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`); if(bitLength(v)>MAX_VALUE_BITS) throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`); }
  const sorted=[...input.valuesCents].sort((a,b)=>a<b?-1:a>b?1:0);
  const low=sorted[t], high=sorted[n-t-1];
  const winsorized=sorted.map((v,i)=>i<t?low:i>=n-t?high:v);
  const sum=winsorized.reduce((a,b)=>a+b,0n);
  const den=BigInt(n), g=gcd(sum,den)||1n;
  return { meanCents: roundRational(sum,den,input.rounding), exactNumerator: sum/g, exactDenominator: den/g,
    sumWinsorizedCents: sum, winsorizedValuesCents: winsorized, lowBoundCents: low, highBoundCents: high,
    count:n, winsorizeEachSideCount:t, rounding:input.rounding };
}
