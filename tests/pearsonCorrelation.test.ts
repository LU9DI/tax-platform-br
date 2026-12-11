// Spec 046 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { pearsonCorrelation } from "../src/domain/pearsonCorrelation.js";
type R = Parameters<typeof pearsonCorrelation>[0]["rounding"];
const m=(x:bigint[],y:bigint[],scaleDigits=4,rounding:R="half-even")=>pearsonCorrelation({xValuesCents:x,yValuesCents:y,scaleDigits,rounding});

test("G1 perfeita positiva/negativa r=±1 exato",()=>{
 const v=m([1n,2n,3n],[10n,20n,30n]);assert.equal(v.correlationScaled,10000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.rSquaredNumerator,1n);assert.equal(v.sign,1);
 const w=m([1n,2n,3n],[30n,20n,10n]);assert.equal(w.correlationScaled,-10000n);assert.equal(w.sign,-1);});
test("G2 zero: x simétrico, y quadrático",()=>{const v=m([-2n,-1n,0n,1n,2n],[4n,1n,0n,1n,4n]);
 assert.equal(v.correlationScaled,0n);assert.equal(v.sign,0);assert.equal(v.rSquaredNumerator,0n);
 assert.equal(v.rSquaredDenominator,1n);assert.equal(v.isExactScaled,true);});
test("G3 conhecido: x[1,2,3] y[1,2,4] r²=27/28, r≈0.98198",()=>{
 const v=m([1n,2n,3n],[1n,2n,4n]);assert.equal(v.rSquaredNumerator,27n);
 assert.equal(v.rSquaredDenominator,28n);assert.equal(v.correlationScaled,9820n); // 9819.8→9820
 assert.equal(m([1n,2n,3n],[1n,2n,4n],4,"truncate").correlationScaled,9819n);
 assert.equal(m([1n,2n,3n],[1n,2n,4n],0).correlationScaled,1n);
 assert.equal(m([1n,2n,3n],[-1n,-2n,-4n],4,"floor").correlationScaled,-9820n);
 assert.equal(m([1n,2n,3n],[-1n,-2n,-4n],4,"ceil").correlationScaled,-9819n);});
test("G4 empate half exato: r=0.5 escala 0",()=>{ // x[0,1,2] y[0,2,1]: A=3,Bx=By=6? r=3/6=0.5
 const v=m([0n,1n,2n],[0n,2n,1n],0,"half-up");assert.equal(v.correlationScaled,1n);
 assert.equal(m([0n,1n,2n],[0n,2n,1n],0,"half-even").correlationScaled,0n);
 assert.equal(m([0n,1n,2n],[0n,-2n,-1n],0,"half-up").correlationScaled,-1n); // longe de zero
 assert.equal(m([0n,1n,2n],[0n,2n,1n],1).correlationScaled,5n);
 assert.equal(m([0n,1n,2n],[0n,2n,1n],1).isExactScaled,true);});
test("G5 invariância: translação, escala positiva/negativa, permutação, sem mutação",()=>{
 const x=[100n,-200n,300n,50n],y=[3n,1n,9n,4n];const v=m(x,y);
 assert.deepEqual(x,[100n,-200n,300n,50n]);
 assert.equal(m(x.map(a=>a+999n),y.map(a=>a-7n)).correlationScaled,v.correlationScaled);
 assert.equal(m(x.map(a=>a*5n),y.map(a=>a*3n)).correlationScaled,v.correlationScaled);
 assert.equal(m(x.map(a=>-a),y).correlationScaled,-v.correlationScaled);
 const idx=[2,0,3,1];assert.equal(m(idx.map(i=>x[i]),idx.map(i=>y[i])).rSquaredNumerator,v.rSquaredNumerator);});
test("G6 constante indefinida e malformado lança",()=>{
 assert.throws(()=>m([5n,5n],[1n,2n]),RangeError);assert.throws(()=>m([1n,2n],[5n,5n]),RangeError);
 assert.throws(()=>pearsonCorrelation({xValuesCents:[1n,2n],yValuesCents:[1n,2n],scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],[1n]),TypeError);assert.throws(()=>m([1n,2n],[1n,2n,3n]),RangeError);
 assert.throws(()=>m([1n,2 as never],[1n,2n]),TypeError);assert.throws(()=>m([2n**256n,1n],[1n,2n]),RangeError);
 assert.throws(()=>m([1n,2n],[1n,2n],19),RangeError);assert.throws(()=>m([1n,2n],[1n,2n],1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n),Array(1001).fill(2n)),RangeError);});
test("G7 grande além de 2^53 exato",()=>{const big=2n**60n+12345n;
 assert.equal(m([big,big+1n,big+2n],[7n,8n,9n]).correlationScaled,10000n);
 assert.equal(m([-big,big],[-big,big]).correlationScaled,10000n);});
test("G8 varredura: |r|≤1 e piso confere k²≤t²<(k+1)²",()=>{
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)-14));
  const y=Array.from({length:11},(_,i)=>BigInt(((s*(i+5)+i*i)%23)-11));
  const v=m(x,y,6,"truncate");const k=v.correlationScaled<0n?-v.correlationScaled:v.correlationScaled;
  assert.ok(k<=1000000n);assert.ok(v.rSquaredNumerator<=v.rSquaredDenominator);
  const p=v.crossTerm*v.crossTerm*10n**12n,q=v.xDispersion*v.yDispersion;
  assert.ok(k*k*q<=p);if(!v.isExactScaled)assert.ok((k+1n)*(k+1n)*q>p);}});
test("G9 escala 18 e auditáveis",()=>{const v=m([1n,2n,3n],[10n,20n,30n],18);
 assert.equal(v.correlationScaled,10n**18n);assert.equal(v.count,3);
 assert.equal(v.sumXCents,6n);assert.equal(v.sumYCents,60n);assert.equal(v.scaleDigits,18);});
