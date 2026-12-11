// Spec 049 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { goodmanKruskalGamma } from "../src/domain/goodmanKruskalGamma.js";
type R = Parameters<typeof goodmanKruskalGamma>[0]["rounding"];
const m=(x:bigint[],y:bigint[],scaleDigits=4,rounding:R="half-even")=>goodmanKruskalGamma({xValuesCents:x,yValuesCents:y,scaleDigits,rounding});

test("G1 monotônica perfeita ±1, mesmo não-linear",()=>{
 const v=m([1n,2n,3n],[1n,10n,1000n]);assert.equal(v.gammaScaled,10000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.gammaNumerator,1n);
 assert.equal(v.gammaDenominator,1n);assert.equal(v.concordant,3n);
 assert.equal(v.discordant,0n);assert.equal(v.sign,1);
 const w=m([1n,2n,3n],[1000n,10n,1n]);assert.equal(w.gammaScaled,-10000n);
 assert.equal(w.discordant,3n);assert.equal(w.sign,-1);});
test("G2 zero: C=D=3, fração 0/1",()=>{const v=m([1n,2n,3n,4n],[3n,1n,4n,2n]);
 assert.equal(v.gammaScaled,0n);assert.equal(v.sign,0);
 assert.equal(v.concordant,3n);assert.equal(v.discordant,3n);
 assert.equal(v.gammaNumerator,0n);assert.equal(v.gammaDenominator,1n);
 assert.equal(v.isExactScaled,true);});
test("G3 conhecido sem empate: gamma=1/3",()=>{ // C=2,D=1
 const v=m([1n,2n,3n],[1n,3n,2n]);assert.equal(v.gammaScaled,3333n);
 assert.equal(v.isExactScaled,false);assert.equal(v.gammaNumerator,1n);
 assert.equal(v.gammaDenominator,3n);assert.equal(v.untiedPairs,3n);
 assert.equal(v.totalPairs,3n);
 assert.equal(m([1n,2n,3n],[1n,3n,2n],4,"ceil").gammaScaled,3334n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],4,"floor").gammaScaled,-3334n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],4,"truncate").gammaScaled,-3333n);});
test("G4 half exato com empates: gamma=1/2 e arredondamentos com sinal",()=>{
 const v=m([1n,1n,2n,3n],[3n,1n,2n,3n],1);assert.equal(v.gammaScaled,5n);
 assert.equal(v.isExactScaled,true);assert.equal(v.concordant,3n);
 assert.equal(v.discordant,1n);assert.equal(v.tiedXOnly,1n);
 assert.equal(v.tiedYOnly,1n);assert.equal(v.untiedPairs,4n);
 assert.equal(v.gammaNumerator,1n);assert.equal(v.gammaDenominator,2n);
 assert.equal(m([1n,1n,2n,3n],[3n,1n,2n,3n],0,"half-up").gammaScaled,1n);
 assert.equal(m([1n,1n,2n,3n],[3n,1n,2n,3n],0,"half-even").gammaScaled,0n);
 assert.equal(m([1n,1n,2n,3n],[-3n,-1n,-2n,-3n],0,"half-up").gammaScaled,-1n);});
test("G5 empate excluído: gamma=1 mesmo com empate só em x (≠ tau-b)",()=>{
 const v=m([1n,1n,2n],[1n,2n,3n]);assert.equal(v.gammaScaled,10000n);
 assert.equal(v.concordant,2n);assert.equal(v.tiedXOnly,1n);
 assert.equal(v.untiedPairs,2n);assert.equal(v.totalPairs,3n);});
test("G6 invariância monotônica/permutação, sem mutação",()=>{
 const x=[100n,-200n,300n,50n],y=[3n,1n,9n,4n];const v=m(x,y);
 assert.deepEqual(x,[100n,-200n,300n,50n]);
 assert.equal(m(x.map(a=>a*a*a),y.map(a=>a+999n)).gammaScaled,v.gammaScaled);
 assert.equal(m(x.map(a=>-a),y).gammaScaled,-v.gammaScaled);
 const idx=[2,0,3,1];assert.equal(m(idx.map(i=>x[i]),idx.map(i=>y[i])).gammaScaled,v.gammaScaled);});
test("G7 todo par empatado indefinido e malformado lança",()=>{
 assert.throws(()=>m([5n,5n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[5n,5n]),RangeError);
 assert.throws(()=>goodmanKruskalGamma({xValuesCents:[1n,2n],yValuesCents:[1n,2n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],[1n]),TypeError);assert.throws(()=>m([1n,2n],[1n,2n,3n]),RangeError);
 assert.throws(()=>m([1n,2 as never],[1n,2n]),TypeError);assert.throws(()=>m([2n**256n,1n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[1n,2n],19),RangeError);assert.throws(()=>m([1n,2n],[1n,2n],1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),Array(1001).fill(2n)),RangeError);});
test("G8 grande além de 2^53 e varredura |gamma|≤1 piso exato",()=>{
 const big=2n**60n+12345n;
 assert.equal(m([big,big+1n,big+2n],[7n,8n,9n]).gammaScaled,10000n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)-14));
  const y=Array.from({length:11},(_,i)=>BigInt(((s*(i+5)+i*i)%23)-11));
  const v=m(x,y,6,"truncate");const k=v.gammaScaled<0n?-v.gammaScaled:v.gammaScaled;
  assert.ok(k<=1000000n);
  assert.equal(v.concordant+v.discordant+v.tiedXOnly+v.tiedYOnly+v.tiedBoth,v.totalPairs);
  assert.equal(v.gammaNumerator*v.untiedPairs,(v.concordant-v.discordant)*v.gammaDenominator);
  const num=(v.concordant>v.discordant?v.concordant-v.discordant:v.discordant-v.concordant)*10n**6n;
  assert.ok(k*v.untiedPairs<=num);if(!v.isExactScaled)assert.ok((k+1n)*v.untiedPairs>num);}});
test("G9 escala 18 e auditáveis, empate em ambos",()=>{
 const v=m([3n,1n,2n,2n],[30n,10n,20n,20n],18);
 assert.equal(v.gammaScaled,10n**18n);assert.equal(v.count,4);
 assert.equal(v.tiedBoth,1n);assert.equal(v.totalPairs,6n);
 assert.equal(v.untiedPairs,5n);assert.equal(v.scaleDigits,18);});
