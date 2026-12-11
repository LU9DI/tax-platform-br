// Spec 063 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { meanPairwiseDifference } from "../src/domain/meanPairwiseDifference.js";
type R = Parameters<typeof meanPairwiseDifference>[0]["rounding"];
const m=(v:bigint[],scaleDigits=4,rounding:R="half-even")=>
  meanPairwiseDifference({valuesCents:v,scaleDigits,rounding});

test("G1 igualdade e n=1: Δ=0",()=>{
 assert.deepEqual([m([10n,10n,10n]).numerator,m([10n,10n,10n]).denominator],[0n,1n]);
 const one=m([42n]); assert.equal(one.numerator,0n); assert.equal(one.pairCount,0n);
 assert.equal(one.range,0n);});
test("G2 clássico [10,20,30,40]: pares somam 100, 6 pares, Δ=50/3",()=>{
 const v=m([40n,10n,30n,20n]);
 assert.deepEqual(v.sortedAscending,[10n,20n,30n,40n]);
 assert.equal(v.totalPairwiseDifference,100n); assert.equal(v.pairCount,6n);
 assert.deepEqual([v.numerator,v.denominator],[50n,3n]);
 assert.equal(v.scaled,166667n); // 16.6667 escala 4 half-even
 assert.equal(v.meanNumerator,25n); assert.equal(v.range,30n);});
test("G3 dois valores e sinais: Δ=|a-b|",()=>{
 assert.equal(m([0n,100n]).numerator,100n);
 const v=m([-50n,50n]); assert.equal(v.numerator,100n); assert.equal(v.sum,0n);
 assert.deepEqual([m([-10n,0n,10n]).numerator,m([-10n,0n,10n]).denominator],[40n,3n]);});
test("G4 arredondamentos: empate exato e modos",()=>{
 // [0,0,1,1]: pares não-zero 4 de 6, total 4, Δ=2/3
 assert.deepEqual([m([0n,0n,1n,1n]).numerator,m([0n,0n,1n,1n]).denominator],[2n,3n]);
 // [0,1] Δ=1 exato; empate: [0,0,0,1] total 3, 6 pares, Δ=1/2
 assert.equal(m([0n,0n,0n,1n],0,"half-even").scaled,0n);
 assert.equal(m([0n,0n,0n,1n],0,"half-up").scaled,1n);
 assert.equal(m([0n,0n,0n,1n],0,"ceil").scaled,1n);
 assert.equal(m([0n,0n,0n,1n],0,"floor").scaled,0n);
 assert.equal(m([10n,20n,30n,40n],2,"truncate").scaled,1666n);
 assert.equal(m([10n,20n,30n,40n],2,"ceil").scaled,1667n);
 assert.ok(!m([10n,20n,30n,40n],2).isExactScaled);});
test("G5 entrada não mutada; duplicados contam",()=>{
 const input=[30n,10n,10n]; const v=m(input);
 assert.deepEqual(input,[30n,10n,10n]);
 // pares: 0,20,20 total 40/3
 assert.deepEqual([v.numerator,v.denominator],[40n,3n]);});
test("G6 escala 18 e valores grandes",()=>{
 const big=(1n<<200n);
 const v=m([0n,big],18);
 assert.equal(v.numerator,big); assert.ok(v.isExactScaled);
 assert.equal(v.scaled,big*10n**18n);});
test("G7 varredura contra força bruta O(n²)",()=>{
 const vals=[3n,-1n,4n,1n,5n,-9n,2n,6n,0n,5n];
 let total=0n;
 for(let i=0;i<vals.length;i++) for(let j=i+1;j<vals.length;j++){
   const d=vals[i]-vals[j]; total+= d<0n?-d:d; }
 const v=m(vals);
 assert.equal(v.totalPairwiseDifference,total);
 assert.equal(v.numerator*v.pairCount, v.denominator*total);});
test("G8 malformados lançam, nada corrigido",()=>{
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>meanPairwiseDifference({valuesCents:[1n],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>meanPairwiseDifference({valuesCents:[1n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>meanPairwiseDifference({valuesCents:[1n],scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
 assert.throws(()=>m([1n<<257n]),RangeError);
 assert.throws(()=>m([-(1n<<257n)]),RangeError);
 assert.throws(()=>m(Array.from({length:1001},()=>1n)),RangeError);});
test("G9 translação não muda Δ; escala multiplica Δ",()=>{
 assert.equal(m([110n,120n,130n,140n]).numerator, m([10n,20n,30n,40n]).numerator);
 assert.deepEqual([m([20n,40n,60n,80n]).numerator,m([20n,40n,60n,80n]).denominator],[100n,3n]);});
