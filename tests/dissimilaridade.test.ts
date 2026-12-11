import { test } from "node:test";
import assert from "node:assert/strict";
import { dissimilaridade, type DissimilaridadeGroup } from "../src/domain/dissimilaridade.js";

const run = (groups: DissimilaridadeGroup[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  dissimilaridade({ groups, scaleDigits, rounding });
const g = (countA: bigint, countB: bigint): DissimilaridadeGroup => ({ countA, countB });

test("G1 proporcional: D=0", () => {
  const r = run([g(1n, 1n), g(2n, 2n)]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
  assert.equal(r.totalA, 3n); assert.equal(r.totalB, 3n);
});
test("G2 segregacao completa: T=200, D=1", () => {
  const r = run([g(10n, 0n), g(0n, 10n)]);
  assert.equal(r.absoluteNumerator, 200n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "complete");
});
test("G3 simetrico 3/1 + 1/3: T=16, D=1/2", () => {
  const r = run([g(3n, 1n), g(1n, 3n)]);
  assert.equal(r.absoluteNumerator, 16n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "partial");
});
test("G4 assimetrico 2/0 + 1/1: T=4, D=2/3", () => {
  const r = run([g(2n, 0n), g(1n, 1n)]);
  assert.equal(r.absoluteNumerator, 4n);
  assert.equal(r.numerator, 2n); assert.equal(r.denominator, 3n);
  assert.equal(r.totalA, 3n); assert.equal(r.totalB, 1n);
});
test("G5 invariancia de escala: A x10 e B x7 nao mudam D", () => {
  const a = run([g(2n, 0n), g(1n, 1n)]);
  const b = run([g(20n, 0n), g(10n, 7n)]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 dividir grupo proporcionalmente nao muda D", () => {
  const merged = run([g(3n, 1n), g(1n, 3n)]);
  const split = run([g(3n, 1n), g(1n, 3n), g(0n, 0n)]);
  assert.equal(merged.numerator, split.numerator);
  assert.equal(merged.denominator, split.denominator);
});
test("G7 arredondamento: D=1/2, empate em scale 0, exato em scale 2", () => {
  const groups = [g(3n, 1n), g(1n, 3n)];
  assert.equal(run(groups, 0, "half-up").scaled, 1n);
  assert.equal(run(groups, 0, "half-even").scaled, 0n);
  assert.equal(run(groups, 0, "truncate").scaled, 0n);
  assert.equal(run(groups, 0, "floor").scaled, 0n);
  assert.equal(run(groups, 0, "ceil").scaled, 1n);
  assert.equal(run(groups, 2, "half-up").scaled, 50n);
  assert.equal(run(groups, 2, "half-up").isExactScaled, true);
});
test("G8 identidade D*2AB=T, 0<=D<=1, permutacao e troca A/B nao mudam D", () => {
  const cases: DissimilaridadeGroup[][] = [
    [g(1n,1n), g(2n,2n)], [g(10n,0n), g(0n,10n)],
    [g(2n,5n), g(5n,2n), g(1n,9n)], [g(99n,1n), g(1n,99n)],
    [g(4n,4n), g(4n,4n), g(4n,4n)],
  ];
  for (const groups of cases) {
    const r = run(groups);
    assert.equal(r.numerator * 2n * r.totalA * r.totalB,
      r.absoluteNumerator * r.denominator);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator);
    const swapped = run(groups.map((x) => g(x.countB, x.countA)));
    assert.equal(r.numerator, swapped.numerator);
    assert.equal(r.denominator, swapped.denominator);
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
  assert.throws(() => run([g(1n, 0n), g(1n, 0n)]), RangeError);
  assert.throws(() => run([{ countA: 1, countB: 1n } as never]), TypeError);
  assert.throws(() => run([{ countA: 1n, countB: 1n, extra: 1 } as never]), TypeError);
  assert.throws(() => dissimilaridade({ groups: [g(1n,1n)], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => dissimilaridade({ groups: [g(1n,1n)], scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => dissimilaridade({ groups: [g(1n,1n)], scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const groups = [g(3n, 1n), g(1n, 3n)];
  run(groups);
  assert.deepEqual(groups, [g(3n, 1n), g(1n, 3n)]);
});
