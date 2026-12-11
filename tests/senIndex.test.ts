// Spec 066 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { senIndex } from "../src/domain/senIndex.js";
type R = Parameters<typeof senIndex>[0]["rounding"];
const f=(v:bigint[],z=100n,scaleDigits=4,rounding:R="half-even")=>
  senIndex({valuesCents:v,povertyLineCents:z,scaleDigits,rounding});

test("G1 ninguém abaixo (xi=z não conta): Sen=0, I/Gp null",()=>{
 const v=f([100n,200n]);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.equal(v.belowCount,0); assert.equal(v.atOrAboveCount,2);
 assert.equal(v.incomeGapNumerator,null); assert.equal(v.poorGiniNumerator,null);
 assert.deepEqual([v.headcountNumerator,v.headcountDenominator],[0n,1n]);});
test("G2 clássico [0,50,100,150], z=100: Sen=7/16, H=1/2, I=3/4, Gp=1/2",()=>{
 const v=f([150n,0n,100n,50n]);
 assert.deepEqual([v.numerator,v.denominator],[7n,16n]);
 assert.deepEqual([v.headcountNumerator,v.headcountDenominator],[1n,2n]);
 assert.deepEqual([v.incomeGapNumerator,v.incomeGapDenominator],[3n,4n]);
 assert.deepEqual([v.poorGiniNumerator,v.poorGiniDenominator],[1n,2n]);
 assert.deepEqual(v.sortedAscending,[0n,50n,100n,150n]);
 assert.equal(v.poorSumCents,50n); assert.equal(v.poorRankWeightedSumCents,100n);
 assert.equal(v.gapSumCents,150n); assert.ok(v.isExactScaled);});
test("G3 todos em zero: Sen=1, Gp null (S=0) sem quebrar a forma fechada",()=>{
 const v=f([0n,0n,0n]);
 assert.deepEqual([v.numerator,v.denominator],[1n,1n]);
 assert.deepEqual([v.incomeGapNumerator,v.incomeGapDenominator],[1n,1n]);
 assert.equal(v.poorGiniNumerator,null);});
test("G4 abaixo iguais ou único: Gp=0, Sen=H*I",()=>{
 assert.deepEqual([f([50n,100n]).numerator,f([50n,100n]).denominator],[1n,4n]);
 const v=f([50n,50n,100n]);
 assert.deepEqual([v.numerator,v.denominator],[1n,3n]);
 assert.deepEqual([v.poorGiniNumerator,v.poorGiniDenominator],[0n,1n]);});
test("G5 arredondamentos: empate exato e modos",()=>{
 // [50,100] z=100 => 1/4
 assert.equal(f([50n,100n],100n,1,"half-even").scaled,2n);
 assert.equal(f([50n,100n],100n,1,"half-up").scaled,3n);
 assert.equal(f([50n,100n],100n,1,"floor").scaled,2n);
 assert.equal(f([50n,100n],100n,1,"ceil").scaled,3n);
 // [0,50,100,150] = 7/16 = 0.4375
 assert.equal(f([0n,50n,100n,150n],100n,2,"truncate").scaled,43n);
 assert.equal(f([0n,50n,100n,150n],100n,2,"ceil").scaled,44n);
 assert.ok(!f([0n,50n,100n,150n],100n,2).isExactScaled);});
test("G6 entrada não mutada; duplicados contam; escala 18 e valores grandes",()=>{
 const input=[50n,50n,200n]; const v=f(input);
 assert.deepEqual(input,[50n,50n,200n]);
 assert.equal(v.belowCount,2);
 const big=(1n<<200n);
 const w=f([0n,big],big,18);
 assert.deepEqual([w.numerator,w.denominator],[1n,2n]);
 assert.ok(w.isExactScaled); assert.equal(w.scaled,5n*10n**17n);});
test("G7 conferência direta H*[I+(1-I)*Gp] por multiplicação cruzada",()=>{
 const vals=[0n,30n,70n,100n,130n,45n,90n], z=100n;
 const v=f(vals,z);
 const poor=vals.filter(x=>x<z).sort((a,b)=>a<b?-1:1);
 const q=BigInt(poor.length), n=BigInt(vals.length);
 const S=poor.reduce((a,b)=>a+b,0n);
 const W=poor.reduce((a,b,i)=>a+BigInt(i+1)*b,0n);
 // Sen = q/n * [ (qz-S)/(qz) + (S/(qz)) * (2W-(q+1)S)/(qS) ]
 // denominador comum n*q^2*z; numerador:
 const rawNum=q*(q*(q*z-S) + (2n*W-(q+1n)*S));
 const rawDen=n*q*q*z;
 assert.equal(v.numerator*rawDen, v.denominator*rawNum);});
test("G8 malformados lançam, nada corrigido",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([-1n]),RangeError);
 assert.throws(()=>f([1n],0n),RangeError);
 assert.throws(()=>senIndex({valuesCents:[1n],povertyLineCents:100n,scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>senIndex({valuesCents:[1n],povertyLineCents:100n,scaleDigits:2} as never),TypeError);
 assert.throws(()=>senIndex({valuesCents:[1n],povertyLineCents:100n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
 assert.throws(()=>f([1n<<257n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>1n)),RangeError);});
test("G9 escala conjunta valores+linha não muda Sen; 0<=Sen<=H",()=>{
 const base=f([0n,50n,100n,150n],100n);
 const scaledUp=f([0n,500n,1000n,1500n],1000n);
 assert.deepEqual([scaledUp.numerator,scaledUp.denominator],[base.numerator,base.denominator]);
 const v=f([0n,30n,70n,100n,130n]);
 assert.ok(v.numerator>=0n);
 assert.ok(v.numerator*v.headcountDenominator<=v.headcountNumerator*v.denominator);});
