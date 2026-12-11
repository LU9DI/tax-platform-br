// Spec 076 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { pietraIndex } from "../src/domain/pietraIndex.js";
type R = Parameters<typeof pietraIndex>[0]["rounding"];
const f=(valuesCents:bigint[],scaleDigits=4,rounding:R="half-even")=>
  pietraIndex({valuesCents,scaleDigits,rounding});
const nd=(v:ReturnType<typeof f>)=>[v.numerator,v.denominator];

test("G1 igualdade e unitario: P=0",()=>{
 assert.deepEqual(nd(f([100n,100n,100n])),[0n,1n]);
 assert.equal(f([100n,100n]).classification,"equal");
 assert.deepEqual(nd(f([42n])),[0n,1n]);});
test("G2 [100,300]: P=1/4, contagens da media",()=>{
 const v=f([300n,100n]);
 assert.deepEqual(nd(v),[1n,4n]);
 assert.deepEqual([v.absDeviationSumNumerator,v.absDeviationSumDenominator],[200n,1n]);
 assert.deepEqual([v.meanNumerator,v.meanDenominator],[200n,1n]);
 assert.deepEqual([v.belowMeanCount,v.atMeanCount,v.aboveMeanCount],[1,0,1]);});
test("G3 [100,200,300]: P=1/6",()=>{
 const v=f([100n,200n,300n]);
 assert.deepEqual(nd(v),[1n,6n]);
 assert.deepEqual([v.belowMeanCount,v.atMeanCount,v.aboveMeanCount],[1,1,1]);});
test("G4 [0,100,200] e [50,50,200]: P=1/3",()=>{
 const v=f([200n,0n,100n]);
 assert.deepEqual(nd(v),[1n,3n]); assert.equal(v.zeroCount,1);
 assert.deepEqual(nd(f([50n,50n,200n])),[1n,3n]);});
test("G5 um so detem tudo: P=(n-1)/n=2/3 maximo",()=>{
 const v=f([0n,0n,300n]);
 assert.deepEqual(nd(v),[2n,3n]);
 assert.deepEqual([v.maxNumerator,v.maxDenominator],[2n,3n]);
 assert.equal(v.classification,"maximal-inequality");});
test("G6 [100,200,400]: P=5/21, soma desvios=1000/3",()=>{
 const v=f([100n,200n,400n]);
 assert.deepEqual(nd(v),[5n,21n]);
 assert.deepEqual([v.absDeviationSumNumerator,v.absDeviationSumDenominator],[1000n,3n]);});
test("G7 invariante a ordem e a escala comum",()=>{
 const a=f([100n,200n,400n]);
 assert.deepEqual(nd(f([400n,100n,200n])),nd(a));
 assert.deepEqual(nd(f([700n,1400n,2800n])),nd(a));});
test("G8 arredondamentos e limites 0<=P<=(n-1)/n",()=>{
 assert.equal(f([100n,200n,400n],2).scaled,24n); // 5/21=0.2380..
 assert.equal(f([100n,200n,400n],2,"truncate").scaled,23n);
 assert.equal(f([100n,200n,400n],2,"ceil").scaled,24n);
 assert.equal(f([100n,300n],1,"half-up").scaled,3n); // 0.25 empate
 assert.equal(f([100n,300n],1,"half-even").scaled,2n);
 assert.ok(f([100n,300n],2).isExactScaled===true);
 for (let a=0n;a<5n;a++) for (let b=0n;b<5n;b++) for (let c=1n;c<5n;c++){
  const v=f([a*37n,b*91n,c*53n]);
  assert.ok(v.denominator>0n&&v.numerator>=0n);
  assert.ok(v.numerator*v.maxDenominator<=v.maxNumerator*v.denominator);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([0n,0n]),RangeError);
 assert.throws(()=>f([-1n,10n]),RangeError);
 assert.throws(()=>f([100] as never),TypeError);
 assert.throws(()=>pietraIndex({valuesCents:[100n],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>pietraIndex({valuesCents:[100n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>100n)),RangeError);
 const values=[300n,100n]; f(values);
 assert.deepEqual(values,[300n,100n]);});
