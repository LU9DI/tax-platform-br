// Spec 050 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { somersD } from "../src/domain/somersD.js";
type R = Parameters<typeof somersD>[0]["rounding"];
type Dep = Parameters<typeof somersD>[0]["dependent"];
const m=(x:bigint[],y:bigint[],dependent:Dep="y",scaleDigits=4,rounding:R="half-even")=>somersD({xValuesCents:x,yValuesCents:y,dependent,scaleDigits,rounding});

test("G1 monotônica perfeita ±1 nas duas dependentes",()=>{
 const v=m([1n,2n,3n],[1n,10n,1000n]);assert.equal(v.dScaled,10000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.dNumerator,1n);
 assert.equal(v.dDenominator,1n);assert.equal(v.concordant,3n);
 assert.equal(v.denominatorPairs,3n);assert.equal(v.sign,1);
 assert.equal(m([1n,2n,3n],[1n,10n,1000n],"x").dScaled,10000n);
 const w=m([1n,2n,3n],[1000n,10n,1n]);assert.equal(w.dScaled,-10000n);
 assert.equal(w.discordant,3n);assert.equal(w.sign,-1);});
test("G2 zero: C=D=3, fração 0/1",()=>{const v=m([1n,2n,3n,4n],[3n,1n,4n,2n]);
 assert.equal(v.dScaled,0n);assert.equal(v.sign,0);
 assert.equal(v.concordant,3n);assert.equal(v.discordant,3n);
 assert.equal(v.dNumerator,0n);assert.equal(v.dDenominator,1n);
 assert.equal(v.isExactScaled,true);});
test("G3 conhecido com empates: D=2/5, arredondamentos direcionais",()=>{
 // C=3,D=1,empate só x=1,só y=1 -> denominador 5 nas duas dependentes
 const v=m([1n,1n,2n,3n],[3n,1n,2n,3n]);assert.equal(v.dScaled,4000n);
 assert.equal(v.dNumerator,2n);assert.equal(v.dDenominator,5n);
 assert.equal(v.denominatorPairs,5n);assert.equal(v.totalPairs,6n);
 assert.equal(m([1n,1n,2n,3n],[3n,1n,2n,3n],"x").dScaled,4000n);
 assert.equal(m([1n,2n,3n],[1n,3n,2n], "y",4,"ceil").dScaled,3334n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],"y",4,"floor").dScaled,-3334n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],"y",4,"truncate").dScaled,-3333n);});
test("G4 half exato D=1/2 e arredondamentos com sinal",()=>{
 // C=1,D=0,empate só y=1 -> D(y|x)=1/2
 const v=m([1n,1n,2n],[2n,1n,2n],"y",1);assert.equal(v.dScaled,5n);
 assert.equal(v.isExactScaled,true);assert.equal(v.concordant,1n);
 assert.equal(v.tiedYOnly,1n);assert.equal(v.tiedXOnly,1n);
 assert.equal(v.denominatorPairs,2n);
 assert.equal(m([1n,1n,2n],[2n,1n,2n],"y",0,"half-up").dScaled,1n);
 assert.equal(m([1n,1n,2n],[2n,1n,2n],"y",0,"half-even").dScaled,0n);
 assert.equal(m([1n,1n,2n],[-2n,-1n,-2n],"y",0,"half-up").dScaled,-1n);});
test("G5 assimetria: empate só na dependente pesa (≠ gamma)",()=>{
 // C=2, empate só x=1: D(y|x)=1, D(x|y)=2/3
 assert.equal(m([1n,1n,2n],[1n,2n,3n],"y").dScaled,10000n);
 const v=m([1n,1n,2n],[1n,2n,3n],"x");assert.equal(v.dScaled,6667n);
 assert.equal(v.dNumerator,2n);assert.equal(v.dDenominator,3n);
 // espelho: C=2, empate só y=1
 assert.equal(m([1n,2n,3n],[1n,1n,2n],"x").dScaled,10000n);
 assert.equal(m([1n,2n,3n],[1n,1n,2n],"y").dScaled,6667n);});
test("G6 invariância, troca x/y troca dependente, sem mutação",()=>{
 const x=[100n,-200n,300n,50n],y=[3n,1n,9n,4n];const v=m(x,y);
 assert.deepEqual(x,[100n,-200n,300n,50n]);
 assert.equal(m(x.map(a=>a*a*a),y.map(a=>a+999n)).dScaled,v.dScaled);
 assert.equal(m(x.map(a=>-a),y).dScaled,-v.dScaled);
 assert.equal(m(y,x,"x").dScaled,v.dScaled);
 const idx=[2,0,3,1];assert.equal(m(idx.map(i=>x[i]),idx.map(i=>y[i])).dScaled,v.dScaled);});
test("G7 independente constante indefinido; dependente constante dá 0; malformado lança",()=>{
 assert.throws(()=>m([5n,5n],[1n,2n],"y"),RangeError);
 assert.equal(m([5n,5n],[1n,2n],"x").dScaled,0n);
 assert.throws(()=>m([1n,2n],[5n,5n],"x"),RangeError);
 assert.equal(m([1n,2n],[5n,5n],"y").dScaled,0n);
 assert.throws(()=>somersD({xValuesCents:[1n,2n],yValuesCents:[1n,2n],scaleDigits:2,rounding:"half-even"} as never),TypeError);
 assert.throws(()=>m([1n,2n],[1n,2n],"z" as never),TypeError);
 assert.throws(()=>m([1n,2n],[1n]),TypeError);assert.throws(()=>m([1n,2n],[1n,2n,3n]),RangeError);
 assert.throws(()=>m([1n,2 as never],[1n,2n]),TypeError);assert.throws(()=>m([2n**256n,1n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[1n,2n],"y",19),RangeError);assert.throws(()=>m([1n,2n],[1n,2n],"y",1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),Array(1001).fill(2n)),RangeError);});
test("G8 grande além de 2^53 e varredura |D|≤1 piso exato",()=>{
 const big=2n**60n+12345n;
 assert.equal(m([big,big+1n,big+2n],[7n,8n,9n]).dScaled,10000n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)-14));
  const y=Array.from({length:11},(_,i)=>BigInt(((s*(i+5)+i*i)%23)-11));
  for(const dep of ["y","x"] as const){const v=m(x,y,dep,6,"truncate");
   const k=v.dScaled<0n?-v.dScaled:v.dScaled;
   assert.ok(k<=1000000n);
   assert.equal(v.concordant+v.discordant+v.tiedXOnly+v.tiedYOnly+v.tiedBoth,v.totalPairs);
   assert.equal(v.denominatorPairs,v.concordant+v.discordant+(dep==="y"?v.tiedYOnly:v.tiedXOnly));
   assert.equal(v.dNumerator*v.denominatorPairs,(v.concordant-v.discordant)*v.dDenominator);
   const num=(v.concordant>v.discordant?v.concordant-v.discordant:v.discordant-v.concordant)*10n**6n;
   assert.ok(k*v.denominatorPairs<=num);if(!v.isExactScaled)assert.ok((k+1n)*v.denominatorPairs>num);}}});
test("G9 escala 18 e auditáveis, empate em ambos fora do denominador",()=>{
 const v=m([3n,1n,2n,2n],[30n,10n,20n,20n],"y",18);
 assert.equal(v.dScaled,10n**18n);assert.equal(v.count,4);
 assert.equal(v.tiedBoth,1n);assert.equal(v.totalPairs,6n);
 assert.equal(v.denominatorPairs,5n);assert.equal(v.scaleDigits,18);
 assert.equal(v.dependent,"y");});
