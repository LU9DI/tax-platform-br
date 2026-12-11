// Spec 064 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { meanDeviation } from "../src/domain/meanDeviation.js";
type R = Parameters<typeof meanDeviation>[0]["rounding"];
const m=(v:bigint[],scaleDigits=4,rounding:R="half-even")=>
  meanDeviation({valuesCents:v,scaleDigits,rounding});

test("G1 igualdade e n=1: D=0",()=>{
 assert.deepEqual([m([10n,10n,10n]).numerator,m([10n,10n,10n]).denominator],[0n,1n]);
 const one=m([42n]); assert.equal(one.numerator,0n); assert.equal(one.scaledAbsoluteSum,0n);
 assert.equal(one.range,0n);});
test("G2 clássico [10,20,30,40]: média 25, desvios 15,5,5,15, D=10",()=>{
 const v=m([40n,10n,30n,20n]);
 assert.deepEqual(v.sortedAscending,[10n,20n,30n,40n]);
 assert.deepEqual([v.numerator,v.denominator],[10n,1n]);
 assert.equal(v.scaledAbsoluteSum,160n); // 10*16
 assert.equal(v.meanNumerator,25n); assert.equal(v.range,30n);
 assert.ok(v.isExactScaled);});
test("G3 dois valores e sinais: D=|a-b|/2",()=>{
 assert.equal(m([0n,100n]).numerator,50n);
 const v=m([-50n,50n]); assert.equal(v.numerator,50n); assert.equal(v.sum,0n);
 // [-10,0,10] média 0, D=20/3
 assert.deepEqual([m([-10n,0n,10n]).numerator,m([-10n,0n,10n]).denominator],[20n,3n]);});
test("G4 arredondamentos: empate exato e modos",()=>{
 // [0,0,0,1] média 1/4, desvios 1/4*3+3/4=3/2, D=3/8
 assert.deepEqual([m([0n,0n,0n,1n]).numerator,m([0n,0n,0n,1n]).denominator],[3n,8n]);
 assert.equal(m([0n,0n,0n,1n],0,"half-even").scaled,0n);
 assert.equal(m([0n,0n,0n,1n],0,"half-up").scaled,0n); // 0.375 < 0.5
 assert.equal(m([0n,0n,0n,1n],0,"ceil").scaled,1n);
 assert.equal(m([0n,0n,0n,1n],0,"floor").scaled,0n);
 // empate: [0,1] D=1/2
 assert.equal(m([0n,1n],0,"half-even").scaled,0n);
 assert.equal(m([0n,1n],0,"half-up").scaled,1n);
 assert.equal(m([-10n,0n,10n],2,"truncate").scaled,666n);
 assert.equal(m([-10n,0n,10n],2,"ceil").scaled,667n);
 assert.ok(!m([-10n,0n,10n],2).isExactScaled);});
test("G5 entrada não mutada; duplicados contam",()=>{
 const input=[30n,10n,10n]; const v=m(input);
 assert.deepEqual(input,[30n,10n,10n]);
 // média 50/3, S=|90-50|+|30-50|*2=80, D=80/9
 assert.deepEqual([v.numerator,v.denominator],[80n,9n]);});
test("G6 escala 18 e valores grandes",()=>{
 const big=(1n<<200n);
 const v=m([0n,big],18);
 assert.deepEqual([v.numerator,v.denominator],[big/2n,1n]);
 assert.ok(v.isExactScaled);
 assert.equal(v.scaled,(big/2n)*10n**18n);});
test("G7 conferência direta Σ|xi−média| racional",()=>{
 const vals=[3n,-1n,4n,1n,5n,-9n,2n,6n,0n,5n];
 const n=BigInt(vals.length), sum=vals.reduce((a,b)=>a+b,0n);
 // Σ|xi-sum/n| = S/n ; D = S/n²
 let s=0n; for(const v of vals){ const d=n*v-sum; s+=d<0n?-d:d; }
 const v=m(vals);
 assert.equal(v.scaledAbsoluteSum,s);
 assert.equal(v.numerator*n*n, v.denominator*s);});
test("G8 malformados lançam, nada corrigido",()=>{
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>meanDeviation({valuesCents:[1n],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>meanDeviation({valuesCents:[1n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>meanDeviation({valuesCents:[1n],scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
 assert.throws(()=>m([1n<<257n]),RangeError);
 assert.throws(()=>m([-(1n<<257n)]),RangeError);
 assert.throws(()=>m(Array.from({length:1001},()=>1n)),RangeError);});
test("G9 translação não muda D; escala multiplica D",()=>{
 assert.equal(m([110n,120n,130n,140n]).numerator, m([10n,20n,30n,40n]).numerator);
 assert.equal(m([20n,40n,60n,80n]).numerator,20n);
 assert.equal(m([-10n,-20n,-30n,-40n]).numerator,10n);});
