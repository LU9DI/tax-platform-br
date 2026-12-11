// Spec 073 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { concentrationIndex } from "../src/domain/concentrationIndex.js";
type R = Parameters<typeof concentrationIndex>[0]["rounding"];
const e=(incomeCents:bigint,taxCents:bigint)=>({incomeCents,taxCents});
const f=(entries:ReturnType<typeof e>[],scaleDigits=4,rounding:R="half-even")=>
  concentrationIndex({entries,scaleDigits,rounding});

test("G1 lump sum igual per capita: C=0",()=>{
 const v=f([e(100n,10n),e(200n,10n),e(300n,10n)]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.equal(v.classification,"equal-per-capita");});
test("G2 tudo no topo: C=2/3",()=>{
 const v=f([e(300n,60n),e(100n,0n),e(200n,0n)]);
 assert.deepEqual([v.numerator,v.denominator],[2n,3n]);
 assert.equal(v.classification,"concentrated-on-higher-income");});
test("G3 tudo na base: C=-2/3",()=>{
 const v=f([e(100n,60n),e(200n,0n),e(300n,0n)]);
 assert.deepEqual([v.numerator,v.denominator],[-2n,3n]);
 assert.equal(v.classification,"concentrated-on-lower-income");});
test("G4 proporcional 10% a renda: C=2/9 (nao zero; eixo e populacao)",()=>{
 const v=f([e(100n,10n),e(200n,20n),e(300n,30n)]);
 assert.deepEqual([v.numerator,v.denominator],[2n,9n]);});
test("G5 empate de renda agrupado e invariante a ordem: C=1/6",()=>{
 const a=f([e(100n,0n),e(100n,20n),e(200n,20n)]);
 const b=f([e(200n,20n),e(100n,20n),e(100n,0n)]);
 assert.deepEqual([a.numerator,a.denominator],[1n,6n]);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 assert.deepEqual(a.groupedByIncome[0],{incomeCents:100n,taxCents:20n,count:2});
 // mesma renda para todos: C=0 qualquer distribuicao do tributo
 assert.deepEqual([f([e(100n,0n),e(100n,100n)]).numerator],[0n]);});
test("G6 tributo > renda e renda zero permitidos",()=>{
 // [0,60],[100,0]: area=60+120=180, nT=120, C=-1/2
 assert.deepEqual([f([e(0n,60n),e(100n,0n)]).numerator,
   f([e(0n,60n),e(100n,0n)]).denominator],[-1n,2n]);
 assert.deepEqual([f([e(100n,150n)]).numerator],[0n]);});
test("G7 arredondamentos",()=>{
 const prop=[e(100n,10n),e(200n,20n),e(300n,30n)]; // 2/9=0.222..
 assert.equal(f(prop,2).scaled,22n);
 assert.equal(f(prop,2,"ceil").scaled,23n);
 const base=[e(100n,60n),e(200n,0n),e(300n,0n)]; // -2/3=-0.666..
 assert.equal(f(base,2,"truncate").scaled,-66n);
 assert.equal(f(base,2,"floor").scaled,-67n);
 assert.equal(f(base,2,"ceil").scaled,-66n);
 assert.ok(f(prop,0).isExactScaled===false);
 assert.ok(f([e(100n,10n)],4).isExactScaled===true);});
test("G8 -1 < C < 1 e den > 0 em varredura sintetica",()=>{
 for (let a=0n;a<5n;a++) for (let b=0n;b<5n;b++) for (let c=1n;c<5n;c++){
  const v=f([e(50n,a*10n),e(120n,b*10n),e(300n,c*10n)]);
  assert.ok(v.denominator>0n);
  assert.ok(v.numerator>-v.denominator&&v.numerator<v.denominator);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([e(100n,0n)]),RangeError);
 assert.throws(()=>f([e(-1n,10n)]),RangeError);
 assert.throws(()=>concentrationIndex({entries:[e(100n,10n)],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>concentrationIndex({entries:[e(100n,10n)],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([e(1n<<257n,1n)]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>e(100n,10n))),RangeError);
 const entries=[e(300n,60n),e(100n,0n)];
 f(entries);
 assert.deepEqual(entries.map(x=>x.incomeCents),[300n,100n]);});
