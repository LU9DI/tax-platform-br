// Spec 055 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { gini } from "../src/domain/gini.js";
type R = Parameters<typeof gini>[0]["rounding"];
type K = Parameters<typeof gini>[0]["kind"];
const m=(v:bigint[],kind:K="population",scaleDigits=4,rounding:R="half-even")=>
  gini({valuesCents:v,kind,scaleDigits,rounding});

test("G1 clássicos: 1,2,3,4 → 1/4 pop, 1/3 amostral",()=>{
 const v=m([1n,2n,3n,4n]);
 assert.equal(v.giniNumerator,1n);assert.equal(v.giniDenominator,4n);
 assert.equal(v.giniScaled,2500n);assert.equal(v.isExactScaled,true);
 assert.equal(v.sum,10n);assert.equal(v.rankWeightedSum,30n);
 assert.equal(v.meanNumerator,5n);assert.equal(v.meanDenominator,2n);
 const s=m([1n,2n,3n,4n],"sample");
 assert.equal(s.giniNumerator,1n);assert.equal(s.giniDenominator,3n);
 assert.equal(s.populationNumerator,1n);assert.equal(s.populationDenominator,4n);});
test("G2 igualdade zero; concentração máxima (n-1)/n pop, 1 amostral",()=>{
 for(const x of [[10n,10n,10n,10n],[5n],[0n,7n,7n,7n].map(()=>7n)]){
  const v=m(x);assert.equal(v.giniNumerator,0n);
  assert.equal(v.giniDenominator,1n);assert.equal(v.giniScaled,0n);}
 const c=m([0n,0n,0n,10n]);
 assert.equal(c.giniNumerator,3n);assert.equal(c.giniDenominator,4n);
 assert.equal(m([0n,0n,0n,10n],"sample").giniScaled,10000n);
 assert.equal(m([0n,10n]).giniNumerator,1n);
 assert.equal(m([0n,10n]).giniDenominator,2n);
 assert.equal(m([0n,0n,10n,10n]).giniNumerator,1n);
 assert.equal(m([0n,0n,10n,10n]).giniDenominator,2n);});
test("G3 arredondamentos e empate exato 1/4 escala 1",()=>{
 assert.equal(m([1n,2n,3n,4n],"population",1,"half-even").giniScaled,2n);
 assert.equal(m([1n,2n,3n,4n],"population",1,"half-up").giniScaled,3n);
 assert.equal(m([1n,2n,3n,4n],"population",1,"truncate").giniScaled,2n);
 assert.equal(m([1n,2n,3n,4n],"population",1,"floor").giniScaled,2n);
 assert.equal(m([1n,2n,3n,4n],"population",1,"ceil").giniScaled,3n);
 // 1/3 escala 4: floor 3333, ceil 3334
 assert.equal(m([1n,2n,3n,4n],"sample",4,"floor").giniScaled,3333n);
 assert.equal(m([1n,2n,3n,4n],"sample",4,"ceil").giniScaled,3334n);});
test("G4 invariância a permutação/escala positiva, sem mutação",()=>{
 const x=[300n,100n,50n,0n,50n];const v=m(x);
 assert.deepEqual(x,[300n,100n,50n,0n,50n]);
 assert.deepEqual(v.sortedValues,[0n,50n,50n,100n,300n]);
 assert.equal(m([50n,300n,0n,50n,100n]).giniNumerator,v.giniNumerator);
 assert.equal(m(x.map(a=>a*7n)).giniNumerator,v.giniNumerator);
 assert.equal(m(x.map(a=>a*7n)).giniDenominator,v.giniDenominator);
 // somar constante igual reduz desigualdade (não invariante)
 assert.ok(m(x.map(a=>a+10000n)).giniNumerator*v.giniDenominator
   < v.giniNumerator*m(x.map(a=>a+10000n)).giniDenominator);});
test("G5 indefinido/malformado lança",()=>{
 assert.throws(()=>m([0n,0n,0n]),RangeError);
 assert.throws(()=>m([5n],"sample"),RangeError);
 assert.throws(()=>m([-1n,2n]),RangeError);
 assert.throws(()=>gini({valuesCents:[1n,2n],kind:"population",scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],"bogus" as never),TypeError);
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n,1n]),RangeError);
 assert.throws(()=>m([1n,2n],"population",19),RangeError);
 assert.throws(()=>m([1n,2n],"population",1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G6 grande além de 2^53",()=>{
 const big=2n**60n;
 assert.equal(m([0n,0n,0n,10n*big]).giniNumerator,3n);
 assert.equal(m([big,3n*big]).giniNumerator,1n);
 assert.equal(m([big,3n*big]).giniDenominator,4n);});
test("G7 varredura: confere definição pareada ΣΣ|xi-xj|/(2nΣx)",()=>{
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt((s*(i+3)+i*i)%29));
  if(x.every(a=>a===0n)) continue;
  const v=m(x,s%2?"sample":"population",6,"truncate");
  let pair=0n;for(const a of x)for(const b of x)pair+=a>b?a-b:b-a;
  const n=BigInt(x.length);
  // populacional = pair/(2n·sum) por multiplicação cruzada
  assert.equal(v.populationNumerator*2n*n*v.sum,pair*v.populationDenominator);
  assert.ok(v.giniNumerator<=v.giniDenominator); // ≤1
  const diff=v.giniNumerator*10n**6n-v.giniScaled*v.giniDenominator;
  assert.ok(diff>=0n&&diff<v.giniDenominator);}});
test("G8 escala 18 e auditáveis",()=>{
 const v=m([0n,0n,0n,10n],"sample",18);
 assert.equal(v.giniScaled,1000000000000000000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.count,4);
 assert.equal(v.min,0n);assert.equal(v.max,10n);
 assert.equal(v.scaleDigits,18);assert.equal(v.kind,"sample");});
test("G9 zeros contam: [0,0,10] → 2/3 pop",()=>{
 const v=m([10n,0n,0n]);
 assert.equal(v.giniNumerator,2n);assert.equal(v.giniDenominator,3n);
 assert.equal(v.rankWeightedSum,30n);});
