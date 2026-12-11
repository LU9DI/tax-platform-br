// Spec 043 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { rootMeanSquare } from "../src/domain/rootMeanSquare.js";
type R = Parameters<typeof rootMeanSquare>[0]["rounding"];
const m=(valuesCents:bigint[],rounding:R="half-even")=>rootMeanSquare({valuesCents,rounding});

test("G1 iguais, um só, zero e sinal",()=>{assert.equal(m([200n,200n,200n]).rmsCents,200n);
 assert.equal(m([-7n]).rmsCents,7n);assert.equal(m([0n,0n]).rmsCents,0n);assert.ok(m([0n]).isExact);});
test("G2 exato pitagórico [3,4] quadrado médio 25/2",()=>{const v=m([300n,400n]);
 assert.equal(v.meanSquareNumerator,125000n);assert.equal(v.meanSquareDenominator,1n);
 assert.equal(v.sumSquares,250000n);assert.equal(v.minCents,300n);assert.equal(v.maxCents,400n);assert.equal(v.count,2);});
test("G3 [1,7] RMS=5 exato e duplicados contam",()=>{assert.equal(m([1n,7n]).rmsCents,5n);assert.ok(m([1n,7n]).isExact);
 assert.notEqual(m([1n,7n,7n]).meanSquareNumerator,25n);});
test("G4 arredondamentos sqrt(12.5)=3.535.. e empates half",()=>{
 assert.equal(m([3n,4n],"truncate").rmsCents,3n);assert.equal(m([3n,4n],"floor").rmsCents,3n);
 assert.equal(m([3n,4n],"ceil").rmsCents,4n);assert.equal(m([3n,4n],"half-up").rmsCents,4n);
 // RMS=2.5 exato: [0,?] -> quadrado médio 6.25=25/4 via [1,?]... usa [2,3]: 13/2 não; empate via n=4 soma=25: [3,4,0,0]
 assert.equal(m([3n,4n,0n,0n],"half-up").rmsCents,3n); // 2.5
 assert.equal(m([3n,4n,0n,0n],"half-even").rmsCents,2n);
 // soma=100/4=25 RMS=5 exato
 assert.equal(m([6n,8n,0n,0n],"half-even").rmsCents,5n);});
test("G5 permutação, sem mutação, escala",()=>{const xs=[100n,-200n,300n];const v=m(xs);
 assert.deepEqual(xs,[100n,-200n,300n]);assert.equal(m([...xs].reverse()).meanSquareNumerator,v.meanSquareNumerator);
 assert.equal(m([10n,70n]).rmsCents,50n);});
test("G6 RMS >= |média| e <= max módulo",()=>{const v=m([10n,1000n]);
 assert.ok(v.rmsCents>=505n);assert.ok(v.rmsCents<=1000n);assert.ok(!v.isExact);});
test("G7 malformado lança",()=>{assert.throws(()=>rootMeanSquare({valuesCents:[1n]} as never),TypeError);
 assert.throws(()=>rootMeanSquare({valuesCents:[1n],rounding:"ceil",extra:1} as never),TypeError);
 assert.throws(()=>m([]),TypeError);assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n]),RangeError);assert.throws(()=>m([-(2n**256n)]),RangeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 negativo grande exato",()=>{const big=-(2n**60n+12345n);assert.equal(m([big,big]).rmsCents,-big);});
test("G9 varredura: piso^2 <= quadrado médio < (piso+1)^2",()=>{
 for(let s=1;s<=50;s++){const xs=Array.from({length:13},(_,i)=>BigInt(((s*(i+3))%29)-14));const v=m(xs,"floor");
  assert.ok(v.rmsCents*v.rmsCents*v.meanSquareDenominator<=v.meanSquareNumerator);
  assert.ok((v.rmsCents+1n)*(v.rmsCents+1n)*v.meanSquareDenominator>v.meanSquareNumerator);
  assert.equal(v.meanSquareNumerator*BigInt(v.count),v.sumSquares*v.meanSquareDenominator);}});
