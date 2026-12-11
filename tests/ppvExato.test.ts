import { test } from "node:test";
import assert from "node:assert/strict";
import { ppvExato } from "../src/domain/ppvExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  ppvExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 metade TP=FP=5: PPV=1/2, FDR=1/2", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "half"); assert.equal(r.scaled, 500000n);
  assert.equal(r.falseDiscoveryRateNumerator, 1n); assert.equal(r.falseDiscoveryRateDenominator, 2n);
});
test("G2 acima 8/8/2/2: PPV=4/5, FDR=1/5", () => {
  const r = run(8n, 8n, 2n, 2n);
  assert.equal(r.numerator, 4n); assert.equal(r.denominator, 5n);
  assert.equal(r.classification, "above-half");
  assert.equal(r.falseDiscoveryRateNumerator, 1n); assert.equal(r.falseDiscoveryRateDenominator, 5n);
});
test("G3 abaixo 2/8/8/2: PPV=1/5", () => {
  const r = run(2n, 8n, 8n, 2n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 5n);
  assert.equal(r.classification, "below-half");
});
test("G4 extremos: FP=0,TP>0 => 1; TP=0,FP>0 => 0", () => {
  assert.equal(run(8n, 8n, 0n, 2n).classification, "one");
  const r = run(0n, 8n, 2n, 8n);
  assert.equal(r.classification, "zero");
  assert.equal(r.falseDiscoveryRateNumerator, 1n); assert.equal(r.falseDiscoveryRateDenominator, 1n);
});
test("G5 invariancia de escala x10 e TN/FN nao afetam PPV", () => {
  const a = run(8n, 6n, 2n, 4n), b = run(80n, 1n, 20n, 99n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 assimetrico 3/9/6/1: PPV=1/3, totais", () => {
  const r = run(3n, 9n, 6n, 1n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 3n);
  assert.equal(r.predictedPositivesTotal, 9n); assert.equal(r.total, 19n);
});
test("G7 arredondamento PPV=1/4=0.25", () => {
  assert.equal(run(1n, 8n, 3n, 2n, 2).scaled, 25n);
  assert.equal(run(1n, 8n, 3n, 2n, 2).isExactScaled, true);
  assert.equal(run(1n, 8n, 3n, 2n, 1, "half-up").scaled, 3n);
  assert.equal(run(1n, 8n, 3n, 2n, 1, "half-even").scaled, 2n);
  assert.equal(run(1n, 8n, 3n, 2n, 1, "truncate").scaled, 2n);
});
test("G8 identidades PPV+FDR=1 e PPV*(TP+FP)=TP exatas", () => {
  for (const [tp, tn, fp, fn] of [[1n,9n,1n,1n],[9n,1n,9n,1n],[5n,5n,0n,5n],[0n,7n,2n,8n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.equal(r.numerator * r.falseDiscoveryRateDenominator + r.falseDiscoveryRateNumerator * r.denominator,
      r.denominator * r.falseDiscoveryRateDenominator);
    assert.equal(r.numerator * r.predictedPositivesTotal, tp * r.denominator);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator && r.denominator > 0n);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(() => run(-1n, 1n, 1n, 1n), RangeError);
  assert.throws(() => run(0n, 8n, 0n, 2n), RangeError); // PPV indefinida
  assert.throws(() => ppvExato({ truePositives: 1, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => ppvExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => ppvExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => ppvExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  ppvExato(input);
  assert.deepEqual(input, { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
