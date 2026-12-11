import { test } from "node:test";
import assert from "node:assert/strict";
import { kakwani } from "../src/domain/kakwani081.js";

const run = (incomesCents: bigint[], taxesCents: bigint[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  kakwani({ incomesCents, taxesCents, scaleDigits, rounding });

test("G1 proporcional 10% => K=0", () => {
  const r = run([100n, 200n, 300n], [10n, 20n, 30n]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "proportional");
});
test("G2 tributo so na maior renda => progressivo", () => {
  const r = run([100n, 300n], [0n, 40n]);
  assert.equal(r.classification, "progressive");
  assert.ok(r.numerator > 0n);
});
test("G3 regressivo: tributo so na menor renda => K<0", () => {
  const r = run([100n, 300n], [40n, 0n]);
  // C=-1/2, G=1/4 => K=-3/4 (ver G7)
  assert.equal(r.classification, "regressive");
  assert.ok(r.numerator < 0n);
});
test("G4 proporcional com renda zero => K=0", () => {
  const r = run([0n, 100n], [0n, 10n]);
  assert.equal(r.numerator, 0n);
  assert.equal(r.giniNumerator, 1n); assert.equal(r.giniDenominator, 2n);
});
test("G5 [100,300] tributo [0,40]: G=1/4, C=1/2, K=1/4", () => {
  const r = run([100n, 300n], [0n, 40n]);
  assert.equal(r.giniNumerator, 1n); assert.equal(r.giniDenominator, 4n);
  assert.equal(r.concentrationNumerator, 1n); assert.equal(r.concentrationDenominator, 2n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
});
test("G6 empate de renda invariante a ordem do tributo no empate", () => {
  const a = run([100n, 100n, 100n], [30n, 0n, 0n]);
  const b = run([100n, 100n, 100n], [0n, 0n, 30n]);
  assert.equal(a.numerator, 0n); assert.equal(b.numerator, 0n);
});
test("G7 arredondamentos com sinal: K=-3/4 e K=1/4 em 0 casas", () => {
  const neg = (rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor") =>
    run([100n, 300n], [40n, 0n], 0, rounding);
  // K = C-G = -1/2 - 1/4 = -3/4
  assert.equal(neg("truncate").scaled, 0n);
  assert.equal(neg("floor").scaled, -1n);
  assert.equal(neg("ceil").scaled, 0n);
  assert.equal(neg("half-up").scaled, -1n);
  assert.equal(run([100n, 300n], [0n, 40n], 0, "half-up").scaled, 0n);
  assert.equal(run([100n, 300n], [0n, 40n], 2, "half-up").scaled, 25n);
});
test("G8 varredura K=C-G e -2<K<1; entrada nao mutada", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const n = 2 + (seed % 9);
    const incomes = Array.from({length: n}, (_, i) => BigInt(10 + ((seed * 37 + i * 91) % 500)));
    const taxes: bigint[] = Array.from({length: n}, (_, i) => BigInt((seed * 53 + i * 29) % 80));
    if (!taxes.some(t => t !== 0n)) taxes[0] = 1n;
    const copy = [...incomes];
    const r = run(incomes, taxes);
    assert.deepEqual(incomes, copy);
    // K = C - G por multiplicacao cruzada
    const lhs = r.numerator * r.concentrationDenominator * r.giniDenominator;
    const rhs = (r.concentrationNumerator * r.giniDenominator -
      r.giniNumerator * r.concentrationDenominator) * r.denominator;
    assert.equal(lhs, rhs);
    assert.ok(r.numerator > -2n * r.denominator && r.numerator < r.denominator);
  }
});
test("G9 malformados", () => {
  assert.throws(() => run([100n], [10n]), TypeError);
  assert.throws(() => run([100n, 200n], [10n]), TypeError);
  assert.throws(() => run([0n, 0n], [1n, 1n]), RangeError);
  assert.throws(() => run([100n, 200n], [0n, 0n]), RangeError);
  assert.throws(() => run([-1n, 100n], [0n, 1n]), RangeError);
  assert.throws(() => kakwani({ incomesCents: [1n,2n], taxesCents: [1n,1n], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => kakwani({ incomesCents: [1n,2n], taxesCents: [1n,1n], scaleDigits: 2 } as never), TypeError);
  assert.throws(() => kakwani({ incomesCents: [1,2] as never, taxesCents: [1n,1n], scaleDigits: 2, rounding: "half-up" }), TypeError);
});
