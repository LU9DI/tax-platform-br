import { test } from "node:test";
import assert from "node:assert/strict";
import { dorExata } from "../src/domain/dorExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  dorExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 um TP=TN=FP=FN=5: DOR=1", () => {
  const r = run(5n, 5n, 5n, 5n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "one"); assert.equal(r.scaled, 1000000n);
});
test("G2 acima 8/8/2/2: DOR=64/4=16", () => {
  const r = run(8n, 8n, 2n, 2n);
  assert.equal(r.numerator, 16n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "above-one");
  assert.equal(r.concordantProduct, 64n); assert.equal(r.discordantProduct, 4n);
});
test("G3 abaixo 2/2/8/8: DOR=1/16", () => {
  const r = run(2n, 2n, 8n, 8n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 16n);
  assert.equal(r.classification, "below-one");
});
test("G4 zero TP=0 ou TN=0 (FP,FN>0): DOR=0/1", () => {
  assert.equal(run(0n, 8n, 2n, 2n).classification, "zero");
  const r = run(8n, 0n, 2n, 2n);
  assert.equal(r.numerator, 0n); assert.equal(r.denominator, 1n);
});
test("G5 invariancia escala x10 e troca de classes", () => {
  const a = run(8n, 6n, 2n, 4n), b = run(80n, 60n, 20n, 40n), c = run(6n, 8n, 4n, 2n);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.equal(a.numerator, c.numerator); assert.equal(a.denominator, c.denominator);
});
test("G6 assimetrico 9/3/1/3: DOR=27/3=9, totais", () => {
  const r = run(9n, 3n, 1n, 3n);
  assert.equal(r.numerator, 9n);
  assert.equal(r.positivesTotal, 12n); assert.equal(r.negativesTotal, 4n); assert.equal(r.total, 16n);
});
test("G7 arredondamento DOR=1/16=0.0625", () => {
  assert.equal(run(2n, 2n, 8n, 8n, 4).scaled, 625n);
  assert.equal(run(2n, 2n, 8n, 8n, 4).isExactScaled, true);
  assert.equal(run(2n, 2n, 8n, 8n, 2, "half-up").scaled, 6n);
  assert.equal(run(2n, 2n, 8n, 8n, 2, "ceil").scaled, 7n);
  assert.equal(run(2n, 2n, 8n, 8n, 3, "half-even").scaled, 62n);
});
test("G8 identidade DOR*FP*FN=TP*TN exata", () => {
  for (const [tp, tn, fp, fn] of [[1n,9n,1n,1n],[9n,1n,9n,1n],[0n,5n,5n,5n],[3n,7n,2n,8n]] as const) {
    const r = run(tp, tn, fp, fn);
    assert.equal(r.numerator * r.discordantProduct, r.concordantProduct * r.denominator);
    assert.ok(r.numerator >= 0n && r.denominator > 0n);
  }
});
test("G9 malformados, infinito/indefinido e nao-mutacao", () => {
  assert.throws(() => run(-1n, 1n, 1n, 1n), RangeError);
  assert.throws(() => run(8n, 8n, 0n, 2n), RangeError); // infinita
  assert.throws(() => run(0n, 0n, 0n, 0n), RangeError); // 0/0
  assert.throws(() => dorExata({ truePositives: 1, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up" } as never), TypeError);
  assert.throws(() => dorExata({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => dorExata({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => dorExata({ truePositives: 1n, trueNegatives: 1n, falsePositives: 1n, falseNegatives: 1n, scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const input = { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" as const };
  dorExata(input);
  assert.deepEqual(input, { truePositives: 8n, trueNegatives: 8n, falsePositives: 2n, falseNegatives: 2n, scaleDigits: 6, rounding: "half-up" });
});
