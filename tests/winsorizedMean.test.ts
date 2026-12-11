// Spec 041 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { winsorizedMean } from "../src/domain/winsorizedMean.js";
type R = Parameters<typeof winsorizedMean>[0]["rounding"];
const m=(valuesCents:bigint[],winsorizeEachSideCount=0,rounding:R="half-even")=>winsorizedMean({valuesCents,winsorizeEachSideCount,rounding});

test("G1 sem winsorização = média exata reduzida",()=>{const v=m([100n,200n,300n]);assert.equal(v.meanCents,200n);assert.equal(v.exactNumerator,200n);assert.equal(v.exactDenominator,1n);assert.deepEqual(v.winsorizedValuesCents,[100n,200n,300n]);});
test("G2 outliers substituídos pelos limites, auditável, n preservado",()=>{const v=m([1n,100n,200n,300n,99999n],1);assert.deepEqual(v.winsorizedValuesCents,[100n,100n,200n,300n,300n]);assert.equal(v.lowBoundCents,100n);assert.equal(v.highBoundCents,300n);assert.equal(v.count,5);assert.equal(v.meanCents,200n);});
test("G3 fração exata e arredondamentos",()=>{const v=m([0n,1n,2n,100n],1);assert.deepEqual(v.winsorizedValuesCents,[1n,1n,2n,2n]);assert.equal(v.exactNumerator,3n);assert.equal(v.exactDenominator,2n);
 assert.equal(m([0n,1n,2n,100n],1,"truncate").meanCents,1n);assert.equal(m([0n,1n,2n,100n],1,"ceil").meanCents,2n);assert.equal(m([0n,1n,2n,100n],1,"half-up").meanCents,2n);});
test("G4 negativos: truncate/floor/ceil/half",()=>{const xs=[-100n,-1n,-2n,0n]; // winsorizado [-2,-2,-1,-1] = -1.5
 assert.deepEqual(m(xs,1).winsorizedValuesCents,[-2n,-2n,-1n,-1n]);
 assert.equal(m(xs,1,"truncate").meanCents,-1n);assert.equal(m(xs,1,"floor").meanCents,-2n);assert.equal(m(xs,1,"ceil").meanCents,-1n);
 assert.equal(m(xs,1,"half-up").meanCents,-2n);assert.equal(m(xs,1,"half-even").meanCents,-2n);});
test("G5 permutação/empates determinísticos, sem mutação",()=>{const xs=[5n,5n,1n,9n,5n];const v=m(xs,1);assert.deepEqual(v.winsorizedValuesCents,[5n,5n,5n,5n,5n]);assert.deepEqual(xs,[5n,5n,1n,9n,5n]);assert.deepEqual(m([...xs].reverse(),1).winsorizedValuesCents,v.winsorizedValuesCents);});
test("G6 t máximo (2t<n) e um só valor",()=>{assert.deepEqual(m([1n,42n,100n],1).winsorizedValuesCents,[42n,42n,42n]);assert.equal(m([7n]).meanCents,7n);assert.equal(m([7n]).lowBoundCents,7n);});
test("G7 translação/escala",()=>{assert.equal(m([10n,20n,30n,40n],1).meanCents,25n);assert.equal(m([15n,25n,35n,45n],1).meanCents,30n);assert.equal(m([-20n,-40n,-60n,-80n],1).meanCents,-50n);});
test("G8 malformado lança",()=>{assert.throws(()=>winsorizedMean({valuesCents:[1n],rounding:"ceil"} as never),TypeError);
 assert.throws(()=>m([],0),TypeError);assert.throws(()=>m([1n,2n],1),RangeError);assert.throws(()=>m([1n,2n,3n],-1),RangeError);
 assert.throws(()=>m([1n,2n,3n],0.5),TypeError);assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n]),RangeError);assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G9 >2^53 exato e varredura",()=>{const big=2n**60n+12345n;assert.equal(m([big-100n,big,big+2n,big+100n],1).meanCents,big+1n);
 for(let s=1;s<=50;s++){const xs=Array.from({length:21},(_,i)=>BigInt((s*(i+3))%17)-8n);const v=m(xs,3);
  assert.equal(v.winsorizedValuesCents.length,21);assert.ok(v.lowBoundCents<=v.highBoundCents);
  assert.ok(v.winsorizedValuesCents.every(x=>x>=v.lowBoundCents&&x<=v.highBoundCents));
  assert.equal(v.exactNumerator*BigInt(v.count),v.sumWinsorizedCents*v.exactDenominator);}});
