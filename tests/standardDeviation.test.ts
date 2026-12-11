// Spec 045 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { standardDeviation } from "../src/domain/standardDeviation.js";
type R = Parameters<typeof standardDeviation>[0]["rounding"];
type K = Parameters<typeof standardDeviation>[0]["kind"];
const m=(valuesCents:bigint[],kind:K="population",rounding:R="half-even")=>standardDeviation({valuesCents,kind,rounding});

test("G1 iguais, um só, zero: desvio 0 exato",()=>{assert.equal(m([200n,200n]).stdDevCents,0n);
 assert.equal(m([-7n]).isExact,true);assert.equal(m([0n,0n]).varianceNumerator,0n);
 assert.equal(m([0n,0n]).varianceDenominator,1n);});
test("G2 clássico [2,4,4,4,5,5,7,9] pop var 4 desvio 2; amostral 32/7",()=>{
 const v=m([2n,4n,4n,4n,5n,5n,7n,9n]);assert.equal(v.varianceNumerator,4n);
 assert.equal(v.varianceDenominator,1n);assert.equal(v.stdDevCents,2n);assert.equal(v.isExact,true);
 assert.equal(v.meanNumerator,5n);assert.equal(v.sumCents,40n);assert.equal(v.sumOfSquaresCents,232n);
 const s=m([2n,4n,4n,4n,5n,5n,7n,9n],"sample");assert.equal(s.varianceNumerator,32n);
 assert.equal(s.varianceDenominator,7n);assert.equal(s.isExact,false);assert.equal(s.stdDevCents,2n);}); // sqrt~2.138
test("G3 dois valores: pop desvio |a-b|/2, amostral |a-b|/sqrt2",()=>{
 assert.equal(m([100n,300n]).stdDevCents,100n);assert.equal(m([-300n,100n]).stdDevCents,200n);
 const s=m([0n,100n],"sample");assert.equal(s.varianceNumerator,5000n);assert.equal(s.stdDevCents,71n);}); // 70.71
test("G4 arredondamentos e empate half exato",()=>{ // [0,5] pop desvio 2.5
 assert.equal(m([0n,5n],"population","truncate").stdDevCents,2n);
 assert.equal(m([0n,5n],"population","floor").stdDevCents,2n);
 assert.equal(m([0n,5n],"population","ceil").stdDevCents,3n);
 assert.equal(m([0n,5n],"population","half-up").stdDevCents,3n);
 assert.equal(m([0n,5n],"population","half-even").stdDevCents,2n);
 assert.equal(m([0n,7n],"population","half-even").stdDevCents,4n); // 3.5->4
 assert.equal(m([0n,2n],"population","ceil").stdDevCents,1n);assert.equal(m([0n,2n],"population","ceil").isExact,true);});
test("G5 permutação, sem mutação, translação e escala |k|",()=>{const xs=[100n,-200n,300n];const v=m(xs);
 assert.deepEqual(xs,[100n,-200n,300n]);assert.equal(m([...xs].reverse()).varianceNumerator,v.varianceNumerator);
 assert.equal(m(xs.map(x=>x+999n)).varianceNumerator,v.varianceNumerator);
 assert.equal(m([0n,50n]).stdDevCents,25n);assert.equal(m([0n,-50n]).stdDevCents,25n);});
test("G6 irracional: [0,1,2] pop var 2/3 desvio~0.816",()=>{const v=m([0n,1n,2n]);
 assert.equal(v.varianceNumerator,2n);assert.equal(v.varianceDenominator,3n);
 assert.equal(m([0n,1n,2n],"population","half-up").stdDevCents,1n);
 assert.equal(m([0n,1n,2n],"population","truncate").stdDevCents,0n);
 assert.equal(m([0n,1n,2n],"population","ceil").stdDevCents,1n);});
test("G7 malformado lança",()=>{assert.throws(()=>standardDeviation({valuesCents:[1n],kind:"population"} as never),TypeError);
 assert.throws(()=>standardDeviation({valuesCents:[1n,2n],kind:"population",rounding:"ceil",extra:1} as never),TypeError);
 assert.throws(()=>m([1n],"sample"),RangeError);assert.throws(()=>m([]),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);assert.throws(()=>m([2n**256n]),RangeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 grande além de 2^53 exato",()=>{const big=2n**60n+12345n;
 assert.equal(m([big,big+2n]).stdDevCents,1n);assert.equal(m([-big,big]).stdDevCents,big);
 assert.equal(m([-big,big]).isExact,true);});
test("G9 varredura: piso confere k²<=var<(k+1)²",()=>{
 for(let s=1;s<=50;s++){const xs=Array.from({length:13},(_,i)=>BigInt(((s*(i+3))%29)-14));
  const v=m(xs,"population","floor");const k=v.stdDevCents;
  assert.ok(k*k*v.varianceDenominator<=v.varianceNumerator);
  assert.ok((k+1n)*(k+1n)*v.varianceDenominator>v.varianceNumerator);
  const c=m(xs,"population","ceil");assert.ok(c.stdDevCents===k||c.stdDevCents===k+1n);}});
