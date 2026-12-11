// Spec 074 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { atkinsonIndex } from "../src/domain/atkinsonIndex.js";
type R = Parameters<typeof atkinsonIndex>[0]["rounding"];
const f=(valuesCents:bigint[],scaleDigits=4,rounding:R="half-even")=>
  atkinsonIndex({valuesCents,scaleDigits,rounding});

test("G1 igualdade e unitario: A=0",()=>{
 assert.deepEqual([f([100n,100n,100n]).numerator,f([100n,100n,100n]).denominator],[0n,1n]);
 assert.equal(f([100n,100n]).classification,"equal");
 assert.deepEqual([f([42n]).numerator],[0n]);});
test("G2 [100,300]: media 200, EDE harmonica 150, A=1/4",()=>{
 const v=f([300n,100n]);
 assert.deepEqual([v.numerator,v.denominator],[1n,4n]);
 assert.deepEqual([v.edeNumerator,v.edeDenominator],[150n,1n]);
 assert.deepEqual([v.meanNumerator,v.meanDenominator],[200n,1n]);});
test("G3 [100,200,300]: A=2/11, EDE=1800/11",()=>{
 const v=f([100n,200n,300n]);
 assert.deepEqual([v.numerator,v.denominator],[2n,11n]);
 assert.deepEqual([v.edeNumerator,v.edeDenominator],[1800n,11n]);});
test("G4 [50,50,200]: A=1/3 (sensivel a base, epsilon=2)",()=>{
 assert.deepEqual([f([50n,50n,200n]).numerator,f([50n,50n,200n]).denominator],[1n,3n]);});
test("G5 zero com soma > 0: A=1 exato, EDE=0",()=>{
 const v=f([0n,100n,100n]);
 assert.deepEqual([v.numerator,v.denominator],[1n,1n]);
 assert.equal(v.classification,"maximal-inequality");
 assert.deepEqual([v.edeNumerator,v.zeroCount],[0n,1]);});
test("G6 invariante a ordem e a escala comum",()=>{
 const a=f([100n,200n,300n]), b=f([300n,100n,200n]), c=f([700n,1400n,2100n]);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 assert.deepEqual([c.numerator,c.denominator],[a.numerator,a.denominator]);});
test("G7 arredondamentos",()=>{
 assert.equal(f([100n,200n,300n],2).scaled,18n); // 2/11=0.1818..
 assert.equal(f([100n,200n,300n],2,"ceil").scaled,19n);
 assert.equal(f([100n,300n],1,"half-up").scaled,3n); // 0.25 -> empate
 assert.equal(f([100n,300n],1,"half-even").scaled,2n);
 assert.equal(f([100n,300n],1,"truncate").scaled,2n);
 assert.ok(f([100n,300n],2).isExactScaled===true);
 assert.ok(f([100n,200n,300n],4).isExactScaled===false);});
test("G8 0<=A<=1 e den>0 em varredura sintetica",()=>{
 for (let a=0n;a<5n;a++) for (let b=1n;b<5n;b++) for (let c=1n;c<5n;c++){
  const v=f([a*37n,b*91n,c*53n]);
  assert.ok(v.denominator>0n&&v.numerator>=0n&&v.numerator<=v.denominator);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([0n,0n]),RangeError);
 assert.throws(()=>f([-1n,10n]),RangeError);
 assert.throws(()=>f([100] as never),TypeError);
 assert.throws(()=>atkinsonIndex({valuesCents:[100n],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>atkinsonIndex({valuesCents:[100n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>100n)),RangeError);
 // teto de bits totais: 100 valores de ~200 bits estouram 16384
 assert.throws(()=>f(Array.from({length:100},()=>(1n<<200n)+1n)),RangeError);
 const values=[300n,100n]; f(values);
 assert.deepEqual(values,[300n,100n]);});
