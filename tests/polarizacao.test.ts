import { test } from "node:test";
import assert from "node:assert/strict";
import { polarizacao, type PolarizacaoGroup } from "../src/domain/polarizacao.js";

const run = (groups: PolarizacaoGroup[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  polarizacao({ groups, scaleDigits, rounding });
const g = (count: bigint, valueCents: bigint): PolarizacaoGroup => ({ count, valueCents });

test("G1 grupo unico: P=0, mu=100", () => {
  const r = run([g(2n, 100n)]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
  assert.equal(r.meanNumerator, 100n); assert.equal(r.meanDenominator, 1n);
});
test("G2 dois iguais 0/100: T=200, P=1/2", () => {
  const r = run([g(1n, 0n), g(1n, 100n)]);
  assert.equal(r.alienationNumerator, 200n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "positive");
});
test("G3 100/300 iguais: P=1/4", () => {
  const r = run([g(1n, 100n), g(1n, 300n)]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
});
test("G4 assimetrico 3@0 + 1@100: T=1200, P=3/4", () => {
  const r = run([g(3n, 0n), g(1n, 100n)]);
  assert.equal(r.alienationNumerator, 1200n);
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 4n);
  assert.equal(r.totalCount, 4n); assert.equal(r.sumCents, 100n);
});
test("G5 invariancia de escala: valores x10 nao mudam P", () => {
  const a = run([g(3n, 0n), g(1n, 100n)]);
  const b = run([g(3n, 0n), g(1n, 1000n)]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 identificacao: fundir mesmo valor eleva P (1/2 > 1/4)", () => {
  const merged = run([g(2n, 0n), g(2n, 100n)]);
  const split = run([g(1n, 0n), g(1n, 0n), g(1n, 100n), g(1n, 100n)]);
  assert.equal(merged.numerator, 1n); assert.equal(merged.denominator, 2n);
  assert.equal(split.numerator, 1n); assert.equal(split.denominator, 4n);
});
test("G7 arredondamento: P=1/2, scale 0 e exato em scale 1", () => {
  const groups = [g(1n, 0n), g(1n, 100n)];
  assert.equal(run(groups, 0, "half-up").scaled, 1n);
  assert.equal(run(groups, 0, "half-even").scaled, 0n);
  assert.equal(run(groups, 0, "truncate").scaled, 0n);
  assert.equal(run(groups, 0, "floor").scaled, 0n);
  assert.equal(run(groups, 0, "ceil").scaled, 1n);
  assert.equal(run(groups, 1, "half-up").scaled, 5n);
  assert.equal(run(groups, 1, "half-up").isExactScaled, true);
});
test("G8 identidade P*N^2*S=T, 0<=P<=1 e permutacao nao muda P", () => {
  const cases: PolarizacaoGroup[][] = [
    [g(1n,0n), g(1n,100n)], [g(3n,0n), g(1n,100n)],
    [g(2n,50n), g(5n,200n), g(1n,900n)], [g(99n,0n), g(1n,100n)],
    [g(4n,10n), g(4n,10n), g(4n,10n)],
  ];
  for (const groups of cases) {
    const r = run(groups);
    assert.equal(r.numerator * r.totalCount * r.totalCount * r.sumCents,
      r.alienationNumerator * r.denominator);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator);
  }
  const a = run([g(1n,900n), g(2n,50n), g(5n,200n)]);
  const b = run([g(2n,50n), g(5n,200n), g(1n,900n)]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run([]), TypeError);
  assert.throws(() => run([g(0n, 100n)]), RangeError);
  assert.throws(() => run([g(1n, -1n)]), RangeError);
  assert.throws(() => run([g(2n, 0n), g(1n, 0n)]), RangeError); // soma zero
  assert.throws(() => run([{ count: 1, valueCents: 100n } as never]), TypeError);
  assert.throws(() => run([{ count: 1n, valueCents: 100n, extra: 1 } as never]), TypeError);
  assert.throws(() => polarizacao({ groups: [g(1n,100n)], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => polarizacao({ groups: [g(1n,100n)], scaleDigits: 2, rounding: "x" as never }), TypeError);
  assert.throws(() => polarizacao({ groups: [g(1n,100n)], scaleDigits: 2, rounding: "half-up", extra: 1 } as never), TypeError);
  const groups = [g(1n, 100n), g(1n, 0n)];
  run(groups);
  assert.deepEqual(groups, [g(1n, 100n), g(1n, 0n)]);
});
