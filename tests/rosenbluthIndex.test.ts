// Spec 060 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { rosenbluthIndex } from "../src/domain/rosenbluthIndex.js";
type R = Parameters<typeof rosenbluthIndex>[0]["rounding"];
const m=(v:bigint[],scaleDigits=4,rounding:R="half-even")=>
  rosenbluthIndex({valuesCents:v,scaleDigits,rounding});

test("G1 igualdade: R=1/n",()=>{
 const v=m([10n,10n,10n,10n]);
 assert.equal(v.indexNumerator,1n);assert.equal(v.indexDenominator,4n);
 assert.equal(v.indexScaled,2500n);assert.equal(v.isExactScaled,true);
 assert.equal(v.sum,40n);assert.equal(v.weightedRankSum,100n);
 assert.equal(v.reciprocalNumerator,4n);assert.equal(v.reciprocalDenominator,1n);});
test("G2 monopólio e único: R=1",()=>{
 const v=m([100n,0n,0n]);
 assert.equal(v.indexNumerator,1n);assert.equal(v.indexDenominator,1n);
 assert.equal(v.weightedRankSum,100n);
 const one=m([7n]);assert.equal(one.indexNumerator,1n);assert.equal(one.count,1);});
test("G3 clássico: [50,30,20] -> 5/12",()=>{
 const v=m([20n,50n,30n]);
 assert.deepEqual(v.sortedDescending,[50n,30n,20n]);
 assert.equal(v.weightedRankSum,170n);
 assert.equal(v.indexNumerator,5n);assert.equal(v.indexDenominator,12n);
 assert.equal(v.indexScaled,4167n);assert.equal(v.isExactScaled,false);
 assert.equal(v.reciprocalNumerator,12n);assert.equal(v.reciprocalDenominator,5n);
 assert.equal(v.meanNumerator,100n);assert.equal(v.meanDenominator,3n);
 assert.equal(v.min,20n);assert.equal(v.max,50n);});
test("G4 arredondamentos: empate 1/2 escala 0; 2/3 escala 2",()=>{
 const v=[5n,5n]; // R=1/2
 assert.equal(m(v,0,"half-even").indexScaled,0n);
 assert.equal(m(v,0,"half-up").indexScaled,1n);
 assert.equal(m(v,0,"truncate").indexScaled,0n);
 assert.equal(m(v,0,"floor").indexScaled,0n);
 assert.equal(m(v,0,"ceil").indexScaled,1n);
 const w=[3n,1n]; // S=4,W=5,R=2/3
 assert.equal(m(w,2,"half-even").indexScaled,67n);
 assert.equal(m(w,2,"truncate").indexScaled,66n);
 assert.equal(m(w,2,"ceil").indexScaled,67n);});
test("G5 zeros/duplicados contam; entrada não mutada",()=>{
 const input=[0n,10n,10n,0n];
 const v=m(input);
 assert.deepEqual(input,[0n,10n,10n,0n]);
 assert.deepEqual(v.sortedDescending,[10n,10n,0n,0n]);
 // S=20,W=10+20=30,R=20/40=1/2
 assert.equal(v.indexNumerator,1n);assert.equal(v.indexDenominator,2n);
 assert.equal(v.count,4);});
test("G6 escala 18 e valores grandes",()=>{
 const big=(1n<<200n)+12345n;
 const v=m([big,big],18);
 assert.equal(v.indexNumerator,1n);assert.equal(v.indexDenominator,2n);
 assert.equal(v.indexScaled,500000000000000000n);assert.equal(v.isExactScaled,true);});
test("G7 erros de domínio",()=>{
 assert.throws(()=>m([0n,0n]),RangeError);
 assert.throws(()=>m([5n,-1n]),RangeError);
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>m([1n<<256n]),RangeError);});
test("G8 erros de forma",()=>{
 assert.throws(()=>rosenbluthIndex({valuesCents:[1n],scaleDigits:19,rounding:"ceil"}),RangeError);
 assert.throws(()=>rosenbluthIndex({valuesCents:[1n],scaleDigits:-1,rounding:"ceil"}),RangeError);
 // @ts-expect-error chave extra
 assert.throws(()=>rosenbluthIndex({valuesCents:[1n],scaleDigits:2,rounding:"ceil",x:1}),TypeError);
 // @ts-expect-error sem rounding
 assert.throws(()=>rosenbluthIndex({valuesCents:[1n],scaleDigits:2}),TypeError);
 // @ts-expect-error não-bigint
 assert.throws(()=>rosenbluthIndex({valuesCents:[1],scaleDigits:2,rounding:"ceil"}),TypeError);
 // @ts-expect-error rounding inválido
 assert.throws(()=>rosenbluthIndex({valuesCents:[1n],scaleDigits:2,rounding:"bankers"}),TypeError);});
test("G9 varredura vs força bruta e limites 1/n<=R<=1",()=>{
 let seed=123456789n;
 const rnd=()=>{seed=(seed*6364136223846793005n+1442695040888963407n)%(1n<<64n);return seed;};
 for(let t=0;t<200;t++){
  const n=1+Number(rnd()%12n);
  const vals:bigint[]=Array.from({length:n},()=>rnd()%1000n);
  if(vals.reduce((a,x)=>a+x,0n)===0n) vals.splice(0,1,1n);
  const v=m(vals,6);
  const desc=[...vals].sort((a,b)=>a>b?-1:a<b?1:0);
  const S=desc.reduce((a,x)=>a+x,0n);
  const W=desc.reduce((a,x,i)=>a+BigInt(i+1)*x,0n);
  assert.equal(v.sum,S);assert.equal(v.weightedRankSum,W);
  // R = S/(2W-S) sem reduzir: cruzado
  assert.equal(v.indexNumerator*(2n*W-S),v.indexDenominator*S);
  // 1/n <= R <= 1
  assert.ok(v.indexNumerator*BigInt(n)>=v.indexDenominator);
  assert.ok(v.indexNumerator<=v.indexDenominator);
  // recíproco
  assert.equal(v.reciprocalNumerator*v.indexNumerator,v.reciprocalDenominator*v.indexDenominator);
 }});
