// Spec 033 — golden sintéticos da mediana exata.
// Valores inventados; nenhuma regra/tabela legal alegada.
import assert from "node:assert/strict";
import test from "node:test";
import { medianCents } from "../src/domain/median.js";

const med = (
  valuesCents: bigint[],
  evenStrategy: Parameters<typeof medianCents>[0]["evenStrategy"] = "mean",
  rounding: Parameters<typeof medianCents>[0]["rounding"] = "half-even",
) => medianCents({ valuesCents, evenStrategy, rounding });

test("G1 entrada única é ela mesma", () => {
  const r = med([-42n]);
  assert.equal(r.medianCents, -42n);
  assert.equal(r.exactNumerator, -42n);
  assert.equal(r.exactDenominator, 1n);
  assert.deepEqual(r.middleValuesCents, [-42n]);
});

test("G2 ímpar desordenado: central após ordenar, entrada intacta", () => {
  const input = [300n, 100n, 200n];
  const r = med(input);
  assert.equal(r.medianCents, 200n);
  assert.deepEqual(r.sortedValuesCents, [100n, 200n, 300n]);
  assert.deepEqual(input, [300n, 100n, 200n]);
});

test("G3 par mean exata .5 exposta sem arredondar; half-even", () => {
  const r = med([101n, 100n], "mean", "half-even");
  assert.equal(r.exactNumerator, 201n);
  assert.equal(r.exactDenominator, 2n);
  assert.equal(r.medianCents, 100n); // 100.5 -> par
  assert.deepEqual(r.middleValuesCents, [100n, 101n]);
  assert.equal(med([102n, 103n], "mean", "half-even").medianCents, 102n);
  assert.equal(med([102n, 103n], "mean", "half-up").medianCents, 103n);
});

test("G4 par lower/upper divergem de mean e entre si", () => {
  assert.equal(med([100n, 200n], "lower").medianCents, 100n);
  assert.equal(med([100n, 200n], "upper").medianCents, 200n);
  assert.equal(med([100n, 200n], "mean").medianCents, 150n);
  assert.equal(med([100n, 200n], "lower").exactDenominator, 1n);
});

test("G5 sinal: modos direcionais divergem em mediana negativa", () => {
  // exata = -201/2 = -100.5
  assert.equal(med([-100n, -101n], "mean", "truncate").medianCents, -100n);
  assert.equal(med([-100n, -101n], "mean", "ceil").medianCents, -100n);
  assert.equal(med([-100n, -101n], "mean", "floor").medianCents, -101n);
  assert.equal(med([-100n, -101n], "mean", "half-up").medianCents, -101n);
  assert.equal(med([-100n, -101n], "mean", "half-even").medianCents, -100n);
  assert.equal(med([-102n, -103n], "mean", "half-even").medianCents, -102n);
});

test("G6 duplicados e zeros não são descartados", () => {
  assert.equal(med([0n, 0n, 100n]).medianCents, 0n);
  assert.equal(med([5n, 5n, 5n, 9n], "mean").medianCents, 5n);
});

test("G7 malformado lança sem correção", () => {
  assert.throws(() => med([]), TypeError);
  assert.throws(
    () => medianCents({ valuesCents: [1n] } as never),
    TypeError,
  );
  assert.throws(
    () =>
      medianCents({
        valuesCents: [1n],
        evenStrategy: "mean",
        rounding: "half-even",
        extra: 1,
      } as never),
    TypeError,
  );
  assert.throws(() => med([1 as never]), TypeError);
  assert.throws(() => med([1n], "middle" as never), TypeError);
  assert.throws(() => med([1n], "mean", "bankers" as never), TypeError);
  assert.throws(() => med(Array(1001).fill(1n)), RangeError);
  assert.throws(() => med([1n << 256n]), RangeError);
});

test("G8 precisão além de 2^53", () => {
  const big = (1n << 60n) + 1n; // ímpar, não representável em float
  const r = med([big + 2n, big, big + 4n]);
  assert.equal(r.medianCents, big + 2n);
  const pair = med([big, big + 1n], "mean", "truncate");
  assert.equal(pair.exactNumerator, 2n * big + 1n);
  assert.equal(pair.exactDenominator, 2n);
  assert.equal(pair.medianCents, big);
});

test("G9 varredura: min<=mediana<=max e invariância a permutação", () => {
  let seed = 123456789n;
  const next = () => {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) % (1n << 64n);
    return (seed % 20001n) - 10000n;
  };
  for (let n = 1; n <= 60; n++) {
    const values = Array.from({ length: n }, next);
    for (const s of ["mean", "lower", "upper"] as const) {
      const r = med(values, s);
      const min = r.sortedValuesCents[0] as bigint;
      const max = r.sortedValuesCents[n - 1] as bigint;
      assert.ok(r.exactNumerator >= min * r.exactDenominator);
      assert.ok(r.exactNumerator <= max * r.exactDenominator);
      const reversed = med([...values].reverse(), s);
      assert.equal(reversed.exactNumerator, r.exactNumerator);
      assert.equal(reversed.medianCents, r.medianCents);
    }
  }
});
