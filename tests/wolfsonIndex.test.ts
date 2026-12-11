// Spec 078 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { wolfsonIndex } from "../src/domain/wolfsonIndex.js";
type R = Parameters<typeof wolfsonIndex>[0]["rounding"];
const f=(valuesCents:bigint[],scaleDigits=4,rounding:R="half-even")=>
  wolfsonIndex({valuesCents,scaleDigits,rounding});
const nd=(v:ReturnType<typeof f>)=>[v.numerator,v.denominator];

test("G1 igualdade: W=0, L=1/2, G=0",()=>{
 const v=f([100n,100n,100n,100n,100n]);
 assert.deepEqual(nd(v),[0n,1n]);
 assert.equal(v.classification,"equal");
 assert.deepEqual([v.lorenzHalfNumerator,v.lorenzHalfDenominator],[1n,2n]);
 assert.deepEqual([v.giniNumerator,v.giniDenominator],[0n,1n]);});
test("G2 extremo [0,100]: W=1",()=>{
 const v=f([0n,100n]);
 assert.deepEqual(nd(v),[1n,1n]); assert.equal(v.zeroCount,1);});
test("G3 [100..500]: W=4/15, L=3/10, G=4/15",()=>{
 const v=f([500n,100n,300n,200n,400n]);
 assert.deepEqual(nd(v),[4n,15n]);
 assert.deepEqual([v.lorenzHalfNumerator,v.lorenzHalfDenominator],[3n,10n]);
 assert.deepEqual([v.giniNumerator,v.giniDenominator],[4n,15n]);
 assert.deepEqual([v.meanNumerator,v.medianNumerator],[300n,300n]);});
test("G4 n par [40,60]: W=1/5",()=>{
 // mu=m=50, L=2/5, G=1/10, T=1/10, W=2/10
 const v=f([60n,40n]);
 assert.deepEqual(nd(v),[1n,5n]);
 assert.equal(v.bottomHalfSumTimes2,80n);});
test("G5 zeros com mediana positiva [0,0,100,100,100]",()=>{
 // mu=60,m=100,L=(0+0+50)/300=1/6,G: weighted=0+0+300+400+500=1200
 // G=(2400-6*300)/(5*300)=600/1500=2/5; T=1-1/3-2/5=4/15
 // W=(120/100)*(4/15)=8/25
 const v=f([0n,0n,100n,100n,100n]);
 assert.deepEqual(nd(v),[8n,25n]); assert.equal(v.zeroCount,2);});
test("G6 invariante a ordem e a escala comum",()=>{
 const a=f([10n,20n,30n,40n,50n,60n,70n]);
 assert.deepEqual(nd(f([70n,10n,60n,20n,50n,30n,40n])),nd(a));
 assert.deepEqual(nd(f([70n,140n,210n,280n,350n,420n,490n])),nd(a));});
test("G7 arredondamentos",()=>{
 assert.equal(f([100n,200n,300n,400n,500n],2).scaled,27n); // 4/15=0.2666
 assert.equal(f([100n,200n,300n,400n,500n],2,"truncate").scaled,26n);
 assert.equal(f([100n,200n,300n,400n,500n],2,"ceil").scaled,27n);
 assert.equal(f([40n,60n],1).isExactScaled,true); // 0.2
 // empate: [30,50] W=1/4; em 1 casa = 2.5 -> half-up 3, half-even 2
 assert.deepEqual(nd(f([30n,50n])),[1n,4n]);
 assert.equal(f([30n,50n],1,"half-up").scaled,3n);
 assert.equal(f([30n,50n],1,"half-even").scaled,2n);});
test("G8 varredura 0<=W<=1",()=>{
 for (let a=0n;a<6n;a++) for (let b=0n;b<6n;b++) for (let c=1n;c<6n;c++){
  const v=f([a*10n,b*20n,c*30n,40n,50n]);
  assert.ok(v.numerator>=0n&&v.numerator<=v.denominator&&v.denominator>0n);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([100n]),TypeError);
 assert.throws(()=>f([0n,0n]),RangeError);
 assert.throws(()=>f([0n,0n,100n]),RangeError); // mediana zero
 assert.throws(()=>f([-1n,10n]),RangeError);
 assert.throws(()=>f([100,100] as never),TypeError);
 assert.throws(()=>wolfsonIndex({valuesCents:[100n,100n],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>wolfsonIndex({valuesCents:[100n,100n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n,1n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>100n)),RangeError);
 const values=[500n,100n,300n,200n,400n]; f(values);
 assert.deepEqual(values,[500n,100n,300n,200n,400n]);});
