// Spec 078 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { decileRatio } from "../src/domain/decileRatio.js";
type R = Parameters<typeof decileRatio>[0]["rounding"];
const f=(valuesCents:bigint[],scaleDigits=4,rounding:R="half-even")=>
  decileRatio({valuesCents,scaleDigits,rounding});
const nd=(v:ReturnType<typeof f>)=>[v.numerator,v.denominator];
const seq=(n:number,step=10n)=>Array.from({length:n},(_,i)=>BigInt(i+1)*step);

test("G1 igualdade: razao 1, P10=P90=100",()=>{
 const v=f(Array.from({length:10},()=>100n));
 assert.deepEqual(nd(v),[1n,1n]);
 assert.equal(v.classification,"equal-deciles");
 assert.deepEqual([v.p10Numerator,v.p10Denominator],[100n,1n]);
 assert.deepEqual([v.p90Numerator,v.p90Denominator],[100n,1n]);});
test("G2 n=11 [100..1100]: P10=200, P90=1000, razao 5",()=>{
 const v=f(seq(11,100n).reverse());
 assert.deepEqual(nd(v),[5n,1n]);
 assert.deepEqual([v.p10Numerator,v.p90Numerator],[200n,1000n]);});
test("G3 n=10 [10..100]: P10=19, P90=91, razao 91/19",()=>{
 const v=f(seq(10));
 assert.deepEqual(nd(v),[91n,19n]);
 assert.deepEqual([v.p10Numerator,v.p10Denominator],[19n,1n]);
 assert.deepEqual([v.p90Numerator,v.p90Denominator],[91n,1n]);});
test("G4 n=21 [10..210]: P10=30, P90=190, razao 19/3",()=>{
 const v=f(seq(21));
 assert.deepEqual(nd(v),[19n,3n]);});
test("G5 zero isolado: [0,100x9] P10=90, razao 10/9",()=>{
 const v=f([0n,...Array.from({length:9},()=>100n)]);
 assert.deepEqual(nd(v),[10n,9n]); assert.equal(v.zeroCount,1);});
test("G6 invariante a ordem e a escala comum",()=>{
 const a=f(seq(10));
 assert.deepEqual(nd(f(seq(10).reverse())),nd(a));
 assert.deepEqual(nd(f(seq(10,70n))),nd(a));});
test("G7 arredondamentos",()=>{
 assert.equal(f(seq(10),2).scaled,479n); // 91/19=4.789..
 assert.equal(f(seq(10),2,"truncate").scaled,478n);
 assert.equal(f(seq(10),2,"ceil").scaled,479n);
 const tie=[100n,200n,200n,200n,200n,200n,200n,200n,200n,900n,1000n];
 assert.deepEqual(nd(f(tie)),[9n,2n]);
 assert.equal(f(tie,0,"half-up").scaled,5n);
 assert.equal(f(tie,0,"half-even").scaled,4n);
 assert.ok(f(seq(11,100n),2).isExactScaled===true);});
test("G8 razao >= 1 e P90 >= P10",()=>{
 for (let a=1n;a<5n;a++) for (let b=1n;b<5n;b++){
  const v=f([a*10n,b*20n,30n,40n,50n,60n,70n,80n,90n,100n,110n]);
  assert.ok(v.numerator>=v.denominator&&v.denominator>0n);
  assert.ok(v.p90Numerator*v.p10Denominator>=v.p10Numerator*v.p90Denominator);}});
test("G9 malformados lancam; entrada nao mutada",()=>{
 assert.throws(()=>f(seq(9)),TypeError);
 assert.throws(()=>f([0n,0n,...seq(8)]),RangeError); // P10=0
 assert.throws(()=>f([-1n,...seq(10)]),RangeError);
 assert.throws(()=>f(seq(10).map(Number) as never),TypeError);
 assert.throws(()=>decileRatio({valuesCents:seq(10),scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>decileRatio({valuesCents:seq(10),scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n,...seq(10)]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>100n)),RangeError);
 const values=seq(10).reverse(); f(values);
 assert.deepEqual(values,seq(10).reverse());});
