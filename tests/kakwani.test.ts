// Spec 069 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { kakwani } from "../src/domain/kakwani.js";
type R = Parameters<typeof kakwani>[0]["rounding"];
const e=(incomeCents:bigint,taxCents:bigint)=>({incomeCents,taxCents});
const f=(entries:ReturnType<typeof e>[],scaleDigits=4,rounding:R="half-even")=>
  kakwani({entries,scaleDigits,rounding});

test("G1 proporcional 10%: K=0, C=G=2/9",()=>{
 const v=f([e(100n,10n),e(200n,20n),e(300n,30n)]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.deepEqual([v.concentrationNumerator,v.concentrationDenominator],[2n,9n]);
 assert.deepEqual([v.giniNumerator,v.giniDenominator],[2n,9n]);
 assert.equal(v.classification,"proportional");
 assert.deepEqual([v.effectiveRateNumerator,v.effectiveRateDenominator],[1n,10n]);});
test("G2 progressivo [0,20,60]: C=1/2, G=2/9, K=5/18",()=>{
 const v=f([e(300n,60n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([v.concentrationNumerator,v.concentrationDenominator],[1n,2n]);
 assert.deepEqual([v.giniNumerator,v.giniDenominator],[2n,9n]);
 assert.deepEqual([v.numerator,v.denominator],[5n,18n]);
 assert.equal(v.classification,"progressive");});
test("G3 lump sum [10,10,10]: C=0, K=-2/9 regressivo",()=>{
 const v=f([e(100n,10n),e(200n,10n),e(300n,10n)]);
 assert.deepEqual([v.concentrationNumerator,v.concentrationDenominator],[0n,1n]);
 assert.deepEqual([v.numerator,v.denominator],[-2n,9n]);
 assert.equal(v.classification,"regressive");});
test("G4 empate de renda usa posto medio: K=0 independente da ordem",()=>{
 const a=f([e(100n,0n),e(100n,20n),e(200n,20n)]);
 const b=f([e(100n,20n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([a.concentrationNumerator,a.concentrationDenominator],[1n,6n]);
 assert.deepEqual([a.numerator,a.denominator],[0n,1n]);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);});
test("G5 rendas iguais, tributo desigual: C=G=K=0; n=1 idem",()=>{
 assert.deepEqual([f([e(100n,0n),e(100n,30n)]).numerator],[0n]);
 const v=f([e(100n,10n)]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);});
test("G6 arredondamentos com sinal",()=>{
 const prog=[e(100n,0n),e(200n,20n),e(300n,60n)]; // K=5/18=0.2777..
 assert.equal(f(prog,2,"half-even").scaled,28n);
 assert.equal(f(prog,2,"truncate").scaled,27n);
 const regr=[e(100n,10n),e(200n,10n),e(300n,10n)]; // K=-2/9=-0.2222..
 assert.equal(f(regr,2,"truncate").scaled,-22n);
 assert.equal(f(regr,2,"floor").scaled,-23n);
 assert.equal(f(regr,2,"ceil").scaled,-22n);
 assert.ok(f(prog,0).isExactScaled===false);});
test("G7 conferencia direta pela definicao (sem empates)",()=>{
 const entries=[e(50n,1n),e(120n,9n),e(200n,25n),e(400n,80n),e(90n,4n)];
 const v=f(entries);
 const s=[...entries].sort((a,b)=>a.incomeCents<b.incomeCents?-1:1);
 const n=BigInt(s.length);
 let rt=0n,rx=0n,st=0n,sx=0n;
 s.forEach((x,i)=>{const r=BigInt(i+1);rt+=r*x.taxCents;rx+=r*x.incomeCents;st+=x.taxCents;sx+=x.incomeCents;});
 // K = 2rt/(n st) - 2rx/(n sx); conferir por multiplicacao cruzada
 const kn=2n*rt*sx-2n*rx*st, kd=n*st*sx;
 assert.equal(v.numerator*kd, v.denominator*kn);});
test("G8 malformados lancam",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([e(-1n,1n)]),RangeError);
 assert.throws(()=>f([e(0n,1n)]),RangeError); // soma renda 0
 assert.throws(()=>f([e(100n,0n)]),RangeError); // soma tributo 0
 assert.throws(()=>kakwani({entries:[e(100n,10n)],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>kakwani({entries:[e(100n,10n)],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([e(1n<<257n,1n)]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>e(100n,10n))),RangeError);});
test("G9 invariancia: permutacao, escala conjunta, entrada nao mutada",()=>{
 const entries=[e(300n,60n),e(100n,0n),e(200n,20n)];
 const a=f(entries);
 assert.deepEqual(entries.map(x=>x.incomeCents),[300n,100n,200n]);
 const b=f(entries.map(x=>e(x.incomeCents*10n,x.taxCents*10n)));
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 const c=f([entries[2],entries[0],entries[1]]);
 assert.deepEqual([c.numerator,c.denominator],[a.numerator,a.denominator]);});
