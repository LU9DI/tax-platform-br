// Spec 059 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { topBottomRatio } from "../src/domain/topBottomRatio.js";
type R = Parameters<typeof topBottomRatio>[0]["rounding"];
const m=(v:bigint[],topCount=1,bottomCount=1,scaleDigits=4,rounding:R="half-even")=>
  topBottomRatio({valuesCents:v,topCount,bottomCount,scaleDigits,rounding});

test("G1 clássico: 1..10, topo1/base1 = 10; topo2/base4 = 19/10",()=>{
 const v=m([1n,2n,3n,4n,5n,6n,7n,8n,9n,10n],1,1);
 assert.equal(v.ratioNumerator,10n);assert.equal(v.ratioDenominator,1n);
 assert.equal(v.ratioScaled,100000n);assert.equal(v.isExactScaled,true);
 assert.equal(v.topSum,10n);assert.equal(v.bottomSum,1n);assert.equal(v.middleSum,44n);assert.equal(v.sum,55n);
 const w=m([1n,2n,3n,4n,5n,6n,7n,8n,9n,10n],2,4);
 assert.equal(w.ratioNumerator,19n);assert.equal(w.ratioDenominator,10n);
 assert.deepEqual(w.topValues,[10n,9n]);assert.deepEqual(w.bottomValues,[1n,2n,3n,4n]);
 assert.deepEqual(w.middleValues,[5n,6n,7n,8n]);
 assert.equal(w.topCutoffValue,9n);assert.equal(w.bottomCutoffValue,4n);});
test("G2 igualdade: R=topCount/bottomCount; shares somam 1",()=>{
 const v=m([10n,10n,10n,10n,10n],1,2);
 assert.equal(v.ratioNumerator,1n);assert.equal(v.ratioDenominator,2n);
 // topShare+bottomShare+middleShare = 1/5+2/5+2/5
 assert.equal(v.topShareNumerator*5n,v.topShareDenominator);
 assert.equal(v.bottomShareNumerator*5n,2n*v.bottomShareDenominator);
 assert.equal(v.middleShareNumerator*5n,2n*v.middleShareDenominator);
 const all=m([3n,1n,2n],1,2); // grupos cobrem tudo: meio vazio
 assert.deepEqual(all.middleValues,[]);assert.equal(all.middleSum,0n);
 assert.equal(all.middleShareNumerator,0n);assert.equal(all.middleShareDenominator,1n);
 assert.equal(all.ratioNumerator,1n);assert.equal(all.ratioDenominator,1n);});
test("G3 arredondamentos: 5/2 escala 0 e 7/3 escala 2",()=>{
 const v=[2n,5n]; // topo 5, base 2 -> 2.5
 assert.equal(m(v,1,1,0,"half-even").ratioScaled,2n);
 assert.equal(m(v,1,1,0,"half-up").ratioScaled,3n);
 assert.equal(m(v,1,1,0,"truncate").ratioScaled,2n);
 assert.equal(m(v,1,1,0,"floor").ratioScaled,2n);
 assert.equal(m(v,1,1,0,"ceil").ratioScaled,3n);
 const w=[3n,7n]; // 7/3 = 2.333...
 assert.equal(m(w,1,1,2,"half-even").ratioScaled,233n);
 assert.equal(m(w,1,1,2,"ceil").ratioScaled,234n);
 assert.equal(m(w,1,1,2,"half-even").isExactScaled,false);});
test("G4 permutação/escala sem mutação",()=>{
 const x=[300n,100n,50n,10n,50n];const v=m(x,1,2);
 assert.deepEqual(x,[300n,100n,50n,10n,50n]);
 assert.deepEqual(v.sortedValues,[10n,50n,50n,100n,300n]);
 assert.equal(v.ratioNumerator,5n);assert.equal(v.ratioDenominator,1n); // 300/60
 assert.equal(m([50n,300n,10n,50n,100n],1,2).ratioNumerator,v.ratioNumerator);
 const scaled=m(x.map(a=>a*7n),1,2);
 assert.equal(scaled.ratioNumerator,v.ratioNumerator);
 assert.equal(scaled.ratioDenominator,v.ratioDenominator);});
test("G5 indefinido/malformado lança",()=>{
 assert.throws(()=>m([0n,0n,5n],1,1),RangeError); // base zero
 assert.throws(()=>m([0n,0n],1,1),RangeError);
 assert.throws(()=>m([-1n,2n],1,1),RangeError);
 assert.throws(()=>m([1n,2n],0,1),RangeError);
 assert.throws(()=>m([1n,2n],1,0),RangeError);
 assert.throws(()=>m([1n,2n,3n],2,2),RangeError); // sobreposição
 assert.throws(()=>m([1n,2n],1.5,1),TypeError);
 assert.throws(()=>topBottomRatio({valuesCents:[1n,2n],topCount:1,bottomCount:1,scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],1,1,2,"bogus" as never),TypeError);
 assert.throws(()=>m([1n],1,1),TypeError);
 assert.throws(()=>m([1n,2 as never],1,1),TypeError);
 assert.throws(()=>m([2n**256n,1n],1,1),RangeError);
 assert.throws(()=>m([1n,2n],1,1,19),RangeError);
 assert.throws(()=>m([1n,2n],1,1,1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),1,1),RangeError);});
test("G6 grande além de 2^53",()=>{
 const big=2n**60n;
 const v=m([big,3n*big],1,1);
 assert.equal(v.ratioNumerator,3n);assert.equal(v.ratioDenominator,1n);
 const w=m([2n*big,3n*big,5n*big],1,2);
 assert.equal(w.ratioNumerator,1n);assert.equal(w.ratioDenominator,1n);});
test("G7 varredura: somas brutas, R>=top/bottom, shares somam 1",()=>{
 for(let s=1;s<=50;s++){const x=Array.from({length:12},(_,i)=>BigInt(1+(s*(i+3)+i*i)%29));
  const top=1+(s%3),bottom=1+(s%4);
  const v=m(x,top,bottom,6,"truncate");
  const asc=[...x].sort((a,b)=>a<b?-1:1);
  assert.equal(v.bottomSum,asc.slice(0,bottom).reduce((a,b)=>a+b,0n));
  assert.equal(v.topSum,asc.slice(12-top).reduce((a,b)=>a+b,0n));
  assert.equal(v.topSum+v.middleSum+v.bottomSum,v.sum);
  assert.equal(v.ratioNumerator*v.bottomSum,v.topSum*v.ratioDenominator);
  // R >= topCount/bottomCount
  assert.ok(v.ratioNumerator*BigInt(bottom)>=BigInt(top)*v.ratioDenominator);
  const diff=v.ratioNumerator*10n**6n-v.ratioScaled*v.ratioDenominator;
  assert.ok(diff>=0n&&diff<v.ratioDenominator);}});
test("G8 escala 18 e empate nos cortes",()=>{
 const v=m([5n,5n,5n,5n],1,1,18);
 assert.equal(v.ratioScaled,1000000000000000000n);
 assert.equal(v.topCutoffValue,5n);assert.equal(v.bottomCutoffValue,5n);
 assert.equal(v.meanNumerator,5n);assert.equal(v.meanDenominator,1n);
 assert.equal(v.min,5n);assert.equal(v.max,5n);assert.equal(v.count,4);});
test("G9 razão <1 com base maior que topo; média auditável",()=>{
 const v=m([1n,2n,3n,4n],1,3); // 4/6=2/3
 assert.equal(v.ratioNumerator,2n);assert.equal(v.ratioDenominator,3n);
 assert.equal(v.meanNumerator,5n);assert.equal(v.meanDenominator,2n);
 assert.equal(v.topShareNumerator,2n);assert.equal(v.topShareDenominator,5n);
 assert.equal(v.bottomShareNumerator,3n);assert.equal(v.bottomShareDenominator,5n);});
