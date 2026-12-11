import { test } from "node:test";
import assert from "node:assert/strict";
import { youdenExato } from "../src/domain/youdenExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  youdenExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 perfeito FP=FN=0: J=1 sens=esp=1", () => {
  const r = run(10n, 10n, 0n, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "perfect"); assert.equal(r.sensitivityNumerator, 1n);
});
test("G2 zero TP=TN=FP=FN=5: J=0", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
});
test("G3 positivo 8/8/2/2: sens=esp=4/5 J=3/5", () => {
  const r = run(8n, 8n, 2n, 2n);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 5n);
  assert.equal(r.specificityNumerator, 4n); assert.equal(r.specificityDenominator, 5n);
});
test("G4 negativo 2/2/8/8: J=-3/5; pior caso 0/0/5/5: J=-1", () => {
  assert.equal(run(2n, 2n, 8n, 8n).numerator, -3n);
  const r = run(0n, 0n, 5n, 5n);
  assert.equal(r.numerator, -1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "negative");
});
test("G5 invariancia escala x10 e troca de classes TP<->TN, FP<->FN", () => {
  const a = run(8n, 6n, 2n, 4n), b = run(80n, 60n, 20n, 40n), c = run(6n, 8n, 4n, 2n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.equal(a.numerator, c.numerator); assert.equal(a.denominator, c.denominator);
});
test("G6 assimetrico 9/1/1/0: J=1/2, sens=1, esp=1/2", () => {
  const r = run(9n, 1n, 1n, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.positivesTotal, 9n); assert.equal(r.negativesTotal, 2n); assert.equal(r.total, 11n);
});
test("G7 arredondamento com sinal J=3/5 e -3/5", () => {
  assert.equal(run(8n, 8n, 2n, 2n, 1).scaled, 6n);
  assert.equal(run(8n, 8n, 2n, 2n, 1).isExactScaled, true);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "floor").scaled, -1n);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "ceil").scaled, 0n);
  assert.equal(run(2n, 2n, 8n, 8n, 0, "half-up").scaled, -1n);
});
test("G8 -1<=J<=1 e J=sens+esp-1 exato", () => {
  for (const [tp, tn, fp, fn] of [[1n,9n,1n,1n],[9n,1n,9n,1n],[0n,5n,5n,5n],[3n,7n,2n,8n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.ok(r.numerator >= -r.denominator && r.numerator <= r.denominator);
    // sens+esp-1 = J, denominador comum exato
    const lhs = (r.sensitivityNumerator*r.specificityDenominator
      + r.specificityNumerator*r.sensitivityDenominator
      - r.sensitivityDenominator*r.specificityDenominator) * r.denominator;
    const rhs = r.numerator * r.sensitivityDenominator * r.specificityDenominator;
    assert.equal(lhs, rhs);
  }
});
test("G9 malformados e nao-mutacao", () => {
  assert.throws(() => run(-1n, 1n, 1n, 1n), RangeError);
  assert.throws(() => run(0n, 5n, 5n, 0n), RangeError); // sem positivos
  assert.throws(() => run(5n, 0n, 0n, 5n), RangeError); // sem negativos
  assert.throws(() => youdenExato({ truePositives: 1, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => youdenExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => youdenExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => youdenExato({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  youdenExato(input);
  assert.deepEqual(input, { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
