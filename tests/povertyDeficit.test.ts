// Spec 068 — golden sinteticos. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { povertyDeficit } from "../src/domain/povertyDeficit.js";
type R = Parameters<typeof povertyDeficit>[0]["rounding"];
const f=(v:bigint[],z=100n,scaleDigits=4,rounding:R="half-even")=>
  povertyDeficit({valuesCents:v,povertyLineCents:z,scaleDigits,rounding});

test("G1 ninguem abaixo (xi=z nao conta): deficit=0, perPoor/I null",()=>{
 const v=f([100n,200n]);
 assert.equal(v.deficitCents,0n);
 assert.deepEqual([v.numerator,v.denominator],[0n,1n]);
 assert.equal(v.perPoorNumerator,null); assert.equal(v.incomeGapNumerator,null);
 assert.deepEqual([v.shareOfSumNumerator,v.shareOfSumDenominator],[0n,1n]);});
test("G2 [0,50,100,150] z=100: deficit=150, razao 3/8, perCapita 75/2, perPoor 75",()=>{
 const v=f([150n,0n,100n,50n]);
 assert.equal(v.deficitCents,150n);
 assert.deepEqual([v.numerator,v.denominator],[3n,8n]);
 assert.deepEqual([v.perCapitaNumerator,v.perCapitaDenominator],[75n,2n]);
 assert.deepEqual([v.perPoorNumerator,v.perPoorDenominator],[75n,1n]);
 assert.deepEqual([v.headcountNumerator,v.headcountDenominator],[1n,2n]);
 assert.deepEqual([v.incomeGapNumerator,v.incomeGapDenominator],[3n,4n]);
 assert.deepEqual([v.shareOfSumNumerator,v.shareOfSumDenominator],[1n,2n]);
 assert.deepEqual(v.sortedAscending,[0n,50n,100n,150n]);});
test("G3 todos em zero: deficit=n*z, razao=1, share null (sum=0)",()=>{
 const v=f([0n,0n,0n]);
 assert.equal(v.deficitCents,300n);
 assert.deepEqual([v.numerator,v.denominator],[1n,1n]);
 assert.equal(v.shareOfSumNumerator,null);});
test("G4 unico abaixo [50,100]: deficit=50, razao 50/200=1/4",()=>{
 const v=f([50n,100n]);
 assert.equal(v.deficitCents,50n);
 assert.deepEqual([v.numerator,v.denominator],[1n,4n]);});
test("G5 arredondamentos da razao 3/8",()=>{
 assert.equal(f([0n,50n,100n,150n],100n,1,"half-even").scaled,4n);
 assert.equal(f([0n,50n,100n,150n],100n,2,"truncate").scaled,37n);
 assert.equal(f([0n,50n,100n,150n],100n,2,"ceil").scaled,38n);
 assert.ok(f([0n,50n,100n,150n],100n,3).isExactScaled);});
test("G6 entrada nao mutada; duplicados; valores grandes",()=>{
 const input=[50n,50n,200n]; const v=f(input);
 assert.deepEqual(input,[50n,50n,200n]); assert.equal(v.deficitCents,100n);
 const big=(1n<<200n); const w=f([0n,big],big,18);
 assert.equal(w.deficitCents,big);
 assert.deepEqual([w.numerator,w.denominator],[1n,2n]);});
test("G7 conferencia direta pela definicao",()=>{
 const vals=[0n,30n,70n,100n,130n,45n,90n], z=100n;
 const v=f(vals,z);
 let d=0n; for(const x of vals) if(x<z) d+=z-x;
 assert.equal(v.deficitCents,d);
 assert.equal(v.numerator*(BigInt(vals.length)*z), v.denominator*d);});
test("G8 malformados lancam",()=>{
 assert.throws(()=>f([]),TypeError);
 assert.throws(()=>f([-1n]),RangeError);
 assert.throws(()=>f([1n],0n),RangeError);
 assert.throws(()=>povertyDeficit({valuesCents:[1n],povertyLineCents:100n,scaleDigits:19,rounding:"half-up"}),RangeError);
 assert.throws(()=>povertyDeficit({valuesCents:[1n],povertyLineCents:100n,scaleDigits:2} as never),TypeError);
 assert.throws(()=>f([1n<<257n]),RangeError);
 assert.throws(()=>f(Array.from({length:1001},()=>1n)),RangeError);});
test("G9 escala conjunta: deficit escala, razao nao; transferencia entre pobres nao muda deficit",()=>{
 const a=f([0n,50n,100n,150n],100n), b=f([0n,500n,1000n,1500n],1000n);
 assert.equal(b.deficitCents,10n*a.deficitCents);
 assert.deepEqual([b.numerator,b.denominator],[a.numerator,a.denominator]);
 // insensibilidade distributiva entre pobres (limite conhecido; Sen/SST distinguem)
 assert.equal(f([10n,40n,100n,150n]).deficitCents,a.deficitCents);});
