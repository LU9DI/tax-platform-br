// Spec 042 — golden sintéticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { harmonicMean } from "../src/domain/harmonicMean.js";
type R = Parameters<typeof harmonicMean>[0]["rounding"];
const m=(valuesCents:bigint[],rounding:R="half-even")=>harmonicMean({valuesCents,rounding});

test("G1 valores iguais e um só valor",()=>{assert.equal(m([200n,200n,200n]).meanCents,200n);
 assert.equal(m([7n]).meanCents,7n);assert.equal(m([7n]).exactNumerator,7n);assert.equal(m([7n]).exactDenominator,1n);});
test("G2 fração exata auditável [100,200]=400/3",()=>{const v=m([100n,200n]);
 assert.equal(v.exactNumerator,400n);assert.equal(v.exactDenominator,3n);
 assert.equal(v.reciprocalSumNumerator,3n);assert.equal(v.reciprocalSumDenominator,200n);
 assert.equal(v.minCents,100n);assert.equal(v.maxCents,200n);assert.equal(v.count,2);});
test("G3 caso inteiro [60,120,120]=90 e duplicados contam",()=>{assert.equal(m([60n,120n,120n]).meanCents,90n);
 assert.notEqual(m([60n,120n]).meanCents,90n);});
test("G4 arredondamentos de 400/3 e empates half",()=>{
 assert.equal(m([100n,200n],"truncate").meanCents,133n);assert.equal(m([100n,200n],"floor").meanCents,133n);
 assert.equal(m([100n,200n],"ceil").meanCents,134n);assert.equal(m([100n,200n],"half-up").meanCents,133n);
 assert.equal(m([1n,3n],"half-up").meanCents,2n); // 1.5
 assert.equal(m([3n,9n],"half-up").meanCents,5n); // 4.5
 assert.equal(m([3n,9n],"half-even").meanCents,4n);});
test("G5 permutação determinística, sem mutação, escala",()=>{const xs=[100n,200n,300n];const v=m(xs);
 assert.deepEqual(xs,[100n,200n,300n]);assert.equal(m([...xs].reverse()).exactNumerator,v.exactNumerator);
 assert.equal(m([1000n,2000n]).exactNumerator,4000n);assert.equal(m([1000n,2000n]).exactDenominator,3n);});
test("G6 harmônica <= aritmética e entre min/max",()=>{const v=m([10n,1000n]); // 20000/1010=2000/101
 assert.equal(v.exactNumerator,2000n);assert.equal(v.exactDenominator,101n);
 assert.ok(v.exactNumerator>=v.minCents*v.exactDenominator);
 assert.ok(v.exactNumerator<=v.maxCents*v.exactDenominator);});
test("G7 malformado lança",()=>{assert.throws(()=>harmonicMean({valuesCents:[1n]} as never),TypeError);
 assert.throws(()=>harmonicMean({valuesCents:[1n],rounding:"ceil",extra:1} as never),TypeError);
 assert.throws(()=>m([]),TypeError);assert.throws(()=>m([0n]),RangeError);assert.throws(()=>m([100n,-1n]),RangeError);
 assert.throws(()=>m([1n,2 as never]),TypeError);assert.throws(()=>m([2n**256n]),RangeError);
 assert.throws(()=>m(Array(1001).fill(1n)),RangeError);});
test("G8 teto anti-DoS da fração intermediária",()=>{
 const xs=Array.from({length:100},(_,i)=>(1n<<200n)+BigInt(2*i+1));
 assert.throws(()=>m(xs),RangeError);});
test("G9 >2^53 exato e varredura",()=>{const big=2n**60n+12345n;assert.equal(m([big,big]).meanCents,big);
 for(let s=1;s<=50;s++){const xs=Array.from({length:13},(_,i)=>BigInt((s*(i+3))%29)+1n);const v=m(xs);
  assert.ok(v.exactNumerator>=v.minCents*v.exactDenominator);
  assert.ok(v.exactNumerator<=v.maxCents*v.exactDenominator);
  // H * soma(1/x) == n, exato por multiplicação cruzada
  assert.equal(v.exactNumerator*v.reciprocalSumNumerator*1n,
    BigInt(v.count)*v.exactDenominator*v.reciprocalSumDenominator);}});
