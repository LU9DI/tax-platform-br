// Spec 035 — golden sintéticos da variância exata. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { varianceCentsSquared } from "../src/domain/variance.js";

type K = Parameters<typeof varianceCentsSquared>[0]["kind"];
type R = Parameters<typeof varianceCentsSquared>[0]["rounding"];
const v = (valuesCents: bigint[], kind: K = "population", rounding: R = "half-even") =>
  varianceCentsSquared({ valuesCents, kind, rounding });

test("G1 clássico: populacional 40000, amostral 320000/7", () => {
  const xs = [200n, 400n, 400n, 400n, 500n, 500n, 700n, 900n];
  const pop = v(xs);
  assert.equal(pop.varianceCentsSquared, 40_000n);
  assert.equal(pop.exactDenominator, 1n);
  assert.equal(pop.meanNumerator, 500n); assert.equal(pop.meanDenominator, 1n);
  const sam = v(xs, "sample");
  assert.equal(sam.exactNumerator, 320_000n); assert.equal(sam.exactDenominator, 7n);
  assert.equal(sam.varianceCentsSquared, 45_714n); // 45714.285…
});

test("G2 constante e single: zero; amostral de 1 lança", () => {
  assert.equal(v([7n, 7n, 7n]).varianceCentsSquared, 0n);
  assert.equal(v([-5n]).varianceCentsSquared, 0n);
  assert.equal(v([7n, 7n], "sample").varianceCentsSquared, 0n);
  assert.throws(() => v([7n], "sample"), RangeError);
});

test("G3 invariância a translação (inclusive negativos) e permutação", () => {
  const xs = [100n, 250n, 999n, -40n];
  const base = v(xs, "sample");
  for (const shift of [1_000_000n, -123_456n]) {
    const moved = v(xs.map((x) => x + shift), "sample");
    assert.equal(moved.exactNumerator, base.exactNumerator);
    assert.equal(moved.exactDenominator, base.exactDenominator);
  }
  const perm = v([999n, -40n, 100n, 250n], "sample");
  assert.equal(perm.exactNumerator, base.exactNumerator);
  assert.deepEqual(xs, [100n, 250n, 999n, -40n]); // entrada intacta
});

test("G4 escala: multiplicar por k multiplica variância por k²", () => {
  const xs = [3n, 10n, 25n];
  const base = v(xs);
  const scaled = v(xs.map((x) => x * -4n));
  // exato escalado = 16 × exato base (fração cruzada)
  assert.equal(scaled.exactNumerator * base.exactDenominator * 1n,
    16n * base.exactNumerator * scaled.exactDenominator);
});

test("G5 empate .5: half-up vs half-even; ceil/floor/truncate", () => {
  // [0,1] populacional = 1/4; [0,3] = 9/4 = 2.25; [0,1,2] amostral = 1
  assert.equal(v([0n, 1n], "population", "ceil").varianceCentsSquared, 1n);
  assert.equal(v([0n, 1n], "population", "floor").varianceCentsSquared, 0n);
  assert.equal(v([0n, 1n], "population", "truncate").varianceCentsSquared, 0n);
  // [0,2,3] populacional: (3*13-25)/9 = 14/9; amostral 14/6=7/3
  assert.equal(v([0n, 2n, 3n], "sample").exactNumerator, 7n);
  assert.equal(v([0n, 2n, 3n], "sample").exactDenominator, 3n);
  // empate exato: [0,1,1,2] populacional = (4*6-16)/16 = 1/2
  assert.equal(v([0n, 1n, 1n, 2n], "population", "half-up").varianceCentsSquared, 1n);
  assert.equal(v([0n, 1n, 1n, 2n], "population", "half-even").varianceCentsSquared, 0n);
  // [1,2,2,3] populacional = 1/2 também; [0,0,2,2] = 1 exato
  assert.equal(v([0n, 0n, 2n, 2n]).varianceCentsSquared, 1n);
});

test("G6 fração reduzida e média exata reduzida", () => {
  const r = v([100n, 200n, 400n]); // média 700/3; var (3*210000-490000)/9=140000/9
  assert.equal(r.meanNumerator, 700n); assert.equal(r.meanDenominator, 3n);
  assert.equal(r.exactNumerator, 140_000n); assert.equal(r.exactDenominator, 9n);
  assert.equal(r.sumCents, 700n); assert.equal(r.sumOfSquaresCents, 210_000n);
  assert.equal(r.count, 3);
});

test("G7 malformado lança, nada corrigido", () => {
  assert.throws(() => v([]), TypeError);
  assert.throws(() => varianceCentsSquared({ valuesCents: [1n], kind: "population" } as never), TypeError);
  assert.throws(() => varianceCentsSquared({ valuesCents: [1n, 2n], kind: "pop" as never, rounding: "ceil" }), TypeError);
  assert.throws(() => varianceCentsSquared({ valuesCents: [1n, 2 as never], kind: "population", rounding: "ceil" }), TypeError);
  assert.throws(() => v(Array.from({ length: 1001 }, () => 1n)), RangeError);
  assert.throws(() => v([1n << 256n, 0n]), RangeError);
});

test("G8 além de 2^53 exato", () => {
  const big = (1n << 60n) + 1n;
  // [big, big+2] populacional = 1 exato (desvios ±1), float perderia
  assert.equal(v([big, big + 2n]).varianceCentsSquared, 1n);
  assert.equal(v([big, big + 2n], "sample").varianceCentsSquared, 2n);
});

test("G9 varredura: variância ≥ 0 e amostral = populacional × n/(n−1)", () => {
  let seed = 12345n;
  const next = () => { seed = (seed * 6364136223846793005n + 1442695040888963407n) % (1n << 64n); return seed; };
  for (let trial = 0; trial < 200; trial++) {
    const n = 2 + Number(next() % 20n);
    const xs = Array.from({ length: n }, () => (next() % 200_001n) - 100_000n);
    const pop = v(xs); const sam = v(xs, "sample");
    assert.ok(pop.exactNumerator >= 0n);
    // sam/pop = n/(n-1) via frações cruzadas (se pop > 0)
    if (pop.exactNumerator > 0n) {
      assert.equal(
        sam.exactNumerator * pop.exactDenominator * BigInt(n - 1),
        pop.exactNumerator * sam.exactDenominator * BigInt(n));
    } else {
      assert.equal(sam.exactNumerator, 0n);
    }
  }
});
