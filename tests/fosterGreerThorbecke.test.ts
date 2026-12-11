// Spec 065 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { fosterGreerThorbecke } from "../src/domain/fosterGreerThorbecke.js";
type R = Parameters<typeof fosterGreerThorbecke>[0]["rounding"];
type A = Parameters<typeof fosterGreerThorbecke>[0]["alpha"];
const f=(v:bigint[],alpha:A=1,z=100n,scaleDigits=4,rounding:R="half-even")=>
  fosterGreerThorbecke({valuesCents:v,povertyLineCents:z,alpha,scaleDigits,rounding});

test("G1 ninguém abaixo (xi=z não conta): FGT=0 nos 3 alphas",()=>{
 for (const a of [0,1,2] as A[]){
  const v=f([100n,200n],a);
  assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
  assert.equal(v.belowCount,0); assert.equal(v.atOrAboveCount,2);}});
test("G2 clássico [0,50,100,150], z=100: alpha0=1/2, alpha1=3/8, alpha2=5/16",()=>{
 const vals=[150n,0n,100n,50n];
 assert.deepEqual([f(vals,0).numerator,f(vals,0).denominator],[1n,2n]);
 assert.deepEqual([f(vals,1).numerator,f(vals,1).denominator],[3n,8n]);
 assert.deepEqual([f(vals,2).numerator,f(vals,2).denominator],[5n,16n]);
 const v=f(vals,1);
 assert.deepEqual(v.sortedAscending,[0n,50n,100n,150n]);
 assert.equal(v.gapSumCents,150n); assert.equal(v.gapSquaredSumCents2,12500n);
 assert.equal(v.belowCount,2); assert.ok(v.isExactScaled);});
test("G3 todos em zero: FGT=1 nos 3 alphas",()=>{
 for (const a of [0,1,2] as A[])
  assert.deepEqual([f([0n,0n,0n],a).numerator,f([0n,0n,0n],a).denominator],[1n,1n]);});
test("G4 arredondamentos: empate exato e modos",()=>{
 // alpha0 [0,100] z=100 => 1/2
 assert.equal(f([0n,100n],0,100n,0,"half-even").scaled,0n);
 assert.equal(f([0n,100n],0,100n,0,"half-up").scaled,1n);
 assert.equal(f([0n,100n],0,100n,0,"floor").scaled,0n);
 assert.equal(f([0n,100n],0,100n,0,"ceil").scaled,1n);
 // alpha1 [0,50,100,150] = 3/8 = 0.375
 assert.equal(f([0n,50n,100n,150n],1,100n,2,"truncate").scaled,37n);
 assert.equal(f([0n,50n,100n,150n],1,100n,2,"ceil").scaled,38n);
 assert.ok(!f([0n,50n,100n,150n],1,100n,2).isExactScaled);});
test("G5 entrada não mutada; duplicados contam",()=>{
 const input=[50n,50n,200n]; const v=f(input,0);
 assert.deepEqual(input,[50n,50n,200n]);
 assert.deepEqual([v.numerator,v.denominator],[2n,3n]);});
test("G6 escala 18 e valores grandes",()=>{
 const big=(1n<<200n);
 const v=f([0n,big],1,big,18);
 assert.deepEqual([v.numerator,v.denominator],[1n,2n]);
 assert.ok(v.isExactScaled);
 assert.equal(v.scaled,5n*10n**17n);});
test("G7 conferência direta da fórmula racional",()=>{
 const vals=[0n,30n,70n,100n,130n,45n,90n], z=100n;
 const n=BigInt(vals.length);
 let q=0n,g=0n,g2=0n;
 for(const v of vals) if(v<z){q++; g+=z-v; g2+=(z-v)*(z-v);}
 assert.equal(f(vals,0).numerator*n, f(vals,0).denominator*q);
 assert.equal(f(vals,1).numerator*n*z, f(vals,1).denominator*g);
 assert.equal(f(vals,2).numerator*n*z*z, f(vals,2).denominator*g2);});
test("G8 malformados lançam, nada corrigido",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([-1n]),RangeError);
 assert.throws(()=>f([1n],1,0n),RangeError);
 assert.throws(()=>f([1n],3 as never),RangeError);
 assert.throws(()=>fosterGreerThorbecke({valuesCents:[1n],povertyLineCents:100n,alpha:1,scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>fosterGreerThorbecke({valuesCents:[1n],povertyLineCents:100n,alpha:1,scaleDigits:2} as never),TypeError);
 assert.throws(()=>fosterGreerThorbecke({valuesCents:[1n],povertyLineCents:100n,alpha:1,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
 assert.throws(()=>f([1n<<257n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>1n)),RangeError);});
test("G9 escala conjunta valores+linha não muda FGT; alpha2 <= alpha1 <= alpha0",()=>{
 for (const a of [0,1,2] as A[]){
  const base=f([0n,50n,100n,150n],a,100n);
  const scaledUp=f([0n,500n,1000n,1500n],a,1000n);
  assert.deepEqual([scaledUp.numerator,scaledUp.denominator],[base.numerator,base.denominator]);}
 const vals=[0n,30n,70n,100n,130n];
 const cmp=(x:ReturnType<typeof f>,y:ReturnType<typeof f>)=>x.numerator*y.denominator<=y.numerator*x.denominator;
 assert.ok(cmp(f(vals,2),f(vals,1))); assert.ok(cmp(f(vals,1),f(vals,0)));});
