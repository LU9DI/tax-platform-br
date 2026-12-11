import { test } from "node:test";
import assert from "node:assert/strict";
import { f1Exato } from "../src/domain/f1Exato.js";

const run = (tp: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  f1Exato({ truePositives: tp, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });

test("G1 perfeito: F1=P=R=1", () => {
  const r = run(10n, 0n, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.precisionNumerator, 1n); assert.equal(r.recallNumerator, 1n);
  assert.equal(r.classification, "perfect");
});
test("G2 zero: TP=0, F1=P=R=0", () => {
  const r = run(0n, 3n, 5n);
  assert.equal(r.numerator, 0n); assert.equal(r.denominator, 1n);
  assert.equal(r.precisionNumerator, 0n); assert.equal(r.recallNumerator, 0n);
  assert.equal(r.classification, "zero");
});
test("G3 simetrico TP=3 FP=1 FN=1: F1=P=R=3/4", () => {
  const r = run(3n, 1n, 1n);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 4n);
  assert.equal(r.precisionNumerator, 3n); assert.equal(r.precisionDenominator, 4n);
  assert.equal(r.recallNumerator, 3n); assert.equal(r.recallDenominator, 4n);
  assert.equal(r.classification, "partial");
});
test("G4 assimetrico TP=2 FP=0 FN=2: P=1, R=1/2, F1=2/3", () => {
  const r = run(2n, 0n, 2n);
  assert.equal(r.numerator, 2n); assert.equal(r.denominator, 3n);
  assert.equal(r.precisionNumerator, 1n); assert.equal(r.precisionDenominator, 1n);
  assert.equal(r.recallNumerator, 1n); assert.equal(r.recallDenominator, 2n);
});
test("G5 invariancia de escala x10", () => {
  const a = run(2n, 1n, 3n); const b = run(20n, 10n, 30n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 trocar FP/FN nao muda F1, troca P/R", () => {
  const a = run(4n, 1n, 3n); const b = run(4n, 3n, 1n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.equal(a.precisionNumerator, b.recallNumerator);
  assert.equal(a.precisionDenominator, b.recallDenominator);
});
test("G7 arredondamento: F1=3/4, empate scale 1, exato scale 2", () => {
  assert.equal(run(3n, 1n, 1n, 1, "half-up").scaled, 8n);
  assert.equal(run(3n, 1n, 1n, 1, "half-even").scaled, 8n);
  assert.equal(run(3n, 1n, 1n, 1, "truncate").scaled, 7n);
  assert.equal(run(3n, 1n, 1n, 1, "floor").scaled, 7n);
  assert.equal(run(3n, 1n, 1n, 1, "ceil").scaled, 8n);
  assert.equal(run(3n, 1n, 1n, 2, "half-up").scaled, 75n);
  assert.equal(run(3n, 1n, 1n, 2, "half-up").isExactScaled, true);
});
test("G8 0 <= F1,P,R <= 1", () => {
  for (const [tp, fp, fn] of [[1n,9n,1n],[9n,1n,9n],[1n,1n,100n],[100n,1n,1n],[0n,1n,1n]] as const) {
    const r = run(tp, fp, fn);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator);
    assert.ok(r.precisionNumerator <= r.precisionDenominator);
    assert.ok(r.recallNumerator <= r.recallDenominator);
  }
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run(-1n, 1n, 1n), RangeError);
  assert.throws(() => run(0n, 0n, 1n), RangeError);
  assert.throws(() => run(0n, 1n, 0n), RangeError);
  assert.throws(() => f1Exato({ truePositives: 1, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => f1Exato({ truePositives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => f1Exato({ truePositives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => f1Exato({ truePositives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 3n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 6, rounding: "half-up" as const };
  f1Exato(input);
  assert.deepEqual(input, { truePositives: 3n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 6, rounding: "half-up" });
});
