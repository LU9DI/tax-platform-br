import { test } from "node:test";
import assert from "node:assert/strict";
import { phiQuadradoExato } from "../src/domain/phiQuadradoExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  phiQuadradoExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 phi^2=60^2/10^4=9/25", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,9n); assert.equal(r.denominator,25n);
  assert.equal(r.classification,"positive"); assert.equal(r.isPerfectAssociation,false);
  assert.equal(r.crossDifference,60n); assert.equal(r.total,20n);
  assert.equal(r.scaled,360000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo: 2/2/8/8 mesmo phi^2, sinal a parte", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,9n); assert.equal(r.denominator,25n);
  assert.equal(r.classification,"negative"); assert.equal(r.crossDifference,-60n);
  assert.equal(r.scaled,360000n);
});
test("G3 zero valido: 5/5/5/5", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(r.chiSquareNumerator,0n);
});
test("G4 fronteira 1: FP=FN=0 com TP,TN>0", () => {
  const r = run(8n,8n,0n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.isPerfectAssociation,true); assert.equal(r.scaled,1000000n);
  assert.equal(r.chiSquareNumerator,16n); assert.equal(r.chiSquareDenominator,1n);
});
test("G5 escala x10 invariante", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,10000n*a.rawNumerator);
  assert.equal(b.rawDenominator,10000n*a.rawDenominator);
});
test("G6 assimetrico 9/3/6/1: phi^2=21^2/(10*9*15*4)=49/600", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,49n); assert.equal(r.denominator,600n);
  assert.equal(r.rawNumerator,441n); assert.equal(r.rawDenominator,5400n);
  assert.equal(r.scaled,81667n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento em empate: phi^2=1/4 na escala 1", () => {
  // 3/3/1/1: diferenca 8, 64/4^4=1/4 -> 2.5 na escala 1
  assert.equal(run(3n,3n,1n,1n,1,"truncate").scaled,2n);
  assert.equal(run(3n,3n,1n,1n,1,"floor").scaled,2n);
  assert.equal(run(3n,3n,1n,1n,1,"ceil").scaled,3n);
  assert.equal(run(3n,3n,1n,1n,1,"half-up").scaled,3n);
  assert.equal(run(3n,3n,1n,1n,1,"half-even").scaled,2n);
});
test("G8 identidade chi2 = N*phi^2 e phi^2<=1", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.chiSquareNumerator,931n); assert.equal(r.chiSquareDenominator,600n);
  assert.equal(r.chiSquareNumerator*r.denominator, r.total*r.numerator*r.chiSquareDenominator);
  assert.ok(r.numerator<=r.denominator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(0n,5n,0n,5n), RangeError); // marginal predita positiva zero
  assert.throws(()=>run(5n,0n,5n,0n), RangeError); // marginal real negativa zero
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>phiQuadradoExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
