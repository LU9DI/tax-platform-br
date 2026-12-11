// Spec 056 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { hoover } from "../src/domain/hoover.js";
type R = Parameters<typeof hoover>[0]["rounding"];
const m=(v:bigint[],scaleDigits=4,rounding:R="half-even")=>
  hoover({valuesCents:v,scaleDigits,rounding});

test("G1 clássico: 1,2,3,4 → H=1/5, excesso 2",()=>{
 const v=m([1n,2n,3n,4n]);
 assert.equal(v.hooverNumerator,1n);assert.equal(v.hooverDenominator,5n);
 assert.equal(v.hooverScaled,2000n);assert.equal(v.isExactScaled,true);
 assert.equal(v.sum,10n);assert.equal(v.scaledAbsDeviationSum,16n);
 assert.equal(v.absDeviationNumerator,4n);assert.equal(v.absDeviationDenominator,1n);
 assert.equal(v.excessNumerator,2n);assert.equal(v.excessDenominator,1n);
 assert.equal(v.meanNumerator,5n);assert.equal(v.meanDenominator,2n);
 assert.equal(v.aboveMeanCount,2);assert.equal(v.belowMeanCount,2);
 assert.equal(v.atMeanCount,0);});
test("G2 igualdade zero; concentração máxima (n-1)/n",()=>{
 for(const x of [[10n,10n,10n,10n],[5n]]){
  const v=m(x);assert.equal(v.hooverNumerator,0n);
  assert.equal(v.hooverDenominator,1n);assert.equal(v.hooverScaled,0n);
  assert.equal(v.excessNumerator,0n);}
 const c=m([0n,0n,0n,10n]);
 assert.equal(c.hooverNumerator,3n);assert.equal(c.hooverDenominator,4n);
 assert.equal(c.excessNumerator,15n);assert.equal(c.excessDenominator,2n);
 assert.equal(m([0n,10n]).hooverNumerator,1n);
 assert.equal(m([0n,10n]).hooverDenominator,2n);
 assert.equal(m([0n,0n,10n,10n]).hooverNumerator,1n);
 assert.equal(m([0n,0n,10n,10n]).hooverDenominator,2n);});
test("G3 arredondamentos e empate exato 1/4 escala 1",()=>{
 // [0,0,10,10] H=1/2; [1,3] H=1/4
 assert.equal(m([1n,3n],1,"half-even").hooverScaled,2n);
 assert.equal(m([1n,3n],1,"half-up").hooverScaled,3n);
 assert.equal(m([1n,3n],1,"truncate").hooverScaled,2n);
 assert.equal(m([1n,3n],1,"floor").hooverScaled,2n);
 assert.equal(m([1n,3n],1,"ceil").hooverScaled,3n);
 // 1/3 escala 4: [0,0,10] H=2/3 → floor 6666, ceil 6667
 assert.equal(m([0n,0n,10n],4,"floor").hooverScaled,6666n);
 assert.equal(m([0n,0n,10n],4,"ceil").hooverScaled,6667n);});
test("G4 invariância a permutação/escala positiva, sem mutação",()=>{
 const x=[300n,100n,50n,0n,50n];const v=m(x);
 assert.deepEqual(x,[300n,100n,50n,0n,50n]);
 assert.deepEqual(v.sortedValues,[0n,50n,50n,100n,300n]);
 assert.equal(m([50n,300n,0n,50n,100n]).hooverNumerator,v.hooverNumerator);
 assert.equal(m(x.map(a=>a*7n)).hooverNumerator,v.hooverNumerator);
 assert.equal(m(x.map(a=>a*7n)).hooverDenominator,v.hooverDenominator);
 // somar constante igual reduz desigualdade (não invariante)
 assert.ok(m(x.map(a=>a+10000n)).hooverNumerator*v.hooverDenominator
   < v.hooverNumerator*m(x.map(a=>a+10000n)).hooverDenominator);});
test("G5 indefinido/malformado lança",()=>{
 assert.throws(()=>m([0n,0n,0n]),RangeError);
 assert.throws(()=>m([-1n,2n]),RangeError);
 assert.throws(()=>hoover({valuesCents:[1n,2n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],4,"bogus" as never),TypeError);
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n,1n]),RangeError);
 assert.throws(()=>m([1n,2n],19),RangeError);
 assert.throws(()=>m([1n,2n],1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G6 grande além de 2^53",()=>{
 const big=2n**60n;
 assert.equal(m([0n,0n,0n,10n*big]).hooverNumerator,3n);
 assert.equal(m([big,3n*big]).hooverNumerator,1n);
 assert.equal(m([big,3n*big]).hooverDenominator,4n);});
test("G7 varredura: confere definição Σ|xi−μ|/(2S) e H≤(n−1)/n",()=>{
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt((s*(i+3)+i*i)%29));
  if(x.every(a=>a===0n)) continue;
  const v=m(x,6,"truncate");
  const n=BigInt(x.length);
  // Σ|n·xi−S| recalculado; H = isso/(2nS) por multiplicação cruzada
  let d=0n;for(const a of x){const t=n*a-v.sum;d+=t<0n?-t:t;}
  assert.equal(v.scaledAbsDeviationSum,d);
  assert.equal(v.hooverNumerator*2n*n*v.sum,d*v.hooverDenominator);
  assert.ok(v.hooverNumerator*n<=(n-1n)*v.hooverDenominator);
  // excesso = H·S
  assert.equal(v.excessNumerator*v.hooverDenominator,
    v.hooverNumerator*v.sum*v.excessDenominator);
  assert.equal(v.aboveMeanCount+v.belowMeanCount+v.atMeanCount,11);
  const diff=v.hooverNumerator*10n**6n-v.hooverScaled*v.hooverDenominator;
  assert.ok(diff>=0n&&diff<v.hooverDenominator);}});
test("G8 escala 18, na média e auditáveis",()=>{
 const v=m([0n,10n,20n],18); // μ=10, H=20/60=1/3
 assert.equal(v.hooverScaled,333333333333333333n);
 assert.equal(v.atMeanCount,1);assert.equal(v.count,3);
 assert.equal(v.min,0n);assert.equal(v.max,20n);
 assert.equal(v.scaleDigits,18);assert.equal(v.rounding,"half-even");});
test("G9 zeros contam: [0,0,10] → 2/3",()=>{
 const v=m([10n,0n,0n]);
 assert.equal(v.hooverNumerator,2n);assert.equal(v.hooverDenominator,3n);
 assert.equal(v.scaledAbsDeviationSum,40n);});
