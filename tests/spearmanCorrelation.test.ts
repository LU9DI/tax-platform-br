// Spec 047 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { spearmanCorrelation } from "../src/domain/spearmanCorrelation.js";
type R = Parameters<typeof spearmanCorrelation>[0]["rounding"];
const m=(x:bigint[],y:bigint[],scaleDigits=4,rounding:R="half-even")=>spearmanCorrelation({xValuesCents:x,yValuesCents:y,scaleDigits,rounding});

test("G1 monotônica perfeita ±1, mesmo não-linear",()=>{
 const v=m([1n,2n,3n],[1n,10n,1000n]);assert.equal(v.correlationScaled,10000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.rSquaredNumerator,1n);assert.equal(v.sign,1);
 const w=m([1n,2n,3n],[1000n,10n,1n]);assert.equal(w.correlationScaled,-10000n);assert.equal(w.sign,-1);});
test("G2 zero: x simétrico, y quadrático",()=>{const v=m([-2n,-1n,0n,1n,2n],[4n,1n,0n,1n,4n]);
 assert.equal(v.correlationScaled,0n);assert.equal(v.sign,0);assert.equal(v.rSquaredNumerator,0n);
 assert.equal(v.rSquaredDenominator,1n);assert.equal(v.isExactScaled,true);
 assert.deepEqual(v.yDoubledRanks,[9n,5n,2n,5n,9n]);assert.equal(v.yTieGroups,2);});
test("G3 conhecido sem empate: rho=0.5 exato",()=>{ // d²=2, rho=1-6·2/(3·8)=0.5
 const v=m([1n,2n,3n],[1n,3n,2n],1);assert.equal(v.correlationScaled,5n);
 assert.equal(v.isExactScaled,true);assert.equal(v.rSquaredNumerator,1n);
 assert.equal(v.rSquaredDenominator,4n);assert.equal(v.crossTerm,12n);
 assert.equal(v.xRankDispersion,24n);assert.equal(v.yRankDispersion,24n);});
test("G4 empate half e arredondamentos com sinal",()=>{
 assert.equal(m([1n,2n,3n],[1n,3n,2n],0,"half-up").correlationScaled,1n);
 assert.equal(m([1n,2n,3n],[1n,3n,2n],0,"half-even").correlationScaled,0n);
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],0,"half-up").correlationScaled,-1n); // longe de zero
 assert.equal(m([1n,2n,3n],[-1n,-3n,-2n],1,"floor").correlationScaled,-5n);
 assert.equal(m([1n,2n,3n],[1n,3n,2n],1,"truncate").correlationScaled,5n);});
test("G5 empate em x: rho=√3/2≈0.8660254, r²=3/4",()=>{
 const v=m([1n,1n,2n],[1n,2n,3n]);assert.deepEqual(v.xDoubledRanks,[3n,3n,6n]);
 assert.equal(v.xTieGroups,1);assert.equal(v.yTieGroups,0);
 assert.equal(v.rSquaredNumerator,3n);assert.equal(v.rSquaredDenominator,4n);
 assert.equal(v.correlationScaled,8660n);assert.equal(v.isExactScaled,false);
 assert.equal(m([1n,1n,2n],[1n,2n,3n],4,"ceil").correlationScaled,8661n);});
test("G6 invariância monotônica/permutação, sem mutação",()=>{
 const x=[100n,-200n,300n,50n],y=[3n,1n,9n,4n];const v=m(x,y);
 assert.deepEqual(x,[100n,-200n,300n,50n]);
 assert.equal(m(x.map(a=>a*a*a),y.map(a=>a+999n)).correlationScaled,v.correlationScaled);
 assert.equal(m(x.map(a=>-a),y).correlationScaled,-v.correlationScaled);
 const idx=[2,0,3,1];assert.equal(m(idx.map(i=>x[i]),idx.map(i=>y[i])).rSquaredNumerator,v.rSquaredNumerator);});
test("G7 constante indefinida e malformado lança",()=>{
 assert.throws(()=>m([5n,5n],[1n,2n]),RangeError);assert.throws(()=>m([1n,2n],[5n,5n]),RangeError);
 assert.throws(()=>spearmanCorrelation({xValuesCents:[1n,2n],yValuesCents:[1n,2n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],[1n]),TypeError);assert.throws(()=>m([1n,2n],[1n,2n,3n]),RangeError);
 assert.throws(()=>m([1n,2 as never],[1n,2n]),TypeError);assert.throws(()=>m([2n**256n,1n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[1n,2n],19),RangeError);assert.throws(()=>m([1n,2n],[1n,2n],1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),Array(1001).fill(2n)),RangeError);});
test("G8 grande além de 2^53 e varredura |rho|≤1 piso exato",()=>{
 const big=2n**60n+12345n;
 assert.equal(m([big,big+1n,big+2n],[7n,8n,9n]).correlationScaled,10000n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)-14));
  const y=Array.from({length:11},(_,i)=>BigInt(((s*(i+5)+i*i)%23)-11));
  const v=m(x,y,6,"truncate");const k=v.correlationScaled<0n?-v.correlationScaled:v.correlationScaled;
  assert.ok(k<=1000000n);assert.ok(v.rSquaredNumerator<=v.rSquaredDenominator);
  const p=v.crossTerm*v.crossTerm*10n**12n,q=v.xRankDispersion*v.yRankDispersion;
  assert.ok(k*k*q<=p);if(!v.isExactScaled)assert.ok((k+1n)*(k+1n)*q>p);}});
test("G9 escala 18 e auditáveis",()=>{const v=m([3n,1n,2n],[30n,10n,20n],18);
 assert.equal(v.correlationScaled,10n**18n);assert.equal(v.count,3);
 assert.deepEqual(v.xDoubledRanks,[6n,2n,4n]);assert.deepEqual(v.yDoubledRanks,[6n,2n,4n]);
 assert.equal(v.scaleDigits,18);});
