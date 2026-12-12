import { test } from "node:test";
import assert from "node:assert/strict";
import { casosAtribuiveisExpostosExato } from "../src/domain/casosAtribuiveisExpostosExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  casosAtribuiveisExpostosExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 8/8/2/2: AR_e=3/5, expostos=10, casos=6", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,6n); assert.equal(r.denominator,1n);
  assert.equal(r.attributableRiskExposedNumerator,3n);
  assert.equal(r.attributableRiskExposedDenominator,5n);
  assert.equal(r.exposed,10n);
  assert.equal(r.expectedExposedNumerator,2n);
  assert.equal(r.expectedExposedDenominator,1n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,6000000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo 2/2/8/8: casos=-6", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-6n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-6000000n);
});
test("G3 AR_e zero 5/5/5/5: casos=0 valido", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(r.isExactScaled,true);
});
test("G4 FP=0: 8/2/0/2 casos=8 (=TP)", () => {
  const r = run(8n,2n,0n,2n);
  assert.equal(r.numerator,8n); assert.equal(r.denominator,1n);
  assert.equal(r.expectedExposedNumerator,0n);
});
test("G5 escala x10 nas contagens => casos x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,10n*a.numerator);
  assert.equal(b.denominator,a.denominator);
  assert.equal(b.attributableRiskExposedNumerator,a.attributableRiskExposedNumerator);
});
test("G6 assimetrico 9/3/6/1: casos=7/3, raw 21/9", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,3n);
  assert.equal(r.rawNumerator,21n); assert.equal(r.rawDenominator,9n);
  assert.equal(r.attributableRiskExposedNumerator,7n);
  assert.equal(r.attributableRiskExposedDenominator,30n);
  assert.equal(r.scaled,2333333n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento c/ sinal: 3/2 (3/1/1/0) e -3/2 (0/2/2/3)", () => {
  assert.equal(run(3n,1n,1n,0n).numerator,3n);
  assert.equal(run(3n,1n,1n,0n).denominator,2n);
  assert.equal(run(3n,1n,1n,0n,0,"truncate").scaled,1n);
  assert.equal(run(3n,1n,1n,0n,0,"floor").scaled,1n);
  assert.equal(run(3n,1n,1n,0n,0,"ceil").scaled,2n);
  assert.equal(run(3n,1n,1n,0n,0,"half-up").scaled,2n);
  assert.equal(run(3n,1n,1n,0n,0,"half-even").scaled,2n);
  assert.equal(run(0n,2n,2n,3n).numerator,-3n);
  assert.equal(run(0n,2n,2n,3n).denominator,2n);
  assert.equal(run(0n,2n,2n,3n,0,"truncate").scaled,-1n);
  assert.equal(run(0n,2n,2n,3n,0,"floor").scaled,-2n);
  assert.equal(run(0n,2n,2n,3n,0,"ceil").scaled,-1n);
  assert.equal(run(0n,2n,2n,3n,0,"half-up").scaled,-2n);
  assert.equal(run(0n,2n,2n,3n,0,"half-even").scaled,-2n);
});
test("G8 identidade casos=expostos*AR_e e |casos|<=expostos", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[3n,1n,1n,0n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.attributableRiskExposedDenominator,
      r.denominator*r.exposed*r.attributableRiskExposedNumerator);
    assert.ok((r.numerator<0n?-r.numerator:r.numerator)<=r.exposed*r.denominator);
    assert.ok(r.denominator>0n);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>casosAtribuiveisExpostosExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>casosAtribuiveisExpostosExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>casosAtribuiveisExpostosExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>casosAtribuiveisExpostosExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  casosAtribuiveisExpostosExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
