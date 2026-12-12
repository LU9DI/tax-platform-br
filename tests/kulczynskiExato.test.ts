import { test } from "node:test";
import assert from "node:assert/strict";
import { kulczynskiExato } from "../src/domain/kulczynskiExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  kulczynskiExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 K=4/5 Po=4/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,4n); assert.equal(r.denominator,5n);
  assert.equal(r.observedAgreementNumerator,4n); assert.equal(r.observedAgreementDenominator,5n);
  assert.equal(r.precisionNumerator,4n); assert.equal(r.precisionDenominator,5n);
  assert.equal(r.sensitivityNumerator,4n); assert.equal(r.sensitivityDenominator,5n);
  assert.equal(r.classification,"positive"); assert.equal(r.isPerfectAgreement,false);
  assert.equal(r.total,20n); assert.equal(r.scaled,800000n); assert.equal(r.isExactScaled,true);
});
test("G2 baixo: 2/2/8/8 K=1/5", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,5n); assert.equal(r.scaled,200000n);
});
test("G3 zero valido: 0/0/5/5; e 5/5/5/5 K=1/2", () => {
  const r = run(0n,0n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(run(5n,5n,5n,5n).numerator,1n); assert.equal(run(5n,5n,5n,5n).denominator,2n);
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
test("G6 assimetrico 9/3/6/1: K=3/4 Po=12/19", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,4n);
  assert.equal(r.precisionNumerator,3n); assert.equal(r.precisionDenominator,5n);
  assert.equal(r.sensitivityNumerator,9n); assert.equal(r.sensitivityDenominator,10n);
  assert.equal(r.rawNumerator,225n); assert.equal(r.rawDenominator,300n);
  assert.equal(r.marginalPredictedPositive,15n); assert.equal(r.marginalActualPositive,10n);
  assert.equal(r.scaled,750000n); assert.equal(r.isExactScaled,true);
});
test("G7 arredondamento em empate: K=1/2 (5/5/5/5), escala 0", () => {
  assert.equal(run(5n,5n,5n,5n,0,"truncate").scaled,0n);
  assert.equal(run(5n,5n,5n,5n,0,"floor").scaled,0n);
  assert.equal(run(5n,5n,5n,5n,0,"ceil").scaled,1n);
  assert.equal(run(5n,5n,5n,5n,0,"half-up").scaled,1n);
  assert.equal(run(5n,5n,5n,5n,0,"half-even").scaled,0n);
});
test("G8 identidade K=media(precisao,sensibilidade) e 0<=K<=1", () => {
  const r=run(9n,3n,6n,1n);
  // 2K = prec + sens, cruzado exato
  const lhs = 2n*r.numerator*r.precisionDenominator*r.sensitivityDenominator;
  const rhs = r.denominator*(r.precisionNumerator*r.sensitivityDenominator + r.sensitivityNumerator*r.precisionDenominator);
  assert.equal(lhs,rhs);
  assert.ok(r.numerator>=0n); assert.ok(r.numerator<=r.denominator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(0n,5n,0n,0n), RangeError);
  assert.throws(()=>run(0n,0n,5n,0n), RangeError);
  assert.throws(()=>run(0n,0n,0n,5n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>kulczynskiExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
