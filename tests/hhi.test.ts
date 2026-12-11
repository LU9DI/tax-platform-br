// Spec 057 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { hhi } from "../src/domain/hhi.js";
type R = Parameters<typeof hhi>[0]["rounding"];
type K = Parameters<typeof hhi>[0]["kind"];
const m=(v:bigint[],kind:K="raw",scaleDigits=4,rounding:R="half-even")=>
  hhi({valuesCents:v,kind,scaleDigits,rounding});

test("G1 clássicos: 1,2,3,4 → 3/10 bruto, 1/15 normalizado",()=>{
 const v=m([1n,2n,3n,4n]);
 assert.equal(v.hhiNumerator,3n);assert.equal(v.hhiDenominator,10n);
 assert.equal(v.hhiScaled,3000n);assert.equal(v.isExactScaled,true);
 assert.equal(v.sum,10n);assert.equal(v.sumSquares,30n);
 assert.equal(v.effectiveNumerator,10n);assert.equal(v.effectiveDenominator,3n);
 assert.equal(v.largestShareNumerator,2n);assert.equal(v.largestShareDenominator,5n);
 const s=m([1n,2n,3n,4n],"normalized");
 assert.equal(s.hhiNumerator,1n);assert.equal(s.hhiDenominator,15n);
 assert.equal(s.rawNumerator,3n);assert.equal(s.rawDenominator,10n);});
test("G2 igualdade 1/n e normalizado 0; concentração 1",()=>{
 const e=m([10n,10n,10n,10n]);
 assert.equal(e.hhiNumerator,1n);assert.equal(e.hhiDenominator,4n);
 assert.equal(m([10n,10n,10n,10n],"normalized").hhiScaled,0n);
 assert.equal(e.effectiveNumerator,4n);assert.equal(e.effectiveDenominator,1n);
 const c=m([0n,0n,0n,10n]);
 assert.equal(c.hhiNumerator,1n);assert.equal(c.hhiDenominator,1n);
 assert.equal(m([0n,0n,0n,10n],"normalized").hhiScaled,10000n);
 assert.equal(m([7n]).hhiScaled,10000n);
 assert.equal(m([5n,5n]).hhiDenominator,2n);
 assert.equal(m([5n,5n],"normalized").hhiNumerator,0n);});
test("G3 arredondamentos e empate exato 1/4 escala 1",()=>{
 assert.equal(m([10n,10n,10n,10n],"raw",1,"half-even").hhiScaled,2n);
 assert.equal(m([10n,10n,10n,10n],"raw",1,"half-up").hhiScaled,3n);
 assert.equal(m([10n,10n,10n,10n],"raw",1,"truncate").hhiScaled,2n);
 assert.equal(m([10n,10n,10n,10n],"raw",1,"floor").hhiScaled,2n);
 assert.equal(m([10n,10n,10n,10n],"raw",1,"ceil").hhiScaled,3n);
 // 1/15 escala 4: floor 666, ceil 667
 assert.equal(m([1n,2n,3n,4n],"normalized",4,"floor").hhiScaled,666n);
 assert.equal(m([1n,2n,3n,4n],"normalized",4,"ceil").hhiScaled,667n);});
test("G4 invariância a permutação/escala positiva, sem mutação",()=>{
 const x=[300n,100n,50n,0n,50n];const v=m(x);
 assert.deepEqual(x,[300n,100n,50n,0n,50n]);
 assert.deepEqual(v.sortedValues,[0n,50n,50n,100n,300n]);
 assert.equal(m([50n,300n,0n,50n,100n]).hhiNumerator,v.hhiNumerator);
 assert.equal(m(x.map(a=>a*7n)).hhiNumerator,v.hhiNumerator);
 assert.equal(m(x.map(a=>a*7n)).hhiDenominator,v.hhiDenominator);
 // fundir dois valores aumenta concentração
 assert.ok(m([350n,100n,50n,0n]).hhiNumerator*v.hhiDenominator
   > v.hhiNumerator*m([350n,100n,50n,0n]).hhiDenominator);});
test("G5 indefinido/malformado lança",()=>{
 assert.throws(()=>m([0n,0n,0n]),RangeError);
 assert.throws(()=>m([5n],"normalized"),RangeError);
 assert.throws(()=>m([-1n,2n]),RangeError);
 assert.throws(()=>hhi({valuesCents:[1n,2n],kind:"raw",scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],"bogus" as never),TypeError);
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n,1n]),RangeError);
 assert.throws(()=>m([1n,2n],"raw",19),RangeError);
 assert.throws(()=>m([1n,2n],"raw",1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G6 grande além de 2^53",()=>{
 const big=2n**60n;
 assert.equal(m([0n,0n,0n,10n*big]).hhiNumerator,1n);
 assert.equal(m([big,3n*big]).hhiNumerator,5n);
 assert.equal(m([big,3n*big]).hhiDenominator,8n);});
test("G7 varredura: confere Σ(xi/S)² e limites 1/n≤H≤1, 1≤efetivo≤n",()=>{
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt((s*(i+3)+i*i)%29));
  if(x.every(a=>a===0n)) continue;
  const v=m(x,s%2?"normalized":"raw",6,"truncate");
  const n=BigInt(x.length);
  assert.equal(v.rawNumerator*v.sum*v.sum,v.sumSquares*v.rawDenominator);
  assert.ok(v.rawNumerator*n>=v.rawDenominator); // H ≥ 1/n
  assert.ok(v.rawNumerator<=v.rawDenominator); // H ≤ 1
  assert.ok(v.effectiveNumerator>=v.effectiveDenominator);
  assert.ok(v.effectiveNumerator<=n*v.effectiveDenominator);
  const diff=v.hhiNumerator*10n**6n-v.hhiScaled*v.hhiDenominator;
  assert.ok(diff>=0n&&diff<v.hhiDenominator);}});
test("G8 escala 18 e auditáveis",()=>{
 const v=m([0n,0n,0n,10n],"normalized",18);
 assert.equal(v.hhiScaled,1000000000000000000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.count,4);
 assert.equal(v.min,0n);assert.equal(v.max,10n);
 assert.equal(v.scaleDigits,18);assert.equal(v.kind,"normalized");});
test("G9 zeros contam: [0,5,5] → 1/2 bruto, 1/4 normalizado, efetivo 2",()=>{
 const v=m([5n,0n,5n]);
 assert.equal(v.hhiNumerator,1n);assert.equal(v.hhiDenominator,2n);
 assert.equal(m([5n,0n,5n],"normalized").hhiNumerator,1n);
 assert.equal(m([5n,0n,5n],"normalized").hhiDenominator,4n);
 assert.equal(v.effectiveNumerator,2n);assert.equal(v.effectiveDenominator,1n);});
