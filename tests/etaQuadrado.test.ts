import { test } from "node:test";
import assert from "node:assert/strict";
import { etaQuadrado, type EtaQuadradoGroup } from "../src/domain/etaQuadrado.js";

const run = (groups: EtaQuadradoGroup[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  etaQuadrado({ groups, scaleDigits, rounding });
const g = (countA: bigint, countB: bigint): EtaQuadradoGroup => ({ countA, countB });

test("G1 proporcional: eta2=0, p=1/2", () => {
  const r = run([g(1n, 1n), g(2n, 2n)]);
  assert.equal(r.numerator, 0n); assert.equal(r.denominator, 1n);
  assert.equal(r.proportionNumerator, 1n); assert.equal(r.proportionDenominator, 2n);
  assert.equal(r.classification, "zero");
  assert.equal(r.totalA, 3n); assert.equal(r.totalB, 3n);
});
test("G2 segregacao completa: eta2=1", () => {
  const r = run([g(10n, 0n), g(0n, 10n)]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "complete");
  const uneven = run([g(3n, 0n), g(0n, 7n), g(5n, 0n)]);
  assert.equal(uneven.numerator, 1n); assert.equal(uneven.denominator, 1n);
});
test("G3 simetrico 3/1 + 1/3: eta2=1/4", () => {
  const r = run([g(3n, 1n), g(1n, 3n)]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
  assert.equal(r.classification, "partial");
});
test("G4 assimetrico 2/0 + 1/1: eta2=1/3, p=3/4", () => {
  const r = run([g(2n, 0n), g(1n, 1n)]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 3n);
  assert.equal(r.proportionNumerator, 3n); assert.equal(r.proportionDenominator, 4n);
  assert.equal(r.totalA, 3n); assert.equal(r.totalB, 1n);
});
test("G5 invariancia de escala: todas as contagens x10 nao mudam eta2", () => {
  const a = run([g(2n, 0n), g(1n, 1n)]);
  const b = run([g(20n, 0n), g(10n, 10n)]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 dividir grupo proporcionalmente nao muda eta2", () => {
  const merged = run([g(2n, 2n), g(3n, 1n)]);
  const split = run([g(1n, 1n), g(1n, 1n), g(3n, 1n), g(0n, 0n)]);
  assert.equal(merged.numerator, split.numerator);
  assert.equal(merged.denominator, split.denominator);
});
test("G7 arredondamento: eta2=1/4, empate em scale 1, exato em scale 2", () => {
  const groups = [g(3n, 1n), g(1n, 3n)];
  assert.equal(run(groups, 1, "half-up").scaled, 3n);
  assert.equal(run(groups, 1, "half-even").scaled, 2n);
  assert.equal(run(groups, 1, "truncate").scaled, 2n);
  assert.equal(run(groups, 1, "floor").scaled, 2n);
  assert.equal(run(groups, 1, "ceil").scaled, 3n);
  assert.equal(run(groups, 2, "half-up").scaled, 25n);
  assert.equal(run(groups, 2, "half-up").isExactScaled, true);
});
test("G8 0 <= eta2 <= 1 e permutacao nao muda eta2", () => {
  const cases: EtaQuadradoGroup[][] = [
    [g(1n,1n), g(2n,2n)], [g(10n,0n), g(0n,10n)],
    [g(2n,5n), g(5n,2n), g(1n,9n)], [g(99n,1n), g(1n,99n)],
    [g(4n,4n), g(4n,4n), g(4n,4n)], [g(1n,100n), g(1n,1n)],
  ];
  for (const groups of cases) {
    const r = run(groups);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator);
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
  assert.throws(() => etaQuadrado({ groups: [g(1n,1n)], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => etaQuadrado({ groups: [g(1n,1n)], scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => etaQuadrado({ groups: [g(1n,1n)], scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const groups = [g(3n, 1n), g(1n, 3n)];
  run(groups);
  assert.deepEqual(groups, [g(3n, 1n), g(1n, 3n)]);
});
