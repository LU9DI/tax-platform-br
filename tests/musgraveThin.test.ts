// Spec 071 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { musgraveThin } from "../src/domain/musgraveThin.js";
type R = Parameters<typeof musgraveThin>[0]["rounding"];
const e=(incomeCents:bigint,taxCents:bigint)=>({incomeCents,taxCents});
const f=(entries:ReturnType<typeof e>[],scaleDigits=4,rounding:R="half-even")=>
  musgraveThin({entries,scaleDigits,rounding});

test("G1 proporcional 10%: MT=1 neutro",()=>{
 const v=f([e(100n,10n),e(200n,20n),e(300n,30n)]);
 assert.deepEqual([v.numerator,v.denominator],[1n,1n]);
 assert.deepEqual([v.excessNumerator,v.excessDenominator],[0n,1n]);
 assert.equal(v.classification,"neutral");});
test("G2 progressivo [0,20,60]: MT=96/91 equalizante",()=>{
 const v=f([e(300n,60n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([v.giniPreNumerator,v.giniPreDenominator],[2n,9n]);
 assert.deepEqual([v.giniPostNumerator,v.giniPostDenominator],[7n,39n]);
 assert.deepEqual([v.numerator,v.denominator],[96n,91n]);
 assert.deepEqual([v.excessNumerator,v.excessDenominator],[5n,91n]);
 assert.equal(v.classification,"equalizing");});
test("G3 lump sum [10,10,10]: MT=131/133 desequalizante",()=>{
 const v=f([e(100n,10n),e(200n,10n),e(300n,10n)]);
 assert.deepEqual([v.numerator,v.denominator],[131n,133n]);
 assert.deepEqual([v.excessNumerator,v.excessDenominator],[-2n,133n]);
 assert.equal(v.classification,"disequalizing");});
test("G4 reranking (pos 100,80,150): MT=85/77",()=>{
 const v=f([e(100n,0n),e(200n,120n),e(300n,150n)]);
 assert.deepEqual([v.giniPostNumerator,v.giniPostDenominator],[14n,99n]);
 assert.deepEqual([v.numerator,v.denominator],[85n,77n]);});
test("G5 empate pre + reranking: MT=44/45 (RS seria 0)",()=>{
 const a=f([e(100n,0n),e(100n,20n),e(200n,20n)]);
 const b=f([e(100n,20n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([a.giniPreNumerator,a.giniPreDenominator],[1n,6n]);
 assert.deepEqual([a.giniPostNumerator,a.giniPostDenominator],[5n,27n]);
 assert.deepEqual([a.numerator,a.denominator],[44n,45n]);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 assert.equal(a.classification,"disequalizing");});
test("G6 sem tributo e n=1: MT=1",()=>{
 assert.deepEqual([f([e(100n,0n),e(300n,0n)]).numerator],[1n]);
 assert.deepEqual([f([e(100n,40n)]).numerator],[1n]);});
test("G7 arredondamentos",()=>{
 const prog=[e(100n,0n),e(200n,20n),e(300n,60n)]; // MT=96/91=1.0549..
 assert.equal(f(prog,2,"half-even").scaled,105n);
 assert.equal(f(prog,3,"half-even").scaled,1055n);
 const regr=[e(100n,10n),e(200n,10n),e(300n,10n)]; // MT=131/133=0.9849..
 assert.equal(f(regr,2,"truncate").scaled,98n);
 assert.equal(f(regr,2,"floor").scaled,98n);
 assert.equal(f(regr,2,"ceil").scaled,99n);
 assert.ok(f(prog,0).isExactScaled===false);
 assert.ok(f([e(100n,10n)],4).isExactScaled===true);});
test("G8 identidade MT=(1-Gpos)/(1-Gpre) exata",()=>{
 const v=f([e(50n,1n),e(120n,40n),e(200n,25n),e(400n,80n),e(90n,60n)]);
 const lhs=v.numerator*v.giniPostDenominator*(v.giniPreDenominator-v.giniPreNumerator);
 const rhs=v.denominator*(v.giniPostDenominator-v.giniPostNumerator)*v.giniPreDenominator;
 assert.equal(lhs,rhs);
 assert.ok(v.numerator>0n&&v.denominator>0n);});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([e(100n,101n)]),RangeError);
 assert.throws(()=>f([e(100n,100n)]),RangeError);
 assert.throws(()=>f([e(0n,0n)]),RangeError);
 assert.throws(()=>musgraveThin({entries:[e(100n,10n)],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>musgraveThin({entries:[e(100n,10n)],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([e(1n<<257n,1n)]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>e(100n,10n))),RangeError);
 const entries=[e(300n,60n),e(100n,0n)];
 f(entries);
 assert.deepEqual(entries.map(x=>x.incomeCents),[300n,100n]);});
