// Spec 054 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { skewnessSquared } from "../src/domain/skewnessSquared.js";
type R = Parameters<typeof skewnessSquared>[0]["rounding"];
type K = Parameters<typeof skewnessSquared>[0]["kind"];
const m=(v:bigint[],kind:K="population",scaleDigits=4,rounding:R="half-even")=>
  skewnessSquared({valuesCents:v,kind,scaleDigits,rounding});

test("G1 clássico pop 441/1024 sinal +, amostral Fisher 343/512",()=>{
 const v=m([2n,4n,4n,4n,5n,5n,7n,9n]);
 assert.equal(v.skewnessSquaredNumerator,441n);
 assert.equal(v.skewnessSquaredDenominator,1024n);
 assert.equal(v.sign,1);assert.equal(v.skewnessSquaredScaled,4307n);
 assert.equal(v.m2Numerator,4n);assert.equal(v.m3Numerator,21n);
 assert.equal(v.m3Denominator,4n);assert.equal(v.meanNumerator,5n);
 const s=m([2n,4n,4n,4n,5n,5n,7n,9n],"sample");
 assert.equal(s.skewnessSquaredNumerator,343n);
 assert.equal(s.skewnessSquaredDenominator,512n);
 assert.equal(s.populationNumerator,441n);assert.equal(s.sign,1);});
test("G2 simétrico zero exato; dois pontos zero",()=>{
 for(const x of [[1n,2n,3n,4n],[-1n,0n,1n],[0n,1n],[100n,200n,300n,400n,500n]]){
  const v=m(x);assert.equal(v.sign,0);
  assert.equal(v.skewnessSquaredNumerator,0n);
  assert.equal(v.skewnessSquaredDenominator,1n);
  assert.equal(v.skewnessSquaredScaled,0n);assert.equal(v.isExactScaled,true);}
 assert.equal(m([1n,2n,3n,4n],"sample").skewnessSquaredScaled,0n);});
test("G3 cauda direita 4/3 e amostral 4; espelho sinal −",()=>{
 const v=m([0n,0n,0n,10n]);
 assert.equal(v.skewnessSquaredNumerator,4n);
 assert.equal(v.skewnessSquaredDenominator,3n);assert.equal(v.sign,1);
 const s=m([0n,0n,0n,10n],"sample");
 assert.equal(s.skewnessSquaredScaled,40000n);assert.equal(s.isExactScaled,true);
 const e=m([0n,-0n,-0n,-10n]);
 assert.equal(e.sign,-1);assert.equal(e.skewnessSquaredNumerator,4n);
 assert.equal(m([1n,1n,1n,2n,10n]).skewnessSquaredNumerator,126405n);
 assert.equal(m([1n,1n,1n,2n,10n]).skewnessSquaredDenominator,59582n);});
test("G4 arredondamentos e empates exatos (valor >= 0)",()=>{
 // 5/6 escala 0: half-up → 1; truncate/floor → 0; ceil → 1
 assert.equal(m([0n,0n,1n,1n,3n],"population",0,"half-up").skewnessSquaredScaled,1n);
 assert.equal(m([0n,0n,1n,1n,3n],"population",0,"truncate").skewnessSquaredScaled,0n);
 assert.equal(m([0n,0n,1n,1n,3n],"population",0,"ceil").skewnessSquaredScaled,1n);
 // 441/1024 = 0,430664… escala 4: floor 4306, ceil 4307
 assert.equal(m([2n,4n,4n,4n,5n,5n,7n,9n],"population",4,"floor").skewnessSquaredScaled,4306n);
 assert.equal(m([2n,4n,4n,4n,5n,5n,7n,9n],"population",4,"ceil").skewnessSquaredScaled,4307n);
 // empate 1/2 exato? 343/512 escala 2 = 66,99… sem empate; usa 4/3 escala 1
 assert.equal(m([0n,0n,0n,10n],"population",1,"half-even").skewnessSquaredScaled,13n);});
test("G5 invariância a translação/escala positiva, sinal inverte em escala negativa, sem mutação",()=>{
 const x=[100n,-20n,300n,50n,50n];const v=m(x);
 assert.deepEqual(x,[100n,-20n,300n,50n,50n]);
 assert.equal(m(x.map(a=>a+10000n)).skewnessSquaredNumerator,v.skewnessSquaredNumerator);
 assert.equal(m(x.map(a=>a*7n)).skewnessSquaredNumerator,v.skewnessSquaredNumerator);
 assert.equal(m(x.map(a=>a*7n)).sign,v.sign);
 assert.equal(m(x.map(a=>-a)).skewnessSquaredNumerator,v.skewnessSquaredNumerator);
 assert.equal(m(x.map(a=>-a)).sign,-v.sign as -1|0|1);
 assert.equal(m([300n,100n,50n,-20n,50n]).skewnessSquaredScaled,v.skewnessSquaredScaled);});
test("G6 variância zero indefinida; amostral n<3 lança",()=>{
 assert.throws(()=>m([50n,50n,50n]),RangeError);
 assert.throws(()=>m([0n,0n]),RangeError);
 assert.throws(()=>m([1n,2n],"sample"),RangeError);});
test("G7 malformado lança",()=>{
 assert.throws(()=>skewnessSquared({valuesCents:[1n,2n],kind:"population",scaleDigits:2} as never),TypeError);
 assert.throws(()=>m([1n,2n],"bogus" as never),TypeError);
 assert.throws(()=>m([1n]),TypeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);
 assert.throws(()=>m([2n**256n,1n]),RangeError);
 assert.throws(()=>m([1n,2n],"population",19),RangeError);
 assert.throws(()=>m([1n,2n],"population",1.5),TypeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 grande além de 2^53 e varredura: g1² confere m3²/m2³",()=>{
 const big=2n**60n;
 assert.equal(m([big,3n*big]).skewnessSquaredNumerator,0n);
 assert.equal(m([0n,0n,0n,10n*big]).skewnessSquaredNumerator,4n);
 for(let s=1;s<=50;s++){const x=Array.from({length:11},(_,i)=>BigInt(((s*(i+3)+i*i)%29)+5));
  const v=m(x,s%2?"sample":"population",6,"truncate");
  // populacional = m3²/m2³ por multiplicação cruzada
  const lhs=v.populationNumerator*v.m2Numerator**3n*v.m3Denominator**2n;
  const rhs=v.m3Numerator**2n*v.m2Denominator**3n*v.populationDenominator;
  assert.equal(lhs,rhs);
  assert.equal(v.sign,v.m3Numerator>0n?1:v.m3Numerator<0n?-1:0);
  const scaledNum=v.skewnessSquaredNumerator*10n**6n;
  const diff=scaledNum-v.skewnessSquaredScaled*v.skewnessSquaredDenominator;
  assert.ok(diff>=0n&&diff<v.skewnessSquaredDenominator);}});
test("G9 escala 18 e auditáveis",()=>{
 const v=m([0n,0n,0n,10n],"sample",18);
 assert.equal(v.skewnessSquaredScaled,4000000000000000000n);
 assert.equal(v.isExactScaled,true);assert.equal(v.count,4);
 assert.equal(v.sum,10n);assert.equal(v.sumSquares,100n);assert.equal(v.sumCubes,1000n);
 assert.equal(v.min,0n);assert.equal(v.max,10n);
 assert.equal(v.scaleDigits,18);assert.equal(v.kind,"sample");
 assert.equal(v.meanNumerator,5n);assert.equal(v.meanDenominator,2n);});
