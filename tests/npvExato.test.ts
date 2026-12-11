import { test } from "node:test";
import assert from "node:assert/strict";
import { npvExato } from "../src/domain/npvExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  npvExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 metade TN=FN=5: NPV=1/2, FOR=1/2", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "half"); assert.equal(r.scaled, 500000n);
  assert.equal(r.falseOmissionRateNumerator, 1n); assert.equal(r.falseOmissionRateDenominator, 2n);
});
test("G2 acima 2/8/2/2: NPV=4/5, FOR=1/5", () => {
  const r = run(2n, 8n, 2n, 2n);
  assert.equal(r.numerator, 4n); assert.equal(r.denominator, 5n);
  assert.equal(r.classification, "above-half");
  assert.equal(r.falseOmissionRateNumerator, 1n); assert.equal(r.falseOmissionRateDenominator, 5n);
});
test("G3 abaixo 8/2/2/8: NPV=1/5", () => {
  const r = run(8n, 2n, 2n, 8n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 5n);
  assert.equal(r.classification, "below-half");
});
test("G4 extremos: FN=0,TN>0 => 1; TN=0,FN>0 => 0", () => {
  assert.equal(run(8n, 8n, 2n, 0n).classification, "one");
  const r = run(8n, 0n, 2n, 8n);
  assert.equal(r.classification, "zero");
  assert.equal(r.falseOmissionRateNumerator, 1n); assert.equal(r.falseOmissionRateDenominator, 1n);
});
test("G5 invariancia de escala x10 e TP/FP nao afetam NPV", () => {
  const a = run(6n, 8n, 4n, 2n), b = run(1n, 80n, 99n, 20n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 assimetrico 9/3/1/6: NPV=1/3, totais", () => {
  const r = run(9n, 3n, 1n, 6n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 3n);
  assert.equal(r.predictedNegativesTotal, 9n); assert.equal(r.total, 19n);
});
test("G7 arredondamento NPV=1/4=0.25", () => {
  assert.equal(run(8n, 1n, 2n, 3n, 2).scaled, 25n);
  assert.equal(run(8n, 1n, 2n, 3n, 2).isExactScaled, true);
  assert.equal(run(8n, 1n, 2n, 3n, 1, "half-up").scaled, 3n);
  assert.equal(run(8n, 1n, 2n, 3n, 1, "half-even").scaled, 2n);
  assert.equal(run(8n, 1n, 2n, 3n, 1, "truncate").scaled, 2n);
});
test("G8 identidades NPV+FOR=1 e NPV*(TN+FN)=TN exatas", () => {
  for (const [tp, tn, fp, fn] of [[1n,1n,1n,9n],[9n,9n,1n,1n],[5n,5n,5n,0n],[7n,0n,8n,2n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.equal(r.numerator * r.falseOmissionRateDenominator + r.falseOmissionRateNumerator * r.denominator,
      r.denominator * r.falseOmissionRateDenominator);
    assert.equal(r.numerator * r.predictedNegativesTotal, tn * r.denominator);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator && r.denominator > 0n);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(() => run(1n, -1n, 1n, 1n), RangeError);
  assert.throws(() => run(8n, 0n, 2n, 0n), RangeError); // NPV indefinida
  assert.throws(() => npvExato({ truePositives: 1n, trueNegatives: 1, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => npvExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => npvExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => npvExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 2n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  npvExato(input);
  assert.deepEqual(input, { truePositives: 2n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
