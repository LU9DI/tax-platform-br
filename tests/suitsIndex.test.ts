// Spec 072 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { suitsIndex } from "../src/domain/suitsIndex.js";
type R = Parameters<typeof suitsIndex>[0]["rounding"];
const e=(incomeCents:bigint,taxCents:bigint)=>({incomeCents,taxCents});
const f=(entries:ReturnType<typeof e>[],scaleDigits=4,rounding:R="half-even")=>
  suitsIndex({entries,scaleDigits,rounding});

test("G1 proporcional 10%: S=0",()=>{
 const v=f([e(100n,10n),e(200n,20n),e(300n,30n)]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.equal(v.classification,"proportional");});
test("G2 progressivo [0,20,60]: S=7/24",()=>{
 const v=f([e(300n,60n),e(100n,0n),e(200n,20n)]);
 assert.deepEqual([v.numerator,v.denominator],[7n,24n]);
 assert.equal(v.classification,"progressive");});
test("G3 lump sum [10,10,10]: S=-2/9",()=>{
 const v=f([e(100n,10n),e(200n,10n),e(300n,10n)]);
 assert.deepEqual([v.numerator,v.denominator],[-2n,9n]);
 assert.equal(v.classification,"regressive");});
test("G4 extremos: tudo na renda zero S=-1; tudo no topo S=1/4",()=>{
 assert.deepEqual([f([e(0n,10n),e(100n,0n)]).numerator,
   f([e(0n,10n),e(100n,0n)]).denominator],[-1n,1n]);
 // mesma renda agrupada nao gera progressividade artificial:
 assert.deepEqual([f([e(100n,0n),e(100n,100n)]).numerator],[0n]);
 assert.deepEqual([f([e(100n,0n),e(300n,100n)]).numerator,
   f([e(100n,0n),e(300n,100n)]).denominator],[1n,4n]);});
test("G5 empate de renda agrupado e invariante a ordem: S=0",()=>{
 const a=f([e(100n,0n),e(100n,20n),e(200n,20n)]);
 const b=f([e(200n,20n),e(100n,20n),e(100n,0n)]);
 assert.deepEqual([a.numerator,a.denominator],[0n,1n]);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 assert.deepEqual(a.groupedByIncome[0],{incomeCents:100n,taxCents:20n,count:2});});
test("G6 tributo > renda permitido: S=-7/12",()=>{
 const v=f([e(100n,150n),e(300n,30n)]);
 assert.deepEqual([v.numerator,v.denominator],[-7n,12n]);});
test("G7 arredondamentos",()=>{
 const prog=[e(100n,0n),e(200n,20n),e(300n,60n)]; // 7/24=0.29166..
 assert.equal(f(prog,2).scaled,29n);
 assert.equal(f(prog,3).scaled,292n);
 const regr=[e(100n,10n),e(200n,10n),e(300n,10n)]; // -2/9=-0.222..
 assert.equal(f(regr,2,"truncate").scaled,-22n);
 assert.equal(f(regr,2,"floor").scaled,-23n);
 assert.equal(f(regr,2,"ceil").scaled,-22n);
 assert.ok(f(prog,0).isExactScaled===false);
 assert.ok(f([e(100n,10n)],4).isExactScaled===true);});
test("G8 -1 <= S <= 1 e den > 0 em varredura sintetica",()=>{
 for (let a=0n;a<5n;a++) for (let b=0n;b<5n;b++) for (let c=1n;c<5n;c++){
  const v=f([e(50n,a*10n),e(120n,b*10n),e(300n,c*10n)]);
  assert.ok(v.denominator>0n);
  assert.ok(v.numerator>=-v.denominator&&v.numerator<=v.denominator);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([e(100n,0n)]),RangeError);
 assert.throws(()=>f([e(0n,10n)]),RangeError);
 assert.throws(()=>f([e(-1n,10n)]),RangeError);
 assert.throws(()=>suitsIndex({entries:[e(100n,10n)],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>suitsIndex({entries:[e(100n,10n)],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([e(1n<<257n,1n)]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>e(100n,10n))),RangeError);
 const entries=[e(300n,60n),e(100n,0n)];
 f(entries);
 assert.deepEqual(entries.map(x=>x.incomeCents),[300n,100n]);});
