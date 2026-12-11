// Spec 067 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { senShorrocksThonIndex } from "../src/domain/senShorrocksThonIndex.js";
type R = Parameters<typeof senShorrocksThonIndex>[0]["rounding"];
const f=(v:bigint[],z=100n,scaleDigits=4,rounding:R="half-even")=>
  senShorrocksThonIndex({valuesCents:v,povertyLineCents:z,scaleDigits,rounding});

test("G1 ninguem abaixo (xi=z nao conta): SST=0, I null",()=>{
 const v=f([100n,200n]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.equal(v.belowCount,0); assert.equal(v.incomeGapNumerator,null);
 assert.equal(v.weightedGapSumCents,0n);});
test("G2 [0,50,100,150] z=100: pesos 7,5 => (700+250)/1600=19/32",()=>{
 const v=f([150n,0n,100n,50n]);
 assert.deepEqual([v.numerator,v.denominator],[19n,32n]);
 assert.equal(v.weightedGapSumCents,950n);
 assert.deepEqual([v.headcountNumerator,v.headcountDenominator],[1n,2n]);
 assert.deepEqual([v.incomeGapNumerator,v.incomeGapDenominator],[3n,4n]);
 assert.deepEqual(v.sortedAscending,[0n,50n,100n,150n]);});
test("G3 todos em zero: SST=1 (soma dos pesos impares = n^2)",()=>{
 const v=f([0n,0n,0n]);
 assert.deepEqual([v.numerator,v.denominator],[1n,1n]);});
test("G4 unico abaixo [50,100]: peso 3, (3*50)/(4*100)=3/8",()=>{
 const v=f([50n,100n]);
 assert.deepEqual([v.numerator,v.denominator],[3n,8n]);});
test("G5 arredondamentos",()=>{
 assert.equal(f([50n,100n],100n,1,"half-even").scaled,4n); // 0.375
 assert.equal(f([50n,100n],100n,2,"truncate").scaled,37n);
 assert.equal(f([50n,100n],100n,2,"ceil").scaled,38n);
 assert.ok(f([50n,100n],100n,3).isExactScaled);});
test("G6 entrada nao mutada; duplicados; valores grandes",()=>{
 const input=[50n,50n,200n]; const v=f(input);
 assert.deepEqual(input,[50n,50n,200n]); assert.equal(v.belowCount,2);
 const big=(1n<<200n); const w=f([0n,big],big,18);
 assert.deepEqual([w.numerator,w.denominator],[3n,4n]);});
test("G7 conferencia direta pela definicao",()=>{
 const vals=[0n,30n,70n,100n,130n,45n,90n], z=100n;
 const v=f(vals,z);
 const s=[...vals].sort((a,b)=>a<b?-1:1); const n=BigInt(vals.length);
 let num=0n; s.forEach((x,i)=>{ if(x<z) num+=(2n*n-2n*BigInt(i+1)+1n)*(z-x); });
 assert.equal(v.numerator*(n*n*z), v.denominator*num);});
test("G8 malformados lancam",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([-1n]),RangeError);
 assert.throws(()=>f([1n],0n),RangeError);
 assert.throws(()=>senShorrocksThonIndex({valuesCents:[1n],povertyLineCents:100n,scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>senShorrocksThonIndex({valuesCents:[1n],povertyLineCents:100n,scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>1n)),RangeError);});
test("G9 escala conjunta nao muda; 0<=SST<=1; posto pior pesa mais",()=>{
 const a=f([0n,50n,100n,150n],100n), b=f([0n,500n,1000n,1500n],1000n);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 // transferir 10 do mais pobre p/ segundo pobre (mesma soma) aumenta SST
 const c=f([0n,50n,100n,150n]), d=f([10n,40n,100n,150n]);
 assert.ok(d.numerator*c.denominator < c.numerator*d.denominator);});
