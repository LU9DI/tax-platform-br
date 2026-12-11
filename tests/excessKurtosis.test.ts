// Spec 053 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { excessKurtosis } from "../src/domain/excessKurtosis.js";
type R = Parameters<typeof excessKurtosis>[0]["rounding"];
type K = Parameters<typeof excessKurtosis>[0]["kind"];
const m=(v:bigint[],kind:K="population",scaleDigits=4,rounding:R="half-even")=>
  excessKurtosis({valuesCents:v,kind,scaleDigits,rounding});

test("G1 clássico pop −7/32 e amostral Fisher 301/320",()=>{
 const v=m([2n,4n,4n,4n,5n,5n,7n,9n]);
 assert.equal(v.kurtosisNumerator,-7n);assert.equal(v.kurtosisDenominator,32n);
 assert.equal(v.kurtosisScaled,-2188n); // −0,21875 half-even na escala 4
 assert.equal(v.isExactScaled,false);
 assert.equal(v.m2Numerator,4n);assert.equal(v.m4Numerator,89n);
 assert.equal(v.m4Denominator,2n);assert.equal(v.meanNumerator,5n);
 const s=m([2n,4n,4n,4n,5n,5n,7n,9n],"sample");
 assert.equal(s.kurtosisNumerator,301n);assert.equal(s.kurtosisDenominator,320n);
 assert.equal(s.kurtosisScaled,9406n); // 0,940625 half-even
 assert.equal(s.populationNumerator,-7n);});
test("G2 exatos conhecidos: dois pontos −2, três simétricos −3/2, 1..4",()=>{
 assert.equal(m([-1n,1n]).kurtosisScaled,-20000n);
 assert.equal(m([0n,1n]).kurtosisNumerator,-2n);
 const t=m([-1n,0n,1n]);assert.equal(t.kurtosisNumerator,-3n);
 assert.equal(t.kurtosisDenominator,2n);assert.equal(t.kurtosisScaled,-15000n);
 assert.equal(t.isExactScaled,true);
 const q=m([1n,2n,3n,4n]);assert.equal(q.kurtosisNumerator,-34n);
 assert.equal(q.kurtosisDenominator,25n);
 assert.equal(m([1n,2n,3n,4n],"sample").kurtosisNumerator,-6n);
 assert.equal(m([1n,2n,3n,4n],"sample").kurtosisDenominator,5n);});
test("G3 cauda pesada positiva e amostral 4 exato",()=>{
 const v=m([0n,0n,0n,10n]);assert.equal(v.kurtosisNumerator,-2n);
 assert.equal(v.kurtosisDenominator,3n);
 const s=m([0n,0n,0n,10n],"sample");
 assert.equal(s.kurtosisScaled,40000n);assert.equal(s.isExactScaled,true);
 const h=m([1n,1n,1n,2n,10n]);assert.equal(h.kurtosisNumerator,359n);
 assert.equal(h.kurtosisDenominator,1922n);
 assert.equal(m([1n,1n,1n,2n,10n],"sample").kurtosisNumerator,4562n);
 assert.equal(m([1n,1n,1n,2n,10n],"sample").kurtosisDenominator,961n);});
test("G4 arredondamentos com sinal e empates exatos",()=>{
 // −1/2 na escala 0: half-up longe de zero → −1; half-even → 0
 assert.equal(m([0n,0n,1n,1n,3n],"population",0,"half-up").kurtosisScaled,-1n);
 assert.equal(m([0n,0n,1n,1n,3n],"population",0,"half-even").kurtosisScaled,0n);
 // −3/2 na escala 0: half-even → −2 (par); truncate → −1; floor → −2; ceil → −1
 assert.equal(m([-1n,0n,1n],"population",0,"half-even").kurtosisScaled,-2n);
 assert.equal(m([-1n,0n,1n],"population",0,"truncate").kurtosisScaled,-1n);
 assert.equal(m([-1n,0n,1n],"population",0,"floor").kurtosisScaled,-2n);
 assert.equal(m([-1n,0n,1n],"population",0,"ceil").kurtosisScaled,-1n);
 // −2/3 na escala 4 direcionais
 assert.equal(m([0n,0n,0n,10n],"population",4,"floor").kurtosisScaled,-6667n);
 assert.equal(m([0n,0n,0n,10n],"population",4,"ceil").kurtosisScaled,-6666n);});
test("G5 invariância a translação/escala não nula e permutação, sem mutação",()=>{
 const x=[100n,-20n,300n,50n,50n];const v=m(x);
 assert.deepEqual(x,[100n,-20n,300n,50n,50n]);
 assert.equal(m(x.map(a=>a+10000n)).kurtosisNumerator,v.kurtosisNumerator);
 assert.equal(m(x.map(a=>a*7n)).kurtosisNumerator,v.kurtosisNumerator);
 assert.equal(m(x.map(a=>-a)).kurtosisNumerator,v.kurtosisNumerator);
 assert.equal(m([300n,100n,50n,-20n,50n]).kurtosisScaled,v.kurtosisScaled);
 assert.equal(m(x.map(a=>a+10000n),"sample").kurtosisNumerator,
   m(x,"sample").kurtosisNumerator);});
test("G6 variância zero indefinida; amostral n<4 lança",()=>{
 assert.throws(()=>m([50n,50n,50n]),RangeError);
 assert.throws(()=>m([0n,0n]),RangeError);
 assert.throws(()=>m([1n,2n,3n],"sample"),RangeError);});
test("G7 malformado lança",()=>{
 assert.throws(()=>excessKurtosis({valuesCents:[1n,2n],kind:"population",scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],"bogus" as never),TypeError);
 assert.throws(()=>m([1n]),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n,1n]),RangeError);
 assert.throws(()=>m([1n,2n],"population",19),RangeError);
 assert.throws(()=>m([1n,2n],"population",1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 grande além de 2^53 e varredura: g2 confere m4/m2²−3",()=>{
 const big=2n**60n;
 assert.equal(m([big,3n*big]).kurtosisNumerator,-2n);
 assert.equal(m([100n*big,200n*big,300n*big,400n*big,500n*big]).kurtosisNumerator,-13n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)+5));
  const v=m(x,s%2?"sample":"population",6,"truncate");
  // populacional = m4/m2² − 3 por multiplicação cruzada
  const lhs=v.populationNumerator*v.m2Numerator*v.m2Numerator*v.m4Denominator;
  const rhs=(v.m4Numerator*v.m2Denominator*v.m2Denominator
    -3n*v.m2Numerator*v.m2Numerator*v.m4Denominator)*v.populationDenominator;
  assert.equal(lhs,rhs);
  // piso em módulo do truncado confere com o racional
  const scaledNum=v.kurtosisNumerator*10n**6n;
  const diff=scaledNum-v.kurtosisScaled*v.kurtosisDenominator;
  assert.ok(diff===0n||(diff>0n)===(scaledNum>0n));
  assert.ok((diff<0n?-diff:diff)<v.kurtosisDenominator);}});
test("G9 escala 18 e auditáveis",()=>{
 const v=m([100n,200n,300n,400n,500n],"population",18);
 assert.equal(v.kurtosisScaled,-1300000000000000000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.count,5);
 assert.equal(v.sum,1500n);assert.equal(v.sumSquares,550000n);
 assert.equal(v.min,100n);assert.equal(v.max,500n);
 assert.equal(v.scaleDigits,18);assert.equal(v.kind,"population");
 assert.equal(v.meanNumerator,300n);assert.equal(v.m2Numerator,20000n);});
