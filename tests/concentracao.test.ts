import { test } from "node:test";
import assert from "node:assert/strict";
import { concentracao } from "../src/domain/concentracao.js";

const run = (preCents: bigint[], taxCents: bigint[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  concentracao({ preCents, taxCents, scaleDigits, rounding });

test("G1 tributo so no mais rico: pre [100,300] tax [0,100] => C=1/2, G=1/4, K=1/4", () => {
  const r = run([100n, 300n], [0n, 100n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "positive");
  assert.equal(r.giniPreNumerator, 1n); assert.equal(r.giniPreDenominator, 4n);
  assert.equal(r.kakwaniNumerator, 1n); assert.equal(r.kakwaniDenominator, 4n);
});
test("G2 tributo so no mais pobre => C=-1/2", () => {
  const r = run([100n, 300n], [100n, 0n]);
  assert.equal(r.numerator, -1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "negative");
});
test("G3 tributo igual por pessoa => C=0", () => {
  const r = run([100n, 300n], [50n, 50n]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
  assert.equal(r.kakwaniNumerator, -1n); assert.equal(r.kakwaniDenominator, 4n);
});
test("G4 tributo proporcional a renda => C=G_pre=1/4, K=0", () => {
  const r = run([100n, 300n], [10n, 30n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
  assert.equal(r.kakwaniNumerator, 0n);
  assert.equal(r.scaled, 250000n); assert.equal(r.isExactScaled, true);
});
test("G5 permutar pares juntos nao muda C", () => {
  const a = run([300n, 100n, 200n], [90n, 0n, 10n]);
  const b = run([100n, 200n, 300n], [0n, 10n, 90n]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 empate de renda: desempate deterministico por tributo asc", () => {
  const a = run([100n, 100n], [100n, 0n]);
  const b = run([100n, 100n], [0n, 100n]);
  assert.equal(a.numerator, 1n); assert.equal(a.denominator, 2n);
  assert.equal(a.numerator, b.numerator);
});
test("G7 arredondamentos com sinal: C=1/2 e C=-1/2 em 0 casas", () => {
  assert.equal(run([100n,300n],[0n,100n],0,"half-up").scaled, 1n);
  assert.equal(run([100n,300n],[0n,100n],0,"half-even").scaled, 0n);
  assert.equal(run([100n,300n],[0n,100n],0,"truncate").scaled, 0n);
  assert.equal(run([100n,300n],[100n,0n],0,"truncate").scaled, 0n);
  assert.equal(run([100n,300n],[100n,0n],0,"floor").scaled, -1n);
  assert.equal(run([100n,300n],[100n,0n],0,"ceil").scaled, 0n);
  assert.equal(run([100n,300n],[100n,0n],0,"half-up").scaled, 0n);
  assert.equal(run([100n,300n],[100n,0n],0,"half-even").scaled, 0n);
});
test("G8 varredura: K=C-G_pre, |C|<1; entrada nao mutada", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const n = 2 + (seed % 9);
    const pre = Array.from({length: n}, (_, i) => BigInt(10 + ((seed * 37 + i * 91) % 500)));
    const tax: bigint[] = Array.from({length: n}, (_, i) => BigInt((seed * 53 + i * 29) % 200));
    if (!tax.some((v) => v !== 0n)) tax[0] = 1n;
    const copy = [...pre];
    const r = run(pre, tax);
    assert.deepEqual(pre, copy);
    // K = C - G por multiplicacao cruzada
    const lhs = r.kakwaniNumerator * r.denominator * r.giniPreDenominator;
    const rhs = r.kakwaniDenominator * (r.numerator * r.giniPreDenominator -
      r.giniPreNumerator * r.denominator);
    assert.equal(lhs, rhs);
    const abs = r.numerator < 0n ? -r.numerator : r.numerator;
    assert.ok(abs < r.denominator);
  }
});
test("G9 malformados", () => {
  assert.throws(() => run([100n], [100n]), TypeError);
  assert.throws(() => run([100n,200n], [100n]), TypeError);
  assert.throws(() => run([0n,0n], [1n,1n]), RangeError);
  assert.throws(() => run([100n,300n], [0n,0n]), RangeError);
  assert.throws(() => run([100n,300n], [-1n,100n]), RangeError);
  assert.throws(() => concentracao({ preCents: [1n,2n], taxCents: [1n,1n], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => concentracao({ preCents: [1n,2n], taxCents: [1n,1n], scaleDigits: 2 } as never), TypeError);
  assert.throws(() => concentracao({ preCents: [1,2] as never, taxCents: [1n,1n], scaleDigits: 2, rounding: "half-up" }), TypeError);
});
