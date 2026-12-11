// Spec 034 — golden sintéticos do quantil exato. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { quantileCents } from "../src/domain/quantile.js";

type M = Parameters<typeof quantileCents>[0]["method"];
type R = Parameters<typeof quantileCents>[0]["rounding"];
const q = (valuesCents: bigint[], num: bigint, den: bigint, method: M = "linear", rounding: R = "half-even") =>
  quantileCents({ valuesCents, quantileNumerator: num, quantileDenominator: den, method, rounding });

test("G1 extremos p=0/p=1 são min/max nos dois métodos", () => {
  for (const m of ["linear", "nearest-rank"] as const) {
    assert.equal(q([300n, 100n, 200n], 0n, 1n, m).quantileCents, 100n);
    assert.equal(q([300n, 100n, 200n], 1n, 1n, m).quantileCents, 300n);
    assert.equal(q([-5n], 1n, 2n, m).quantileCents, -5n);
  }
});

test("G2 linear p=1/2 em par interpola exato .5; entrada intacta", () => {
  const input = [101n, 100n];
  const r = q(input, 1n, 2n, "linear", "half-even");
  assert.equal(r.exactNumerator, 201n); assert.equal(r.exactDenominator, 2n);
  assert.equal(r.quantileCents, 100n);
  assert.equal(q(input, 1n, 2n, "linear", "half-up").quantileCents, 101n);
  assert.deepEqual(input, [101n, 100n]);
  assert.deepEqual([r.lowerIndex, r.upperIndex], [0, 1]);
});

test("G3 nearest-rank diverge de linear", () => {
  // n=4, p=1/2: rank=ceil(2)=2 -> 200; linear pos=1.5 -> 250
  assert.equal(q([100n, 200n, 300n, 400n], 1n, 2n, "nearest-rank").quantileCents, 200n);
  assert.equal(q([100n, 200n, 300n, 400n], 1n, 2n, "linear").quantileCents, 250n);
  // p pequeno >0 já sobe do mínimo no nearest-rank
  assert.equal(q([100n, 200n, 300n, 400n], 1n, 100n, "nearest-rank").quantileCents, 100n);
  assert.equal(q([100n, 200n, 300n, 400n], 26n, 100n, "nearest-rank").quantileCents, 200n);
});

test("G4 linear fração reduzida e posição inteira", () => {
  const r = q([0n, 100n, 200n, 300n], 1n, 3n); // pos=1 -> 100 exato
  assert.equal(r.quantileCents, 100n); assert.equal(r.exactDenominator, 1n);
  const s = q([0n, 90n], 2n, 6n); // p=1/3, exato 30 reduzido
  assert.equal(s.exactNumerator, 30n); assert.equal(s.exactDenominator, 1n);
  const t = q([0n, 100n], 1n, 4n); // 25
  assert.equal(t.quantileCents, 25n);
});

test("G5 sinal: modos direcionais em exato negativo fracionário", () => {
  // linear p=1/2 de [-101,-100] = -201/2
  assert.equal(q([-100n, -101n], 1n, 2n, "linear", "truncate").quantileCents, -100n);
  assert.equal(q([-100n, -101n], 1n, 2n, "linear", "ceil").quantileCents, -100n);
  assert.equal(q([-100n, -101n], 1n, 2n, "linear", "floor").quantileCents, -101n);
  assert.equal(q([-100n, -101n], 1n, 2n, "linear", "half-up").quantileCents, -101n);
  assert.equal(q([-100n, -101n], 1n, 2n, "linear", "half-even").quantileCents, -100n);
});

test("G6 duplicados/zeros contam", () => {
  assert.equal(q([0n, 0n, 100n], 1n, 2n).quantileCents, 0n);
  assert.equal(q([5n, 5n, 5n, 9n], 3n, 4n, "nearest-rank").quantileCents, 5n);
});

test("G7 malformado lança sem correção", () => {
  assert.throws(() => q([], 1n, 2n), TypeError);
  assert.throws(() => q([1n], 2n, 1n), RangeError);
  assert.throws(() => q([1n], -1n, 2n), RangeError);
  assert.throws(() => q([1n], 1n, 0n), RangeError);
  assert.throws(() => q([1n], 1n, -2n), RangeError);
  assert.throws(() => quantileCents({ valuesCents: [1n] } as never), TypeError);
  assert.throws(() => q([1n], 1n, 2n, "type7" as never), TypeError);
  assert.throws(() => q([1n], 1n, 2n, "linear", "bankers" as never), TypeError);
  assert.throws(() => q([1 as never], 1n, 2n), TypeError);
  assert.throws(() => q(Array(1001).fill(1n), 1n, 2n), RangeError);
  assert.throws(() => q([1n << 256n], 1n, 2n), RangeError);
});

test("G8 precisão além de 2^53", () => {
  const big = (1n << 60n) + 1n;
  const r = q([big, big + 2n], 1n, 2n, "linear", "truncate");
  assert.equal(r.exactNumerator, big + 1n); assert.equal(r.quantileCents, big + 1n);
  assert.equal(q([big + 4n, big, big + 2n], 1n, 1n).quantileCents, big + 4n);
});

test("G9 varredura: min<=quantil<=max, monótono em p, permutação invariante", () => {
  let seed = 987654321n;
  const next = () => {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) % (1n << 64n);
    return (seed % 20001n) - 10000n;
  };
  for (let n = 1; n <= 40; n++) {
    const values = Array.from({ length: n }, next);
    for (const m of ["linear", "nearest-rank"] as const) {
      let prevNum: bigint | null = null; let prevDen = 1n;
      for (let k = 0; k <= 10; k++) {
        const r = q(values, BigInt(k), 10n, m);
        const min = r.sortedValuesCents[0] as bigint;
        const max = r.sortedValuesCents[n - 1] as bigint;
        assert.ok(r.exactNumerator >= min * r.exactDenominator);
        assert.ok(r.exactNumerator <= max * r.exactDenominator);
        if (prevNum !== null) assert.ok(r.exactNumerator * prevDen >= prevNum * r.exactDenominator);
        prevNum = r.exactNumerator; prevDen = r.exactDenominator;
        const rev = q([...values].reverse(), BigInt(k), 10n, m);
        assert.equal(rev.exactNumerator, r.exactNumerator);
        assert.equal(rev.exactDenominator, r.exactDenominator);
      }
    }
  }
});
