// Spec 077 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { quintileShareRatio } from "../src/domain/quintileShareRatio.js";
type R = Parameters<typeof quintileShareRatio>[0]["rounding"];
const f=(valuesCents:bigint[],scaleDigits=4,rounding:R="half-even")=>
  quintileShareRatio({valuesCents,scaleDigits,rounding});
const nd=(v:ReturnType<typeof f>)=>[v.numerator,v.denominator];

test("G1 igualdade: razao 1, participacoes 1/5",()=>{
 const v=f([100n,100n,100n,100n,100n]);
 assert.deepEqual(nd(v),[1n,1n]);
 assert.equal(v.classification,"equal-quintiles");
 assert.deepEqual([v.bottomShareNumerator,v.bottomShareDenominator],[1n,5n]);
 assert.deepEqual([v.topShareNumerator,v.topShareDenominator],[1n,5n]);});
test("G2 [100..500]: S80/S20=5, participacoes 1/15 e 1/3",()=>{
 const v=f([500n,100n,300n,200n,400n]);
 assert.deepEqual(nd(v),[5n,1n]);
 assert.deepEqual([v.bottomShareNumerator,v.bottomShareDenominator],[1n,15n]);
 assert.deepEqual([v.topShareNumerator,v.topShareDenominator],[1n,3n]);
 assert.deepEqual([v.fullPerQuintile,v.boundaryFractionNumerator],[1,0]);});
test("G3 n=10 dois por quintil: [10x5,20x3,30,60] razao 9/2",()=>{
 // bottom=10+10=20; top=60+30=90; 90/20=9/2
 const v=f([10n,10n,10n,10n,10n,20n,20n,20n,30n,60n]);
 assert.deepEqual(nd(v),[9n,2n]);
 assert.equal(v.bottomQuintileSumTimes5,100n);
 assert.equal(v.topQuintileSumTimes5,450n);});
test("G4 fronteira fracionaria n=6: [100,200,300,400,500,600]",()=>{
 // quintil=1.2 obs: bottom5=5*100+1*200=700; top5=5*600+1*500=3500; razao 5
 const v=f([600n,100n,500n,200n,400n,300n]);
 assert.deepEqual(nd(v),[5n,1n]);
 assert.deepEqual([v.fullPerQuintile,v.boundaryFractionNumerator],[1,1]);
 assert.equal(v.bottomQuintileSumTimes5,700n);
 assert.equal(v.topQuintileSumTimes5,3500n);});
test("G5 fronteira n=7: [10,20,30,40,50,60,70] razao 47/9",()=>{
 // bottom5=5*10+2*20=90; top5=5*70+2*60=470; 470/90=47/9
 const v=f([10n,20n,30n,40n,50n,60n,70n]);
 assert.deepEqual(nd(v),[47n,9n]);});
test("G6 zeros fora do quintil inferior; zeroCount",()=>{
 const v=f([0n,100n,100n,100n,100n,100n]);
 // bottom5=5*0+1*100=100; top5=5*100+1*100=600; razao 6
 assert.deepEqual(nd(v),[6n,1n]); assert.equal(v.zeroCount,1);});
test("G7 invariante a ordem e a escala comum",()=>{
 const a=f([10n,20n,30n,40n,50n,60n,70n]);
 assert.deepEqual(nd(f([70n,10n,60n,20n,50n,30n,40n])),nd(a));
 assert.deepEqual(nd(f([70n,140n,210n,280n,350n,420n,490n])),nd(a));});
test("G8 arredondamentos e razao >= 1",()=>{
 assert.equal(f([10n,20n,30n,40n,50n,60n,70n],2).scaled,522n); // 47/9=5.222..
 assert.equal(f([10n,20n,30n,40n,50n,60n,70n],2,"ceil").scaled,523n);
 assert.equal(f([10n,10n,10n,10n,10n,20n,20n,20n,30n,60n],0,"half-up").scaled,5n); // 4.5 empate
 assert.equal(f([10n,10n,10n,10n,10n,20n,20n,20n,30n,60n],0,"half-even").scaled,4n);
 assert.ok(f([100n,200n,300n,400n,500n],2).isExactScaled===true);
 for (let a=1n;a<5n;a++) for (let b=1n;b<5n;b++){
  const v=f([a*10n,b*20n,30n,40n,50n,60n,70n]);
  assert.ok(v.numerator>=v.denominator&&v.denominator>0n);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([100n,100n,100n,100n]),TypeError);
 assert.throws(()=>f([0n,0n,0n,0n,0n]),RangeError);
 assert.throws(()=>f([0n,0n,0n,0n,0n,100n]),RangeError); // quintil inferior zero
 assert.throws(()=>f([-1n,10n,10n,10n,10n]),RangeError);
 assert.throws(()=>f([100,100,100,100,100] as never),TypeError);
 assert.throws(()=>quintileShareRatio({valuesCents:[100n,100n,100n,100n,100n],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>quintileShareRatio({valuesCents:[100n,100n,100n,100n,100n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n,1n,1n,1n,1n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>100n)),RangeError);
 const values=[500n,100n,300n,200n,400n]; f(values);
 assert.deepEqual(values,[500n,100n,300n,200n,400n]);});
