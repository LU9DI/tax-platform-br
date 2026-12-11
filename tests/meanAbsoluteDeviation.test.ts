// Spec 044 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { meanAbsoluteDeviation } from "../src/domain/meanAbsoluteDeviation.js";
type R = Parameters<typeof meanAbsoluteDeviation>[0]["rounding"];
const m=(valuesCents:bigint[],rounding:R="half-even")=>meanAbsoluteDeviation({valuesCents,rounding});

test("G1 iguais, um só, zero: MAD 0",()=>{assert.equal(m([200n,200n,200n]).madCents,0n);
 assert.equal(m([-7n]).madCents,0n);assert.equal(m([0n,0n]).madNumerator,0n);
 assert.equal(m([0n,0n]).madDenominator,1n);});
test("G2 clássico [2,4,4,4,5,5,7,9] média 5, MAD 3/2",()=>{const v=m([2n,4n,4n,4n,5n,5n,7n,9n]);
 assert.equal(v.meanNumerator,5n);assert.equal(v.meanDenominator,1n);
 assert.equal(v.madNumerator,3n);assert.equal(v.madDenominator,2n);
 assert.equal(v.sumScaledAbsoluteDeviations,96n); // Σ|8xi−40|
 assert.equal(v.minCents,2n);assert.equal(v.maxCents,9n);assert.equal(v.count,8);});
test("G3 dois valores: MAD = |a−b|/2, sinal e duplicados",()=>{assert.equal(m([100n,300n]).madCents,100n);
 assert.equal(m([-300n,100n]).madCents,200n);
 assert.notEqual(m([100n,300n,300n]).madNumerator,m([100n,300n]).madNumerator);});
test("G4 arredondamentos e empates half",()=>{ // [0,5]: MAD=2.5
 assert.equal(m([0n,5n],"truncate").madCents,2n);assert.equal(m([0n,5n],"floor").madCents,2n);
 assert.equal(m([0n,5n],"ceil").madCents,3n);assert.equal(m([0n,5n],"half-up").madCents,3n);
 assert.equal(m([0n,5n],"half-even").madCents,2n);
 assert.equal(m([0n,7n],"half-even").madCents,4n); // 3.5 -> par 4
 assert.equal(m([0n,1n,2n],"half-up").madCents,1n); // 2/3
 assert.equal(m([0n,1n,2n],"truncate").madCents,0n);});
test("G5 permutação, sem mutação, translação e escala",()=>{const xs=[100n,-200n,300n];const v=m(xs);
 assert.deepEqual(xs,[100n,-200n,300n]);assert.equal(m([...xs].reverse()).madNumerator,v.madNumerator);
 assert.equal(m(xs.map(x=>x+999n)).madNumerator,v.madNumerator); // translação não muda
 assert.equal(m([0n,50n]).madCents,25n);assert.equal(m([0n,-50n]).madCents,25n);}); // escala |k|
test("G6 média fracionária exata [1,2]: MAD 1/2",()=>{const v=m([1n,2n]);
 assert.equal(v.meanNumerator,3n);assert.equal(v.meanDenominator,2n);
 assert.equal(v.madNumerator,1n);assert.equal(v.madDenominator,2n);});
test("G7 malformado lança",()=>{assert.throws(()=>meanAbsoluteDeviation({valuesCents:[1n]} as never),TypeError);
 assert.throws(()=>meanAbsoluteDeviation({valuesCents:[1n],rounding:"ceil",extra:1} as never),TypeError);
 assert.throws(()=>m([]),TypeError);assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n]),RangeError);assert.throws(()=>m([-(2n**256n)]),RangeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 grande além de 2^53 exato",()=>{const big=2n**60n+12345n;
 assert.equal(m([big,big+2n]).madCents,1n);assert.equal(m([-big,big]).madCents,big);});
test("G9 varredura: 0<=MAD<=amplitude e fração confere com definição",()=>{
 for(let s=1;s<=50;s++){const xs=Array.from({length:13},(_,i)=>BigInt(((s*(i+3))%29)-14));const v=m(xs,"floor");
  assert.ok(v.madNumerator>=0n);
  assert.ok(v.madNumerator<=(v.maxCents-v.minCents)*v.madDenominator);
  // MAD = Σ|n·xi−soma|/n² (forma reduzida)
  assert.equal(v.madNumerator*169n,v.sumScaledAbsoluteDeviations*v.madDenominator);
  assert.ok(v.madCents*v.madDenominator<=v.madNumerator);}});
