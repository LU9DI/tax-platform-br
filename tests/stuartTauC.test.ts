// Spec 051 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { stuartTauC } from "../src/domain/stuartTauC.js";
type R = Parameters<typeof stuartTauC>[0]["rounding"];
const m=(x:bigint[],y:bigint[],scaleDigits=4,rounding:R="half-even")=>stuartTauC({xValuesCents:x,yValuesCents:y,scaleDigits,rounding});

test("G1 quadrada perfeita ±1",()=>{
 const v=m([1n,2n,3n],[10n,20n,30n]);assert.equal(v.tauScaled,10000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.tauNumerator,1n);
 assert.equal(v.tauDenominator,1n);assert.equal(v.concordant,3n);
 assert.equal(v.m,3);assert.equal(v.rawDenominator,18n);assert.equal(v.sign,1);
 const w=m([1n,2n,3n],[30n,20n,10n]);assert.equal(w.tauScaled,-10000n);
 assert.equal(w.discordant,3n);assert.equal(w.sign,-1);});
test("G2 zero: C=D=3, fração 0/1",()=>{const v=m([1n,2n,3n,4n],[3n,1n,4n,2n]);
 assert.equal(v.tauScaled,0n);assert.equal(v.sign,0);
 assert.equal(v.concordant,3n);assert.equal(v.discordant,3n);
 assert.equal(v.tauNumerator,0n);assert.equal(v.tauDenominator,1n);
 assert.equal(v.isExactScaled,true);});
test("G3 conhecido 3/8 e 1/3 com arredondamentos direcionais",()=>{
 // C=3,D=1,m=3,n=4 -> 2*3*2/(16*2)=3/8
 const v=m([1n,1n,2n,3n],[3n,1n,2n,3n]);assert.equal(v.tauScaled,3750n);
 assert.equal(v.tauNumerator,3n);assert.equal(v.tauDenominator,8n);
 assert.equal(v.rawDenominator,32n);assert.equal(v.totalPairs,6n);
 assert.equal(m([1n,2n,3n],[1n,3n,2n],4,"ceil").tauScaled,3334n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],4,"floor").tauScaled,-3334n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],4,"truncate").tauScaled,-3333n);});
test("G4 half exato tau-c=1/2 e arredondamentos com sinal",()=>{
 // C=2,m=2,n=4 -> 2*2*2/16=1/2
 const v=m([1n,1n,1n,2n],[1n,2n,3n,3n],1);assert.equal(v.tauScaled,5n);
 assert.equal(v.isExactScaled,true);assert.equal(v.concordant,2n);
 assert.equal(v.distinctX,2);assert.equal(v.distinctY,3);assert.equal(v.m,2);
 assert.equal(m([1n,1n,1n,2n],[1n,2n,3n,3n],0,"half-up").tauScaled,1n);
 assert.equal(m([1n,1n,1n,2n],[1n,2n,3n,3n],0,"half-even").tauScaled,0n);
 assert.equal(m([1n,1n,1n,2n],[-1n,-2n,-3n,-3n],0,"half-up").tauScaled,-1n);});
test("G5 retangular: m=min(distintos), simétrico em x/y",()=>{
 // C=2, distintos 2x3, m=2, n=3 -> 8/9 (não 1: correção retangular)
 const v=m([1n,1n,2n],[1n,2n,3n]);assert.equal(v.tauScaled,8889n);
 assert.equal(v.tauNumerator,8n);assert.equal(v.tauDenominator,9n);
 assert.equal(m([1n,2n,3n],[1n,1n,2n]).tauScaled,8889n);});
test("G6 invariância monotônica, negação, permutação, sem mutação",()=>{
 const x=[100n,-200n,300n,50n],y=[3n,1n,9n,4n];const v=m(x,y);
 assert.deepEqual(x,[100n,-200n,300n,50n]);
 assert.equal(m(x.map(a=>a*a*a),y.map(a=>a+999n)).tauScaled,v.tauScaled);
 assert.equal(m(x.map(a=>-a),y).tauScaled,-v.tauScaled);
 assert.equal(m(y,x).tauScaled,v.tauScaled);
 const idx=[2,0,3,1];assert.equal(m(idx.map(i=>x[i]),idx.map(i=>y[i])).tauScaled,v.tauScaled);});
test("G7 constante (m<2) indefinido; malformado lança",()=>{
 assert.throws(()=>m([5n,5n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[5n,5n]),RangeError);
 assert.throws(()=>stuartTauC({xValuesCents:[1n,2n],yValuesCents:[1n,2n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],[1n]),TypeError);assert.throws(()=>m([1n,2n],[1n,2n,3n]),RangeError);
 assert.throws(()=>m([1n,2 as never],[1n,2n]),TypeError);assert.throws(()=>m([2n**256n,1n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[1n,2n],19),RangeError);assert.throws(()=>m([1n,2n],[1n,2n],1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),Array(1001).fill(2n)),RangeError);});
test("G8 grande além de 2^53 e varredura |tau-c|≤1 piso exato",()=>{
 const big=2n**60n+12345n;
 assert.equal(m([big,big+1n,big+2n],[7n,8n,9n]).tauScaled,10000n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)-14));
  const y=Array.from({length:11},(_,i)=>BigInt(((s*(i+5)+i*i)%23)-11));
  const v=m(x,y,6,"truncate");
  const k=v.tauScaled<0n?-v.tauScaled:v.tauScaled;
  assert.ok(k<=1000000n);
  assert.equal(v.concordant+v.discordant+v.tiedXOnly+v.tiedYOnly+v.tiedBoth,v.totalPairs);
  assert.equal(v.m,Math.min(v.distinctX,v.distinctY));
  assert.equal(v.rawDenominator,121n*BigInt(v.m-1));
  assert.equal(v.tauNumerator*v.rawDenominator,2n*BigInt(v.m)*(v.concordant-v.discordant)*v.tauDenominator);
  const num=(v.tauNumerator<0n?-v.tauNumerator:v.tauNumerator)*10n**6n;
  assert.ok(k*v.tauDenominator<=num);if(!v.isExactScaled)assert.ok((k+1n)*v.tauDenominator>num);}});
test("G9 escala 18 e auditáveis, empate em ambos",()=>{
 // C=5,m=3,n=4 -> 30/32=15/16
 const v=m([3n,1n,2n,2n],[30n,10n,20n,20n],18);
 assert.equal(v.tauScaled,937500000000000000n);assert.equal(v.count,4);
 assert.equal(v.tiedBoth,1n);assert.equal(v.totalPairs,6n);
 assert.equal(v.rawDenominator,32n);assert.equal(v.scaleDigits,18);});
