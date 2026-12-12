import { test } from "node:test";
import assert from "node:assert/strict";
import { ochiaiQuadradoExato } from "../src/domain/ochiaiQuadradoExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  ochiaiQuadradoExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 O2=16/25 Po=4/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,16n); assert.equal(r.denominator,25n);
  assert.equal(r.observedAgreementNumerator,4n); assert.equal(r.observedAgreementDenominator,5n);
  assert.equal(r.truePositiveSquare,64n); assert.equal(r.positiveMarginalProduct,100n);
  assert.equal(r.classification,"positive"); assert.equal(r.isPerfectAgreement,false);
  assert.equal(r.total,20n); assert.equal(r.scaled,640000n); assert.equal(r.isExactScaled,true);
});
test("G2 baixo: 2/2/8/8 O2=1/25", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,25n); assert.equal(r.scaled,40000n);
});
test("G3 zero valido: 0/0/5/5; e 5/5/5/5 O2=1/4", () => {
  const r = run(0n,0n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(run(5n,5n,5n,5n).numerator,1n); assert.equal(run(5n,5n,5n,5n).denominator,4n);
});
test("G4 fronteira 1: FP=FN=0 e TP>0 (so TP tambem)", () => {
  const r = run(8n,8n,0n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.isPerfectAgreement,true); assert.equal(r.scaled,1000000n);
  assert.equal(run(5n,0n,0n,0n).numerator,1n);
});
test("G5 escala x10 invariante; TN nao muda o valor", () => {
  const a=run(9n,3n,6n,1n), b=run(90n,30n,60n,10n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,100n*a.rawNumerator);
  assert.equal(run(9n,999n,6n,1n).numerator,a.numerator);
});
test("G6 assimetrico 9/3/6/1: O2=27/50 Po=12/19", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,27n); assert.equal(r.denominator,50n);
  assert.equal(r.truePositiveSquare,81n); assert.equal(r.positiveMarginalProduct,150n);
  assert.equal(r.marginalPredictedPositive,15n); assert.equal(r.marginalActualPositive,10n);
  assert.equal(r.scaled,540000n); assert.equal(r.isExactScaled,true);
});
test("G7 arredondamento em empate: O2=1/2 (2/0/2/0), escala 0", () => {
  assert.equal(run(2n,0n,2n,0n,0,"truncate").scaled,0n);
  assert.equal(run(2n,0n,2n,0n,0,"floor").scaled,0n);
  assert.equal(run(2n,0n,2n,0n,0,"ceil").scaled,1n);
  assert.equal(run(2n,0n,2n,0n,0,"half-up").scaled,1n);
  assert.equal(run(2n,0n,2n,0n,0,"half-even").scaled,0n);
});
test("G8 identidade O2=TP2/produto e 0<=O2<=1", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator*r.positiveMarginalProduct, r.truePositiveSquare*r.denominator);
  assert.ok(r.numerator>=0n); assert.ok(r.numerator<=r.denominator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(0n,5n,0n,0n), RangeError);
  assert.throws(()=>run(0n,0n,5n,0n), RangeError);
  assert.throws(()=>run(0n,0n,0n,5n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>ochiaiQuadradoExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
