import { test } from "node:test";
import assert from "node:assert/strict";
import { lrPositivoExato } from "../src/domain/lrPositivoExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  lrPositivoExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 um TP=TN=FP=FN=5: LR+=1", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "one"); assert.equal(r.scaled, 1000000n);
});
test("G2 acima 8/8/2/2: sens 4/5, FPR 1/5, LR+=4", () => {
  const r = run(8n, 8n, 2n, 2n);
  assert.equal(r.numerator, 4n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "above-one");
  assert.equal(r.sensitivityNumerator, 4n); assert.equal(r.sensitivityDenominator, 5n);
  assert.equal(r.falsePositiveRateNumerator, 1n); assert.equal(r.falsePositiveRateDenominator, 5n);
});
test("G3 abaixo 2/2/8/8: LR+=1/4", () => {
  const r = run(2n, 2n, 8n, 8n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
  assert.equal(r.classification, "below-one");
});
test("G4 zero TP=0 (FP>0): LR+=0/1; TN=0 permitido", () => {
  assert.equal(run(0n, 8n, 2n, 2n).classification, "zero");
  const r = run(8n, 0n, 2n, 2n); // sens 4/5, FPR 1 => 4/5
  assert.equal(r.numerator, 4n); assert.equal(r.denominator, 5n);
});
test("G5 invariancia de escala x10", () => {
  const a = run(8n, 6n, 2n, 4n), b = run(80n, 60n, 20n, 40n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 assimetrico 9/3/1/3: sens 3/4, FPR 1/4, LR+=3, totais", () => {
  const r = run(9n, 3n, 1n, 3n);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 1n);
  assert.equal(r.positivesTotal, 12n); assert.equal(r.negativesTotal, 4n); assert.equal(r.total, 16n);
});
test("G7 arredondamento LR+=1/4=0.25", () => {
  assert.equal(run(2n, 2n, 8n, 8n, 2).scaled, 25n);
  assert.equal(run(2n, 2n, 8n, 8n, 2).isExactScaled, true);
  assert.equal(run(2n, 2n, 8n, 8n, 1, "half-up").scaled, 3n);
  assert.equal(run(2n, 2n, 8n, 8n, 1, "half-even").scaled, 2n);
  assert.equal(run(2n, 2n, 8n, 8n, 1, "truncate").scaled, 2n);
});
test("G8 identidade LR+*FP*(TP+FN)=TP*(TN+FP) exata", () => {
  for (const [tp, tn, fp, fn] of [[1n,9n,1n,1n],[9n,1n,9n,1n],[0n,5n,5n,5n],[3n,7n,2n,8n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.equal(r.numerator * r.denominatorProduct, r.numeratorProduct * r.denominator);
    assert.ok(r.numerator >= 0n && r.denominator > 0n);
  }
});
test("G9 malformados, infinito/indefinido e nao-mutacao", () => {
  assert.throws(() => run(-1n, 1n, 1n, 1n), RangeError);
  assert.throws(() => run(8n, 8n, 0n, 2n), RangeError); // infinita
  assert.throws(() => run(0n, 8n, 0n, 2n), RangeError); // 0/0
  assert.throws(() => run(0n, 8n, 2n, 0n), RangeError); // sens indefinida
  assert.throws(() => lrPositivoExato({ truePositives: 1, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => lrPositivoExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => lrPositivoExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => lrPositivoExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  lrPositivoExato(input);
  assert.deepEqual(input, { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
