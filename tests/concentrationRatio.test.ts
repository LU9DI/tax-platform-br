// Spec 058 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { concentrationRatio } from "../src/domain/concentrationRatio.js";
type R = Parameters<typeof concentrationRatio>[0]["rounding"];
const m=(v:bigint[],k=1,scaleDigits=4,rounding:R="half-even")=>
  concentrationRatio({valuesCents:v,k,scaleDigits,rounding});

test("G1 clássicos: 1,2,3,4 → CR1=2/5, CR2=7/10, CR4=1",()=>{
 const v=m([1n,2n,3n,4n],2);
 assert.equal(v.crNumerator,7n);assert.equal(v.crDenominator,10n);
 assert.equal(v.crScaled,7000n);assert.equal(v.isExactScaled,true);
 assert.equal(v.topKSum,7n);assert.equal(v.restSum,3n);assert.equal(v.sum,10n);
 assert.deepEqual(v.topValues,[4n,3n]);
 assert.equal(v.cutoffValue,3n);assert.equal(v.nextValue,2n);
 assert.equal(m([1n,2n,3n,4n],1).crNumerator,2n);
 assert.equal(m([1n,2n,3n,4n],1).crDenominator,5n);
 const all=m([1n,2n,3n,4n],4);
 assert.equal(all.crScaled,10000n);assert.equal(all.nextValue,null);
 assert.equal(all.restNumerator,0n);assert.equal(all.restDenominator,1n);});
test("G2 igualdade CRk=k/n; concentração CR1=1",()=>{
 assert.equal(m([10n,10n,10n,10n],1).crDenominator,4n);
 assert.equal(m([10n,10n,10n,10n],3).crNumerator,3n);
 assert.equal(m([0n,0n,0n,10n],1).crScaled,10000n);
 assert.equal(m([0n,0n,0n,10n],2).crScaled,10000n);
 assert.equal(m([7n],1).crScaled,10000n);});
test("G3 arredondamentos e empate exato 1/4 escala 1",()=>{
 assert.equal(m([10n,10n,10n,10n],1,1,"half-even").crScaled,2n);
 assert.equal(m([10n,10n,10n,10n],1,1,"half-up").crScaled,3n);
 assert.equal(m([10n,10n,10n,10n],1,1,"truncate").crScaled,2n);
 assert.equal(m([10n,10n,10n,10n],1,1,"floor").crScaled,2n);
 assert.equal(m([10n,10n,10n,10n],1,1,"ceil").crScaled,3n);
 // 7/10 escala 0: floor 0, ceil 1
 assert.equal(m([1n,2n,3n,4n],2,0,"floor").crScaled,0n);
 assert.equal(m([1n,2n,3n,4n],2,0,"ceil").crScaled,1n);});
test("G4 permutação/escala sem mutação; CRk monótono em k",()=>{
 const x=[300n,100n,50n,0n,50n];const v=m(x,2);
 assert.deepEqual(x,[300n,100n,50n,0n,50n]);
 assert.deepEqual(v.sortedValues,[0n,50n,50n,100n,300n]);
 assert.equal(m([50n,300n,0n,50n,100n],2).crNumerator,v.crNumerator);
 assert.equal(m(x.map(a=>a*7n),2).crNumerator,v.crNumerator);
 assert.equal(m(x.map(a=>a*7n),2).crDenominator,v.crDenominator);
 let prevNum=0n,prevDen=1n;
 for(let k=1;k<=5;k++){const c=m(x,k);
  assert.ok(c.crNumerator*prevDen>=prevNum*c.crDenominator);
  prevNum=c.crNumerator;prevDen=c.crDenominator;}});
test("G5 indefinido/malformado lança",()=>{
 assert.throws(()=>m([0n,0n,0n],1),RangeError);
 assert.throws(()=>m([-1n,2n],1),RangeError);
 assert.throws(()=>m([1n,2n],0),RangeError);
 assert.throws(()=>m([1n,2n],3),RangeError);
 assert.throws(()=>m([1n,2n],1.5),TypeError);
 assert.throws(()=>concentrationRatio({valuesCents:[1n,2n],k:1,scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],1,2,"bogus" as never),TypeError);
 assert.throws(()=>m([],1),TypeError);
 assert.throws(()=>m([1n,2 as never],1),TypeError);
 assert.throws(()=>m([2n**256n,1n],1),RangeError);
 assert.throws(()=>m([1n,2n],1,19),RangeError);
 assert.throws(()=>m([1n,2n],1,1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),1),RangeError);});
test("G6 grande além de 2^53",()=>{
 const big=2n**60n;
 assert.equal(m([0n,0n,0n,10n*big],1).crNumerator,1n);
 const v=m([big,3n*big],1);
 assert.equal(v.crNumerator,3n);assert.equal(v.crDenominator,4n);});
test("G7 varredura: confere soma top-k bruta e k/n≤CRk≤1",()=>{
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt((s*(i+3)+i*i)%29));
  if(x.every(a=>a===0n)) continue;
  const k=1+(s%11);
  const v=m(x,k,6,"truncate");
  const brute=[...x].sort((a,b)=>a<b?1:-1).slice(0,k).reduce((a,b)=>a+b,0n);
  assert.equal(v.topKSum,brute);
  assert.equal(v.crNumerator*v.sum,v.topKSum*v.crDenominator);
  assert.ok(v.crNumerator*11n>=BigInt(k)*v.crDenominator); // CRk ≥ k/n
  assert.ok(v.crNumerator<=v.crDenominator);
  const diff=v.crNumerator*10n**6n-v.crScaled*v.crDenominator;
  assert.ok(diff>=0n&&diff<v.crDenominator);}});
test("G8 escala 18, empate no corte auditável",()=>{
 const v=m([5n,5n,5n,1n],2,18);
 assert.equal(v.crScaled,625000000000000000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.count,4);assert.equal(v.k,2);
 assert.equal(v.cutoffValue,5n);assert.equal(v.nextValue,5n);
 assert.equal(v.countAboveCutoff,0);assert.equal(v.countAtCutoff,3);
 assert.equal(v.min,1n);assert.equal(v.max,5n);assert.equal(v.scaleDigits,18);});
test("G9 zeros contam: [0,5,5] CR1=1/2, CR2=1",()=>{
 const v=m([5n,0n,5n],1);
 assert.equal(v.crNumerator,1n);assert.equal(v.crDenominator,2n);
 assert.equal(m([5n,0n,5n],2).crScaled,10000n);
 assert.equal(v.restNumerator,1n);assert.equal(v.restDenominator,2n);});
