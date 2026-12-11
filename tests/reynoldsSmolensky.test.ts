// Spec 070 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { reynoldsSmolensky } from "../src/domain/reynoldsSmolensky.js";
type R = Parameters<typeof reynoldsSmolensky>[0]["rounding"];
const e=(incomeCents:bigint,taxCents:bigint)=>({incomeCents,taxCents});
const f=(entries:ReturnType<typeof e>[],scaleDigits=4,rounding:R="half-even")=>
  reynoldsSmolensky({entries,scaleDigits,rounding});

test("G1 proporcional 10%: RS=RE=R=0",()=>{
 const v=f([e(100n,10n),e(200n,20n),e(300n,30n)]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.deepEqual([v.redistributiveNumerator,v.rerankingNumerator],[0n,0n]);
 assert.equal(v.classification,"neutral");});
test("G2 progressivo [0,20,60]: RS=RE=5/117, sem reranking",()=>{
 const v=f([e(300n,60n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([v.giniPreNumerator,v.giniPreDenominator],[2n,9n]);
 assert.deepEqual([v.concentrationPostNumerator,v.concentrationPostDenominator],[7n,39n]);
 assert.deepEqual([v.numerator,v.denominator],[5n,117n]);
 assert.deepEqual([v.redistributiveNumerator,v.redistributiveDenominator],[5n,117n]);
 assert.deepEqual([v.rerankingNumerator,v.rerankingDenominator],[0n,1n]);
 assert.equal(v.classification,"equalizing");});
test("G3 lump sum [10,10,10]: RS=RE=-2/171 desequalizante",()=>{
 const v=f([e(100n,10n),e(200n,10n),e(300n,10n)]);
 assert.deepEqual([v.numerator,v.denominator],[-2n,171n]);
 assert.deepEqual([v.redistributiveNumerator,v.redistributiveDenominator],[-2n,171n]);
 assert.equal(v.classification,"disequalizing");});
test("G4 reranking: RS=4/33, RE=8/99, R=4/99",()=>{
 const v=f([e(100n,0n),e(200n,120n),e(300n,150n)]); // pos 100,80,150
 assert.deepEqual([v.numerator,v.denominator],[4n,33n]);
 assert.deepEqual([v.redistributiveNumerator,v.redistributiveDenominator],[8n,99n]);
 assert.deepEqual([v.rerankingNumerator,v.rerankingDenominator],[4n,99n]);});
test("G5 empate de renda pre usa posto medio: RS=0, R=1/54",()=>{
 const a=f([e(100n,0n),e(100n,20n),e(200n,20n)]);
 const b=f([e(100n,20n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([a.numerator,a.denominator],[0n,1n]);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 assert.deepEqual([a.rerankingNumerator,a.rerankingDenominator],[1n,54n]);
 assert.deepEqual([a.redistributiveNumerator,a.redistributiveDenominator],[-1n,54n]);});
test("G6 sem tributo e n=1: RS=0",()=>{
 assert.deepEqual([f([e(100n,0n),e(300n,0n)]).numerator],[0n]);
 assert.deepEqual([f([e(100n,40n)]).numerator],[0n]);});
test("G7 arredondamentos com sinal",()=>{
 const prog=[e(100n,0n),e(200n,20n),e(300n,60n)]; // RS=5/117=0.0427..
 assert.equal(f(prog,2,"half-even").scaled,4n);
 assert.equal(f(prog,3,"half-even").scaled,43n);
 const regr=[e(100n,10n),e(200n,10n),e(300n,10n)]; // RS=-2/171=-0.0116..
 assert.equal(f(regr,2,"truncate").scaled,-1n);
 assert.equal(f(regr,2,"floor").scaled,-2n);
 assert.equal(f(regr,2,"ceil").scaled,-1n);
 assert.ok(f(prog,0).isExactScaled===false);});
test("G8 identidade RE = RS - R exata (conferencia cruzada)",()=>{
 const v=f([e(50n,1n),e(120n,40n),e(200n,25n),e(400n,80n),e(90n,60n)]);
 // RE = RS - R  <=>  reN/reD = (rsN*rD - rN*rsD)/(rsD*rD)
 const lhs=v.redistributiveNumerator*v.denominator*v.rerankingDenominator;
 const rhs=v.redistributiveDenominator*
   (v.numerator*v.rerankingDenominator-v.rerankingNumerator*v.denominator);
 assert.equal(lhs,rhs);
 assert.ok(v.rerankingNumerator>=0n);});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([e(100n,101n)]),RangeError); // tributo > renda
 assert.throws(()=>f([e(100n,100n)]),RangeError); // soma pos = 0
 assert.throws(()=>f([e(0n,0n)]),RangeError); // soma renda = 0
 assert.throws(()=>reynoldsSmolensky({entries:[e(100n,10n)],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>reynoldsSmolensky({entries:[e(100n,10n)],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([e(1n<<257n,1n)]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>e(100n,10n))),RangeError);
 const entries=[e(300n,60n),e(100n,0n)];
 f(entries);
 assert.deepEqual(entries.map(x=>x.incomeCents),[300n,100n]);});
