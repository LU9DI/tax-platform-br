// Spec 039 — golden sintéticos da moda exata. Valores inventados.
import assert from "node:assert/strict";
import test from "node:test";
import { mode } from "../src/domain/mode.js";

type S = Parameters<typeof mode>[0]["selection"];
type R = Parameters<typeof mode>[0]["rounding"];
const m = (valuesCents: bigint[], selection: S = "all", rounding: R = "half-even") =>
  mode({ valuesCents, selection, rounding });

test("G1 moda única: valor, frequência, ppm, distintos", () => {
  const v = m([100n, 200n, 200n, 300n]);
  assert.deepEqual(v.modesCents, [200n]);
  assert.deepEqual(v.selectedModesCents, [200n]);
  assert.equal(v.frequency, 2); assert.equal(v.frequencyPpm, 500_000n);
  assert.equal(v.isUniqueMode, true);
  assert.equal(v.count, 4); assert.equal(v.distinctCount, 3);
});

test("G2 empate bimodal: all/smallest/largest, ordem crescente", () => {
  const xs = [300n, 100n, 300n, 100n, 200n];
  assert.deepEqual(m(xs).modesCents, [100n, 300n]);
  assert.deepEqual(m(xs, "smallest").selectedModesCents, [100n]);
  assert.deepEqual(m(xs, "largest").selectedModesCents, [300n]);
  assert.equal(m(xs).isUniqueMode, false);
  assert.equal(m(xs).frequency, 2);
});

test("G3 toda distinta: frequência 1, todas são moda", () => {
  const v = m([3n, 1n, 2n]);
  assert.deepEqual(v.modesCents, [1n, 2n, 3n]);
  assert.equal(v.frequency, 1); assert.equal(v.distinctCount, 3);
  assert.equal(v.frequencyPpm, 333_333n); // 1/3 half-even
});

test("G4 negativos e zero contam; um só valor", () => {
  assert.deepEqual(m([-5n, 0n, -5n, 0n, -5n]).modesCents, [-5n]);
  const one = m([42n]);
  assert.deepEqual(one.modesCents, [42n]);
  assert.equal(one.frequencyPpm, 1_000_000n);
});

test("G5 permutação não muda; entrada nunca mutada", () => {
  const xs = [9n, 1n, 9n, -2n, 1n, 9n];
  const base = m(xs);
  assert.deepEqual(m([1n, 9n, -2n, 9n, 1n, 9n]).modesCents, base.modesCents);
  assert.deepEqual(xs, [9n, 1n, 9n, -2n, 1n, 9n]);
});

test("G6 ppm por modo de arredondamento (2/3 e empate 1/32)", () => {
  // 2/3 = 666666,66… ppm
  assert.equal(m([1n, 1n, 2n], "all", "truncate").frequencyPpm, 666_666n);
  assert.equal(m([1n, 1n, 2n], "all", "floor").frequencyPpm, 666_666n);
  assert.equal(m([1n, 1n, 2n], "all", "ceil").frequencyPpm, 666_667n);
  assert.equal(m([1n, 1n, 2n], "all", "half-up").frequencyPpm, 666_667n);
  // 1/32 = 31250 exato; 3/32=93750; empate real: 1/2000000 fora do teto,
  // usa 5/16=312500 exato p/ conferir sem resto
  const xs = [7n, 7n, 7n, 7n, 7n, ...Array.from({ length: 11 }, (_, i) => BigInt(100 + i))];
  assert.equal(m(xs).frequencyPpm, 312_500n);
});

test("G7 translação/escala positiva deslocam a moda junto", () => {
  const xs = [10n, 20n, 20n];
  assert.deepEqual(m(xs.map((x) => x + 5n)).modesCents, [25n]);
  assert.deepEqual(m(xs.map((x) => x * -3n)).modesCents, [-60n]);
});

test("G8 malformado lança: chave extra/ausente, tipo, tetos", () => {
  assert.throws(() => mode({ valuesCents: [1n], selection: "all" } as never), TypeError);
  assert.throws(() => mode({ valuesCents: [1n], selection: "all", rounding: "ceil", x: 1 } as never), TypeError);
  assert.throws(() => mode({ valuesCents: [], selection: "all", rounding: "ceil" }), TypeError);
  assert.throws(() => m([1n, 2 as never]), TypeError);
  assert.throws(() => mode({ valuesCents: [1n], selection: "first" as never, rounding: "ceil" }), TypeError);
  assert.throws(() => m([1n, 2n ** 256n]), RangeError);
  assert.throws(() => m(Array(1_001).fill(1n)), RangeError);
});

test("G9 >2^53 exato e varredura frequência/ppm coerentes", () => {
  const big = 2n ** 60n + 12345n;
  assert.deepEqual(m([big, big + 1n, big]).modesCents, [big]);
  for (let seed = 1; seed <= 50; seed++) {
    const xs = Array.from({ length: 20 }, (_, i) => BigInt((seed * (i + 3)) % 7) - 3n);
    const v = m(xs);
    assert.ok(v.frequency >= 1 && v.frequency <= v.count);
    assert.ok(v.frequencyPpm >= 0n && v.frequencyPpm <= 1_000_000n);
    for (const mo of v.modesCents) {
      assert.equal(xs.filter((x) => x === mo).length, v.frequency);
    }
  }
});
