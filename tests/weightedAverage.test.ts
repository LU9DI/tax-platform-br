// Spec 032 — golden sintéticos da média ponderada exata.
// Valores inventados; nenhuma regra/tabela legal alegada.
import assert from "node:assert/strict";
import test from "node:test";
import { weightedAverageCents } from "../src/domain/weightedAverage.js";

const avg = (
  entries: { valueCents: bigint; weight: bigint }[],
  rounding: Parameters<typeof weightedAverageCents>[0]["rounding"] = "half-even",
) => weightedAverageCents({ entries, rounding });

test("G1 entrada única é ela mesma, fração reduzida", () => {
  const r = avg([{ valueCents: 12345n, weight: 7n }]);
  assert.equal(r.averageCents, 12345n);
  assert.equal(r.exactNumerator, 12345n);
  assert.equal(r.exactDenominator, 1n);
  assert.equal(r.totalWeight, 7n);
});

test("G2 pesos iguais = média simples; exata exposta sem arredondar", () => {
  const r = avg(
    [
      { valueCents: 100n, weight: 1n },
      { valueCents: 101n, weight: 1n },
    ],
    "truncate",
  );
  assert.equal(r.averageCents, 100n);
  assert.equal(r.exactNumerator, 201n);
  assert.equal(r.exactDenominator, 2n);
});

test("G3 peso domina: 90% em 100, 10% em 200 -> 110", () => {
  const r = avg([
    { valueCents: 100n, weight: 9n },
    { valueCents: 200n, weight: 1n },
  ]);
  assert.equal(r.averageCents, 110n);
  assert.equal(r.contributions[0]?.contributionNumerator, 900n);
  assert.equal(r.contributions[1]?.contributionNumerator, 200n);
});

test("G4 peso zero é listado e não afeta; peso total zero lança", () => {
  const r = avg([
    { valueCents: 999999n, weight: 0n },
    { valueCents: 50n, weight: 2n },
  ]);
  assert.equal(r.averageCents, 50n);
  assert.equal(r.contributions.length, 2);
  assert.throws(
    () => avg([{ valueCents: 1n, weight: 0n }]),
    RangeError,
  );
});

test("G5 sinal: truncate/ceil/floor divergem em média negativa", () => {
  // média exata = -201/2 = -100.5
  const entries = [
    { valueCents: -100n, weight: 1n },
    { valueCents: -101n, weight: 1n },
  ];
  assert.equal(avg(entries, "truncate").averageCents, -100n);
  assert.equal(avg(entries, "ceil").averageCents, -100n);
  assert.equal(avg(entries, "floor").averageCents, -101n);
});

test("G6 empate em meio: half-up longe de zero, half-even para o par", () => {
  const pos = [
    { valueCents: 100n, weight: 1n },
    { valueCents: 101n, weight: 1n },
  ]; // 100.5
  assert.equal(avg(pos, "half-up").averageCents, 101n);
  assert.equal(avg(pos, "half-even").averageCents, 100n);
  const neg = [
    { valueCents: -100n, weight: 1n },
    { valueCents: -101n, weight: 1n },
  ]; // -100.5
  assert.equal(avg(neg, "half-up").averageCents, -101n);
  assert.equal(avg(neg, "half-even").averageCents, -100n);
  const odd = [
    { valueCents: 101n, weight: 1n },
    { valueCents: 102n, weight: 1n },
  ]; // 101.5 -> par é 102
  assert.equal(avg(odd, "half-even").averageCents, 102n);
});

test("G7 malformado lança, nada é corrigido", () => {
  assert.throws(() => avg([]), TypeError);
  assert.throws(
    () => avg([{ valueCents: 1n, weight: -1n }]),
    RangeError,
  );
  assert.throws(
    () =>
      weightedAverageCents({
        entries: [{ valueCents: 1, weight: 1n }],
        rounding: "half-even",
      } as never),
    TypeError,
  );
  assert.throws(
    () =>
      weightedAverageCents({
        entries: [{ valueCents: 1n, weight: 1n }],
      } as never),
    TypeError,
  );
  assert.throws(
    () =>
      weightedAverageCents({
        entries: [{ valueCents: 1n, weight: 1n, extra: 1n }],
        rounding: "half-even",
      } as never),
    TypeError,
  );
  assert.throws(
    () => avg([{ valueCents: 1n << 300n, weight: 1n }]),
    RangeError,
  );
});

test("G8 precisão além de 2^53 sem float", () => {
  const big = (1n << 60n) + 1n;
  const r = avg([
    { valueCents: big, weight: 3n },
    { valueCents: big + 2n, weight: 1n },
  ]);
  // exata = big + 0.5
  assert.equal(r.exactNumerator, big * 2n + 1n);
  assert.equal(r.exactDenominator, 2n);
  assert.equal(avg([{ valueCents: big, weight: 1n }]).averageCents, big);
});

test("G9 varredura: média entre min/max e invariante a escalar pesos", () => {
  for (let a = -50n; a <= 50n; a += 7n) {
    for (let b = -50n; b <= 50n; b += 11n) {
      for (const w of [1n, 2n, 5n]) {
        const entries = [
          { valueCents: a, weight: w },
          { valueCents: b, weight: 3n },
        ];
        const r = avg(entries, "floor");
        const lo = a < b ? a : b;
        const hi = a < b ? b : a;
        assert.ok(r.averageCents >= lo && r.averageCents <= hi);
        const scaled = avg(
          entries.map((e) => ({ ...e, weight: e.weight * 13n })),
          "floor",
        );
        assert.equal(scaled.exactNumerator, r.exactNumerator);
        assert.equal(scaled.exactDenominator, r.exactDenominator);
        assert.equal(scaled.averageCents, r.averageCents);
      }
    }
  }
});
