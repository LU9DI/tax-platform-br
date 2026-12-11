// Spec 036 — golden sintéticos da covariância exata. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { covarianceCentsSquared } from "../src/domain/covariance.js";

type K = Parameters<typeof covarianceCentsSquared>[0]["kind"];
type R = Parameters<typeof covarianceCentsSquared>[0]["rounding"];
const c = (xsCents: bigint[], ysCents: bigint[], kind: K = "population", rounding: R = "half-even") =>
  covarianceCentsSquared({ xsCents, ysCents, kind, rounding });

test("G1 clássico: populacional 4/3, amostral 2", () => {
  const pop = c([1n, 2n, 3n], [2n, 4n, 6n]);
  assert.equal(pop.exactNumerator, 4n); assert.equal(pop.exactDenominator, 3n);
  assert.equal(pop.covarianceCentsSquared, 1n);
  assert.equal(pop.meanXNumerator, 2n); assert.equal(pop.meanYNumerator, 4n);
  assert.equal(c([1n, 2n, 3n], [2n, 4n, 6n], "sample").covarianceCentsSquared, 2n);
});

test("G2 idênticas = variância; opostas negativa; constante zero", () => {
  assert.equal(c([0n, 1n, 1n, 2n], [0n, 1n, 1n, 2n]).exactNumerator, 1n);
  assert.equal(c([0n, 1n, 1n, 2n], [0n, 1n, 1n, 2n]).exactDenominator, 2n);
  const opp = c([0n, 1n, 1n, 2n], [2n, 1n, 1n, 0n]);
  assert.equal(opp.exactNumerator, -1n); assert.equal(opp.exactDenominator, 2n);
  assert.equal(c([7n, 7n, 7n], [1n, 100n, -5n]).covarianceCentsSquared, 0n);
  assert.equal(c([-5n], [9n]).covarianceCentsSquared, 0n);
  assert.throws(() => c([7n], [7n], "sample"), RangeError);
});

test("G3 invariância a translação (ambas) e permutação pareada", () => {
  const xs = [100n, 250n, 999n, -40n];
  const ys = [3n, -8n, 40n, 12n];
  const base = c(xs, ys, "sample");
  const moved = c(xs.map((x) => x + 1_000_000n), ys.map((y) => y - 123_456n), "sample");
  assert.equal(moved.exactNumerator, base.exactNumerator);
  assert.equal(moved.exactDenominator, base.exactDenominator);
  const perm = c([999n, -40n, 100n, 250n], [40n, 12n, 3n, -8n], "sample");
  assert.equal(perm.exactNumerator, base.exactNumerator);
  assert.deepEqual(xs, [100n, 250n, 999n, -40n]); // entradas intactas
  assert.deepEqual(ys, [3n, -8n, 40n, 12n]);
});

test("G4 escala: x×k, y×l multiplica covariância por k·l (sinal)", () => {
  const base = c([3n, 10n, 25n], [1n, 4n, 9n]);
  const scaled = c([3n, 10n, 25n].map((x) => x * -4n), [1n, 4n, 9n].map((y) => y * 3n));
  assert.equal(scaled.exactNumerator * base.exactDenominator,
    -12n * base.exactNumerator * scaled.exactDenominator);
});

test("G5 empate ±.5: half-up longe de zero vs half-even; ceil/floor/truncate", () => {
  const xs = [0n, 1n, 1n, 2n]; const ys = [2n, 1n, 1n, 0n]; // exato -1/2
  assert.equal(c(xs, ys, "population", "half-up").covarianceCentsSquared, -1n);
  assert.equal(c(xs, ys, "population", "half-even").covarianceCentsSquared, 0n);
  assert.equal(c(xs, ys, "population", "ceil").covarianceCentsSquared, 0n);
  assert.equal(c(xs, ys, "population", "floor").covarianceCentsSquared, -1n);
  assert.equal(c(xs, ys, "population", "truncate").covarianceCentsSquared, 0n);
  assert.equal(c(xs, xs, "population", "half-up").covarianceCentsSquared, 1n);
  assert.equal(c(xs, xs, "population", "half-even").covarianceCentsSquared, 0n);
});

test("G6 fração/médias reduzidas e somas auditáveis", () => {
  const r = c([100n, 200n, 400n], [10n, 20n, 30n]);
  // comum 3*17000-700*60=9000; pop /9=1000; médias 700/3 e 20
  assert.equal(r.covarianceCentsSquared, 1_000n);
  assert.equal(r.meanXNumerator, 700n); assert.equal(r.meanXDenominator, 3n);
  assert.equal(r.meanYNumerator, 20n); assert.equal(r.meanYDenominator, 1n);
  assert.equal(r.sumXCents, 700n); assert.equal(r.sumYCents, 60n);
  assert.equal(r.sumCrossCents, 17_000n); assert.equal(r.count, 3);
});

test("G7 malformado lança, nada corrigido", () => {
  assert.throws(() => c([], []), TypeError);
  assert.throws(() => c([1n, 2n], [1n]), TypeError); // desalinhado
  assert.throws(() => covarianceCentsSquared({ xsCents: [1n], ysCents: [1n], kind: "population" } as never), TypeError);
  assert.throws(() => covarianceCentsSquared({ xsCents: [1n, 2n], ysCents: [1n, 2n], kind: "pop" as never, rounding: "ceil" }), TypeError);
  assert.throws(() => c([1n, 2 as never], [1n, 2n]), TypeError);
  assert.throws(() => c(Array.from({ length: 1001 }, () => 1n), Array.from({ length: 1001 }, () => 1n)), RangeError);
  assert.throws(() => c([1n << 256n, 0n], [0n, 0n]), RangeError);
});

test("G8 além de 2^53 exato", () => {
  const big = (1n << 60n) + 1n;
  assert.equal(c([big, big + 2n], [big, big + 4n]).covarianceCentsSquared, 2n);
  assert.equal(c([big, big + 2n], [big, big + 4n], "sample").covarianceCentsSquared, 4n);
});

test("G9 varredura: Cauchy–Schwarz e amostral = populacional × n/(n−1)", () => {
  let seed = 98765n;
  const next = () => { seed = (seed * 6364136223846793005n + 1442695040888963407n) % (1n << 64n); return seed; };
  for (let trial = 0; trial < 200; trial++) {
    const n = 2 + Number(next() % 20n);
    const xs = Array.from({ length: n }, () => (next() % 200_001n) - 100_000n);
    const ys = Array.from({ length: n }, () => (next() % 200_001n) - 100_000n);
    const pop = c(xs, ys); const sam = c(xs, ys, "sample");
    const vx = c(xs, xs); const vy = c(ys, ys);
    // cov² ≤ varx·vary via frações cruzadas (denominadores > 0)
    const lhs = pop.exactNumerator * pop.exactNumerator * vx.exactDenominator * vy.exactDenominator;
    const rhs = vx.exactNumerator * vy.exactNumerator * pop.exactDenominator * pop.exactDenominator;
    assert.ok(lhs <= rhs);
    if (pop.exactNumerator !== 0n) {
      assert.equal(
        sam.exactNumerator * pop.exactDenominator * BigInt(n - 1),
        pop.exactNumerator * sam.exactDenominator * BigInt(n));
    } else {
      assert.equal(sam.exactNumerator, 0n);
    }
  }
});
