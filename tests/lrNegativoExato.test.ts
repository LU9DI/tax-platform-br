import { test } from "node:test";
import assert from "node:assert/strict";
import { lrNegativoExato } from "../src/domain/lrNegativoExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  lrNegativoExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 um TP=TN=FP=FN=5: LR-=1", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "one"); assert.equal(r.scaled, 1000000n);
});
test("G2 abaixo 8/8/2/2: FNR 1/5, espec 4/5, LR-=1/4", () => {
  const r = run(8n, 8n, 2n, 2n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
  assert.equal(r.classification, "below-one");
  assert.equal(r.falseNegativeRateNumerator, 1n); assert.equal(r.falseNegativeRateDenominator, 5n);
  assert.equal(r.specificityNumerator, 4n); assert.equal(r.specificityDenominator, 5n);
});
test("G3 acima 2/2/8/8: LR-=4", () => {
  const r = run(2n, 2n, 8n, 8n);
  assert.equal(r.numerator, 4n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "above-one");
});
test("G4 zero FN=0 (TN>0): LR-=0/1; FP=0 permitido", () => {
  assert.equal(run(8n, 8n, 2n, 0n).classification, "zero");
  const r = run(2n, 8n, 0n, 8n); // FNR 4/5, espec 1 => 4/5
  assert.equal(r.numerator, 4n); assert.equal(r.denominator, 5n);
});
test("G5 invariancia de escala x10", () => {
  const a = run(8n, 6n, 2n, 4n), b = run(80n, 60n, 20n, 40n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 assimetrico 3/9/3/1: FNR 1/4, espec 3/4, LR-=1/3, totais", () => {
  const r = run(3n, 9n, 3n, 1n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 3n);
  assert.equal(r.positivesTotal, 4n); assert.equal(r.negativesTotal, 12n); assert.equal(r.total, 16n);
});
test("G7 arredondamento LR-=1/4=0.25", () => {
  assert.equal(run(8n, 8n, 2n, 2n, 2).scaled, 25n);
  assert.equal(run(8n, 8n, 2n, 2n, 2).isExactScaled, true);
  assert.equal(run(8n, 8n, 2n, 2n, 1, "half-up").scaled, 3n);
  assert.equal(run(8n, 8n, 2n, 2n, 1, "half-even").scaled, 2n);
  assert.equal(run(8n, 8n, 2n, 2n, 1, "truncate").scaled, 2n);
});
test("G8 identidade LR-*TN*(TP+FN)=FN*(TN+FP) exata", () => {
  for (const [tp, tn, fp, fn] of [[1n,9n,1n,1n],[9n,1n,9n,1n],[5n,5n,5n,0n],[3n,7n,2n,8n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.equal(r.numerator * r.denominatorProduct, r.numeratorProduct * r.denominator);
    assert.ok(r.numerator >= 0n && r.denominator > 0n);
  }
});
test("G9 malformados, infinito/indefinido e nao-mutacao", () => {
  assert.throws(() => run(-1n, 1n, 1n, 1n), RangeError);
  assert.throws(() => run(8n, 0n, 2n, 2n), RangeError); // infinita
  assert.throws(() => run(8n, 0n, 2n, 0n), RangeError); // 0/0
  assert.throws(() => run(0n, 8n, 2n, 0n), RangeError); // FNR indefinida
  assert.throws(() => lrNegativoExato({ truePositives: 1, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => lrNegativoExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => lrNegativoExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => lrNegativoExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  lrNegativoExato(input);
  assert.deepEqual(input, { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
