// Spec 038 — golden sintéticos do R² exato. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { rSquared } from "../src/domain/rSquared.js";

type R = Parameters<typeof rSquared>[0]["rounding"];
const r = (xsCents: bigint[], ysCents: bigint[], rounding: R = "half-even") =>
  rSquared({ xsCents, ysCents, rounding });

test("G1 ajuste perfeito positivo: R²=1, sinal +1", () => {
  const v = r([1n, 2n, 3n], [3n, 5n, 7n]); // y=2x+1
  assert.equal(v.rSquaredNumerator, 1n); assert.equal(v.rSquaredDenominator, 1n);
  assert.equal(v.rSquaredPpm, 1_000_000n); assert.equal(v.associationSign, 1);
});

test("G2 clássico com resíduo: R²=27/28, ppm por modo", () => {
  // x 1,2,3 y 1,2,4: A=9, Bx=6, By=14 -> 81/84=27/28
  const v = r([1n, 2n, 3n], [1n, 2n, 4n]);
  assert.equal(v.rSquaredNumerator, 27n); assert.equal(v.rSquaredDenominator, 28n);
  assert.equal(v.rSquaredPpm, 964_286n); // 964285,714 half-even
  assert.equal(r([1n, 2n, 3n], [1n, 2n, 4n], "truncate").rSquaredPpm, 964_285n);
  assert.equal(r([1n, 2n, 3n], [1n, 2n, 4n], "floor").rSquaredPpm, 964_285n);
  assert.equal(r([1n, 2n, 3n], [1n, 2n, 4n], "ceil").rSquaredPpm, 964_286n);
  assert.equal(v.sumCrossCents, 17n); assert.equal(v.sumYYCents, 21n);
});

test("G3 perfeito negativo R²=1 sinal -1; associação zero R²=0", () => {
  const neg = r([0n, 1n, 2n], [6n, 4n, 2n]); // y=-2x+6
  assert.equal(neg.rSquaredPpm, 1_000_000n); assert.equal(neg.associationSign, -1);
  const zero = r([-1n, 0n, 1n], [1n, 0n, 1n]); // simétrico: A=0
  assert.equal(zero.rSquaredNumerator, 0n); assert.equal(zero.rSquaredDenominator, 1n);
  assert.equal(zero.rSquaredPpm, 0n); assert.equal(zero.associationSign, 0);
});

test("G4 série constante (x ou y) lança; n<2 lança", () => {
  assert.throws(() => r([7n, 7n, 7n], [1n, 2n, 3n]), RangeError);
  assert.throws(() => r([1n, 2n, 3n], [7n, 7n, 7n]), RangeError);
  assert.throws(() => r([7n], [1n]), TypeError);
});

test("G5 invariância: translação, permutação pareada, sem mutação", () => {
  const xs = [100n, 250n, 999n, -40n];
  const ys = [3n, -8n, 40n, 12n];
  const base = r(xs, ys);
  const moved = r(xs.map((x) => x + 500n), ys.map((y) => y - 1_000n));
  assert.equal(moved.rSquaredNumerator, base.rSquaredNumerator);
  assert.equal(moved.rSquaredDenominator, base.rSquaredDenominator);
  const perm = r([999n, -40n, 100n, 250n], [40n, 12n, 3n, -8n]);
  assert.equal(perm.rSquaredNumerator, base.rSquaredNumerator);
  assert.equal(perm.associationSign, base.associationSign);
  assert.deepEqual(xs, [100n, 250n, 999n, -40n]);
  assert.deepEqual(ys, [3n, -8n, 40n, 12n]);
});

test("G6 escala não-nula preserva R²; sinal acompanha o produto", () => {
  const base = r([3n, 10n, 25n], [1n, 4n, 9n]);
  const scaled = r([3n, 10n, 25n].map((x) => x * -4n), [1n, 4n, 9n].map((y) => y * 3n));
  assert.equal(scaled.rSquaredNumerator, base.rSquaredNumerator);
  assert.equal(scaled.rSquaredDenominator, base.rSquaredDenominator);
  assert.equal(scaled.associationSign, -base.associationSign as -1 | 0 | 1);
});

test("G7 dois pares não-constantes: R²=1 sempre", () => {
  const v = r([-5n, 123n], [999n, -1n]);
  assert.equal(v.rSquaredPpm, 1_000_000n); assert.equal(v.associationSign, -1);
});

test("G8 malformado lança: chave extra/ausente, tipo, tetos", () => {
  assert.throws(() => rSquared({ xsCents: [1n, 2n], ysCents: [1n] , rounding: "ceil" }), TypeError);
  assert.throws(() => rSquared({ xsCents: [1n, 2n], ysCents: [1n, 2n] } as never), TypeError);
  assert.throws(() => rSquared({ xsCents: [1n, 2n], ysCents: [1n, 2n], rounding: "ceil", x: 1 } as never), TypeError);
  assert.throws(() => r([1n, 2 as never], [1n, 2n]), TypeError);
  assert.throws(() => r([1n, 2n ** 256n], [1n, 2n]), RangeError);
  assert.throws(() => r(Array(1_001).fill(1n), Array(1_001).fill(2n)), RangeError);
});

test("G9 >2^53 exato e varredura R²∈[0,1], ppm∈[0,1e6]", () => {
  const big = 2n ** 60n + 12345n;
  const v = r([big, big + 1n, big + 2n], [3n, 5n, 7n]); // reta perfeita
  assert.equal(v.rSquaredPpm, 1_000_000n);
  let seed = 42n;
  const next = () => { seed = (seed * 6364136223846793005n + 1442695040888963407n) % (2n ** 64n); return seed % 2001n - 1000n; };
  for (let t = 0; t < 200; t++) {
    const xs = Array.from({ length: 5 }, next);
    const ys = Array.from({ length: 5 }, next);
    if (xs.every((x) => x === xs[0]) || ys.every((y) => y === ys[0])) continue;
    const w = r(xs, ys);
    assert.ok(w.rSquaredNumerator >= 0n);
    assert.ok(w.rSquaredNumerator <= w.rSquaredDenominator);
    assert.ok(w.rSquaredPpm >= 0n && w.rSquaredPpm <= 1_000_000n);
  }
});
