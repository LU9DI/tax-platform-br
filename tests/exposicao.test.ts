import { test } from "node:test";
import assert from "node:assert/strict";
import { exposicao, type ExposicaoGroup } from "../src/domain/exposicao.js";

const run = (groups: ExposicaoGroup[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  exposicao({ groups, scaleDigits, rounding });
const g = (countA: bigint, countB: bigint): ExposicaoGroup => ({ countA, countB });

test("G1 proporcional: E=baseline=1/2", () => {
  const r = run([g(1n, 1n), g(2n, 2n)]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.baselineNumerator, 1n); assert.equal(r.baselineDenominator, 2n);
  assert.equal(r.classification, "proportional");
  assert.equal(r.totalA, 3n); assert.equal(r.totalB, 3n);
});
test("G2 exposicao zero: E=0, inclusive B=0", () => {
  const r = run([g(10n, 0n), g(0n, 10n)]);
  assert.equal(r.numerator, 0n); assert.equal(r.denominator, 1n);
  assert.equal(r.baselineNumerator, 1n); assert.equal(r.baselineDenominator, 2n);
  assert.equal(r.classification, "zero");
  const only = run([g(5n, 0n)]);
  assert.equal(only.numerator, 0n); assert.equal(only.totalB, 0n);
  assert.equal(only.baselineNumerator, 0n);
  assert.equal(only.classification, "zero");
});
test("G3 simetrico 3/1 + 1/3: E=3/8, baseline 1/2", () => {
  const r = run([g(3n, 1n), g(1n, 3n)]);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 8n);
  assert.equal(r.baselineNumerator, 1n); assert.equal(r.baselineDenominator, 2n);
  assert.equal(r.classification, "below-proportional");
});
test("G4 assimetrico 2/0 + 1/1: E=1/6, baseline 1/4", () => {
  const r = run([g(2n, 0n), g(1n, 1n)]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 6n);
  assert.equal(r.baselineNumerator, 1n); assert.equal(r.baselineDenominator, 4n);
  assert.equal(r.totalA, 3n); assert.equal(r.totalB, 1n);
});
test("G5 invariancia de escala: todas as contagens x10 nao mudam E", () => {
  const a = run([g(2n, 0n), g(1n, 1n)]);
  const b = run([g(20n, 0n), g(10n, 10n)]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 dividir grupo proporcionalmente nao muda E", () => {
  const merged = run([g(2n, 2n), g(3n, 1n)]);
  const split = run([g(1n, 1n), g(1n, 1n), g(3n, 1n), g(0n, 0n)]);
  assert.equal(merged.numerator, split.numerator);
  assert.equal(merged.denominator, split.denominator);
});
test("G7 arredondamento: E=3/8, empate em scale 2, exato em scale 3", () => {
  const groups = [g(3n, 1n), g(1n, 3n)];
  assert.equal(run(groups, 2, "half-up").scaled, 38n);
  assert.equal(run(groups, 2, "half-even").scaled, 38n);
  assert.equal(run(groups, 2, "truncate").scaled, 37n);
  assert.equal(run(groups, 2, "floor").scaled, 37n);
  assert.equal(run(groups, 2, "ceil").scaled, 38n);
  assert.equal(run(groups, 3, "half-up").scaled, 375n);
  assert.equal(run(groups, 3, "half-up").isExactScaled, true);
});
test("G8 0 <= E <= baseline, E < 1 e permutacao nao muda E", () => {
  const cases: ExposicaoGroup[][] = [
    [g(1n,1n), g(2n,2n)], [g(10n,0n), g(0n,10n)],
    [g(2n,5n), g(5n,2n), g(1n,9n)], [g(99n,1n), g(1n,99n)],
    [g(4n,4n), g(4n,4n), g(4n,4n)], [g(1n,100n), g(1n,1n)],
  ];
  for (const groups of cases) {
    const r = run(groups);
    assert.ok(r.numerator >= 0n && r.numerator < r.denominator);
    assert.ok(r.numerator * r.baselineDenominator <=
      r.baselineNumerator * r.denominator);
  }
  const a = run([g(1n,9n), g(2n,5n), g(5n,2n)]);
  const b = run([g(2n,5n), g(5n,2n), g(1n,9n)]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run([]), TypeError);
  assert.throws(() => run([g(-1n, 1n)]), RangeError);
  assert.throws(() => run([g(1n, -1n)]), RangeError);
  assert.throws(() => run([g(0n, 1n), g(0n, 1n)]), RangeError);
  assert.throws(() => run([{ countA: 1, countB: 1n } as never]), TypeError);
  assert.throws(() => run([{ countA: 1n, countB: 1n, extra: 1 } as never]), TypeError);
  assert.throws(() => exposicao({ groups: [g(1n,1n)], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => exposicao({ groups: [g(1n,1n)], scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => exposicao({ groups: [g(1n,1n)], scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const groups = [g(3n, 1n), g(1n, 3n)];
  run(groups);
  assert.deepEqual(groups, [g(3n, 1n), g(1n, 3n)]);
});
