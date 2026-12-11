// Spec 062 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { rankGroupShares } from "../src/domain/rankGroupShares.js";
type R = Parameters<typeof rankGroupShares>[0]["rounding"];
const m=(v:bigint[],g:number[],scaleDigits=4,rounding:R="half-even")=>
  rankGroupShares({valuesCents:v,groupSizes:g,scaleDigits,rounding});

test("G1 igualdade, dois grupos: participações = população, razão 1",()=>{
 const v=m([10n,10n,10n,10n],[2,2]);
 assert.deepEqual(v.groups.map(x=>[x.shareNumerator,x.shareDenominator]),[[1n,2n],[1n,2n]]);
 assert.deepEqual(v.groups.map(x=>x.shareScaled),[5000n,5000n]);
 assert.deepEqual(v.groups.map(x=>[x.meanRatioNumerator,x.meanRatioDenominator]),[[1n,1n],[1n,1n]]);
 assert.deepEqual(v.groups.map(x=>[x.cumulativeShareNumerator,x.cumulativeShareDenominator]),[[1n,2n],[1n,1n]]);
 assert.equal(v.sum,40n);});
test("G2 clássico [10,20,30,40] grupos [1,1,2] S=100",()=>{
 const v=m([40n,10n,30n,20n],[1,1,2]);
 assert.deepEqual(v.sortedAscending,[10n,20n,30n,40n]);
 assert.deepEqual(v.groups.map(x=>x.groupSum),[10n,20n,70n]);
 assert.deepEqual(v.groups.map(x=>[x.shareNumerator,x.shareDenominator]),[[1n,10n],[1n,5n],[7n,10n]]);
 assert.deepEqual(v.groups.map(x=>[x.startRank,x.endRank]),[[1,1],[2,2],[3,4]]);
 assert.deepEqual(v.groups.map(x=>[x.groupMin,x.groupMax]),[[10n,10n],[20n,20n],[30n,40n]]);
 // médias 10,20,35; média geral 25; razões 2/5,4/5,7/5
 assert.deepEqual(v.groups.map(x=>[x.meanRatioNumerator,x.meanRatioDenominator]),[[2n,5n],[4n,5n],[7n,5n]]);
 assert.equal(v.meanNumerator,25n);assert.equal(v.min,10n);assert.equal(v.max,40n);});
test("G3 grupo único e um por posto (fronteiras = Lorenz)",()=>{
 const one=m([7n,3n],[2]);
 assert.equal(one.groups[0].shareNumerator,1n);
 assert.equal(one.groups[0].meanRatioNumerator,1n);
 const each=m([10n,30n],[1,1]);
 assert.deepEqual(each.groups.map(x=>[x.cumulativeShareNumerator,x.cumulativeShareDenominator]),[[1n,4n],[1n,1n]]);
 assert.deepEqual(each.groups.map(x=>[x.cumulativePopulationNumerator,x.cumulativePopulationDenominator]),[[1n,2n],[1n,1n]]);});
test("G4 arredondamentos: terços escala 2; empate 1/2 escala 0",()=>{
 const v=m([1n,1n,1n],[1,2],2); // participações 1/3, 2/3
 assert.deepEqual(v.groups.map(x=>x.shareScaled),[33n,67n]);
 assert.deepEqual(m([1n,1n,1n],[1,2],2,"truncate").groups.map(x=>x.shareScaled),[33n,66n]);
 assert.deepEqual(m([1n,1n,1n],[1,2],2,"ceil").groups.map(x=>x.shareScaled),[34n,67n]);
 assert.equal(m([5n,5n],[1,1],0,"half-even").groups[0].shareScaled,0n);
 assert.equal(m([5n,5n],[1,1],0,"half-up").groups[0].shareScaled,1n);
 assert.equal(m([5n,5n],[1,1],0,"floor").groups[0].shareScaled,0n);
 assert.ok(!v.groups[0].isExactScaled);});
test("G5 zeros/duplicados; entrada não mutada; grupo só de zeros",()=>{
 const input=[0n,10n,10n,0n];
 const v=m(input,[2,2]);
 assert.deepEqual(input,[0n,10n,10n,0n]);
 assert.deepEqual(v.groups.map(x=>[x.shareNumerator,x.shareDenominator]),[[0n,1n],[1n,1n]]);
 assert.equal(v.groups[0].meanRatioNumerator,0n);
 assert.equal(v.count,4);});
test("G6 escala 18 e valores grandes",()=>{
 const big=(1n<<200n)+12345n;
 const v=m([big,big],[1,1],18);
 assert.deepEqual(v.groups.map(x=>x.shareScaled),[500000000000000000n,500000000000000000n]);
 assert.ok(v.groups.every(x=>x.isExactScaled));});
test("G7 varredura: participações somam 1, acumulada final 1, razão ponderada 1",()=>{
 const v=m([3n,1n,4n,1n,5n,9n,2n,6n],[3,2,3]);
 // soma das participações exatas via denominador comum = S
 let num=0n; for(const x of v.groups) num+=x.groupSum;
 assert.equal(num,v.sum);
 const last=v.groups[v.groups.length-1];
 assert.deepEqual([last.cumulativeShareNumerator,last.cumulativeShareDenominator],[1n,1n]);
 assert.deepEqual([last.cumulativePopulationNumerator,last.cumulativePopulationDenominator],[1n,1n]);
 // Σ tamanho*razão = n  <=> Σ groupSum*n/(size*sum)*size = Σ groupSum*n/sum = n
 for(const x of v.groups)
   assert.equal(x.meanRatioNumerator*BigInt(x.size)*v.sum,
     x.meanRatioDenominator*x.groupSum*BigInt(v.count));});
test("G8 malformados lançam, nada corrigido",()=>{
 assert.throws(()=>m([],[]),TypeError);
 assert.throws(()=>m([0n,0n],[1,1]),RangeError); // soma zero
 assert.throws(()=>m([-1n,2n],[1,1]),RangeError);
 assert.throws(()=>m([1n,2n],[1]),RangeError); // soma dos grupos != n
 assert.throws(()=>m([1n,2n],[3]),RangeError);
 assert.throws(()=>m([1n,2n],[0,2]),RangeError);
 assert.throws(()=>m([1n,2n],[1.5,0.5]),TypeError);
 assert.throws(()=>rankGroupShares({valuesCents:[1n],groupSizes:[1],scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>rankGroupShares({valuesCents:[1n],groupSizes:[1],scaleDigits:2} as never),TypeError);
 assert.throws(()=>rankGroupShares({valuesCents:[1n],groupSizes:[1],scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
 assert.throws(()=>m([1n<<257n],[1]),RangeError);});
test("G9 teto de contagem e grupo assimétrico",()=>{
 assert.throws(()=>m(Array.from({length:1001},()=>1n),[1001]),RangeError);
 const v=m([100n,0n,0n],[2,1]); // ordenado [0,0,100]
 assert.deepEqual(v.groups.map(x=>[x.shareNumerator,x.shareDenominator]),[[0n,1n],[1n,1n]]);
 assert.deepEqual(v.groups.map(x=>[x.populationNumerator,x.populationDenominator]),[[2n,3n],[1n,3n]]);
 // razão do topo: média 100 / média geral 100/3 = 3
 assert.deepEqual([v.groups[1].meanRatioNumerator,v.groups[1].meanRatioDenominator],[3n,1n]);});
