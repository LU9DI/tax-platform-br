import { test } from "node:test";
import assert from "node:assert/strict";
import { numeroImpactoExpostosExato } from "../src/domain/numeroImpactoExpostosExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  numeroImpactoExpostosExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 8/8/2/2: AR_e=3/5, EIN=5/3", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,5n); assert.equal(r.denominator,3n);
  assert.equal(r.attributableRiskExposedNumerator,3n);
  assert.equal(r.attributableRiskExposedDenominator,5n);
  assert.equal(r.riskPositiveNumerator,4n); assert.equal(r.riskPositiveDenominator,5n);
  assert.equal(r.riskNegativeNumerator,1n); assert.equal(r.riskNegativeDenominator,5n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,1666667n); assert.equal(r.isExactScaled,false);
});
test("G2 negativo 2/2/8/8: EIN=-5/3", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-5n); assert.equal(r.denominator,3n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-1666667n);
});
test("G3 AR_e zero 5/5/5/5: indefinido, lanca", () => {
  assert.throws(()=>run(5n,5n,5n,5n),RangeError);
});
test("G4 FP=0: 8/2/0/2 AR_e=4/5, EIN=5/4", () => {
  const r = run(8n,2n,0n,2n);
  assert.equal(r.numerator,5n); assert.equal(r.denominator,4n);
  assert.equal(r.scaled,1250000n); assert.equal(r.isExactScaled,true);
});
test("G5 escala x10 nas contagens => mesmo EIN", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.attributableRiskExposedNumerator,a.attributableRiskExposedNumerator);
});
test("G6 assimetrico 9/3/6/1: AR_e=7/30, EIN=30/7, raw 90/21", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,30n); assert.equal(r.denominator,7n);
  assert.equal(r.rawNumerator,90n); assert.equal(r.rawDenominator,21n);
  assert.equal(r.attributableRiskExposedNumerator,7n);
  assert.equal(r.attributableRiskExposedDenominator,30n);
  assert.equal(r.scaled,4285714n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento c/ sinal: 3/2 (2/2/1/0) e -3/2 (0/1/2/2)", () => {
  assert.equal(run(2n,2n,1n,0n).numerator,3n);
  assert.equal(run(2n,2n,1n,0n).denominator,2n);
  assert.equal(run(2n,2n,1n,0n,0,"truncate").scaled,1n);
  assert.equal(run(2n,2n,1n,0n,0,"floor").scaled,1n);
  assert.equal(run(2n,2n,1n,0n,0,"ceil").scaled,2n);
  assert.equal(run(2n,2n,1n,0n,0,"half-up").scaled,2n);
  assert.equal(run(2n,2n,1n,0n,0,"half-even").scaled,2n);
  assert.equal(run(0n,1n,2n,2n).numerator,-3n);
  assert.equal(run(0n,1n,2n,2n).denominator,2n);
  assert.equal(run(0n,1n,2n,2n,0,"truncate").scaled,-1n);
  assert.equal(run(0n,1n,2n,2n,0,"floor").scaled,-2n);
  assert.equal(run(0n,1n,2n,2n,0,"ceil").scaled,-1n);
  assert.equal(run(0n,1n,2n,2n,0,"half-up").scaled,-2n);
  assert.equal(run(0n,1n,2n,2n,0,"half-even").scaled,-2n);
});
test("G8 identidade EIN*AR_e=1 e |EIN|>=1", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[2n,2n,1n,0n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.attributableRiskExposedNumerator,
      r.denominator*r.attributableRiskExposedDenominator);
    assert.ok((r.numerator<0n?-r.numerator:r.numerator)>=r.denominator);
    assert.ok(r.denominator>0n);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>numeroImpactoExpostosExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>numeroImpactoExpostosExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>numeroImpactoExpostosExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>numeroImpactoExpostosExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  numeroImpactoExpostosExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
