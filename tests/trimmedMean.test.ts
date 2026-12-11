// Spec 040 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { trimmedMean } from "../src/domain/trimmedMean.js";
type R = Parameters<typeof trimmedMean>[0]["rounding"];
const m=(valuesCents:bigint[],trimEachSideCount=0,rounding:R="half-even")=>trimmedMean({valuesCents,trimEachSideCount,rounding});

test("G1 sem apara = média exata reduzida",()=>{const v=m([100n,200n,300n]);assert.equal(v.meanCents,200n);assert.equal(v.exactNumerator,200n);assert.equal(v.exactDenominator,1n);assert.equal(v.keptCount,3);});
test("G2 apara outliers dos dois lados, auditável",()=>{const v=m([1n,100n,200n,300n,99999n],1);assert.deepEqual(v.keptValuesCents,[100n,200n,300n]);assert.deepEqual(v.trimmedLowCents,[1n]);assert.deepEqual(v.trimmedHighCents,[99999n]);assert.equal(v.meanCents,200n);});
test("G3 fração exata 5/3 e arredondamentos",()=>{assert.equal(m([1n,2n,2n]).exactNumerator,5n);assert.equal(m([1n,2n,2n]).exactDenominator,3n);
 assert.equal(m([1n,2n,2n],0,"truncate").meanCents,1n);assert.equal(m([1n,2n,2n],0,"ceil").meanCents,2n);assert.equal(m([1n,2n,2n],0,"half-up").meanCents,2n);});
test("G4 negativos: truncate/floor/ceil/half",()=>{const xs=[-1n,-2n]; // -1.5
 assert.equal(m(xs,0,"truncate").meanCents,-1n);assert.equal(m(xs,0,"floor").meanCents,-2n);assert.equal(m(xs,0,"ceil").meanCents,-1n);
 assert.equal(m(xs,0,"half-up").meanCents,-2n);assert.equal(m(xs,0,"half-even").meanCents,-2n);assert.equal(m([-2n,-3n],0,"half-even").meanCents,-2n);});
test("G5 permutação/empates na fronteira determinísticos, sem mutação",()=>{const xs=[5n,5n,1n,9n,5n];const v=m(xs,1);assert.deepEqual(v.keptValuesCents,[5n,5n,5n]);assert.deepEqual(xs,[5n,5n,1n,9n,5n]);assert.deepEqual(m([...xs].reverse(),1).keptValuesCents,v.keptValuesCents);});
test("G6 apara máxima deixa 1; um só valor",()=>{assert.equal(m([1n,42n,100n],1).meanCents,42n);assert.equal(m([7n]).meanCents,7n);});
test("G7 translação/escala",()=>{assert.equal(m([10n,20n,30n,40n],1).meanCents,25n);assert.equal(m([15n,25n,35n,45n],1).meanCents,30n);assert.equal(m([-20n,-40n,-60n,-80n],1).meanCents,-50n);});
test("G8 malformado lança",()=>{assert.throws(()=>trimmedMean({valuesCents:[1n],rounding:"ceil"} as never),TypeError);
 assert.throws(()=>m([],0),TypeError);assert.throws(()=>m([1n,2n],1),RangeError);assert.throws(()=>m([1n,2n,3n],-1),RangeError);
 assert.throws(()=>m([1n,2n,3n],0.5),TypeError);assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n]),RangeError);assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G9 >2^53 exato e varredura",()=>{const big=2n**60n+12345n;assert.equal(m([big,big+2n]).meanCents,big+1n);
 for(let s=1;s<=50;s++){const xs=Array.from({length:21},(_,i)=>BigInt((s*(i+3))%17)-8n);const v=m(xs,3);
  assert.equal(v.keptCount,15);assert.ok(v.keptValuesCents[0]>=v.trimmedLowCents.at(-1)!);assert.ok(v.keptValuesCents.at(-1)!<=v.trimmedHighCents[0]);
  assert.equal(v.exactNumerator*BigInt(v.keptCount),v.sumKeptCents*v.exactDenominator);}});
