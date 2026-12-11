// Spec 052 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { coefficientOfVariation } from "../src/domain/coefficientOfVariation.js";
type R = Parameters<typeof coefficientOfVariation>[0]["rounding"];
type K = Parameters<typeof coefficientOfVariation>[0]["kind"];
const m=(v:bigint[],kind:K="population",scaleDigits=4,rounding:R="half-even")=>
  coefficientOfVariation({valuesCents:v,kind,scaleDigits,rounding});

test("G1 clássico pop 0,4 exato e amostral √(32/175)",()=>{
 const v=m([2n,4n,4n,4n,5n,5n,7n,9n]);assert.equal(v.cvScaled,4000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.cvSquaredNumerator,4n);
 assert.equal(v.cvSquaredDenominator,25n);assert.equal(v.meanNumerator,5n);
 assert.equal(v.varianceNumerator,4n);assert.equal(v.varianceDenominator,1n);
 const s=m([2n,4n,4n,4n,5n,5n,7n,9n],"sample");
 assert.equal(s.cvScaled,4276n);assert.equal(s.cvSquaredNumerator,32n);
 assert.equal(s.cvSquaredDenominator,175n);assert.equal(s.isExactScaled,false);});
test("G2 exatos 0,1 / 0,5 / 1 e constante zero",()=>{
 assert.equal(m([90n,110n]).cvScaled,1000n);
 assert.equal(m([1n,3n]).cvScaled,5000n);
 assert.equal(m([0n,100n]).cvScaled,10000n);
 const z=m([50n,50n,50n]);assert.equal(z.cvScaled,0n);
 assert.equal(z.cvSquaredNumerator,0n);assert.equal(z.isExactScaled,true);
 assert.equal(m([42n]).cvScaled,0n);});
test("G3 pop √(1/6) vs amostral 0,5; média negativa CV≥0",()=>{
 const v=m([100n,200n,300n]);assert.equal(v.cvScaled,4082n);
 assert.equal(v.cvSquaredNumerator,1n);assert.equal(v.cvSquaredDenominator,6n);
 assert.equal(v.varianceNumerator,20000n);assert.equal(v.varianceDenominator,3n);
 assert.equal(m([100n,200n,300n],"sample").cvScaled,5000n);
 const neg=m([-100n,-200n,-300n]);assert.equal(neg.cvScaled,4082n);
 assert.equal(neg.meanSign,-1);assert.equal(neg.meanNumerator,-200n);});
test("G4 arredondamentos direcionais e meio exato 0,5",()=>{
 assert.equal(m([1n,2n,3n,4n],"population",4,"ceil").cvScaled,4473n);
 assert.equal(m([1n,2n,3n,4n],"population",4,"floor").cvScaled,4472n);
 assert.equal(m([1n,2n,3n,4n],"population",4,"truncate").cvScaled,4472n);
 assert.equal(m([1n,3n],"population",0,"half-up").cvScaled,1n);
 assert.equal(m([1n,3n],"population",0,"half-even").cvScaled,0n);
 // CV=1,5: empate com piso ímpar -> half-even sobe p/ 2
 assert.equal(m([-50n,250n],"population",0,"half-even").cvScaled,2n);});
test("G5 invariância a escala positiva e permutação, sem mutação",()=>{
 const x=[100n,-20n,300n,50n];const v=m(x);
 assert.deepEqual(x,[100n,-20n,300n,50n]);
 assert.equal(m(x.map(a=>a*7n)).cvScaled,v.cvScaled);
 assert.equal(m(x.map(a=>-a)).cvScaled,v.cvScaled);
 assert.equal(m([300n,100n,50n,-20n]).cvScaled,v.cvScaled);
 // translação NÃO é invariante (média muda): só confere direção
 assert.ok(m(x.map(a=>a+10000n)).cvScaled<v.cvScaled);});
test("G6 média zero indefinido; amostral n=1 lança",()=>{
 assert.throws(()=>m([-100n,100n]),RangeError);
 assert.throws(()=>m([0n,0n]),RangeError);
 assert.throws(()=>m([0n]),RangeError);
 assert.throws(()=>m([42n],"sample"),RangeError);});
test("G7 malformado lança",()=>{
 assert.throws(()=>coefficientOfVariation({valuesCents:[1n,2n],kind:"population",scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],"bogus" as never),TypeError);
 assert.throws(()=>m([],"population"),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n,1n]),RangeError);
 assert.throws(()=>m([1n,2n],"population",19),RangeError);
 assert.throws(()=>m([1n,2n],"population",1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 grande além de 2^53 e varredura piso exato/CV² confere",()=>{
 const big=2n**60n;
 assert.equal(m([big,3n*big]).cvScaled,5000n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)+5));
  const v=m(x,s%2?"sample":"population",6,"truncate");
  const num=v.cvSquaredNumerator*10n**12n;
  assert.ok(v.cvScaled*v.cvScaled*v.cvSquaredDenominator<=num);
  if(!v.isExactScaled)assert.ok((v.cvScaled+1n)*(v.cvScaled+1n)*v.cvSquaredDenominator>num);
  // CV² = variância/média² por multiplicação cruzada
  assert.equal(v.cvSquaredNumerator*v.varianceDenominator*v.meanNumerator*v.meanNumerator,
    v.varianceNumerator*v.meanDenominator*v.meanDenominator*v.cvSquaredDenominator);}});
test("G9 escala 18 e auditáveis",()=>{
 const v=m([2n,4n,4n,4n,5n,5n,7n,9n],"population",18);
 assert.equal(v.cvScaled,400000000000000000n);assert.equal(v.count,8);
 assert.equal(v.sum,40n);assert.equal(v.sumSquares,232n);
 assert.equal(v.min,2n);assert.equal(v.max,9n);assert.equal(v.scaleDigits,18);
 assert.equal(v.kind,"population");assert.equal(v.meanSign,1);});
