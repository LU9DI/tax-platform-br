import test from "node:test";
import assert from "node:assert/strict";
import {
  applyBasisPoints,
  BASIS_POINTS_DENOMINATOR,
  MAX_BASIS_POINTS_BITS,
  type BasisPointsRounding,
} from "../src/domain/basisPoints.js";

// Golden vectors SINTÉTICOS (spec 024): bases e taxas inventadas só
// para travar a mecânica aritmética de bps + arredondamento. Não são
// alíquotas nem bases legais — uso real depende do gate V-01..V-06.

const apply = (
  baseCents: bigint,
  rateBps: bigint,
  rounding: BasisPointsRounding = "half-up",
) => applyBasisPoints({ baseCents, rateBps, rounding });

test("G1: exact percentages in every mode", () => {
  for (const mode of ["truncate", "ceil", "half-up", "half-even"] as const) {
    const r = apply(10_000n, 1_500n, mode); // 15% de R$100,00
    assert.equal(r.amountCents, 1_500n);
    assert.equal(r.remainder, 0n);
    assert.equal(r.roundedUp, false);
    assert.equal(r.denominator, BASIS_POINTS_DENOMINATOR);
  }
  assert.equal(apply(123_456n, 10_000n).amountCents, 123_456n); // 100%
  assert.equal(apply(123_456n, 0n).amountCents, 0n);
  assert.equal(apply(0n, 9_999n).amountCents, 0n);
});

test("G2: fraction below half", () => {
  // 101 * 100 / 10000 = 1.01
  assert.equal(apply(101n, 100n, "truncate").amountCents, 1n);
  assert.equal(apply(101n, 100n, "ceil").amountCents, 2n);
  assert.equal(apply(101n, 100n, "half-up").amountCents, 1n);
  assert.equal(apply(101n, 100n, "half-even").amountCents, 1n);
});

test("G3: exact half — half-up rises, half-even goes to even", () => {
  // 150 * 100 / 10000 = 1.5 -> half-up 2, half-even 2 (par)
  assert.equal(apply(150n, 100n, "half-up").amountCents, 2n);
  assert.equal(apply(150n, 100n, "half-even").amountCents, 2n);
  // 250 * 100 / 10000 = 2.5 -> half-up 3, half-even 2 (par)
  assert.equal(apply(250n, 100n, "half-up").amountCents, 3n);
  assert.equal(apply(250n, 100n, "half-even").amountCents, 2n);
  assert.equal(apply(250n, 100n, "truncate").amountCents, 2n);
  assert.equal(apply(250n, 100n, "ceil").amountCents, 3n);
});

test("G4: fraction above half rises in half modes", () => {
  // 199 * 100 / 10000 = 1.99
  assert.equal(apply(199n, 100n, "half-up").amountCents, 2n);
  assert.equal(apply(199n, 100n, "half-even").amountCents, 2n);
  assert.equal(apply(199n, 100n, "truncate").amountCents, 1n);
});

test("G5: rate above 100% is mechanical, not capped by law", () => {
  assert.equal(apply(1_000n, 25_000n).amountCents, 2_500n); // 250%
});

test("G6: breakdown is auditable and exact", () => {
  const r = apply(333n, 333n, "half-up"); // 110889/10000 = 11.0889
  assert.equal(r.numerator, 110_889n);
  assert.equal(r.floorCents, 11n);
  assert.equal(r.remainder, 889n);
  assert.equal(r.roundedUp, false);
  assert.equal(r.amountCents, 11n);
});

test("G7: BigInt beyond Number precision stays exact", () => {
  const base = 2n ** 53n + 1n;
  const r = apply(base, 10_000n);
  assert.equal(r.amountCents, base);
  const big = 10n ** 30n + 1n;
  assert.equal(apply(big, 5_000n).amountCents, (big + 1n) / 2n); // 50%, half-up
});

test("G8: malformed input throws, no implicit conversion", () => {
  assert.throws(() => applyBasisPoints(null as never), TypeError);
  assert.throws(
    () => applyBasisPoints({ baseCents: 100 as never, rateBps: 100n, rounding: "half-up" }),
    TypeError,
  );
  assert.throws(
    () => applyBasisPoints({ baseCents: 100n, rateBps: "100" as never, rounding: "half-up" }),
    TypeError,
  );
  assert.throws(() => apply(-1n, 100n), RangeError);
  assert.throws(() => apply(100n, -1n), RangeError);
  assert.throws(
    () => applyBasisPoints({ baseCents: 100n, rateBps: 100n, rounding: "bankers" as never }),
    TypeError,
  );
  assert.throws(
    () => applyBasisPoints({ baseCents: 100n, rateBps: 100n } as never),
    TypeError,
  );
});

test("G9: bit cap boundary", () => {
  const atCap = 2n ** BigInt(MAX_BASIS_POINTS_BITS) - 1n;
  assert.equal(apply(atCap, 10_000n).amountCents, atCap);
  assert.throws(() => apply(atCap + 1n, 100n), RangeError);
  assert.throws(() => apply(100n, atCap + 1n), RangeError);
});

test("G10: sweep invariants base 0..200 x rates x modes", () => {
  const modes = ["truncate", "ceil", "half-up", "half-even"] as const;
  for (let base = 0n; base <= 200n; base++) {
    for (const rate of [0n, 1n, 33n, 100n, 999n, 5_000n, 10_000n, 12_345n]) {
      for (const mode of modes) {
        const r = apply(base, rate, mode);
        assert.equal(r.numerator, base * rate);
        assert.equal(r.floorCents * 10_000n + r.remainder, r.numerator);
        assert.ok(r.remainder >= 0n && r.remainder < 10_000n);
        assert.equal(
          r.amountCents,
          r.roundedUp ? r.floorCents + 1n : r.floorCents,
        );
        if (r.remainder === 0n) assert.equal(r.roundedUp, false);
      }
    }
  }
});
