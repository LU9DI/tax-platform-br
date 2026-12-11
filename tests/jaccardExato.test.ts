import { test } from "node:test";
import assert from "node:assert/strict";
import { jaccardExato } from "../src/domain/jaccardExato.js";

const run = (tp: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  jaccardExato({ truePositives: tp, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });

test("G1 perfeito: J=1, distancia=0", () => {
  const r = run(10n, 0n, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.distanceNumerator, 0n); assert.equal(r.union, 10n);
  assert.equal(r.classification, "perfect");
});
test("G2 zero: TP=0, J=0, distancia=1", () => {
  const r = run(0n, 3n, 5n);
  assert.equal(r.numerator, 0n); assert.equal(r.denominator, 1n);
  assert.equal(r.distanceNumerator, 1n); assert.equal(r.distanceDenominator, 1n);
  assert.equal(r.classification, "zero");
});
test("G3 simetrico TP=2 FP=1 FN=1: J=1/2, distancia=1/2", () => {
  const r = run(2n, 1n, 1n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.distanceNumerator, 1n); assert.equal(r.distanceDenominator, 2n);
  assert.equal(r.classification, "partial");
});
test("G4 assimetrico TP=3 FP=1 FN=0: J=3/4, distancia=1/4", () => {
  const r = run(3n, 1n, 0n);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 4n);
  assert.equal(r.distanceNumerator, 1n); assert.equal(r.distanceDenominator, 4n);
});
test("G5 invariancia de escala x10", () => {
  const a = run(2n, 1n, 3n); const b = run(20n, 10n, 30n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.equal(b.union, 60n);
});
test("G6 trocar FP/FN nao muda J nem distancia", () => {
  const a = run(4n, 1n, 3n); const b = run(4n, 3n, 1n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.equal(a.distanceNumerator, b.distanceNumerator);
  assert.equal(a.distanceDenominator, b.distanceDenominator);
});
test("G7 arredondamento: J=3/4, empate scale 1, exato scale 2", () => {
  assert.equal(run(3n, 1n, 0n, 1, "half-up").scaled, 8n);
  assert.equal(run(3n, 1n, 0n, 1, "half-even").scaled, 8n);
  assert.equal(run(3n, 1n, 0n, 1, "truncate").scaled, 7n);
  assert.equal(run(3n, 1n, 0n, 1, "floor").scaled, 7n);
  assert.equal(run(3n, 1n, 0n, 1, "ceil").scaled, 8n);
  assert.equal(run(3n, 1n, 0n, 2, "half-up").scaled, 75n);
  assert.equal(run(3n, 1n, 0n, 2, "half-up").isExactScaled, true);
});
test("G8 J + distancia = 1 e 0 <= J <= 1", () => {
  for (const [tp, fp, fn] of [[1n,9n,1n],[9n,1n,9n],[1n,1n,100n],[100n,1n,1n],[0n,1n,1n]] as const) {
    const r = run(tp, fp, fn);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator);
    // num/den + dNum/dDen == 1  <=>  num*dDen + dNum*den == den*dDen
    assert.equal(r.numerator*r.distanceDenominator + r.distanceNumerator*r.denominator,
      r.denominator*r.distanceDenominator);
  }
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run(-1n, 1n, 1n), RangeError);
  assert.throws(() => run(0n, 0n, 0n), RangeError);
  assert.throws(() => jaccardExato({ truePositives: 1, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => jaccardExato({ truePositives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => jaccardExato({ truePositives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => jaccardExato({ truePositives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 3n, falsePositives: 1n, falseNegatives: 0n, scaleDigits: 6, rounding: "half-up" as const };
  jaccardExato(input);
  assert.deepEqual(input, { truePositives: 3n, falsePositives: 1n, falseNegatives: 0n, scaleDigits: 6, rounding: "half-up" });
});
