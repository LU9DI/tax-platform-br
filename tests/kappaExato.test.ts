import { test } from "node:test";
import assert from "node:assert/strict";
import { kappaExato } from "../src/domain/kappaExato.js";

const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  kappaExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });

test("G1 perfeito: kappa=1, po=1", () => {
  const r = run(10n, 10n, 0n, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.observedNumerator, 1n); assert.equal(r.classification, "perfect");
});
test("G2 acaso: TP=TN=FP=FN=5, kappa=0, pe=1/2", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "chance");
  assert.equal(r.expectedNumerator, 1n); assert.equal(r.expectedDenominator, 2n);
});
test("G3 positivo TP=8 TN=8 FP=2 FN=2: po=4/5 pe=1/2 kappa=3/5", () => {
  const r = run(8n, 8n, 2n, 2n);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 5n);
  assert.equal(r.classification, "positive");
});
test("G4 negativo TP=2 TN=2 FP=8 FN=8: kappa=-3/5", () => {
  const r = run(2n, 2n, 8n, 8n);
  assert.equal(r.numerator, -3n); assert.equal(r.denominator, 5n);
  assert.equal(r.classification, "negative");
});
test("G5 invariancia de escala x10 e troca FP/FN", () => {
  const a = run(8n, 6n, 2n, 4n); const b = run(80n, 60n, 20n, 40n);
  const c = run(8n, 6n, 4n, 2n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.equal(a.numerator, c.numerator); assert.equal(a.denominator, c.denominator);
});
test("G6 assimetrico TP=9 TN=1 FP=1 FN=0 confere po/pe auditaveis", () => {
  const r = run(9n, 1n, 1n, 0n); // N=11 po=10/11 pe=(10*9+1*2)/121=92/121 kappa=(110-92)/(121-92)=18/29
  assert.equal(r.numerator, 18n); assert.equal(r.denominator, 29n);
  assert.equal(r.observedNumerator, 10n); assert.equal(r.observedDenominator, 11n);
  assert.equal(r.expectedNumerator, 92n); assert.equal(r.expectedDenominator, 121n);
});
test("G7 arredondamento com sinal: kappa=3/5 e -3/5, scale 0/1", () => {
  assert.equal(run(8n, 8n, 2n, 2n, 1, "half-up").scaled, 6n);
  assert.equal(run(8n, 8n, 2n, 2n, 1, "half-up").isExactScaled, true);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "floor").scaled, -1n);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "ceil").scaled, 0n);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "truncate").scaled, 0n);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "half-up").scaled, -1n);
});
test("G8 -1 <= kappa <= 1 e identidade (po-pe)=(kappa)(1-pe)", () => {
  for (const [tp, tn, fp, fn] of [[1n,9n,1n,1n],[9n,1n,9n,1n],[0n,5n,5n,0n],[5n,0n,0n,5n],[3n,7n,2n,8n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.ok(r.numerator >= -r.denominator && r.numerator <= r.denominator);
    // po-pe = num/den * (1-pe), cross-multiplicado exato
    const lhs = (r.observedNumerator*r.expectedDenominator - r.expectedNumerator*r.observedDenominator)
      * r.denominator * r.expectedDenominator;
    const rhs = r.numerator * (r.expectedDenominator - r.expectedNumerator)
      * r.observedDenominator * r.expectedDenominator;
    assert.equal(lhs, rhs);
  }
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run(-1n, 1n, 1n, 1n), RangeError);
  assert.throws(() => run(0n, 0n, 0n, 0n), RangeError);
  assert.throws(() => run(10n, 0n, 0n, 0n), RangeError); // pe=1
  assert.throws(() => kappaExato({ truePositives: 1, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => kappaExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => kappaExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => kappaExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  kappaExato(input);
  assert.deepEqual(input, { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
