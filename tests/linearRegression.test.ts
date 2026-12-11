// Spec 037 — golden sintéticos da regressão linear exata. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { linearRegression } from "../src/domain/linearRegression.js";

type R = Parameters<typeof linearRegression>[0]["rounding"];
const r = (xsCents: bigint[], ysCents: bigint[], rounding: R = "half-even") =>
  linearRegression({ xsCents, ysCents, rounding });

test("G1 reta perfeita y=2x+1: slope 2, intercepto 1", () => {
  const v = r([1n, 2n, 3n], [3n, 5n, 7n]);
  assert.equal(v.slopeNumerator, 2n); assert.equal(v.slopeDenominator, 1n);
  assert.equal(v.slopePpm, 2_000_000n);
  assert.equal(v.interceptNumerator, 1n); assert.equal(v.interceptCents, 1n);
  assert.equal(v.meanXNumerator, 2n); assert.equal(v.meanYNumerator, 5n);
});

test("G2 clássico com resíduo: slope 3/2, intercepto -2/3", () => {
  // x 1,2,3 y 1,2,4: num=3*17-6*7=9 den=3*14-36=6 -> 3/2; ȳ7/3-3/2*2=-2/3
  const v = r([1n, 2n, 3n], [1n, 2n, 4n]);
  assert.equal(v.slopeNumerator, 3n); assert.equal(v.slopeDenominator, 2n);
  assert.equal(v.slopePpm, 1_500_000n);
  assert.equal(v.interceptNumerator, -2n); assert.equal(v.interceptDenominator, 3n);
  assert.equal(v.interceptCents, -1n); // half-even de -0,666
  assert.equal(r([1n, 2n, 3n], [1n, 2n, 4n], "truncate").interceptCents, 0n);
  assert.equal(r([1n, 2n, 3n], [1n, 2n, 4n], "floor").interceptCents, -1n);
  assert.equal(r([1n, 2n, 3n], [1n, 2n, 4n], "ceil").interceptCents, 0n);
});

test("G3 negativa e horizontal; x constante lança", () => {
  const neg = r([0n, 1n, 2n], [6n, 4n, 2n]); // y=-2x+6
  assert.equal(neg.slopePpm, -2_000_000n); assert.equal(neg.interceptCents, 6n);
  const flat = r([1n, 5n, 9n], [7n, 7n, 7n]);
  assert.equal(flat.slopeNumerator, 0n); assert.equal(flat.slopeDenominator, 1n);
  assert.equal(flat.interceptCents, 7n);
  assert.throws(() => r([7n, 7n, 7n], [1n, 2n, 3n]), RangeError);
  assert.throws(() => r([7n], [1n]), TypeError);
});

test("G4 invariância: translação de y move só intercepto; de x idem; permutação pareada", () => {
  const xs = [100n, 250n, 999n, -40n];
  const ys = [3n, -8n, 40n, 12n];
  const base = r(xs, ys);
  const movedY = r(xs, ys.map((y) => y + 1_000n));
  assert.equal(movedY.slopeNumerator, base.slopeNumerator);
  assert.equal(movedY.slopeDenominator, base.slopeDenominator);
  // intercepto sobe exatamente 1000: frações cruzadas
  assert.equal(
    (movedY.interceptNumerator * base.interceptDenominator -
      base.interceptNumerator * movedY.interceptDenominator),
    1_000n * movedY.interceptDenominator * base.interceptDenominator);
  const movedX = r(xs.map((x) => x + 500n), ys);
  assert.equal(movedX.slopeNumerator, base.slopeNumerator);
  const perm = r([999n, -40n, 100n, 250n], [40n, 12n, 3n, -8n]);
  assert.equal(perm.slopeNumerator, base.slopeNumerator);
  assert.equal(perm.interceptNumerator, base.interceptNumerator);
  assert.deepEqual(xs, [100n, 250n, 999n, -40n]);
  assert.deepEqual(ys, [3n, -8n, 40n, 12n]);
});

test("G5 escala: y×l multiplica slope/intercepto; x×k divide slope", () => {
  const base = r([3n, 10n, 25n], [1n, 4n, 9n]);
  const scaledY = r([3n, 10n, 25n], [1n, 4n, 9n].map((y) => y * -3n));
  assert.equal(scaledY.slopeNumerator * base.slopeDenominator,
    -3n * base.slopeNumerator * scaledY.slopeDenominator);
  const scaledX = r([3n, 10n, 25n].map((x) => x * 4n), [1n, 4n, 9n]);
  assert.equal(4n * scaledX.slopeNumerator * base.slopeDenominator,
    base.slopeNumerator * scaledX.slopeDenominator);
  assert.equal(scaledX.interceptNumerator * base.interceptDenominator,
    base.interceptNumerator * scaledX.interceptDenominator);
});

test("G6 empate ppm/intercepto: half-up longe de zero vs half-even", () => {
  // slope 1/2.000.000 -> 0,5 ppm: x 0,2000000 y 0,1
  const xs = [0n, 2_000_000n]; const ys = [0n, 1n];
  assert.equal(r(xs, ys, "half-up").slopePpm, 1n);
  assert.equal(r(xs, ys, "half-even").slopePpm, 0n);
  assert.equal(r(xs, ys.map((y) => -y), "half-up").slopePpm, -1n);
  assert.equal(r(xs, ys.map((y) => -y), "half-even").slopePpm, 0n);
  // intercepto 1/2: x 1,3 y 1,2 -> slope 1/2 intercepto 1/2
  assert.equal(r([1n, 3n], [1n, 2n], "half-up").interceptCents, 1n);
  assert.equal(r([1n, 3n], [1n, 2n], "half-even").interceptCents, 0n);
});

test("G7 frações reduzidas e somas auditáveis", () => {
  const v = r([100n, 200n, 400n], [10n, 20n, 30n]);
  assert.equal(v.sumXCents, 700n); assert.equal(v.sumYCents, 60n);
  assert.equal(v.sumXXCents, 210_000n); assert.equal(v.sumCrossCents, 17_000n);
  assert.equal(v.count, 3);
  // reta passa por (x̄,ȳ): ȳ = slope·x̄ + intercepto, frações cruzadas
  const lhs = v.meanYNumerator * v.slopeDenominator * v.interceptDenominator * v.meanXDenominator;
  const rhs = (v.slopeNumerator * v.meanXNumerator * v.interceptDenominator +
    v.interceptNumerator * v.slopeDenominator * v.meanXDenominator) * v.meanYDenominator;
  assert.equal(lhs, rhs);
});

test("G8 malformado lança, nada corrigido", () => {
  assert.throws(() => r([1n, 2n], [1n]), TypeError);
  assert.throws(() => linearRegression({ xsCents: [1n, 2n], ysCents: [1n, 2n] } as never), TypeError);
  assert.throws(() => linearRegression({ xsCents: [1n, 2n], ysCents: [1n, 2n], rounding: "up" as never }), TypeError);
  assert.throws(() => r([1n, 2 as never], [1n, 2n]), TypeError);
  assert.throws(() => r(Array.from({ length: 1001 }, (_, i) => BigInt(i)), Array.from({ length: 1001 }, () => 1n)), RangeError);
  assert.throws(() => r([1n << 256n, 0n], [0n, 0n]), RangeError);
});

test("G9 além de 2^53 exato + varredura: resíduos somam zero", () => {
  const big = (1n << 60n) + 1n;
  const v = r([big, big + 2n], [big, big + 4n]); // slope 2
  assert.equal(v.slopePpm, 2_000_000n);
  assert.equal(v.interceptNumerator, -big); // y=2x-big
  let seed = 424242n;
  const next = () => { seed = (seed * 6364136223846793005n + 1442695040888963407n) % (1n << 64n); return seed; };
  for (let trial = 0; trial < 200; trial++) {
    const n = 2 + Number(next() % 20n);
    const xs = Array.from({ length: n }, (_, i) => BigInt(i) * 7n + (next() % 1_001n));
    const ys = Array.from({ length: n }, () => (next() % 200_001n) - 100_000n);
    const w = r(xs, ys);
    // Σ(y − slope·x − intercepto)=0 exato: Sy·sd·id − sn·Sx·id − in·sd·n = 0
    assert.equal(
      w.sumYCents * w.slopeDenominator * w.interceptDenominator -
      w.slopeNumerator * w.sumXCents * w.interceptDenominator -
      w.interceptNumerator * w.slopeDenominator * BigInt(n), 0n);
    assert.ok(w.slopeDenominator > 0n && w.interceptDenominator > 0n);
  }
});
