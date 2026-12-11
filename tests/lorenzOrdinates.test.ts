// Spec 061 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { lorenzOrdinates } from "../src/domain/lorenzOrdinates.js";
type R = Parameters<typeof lorenzOrdinates>[0]["rounding"];
const m=(v:bigint[],scaleDigits=4,rounding:R="half-even")=>
  lorenzOrdinates({valuesCents:v,scaleDigits,rounding});

test("G1 igualdade: L(k/n)=k/n, afastamento 0",()=>{
 const v=m([10n,10n,10n,10n]);
 assert.deepEqual(v.ordinates.map(o=>[o.ordinateNumerator,o.ordinateDenominator]),
   [[1n,4n],[1n,2n],[3n,4n],[1n,1n]]);
 assert.deepEqual(v.ordinates.map(o=>o.ordinateScaled),[2500n,5000n,7500n,10000n]);
 assert.ok(v.ordinates.every(o=>o.isExactScaled));
 assert.equal(v.maxGapNumerator,0n);assert.equal(v.maxGapRank,4);
 assert.equal(v.sum,40n);});
test("G2 monopólio e único: L=0 até n-1, depois 1",()=>{
 const v=m([100n,0n,0n]);
 assert.deepEqual(v.sortedAscending,[0n,0n,100n]);
 assert.deepEqual(v.ordinates.map(o=>o.ordinateNumerator),[0n,0n,1n]);
 // maior afastamento em k=2: 2/3 - 0 = 2/3
 assert.equal(v.maxGapNumerator,2n);assert.equal(v.maxGapDenominator,3n);
 assert.equal(v.maxGapRank,2);
 const one=m([7n]);
 assert.equal(one.ordinates[0].ordinateNumerator,1n);
 assert.equal(one.maxGapNumerator,0n);assert.equal(one.maxGapRank,1);});
test("G3 clássico: [10,20,30,40] S=100",()=>{
 const v=m([40n,10n,30n,20n]);
 assert.deepEqual(v.sortedAscending,[10n,20n,30n,40n]);
 assert.deepEqual(v.ordinates.map(o=>o.cumulativeSum),[10n,30n,60n,100n]);
 assert.deepEqual(v.ordinates.map(o=>[o.ordinateNumerator,o.ordinateDenominator]),
   [[1n,10n],[3n,10n],[3n,5n],[1n,1n]]);
 assert.deepEqual(v.ordinates.map(o=>[o.populationNumerator,o.populationDenominator]),
   [[1n,4n],[1n,2n],[3n,4n],[1n,1n]]);
 // afastamentos: 1/4-1/10=3/20; 1/2-3/10=1/5; 3/4-3/5=3/20; 0
 assert.equal(v.maxGapNumerator,1n);assert.equal(v.maxGapDenominator,5n);
 assert.equal(v.maxGapRank,2);
 assert.equal(v.meanNumerator,25n);assert.equal(v.meanDenominator,1n);
 assert.equal(v.min,10n);assert.equal(v.max,40n);});
test("G4 arredondamentos: 1/3 e 2/3 escala 2; empate 1/2 escala 0",()=>{
 const v=m([1n,1n,1n],2); // L = 1/3, 2/3, 1
 assert.deepEqual(v.ordinates.map(o=>o.ordinateScaled),[33n,67n,100n]);
 assert.deepEqual(m([1n,1n,1n],2,"truncate").ordinates.map(o=>o.ordinateScaled),[33n,66n,100n]);
 assert.deepEqual(m([1n,1n,1n],2,"ceil").ordinates.map(o=>o.ordinateScaled),[34n,67n,100n]);
 const w=[0n,5n]; // L(1/2)=0, L(1)=1; usa [5,5] p/ empate 1/2
 assert.equal(m(w,0,"half-even").ordinates[0].ordinateScaled,0n);
 assert.equal(m([5n,5n],0,"half-even").ordinates[0].ordinateScaled,0n);
 assert.equal(m([5n,5n],0,"half-up").ordinates[0].ordinateScaled,1n);
 assert.equal(m([5n,5n],0,"floor").ordinates[0].ordinateScaled,0n);});
test("G5 zeros/duplicados contam; entrada não mutada",()=>{
 const input=[0n,10n,10n,0n];
 const v=m(input);
 assert.deepEqual(input,[0n,10n,10n,0n]);
 assert.deepEqual(v.sortedAscending,[0n,0n,10n,10n]);
 assert.deepEqual(v.ordinates.map(o=>[o.ordinateNumerator,o.ordinateDenominator]),
   [[0n,1n],[0n,1n],[1n,2n],[1n,1n]]);
 assert.equal(v.count,4);});
test("G6 escala 18 e valores grandes",()=>{
 const big=(1n<<200n)+12345n;
 const v=m([big,big],18);
 assert.equal(v.ordinates[0].ordinateScaled,500000000000000000n);
 assert.equal(v.ordinates[0].isExactScaled,true);
 assert.equal(v.ordinates[1].ordinateScaled,1000000000000000000n);});
test("G7 erros de domínio",()=>{
 assert.throws(()=>m([0n,0n]),RangeError);
 assert.throws(()=>m([5n,-1n]),RangeError);
 assert.throws(()=>m([]),TypeError);
 assert.throws(()=>m([1n<<256n]),RangeError);});
test("G8 erros de forma",()=>{
 assert.throws(()=>lorenzOrdinates({valuesCents:[1n],scaleDigits:19,rounding:"ceil"}),RangeError);
 assert.throws(()=>lorenzOrdinates({valuesCents:[1n],scaleDigits:-1,rounding:"ceil"}),RangeError);
 // @ts-expect-error chave extra
 assert.throws(()=>lorenzOrdinates({valuesCents:[1n],scaleDigits:2,rounding:"ceil",x:1}),TypeError);
 // @ts-expect-error sem rounding
 assert.throws(()=>lorenzOrdinates({valuesCents:[1n],scaleDigits:2}),TypeError);
 // @ts-expect-error não-bigint
 assert.throws(()=>lorenzOrdinates({valuesCents:[1],scaleDigits:2,rounding:"ceil"}),TypeError);
 // @ts-expect-error rounding inválido
 assert.throws(()=>lorenzOrdinates({valuesCents:[1n],scaleDigits:2,rounding:"bankers"}),TypeError);});
test("G9 varredura vs definição e 0<=L<=k/n, L(1)=1, afastamento máximo",()=>{
 let seed=987654321n;
 const rnd=()=>{seed=(seed*6364136223846793005n+1442695040888963407n)%(1n<<64n);return seed;};
 for(let t=0;t<200;t++){
  const n=1+Number(rnd()%12n);
  const vals:bigint[]=Array.from({length:n},()=>rnd()%1000n);
  if(vals.reduce((a,x)=>a+x,0n)===0n) vals.splice(0,1,1n);
  const v=m(vals,6);
  const asc=[...vals].sort((a,b)=>a<b?-1:a>b?1:0);
  const S=asc.reduce((a,x)=>a+x,0n);
  let cum=0n, bestNum=0n, bestRank=n;
  for(let i=0;i<n;i++){
   cum+=asc[i]; const k=i+1; const o=v.ordinates[i];
   assert.equal(o.cumulativeSum,cum);
   assert.equal(o.ordinateNumerator*S,o.ordinateDenominator*cum);
   // L <= k/n
   assert.ok(o.ordinateNumerator*BigInt(n)<=BigInt(k)*o.ordinateDenominator);
   const gapNum=BigInt(k)*S-BigInt(n)*cum;
   if(gapNum>bestNum){bestNum=gapNum;bestRank=k;}
  }
  const last=v.ordinates[n-1];
  assert.equal(last.ordinateNumerator,1n);assert.equal(last.ordinateDenominator,1n);
  assert.equal(v.maxGapNumerator*(BigInt(n)*S),v.maxGapDenominator*bestNum);
  assert.equal(v.maxGapRank,bestNum===0n?n:bestRank);
 }});
