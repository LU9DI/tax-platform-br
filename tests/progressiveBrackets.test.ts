import test from "node:test";
import assert from "node:assert/strict";
import { applyProgressiveBrackets } from "../src/domain/progressiveBrackets.js";

// Golden vectors SINTÉTICOS (spec 031): faixas/alíquotas inventadas só
// para travar a mecânica. Não são tabela, alíquota ou regra alguma —
// uso real depende do gate V-01..V-06.

const brackets = [
  { upToCents: 100_000n, rateBps: 0n },
  { upToCents: 200_000n, rateBps: 1_000n }, // 10%
  { upToCents: null, rateBps: 2_000n }, // 20%
];
const run = (baseCents: bigint, extra: object = {}) =>
  applyProgressiveBrackets({
    baseCents,
    brackets,
    rounding: "half-up",
    roundingStage: "per-bracket",
    ...extra,
  } as never);

test("G1: zero base and base inside the zero bracket pay nothing", () => {
  assert.equal(run(0n).totalTaxCents, 0n);
  assert.equal(run(100_000n).totalTaxCents, 0n);
  assert.deepEqual(run(0n).slices.map((s) => s.taxableCents), [0n, 0n, 0n]);
});

test("G2: slices are marginal, not flat on the whole base", () => {
  const r = run(300_000n);
  assert.deepEqual(r.slices.map((s) => s.taxableCents), [100_000n, 100_000n, 100_000n]);
  assert.deepEqual(r.slices.map((s) => s.taxCents), [0n, 10_000n, 20_000n]);
  assert.equal(r.totalTaxCents, 30_000n); // not 20% of 300_000
});

test("G3: base exactly on a threshold stays in the lower brackets", () => {
  const r = run(200_000n);
  assert.deepEqual(r.slices.map((s) => s.taxableCents), [100_000n, 100_000n, 0n]);
  assert.equal(r.totalTaxCents, 10_000n);
  assert.equal(run(200_001n).slices[2].taxableCents, 1n);
});

test("G4: single open bracket", () => {
  const r = applyProgressiveBrackets({
    baseCents: 12_345n,
    brackets: [{ upToCents: null, rateBps: 1_500n }],
    rounding: "truncate",
    roundingStage: "total",
  });
  assert.equal(r.totalTaxCents, 1_851n); // 12345*15% = 1851.75 -> truncate
  assert.equal(r.slices[0].taxCents, null); // total stage: no per-slice rounding implied
});

test("G5: rounding modes on an exact half cent", () => {
  const one = (rounding: string) =>
    applyProgressiveBrackets({
      baseCents: 50n,
      brackets: [{ upToCents: null, rateBps: 1_000n }], // 10% of 50 = 5.0 -> use 5c base below
      rounding,
      roundingStage: "total",
    } as never).totalTaxCents;
  assert.equal(one("half-up"), 5n);
  const half = (base: bigint, rounding: string) =>
    applyProgressiveBrackets({
      baseCents: base,
      brackets: [{ upToCents: null, rateBps: 1_000n }],
      rounding,
      roundingStage: "total",
    } as never).totalTaxCents;
  // 10% of 5 = 0.5 ; 10% of 15 = 1.5 ; 10% of 25 = 2.5
  assert.equal(half(5n, "truncate"), 0n);
  assert.equal(half(5n, "ceil"), 1n);
  assert.equal(half(5n, "half-up"), 1n);
  assert.equal(half(5n, "half-even"), 0n);
  assert.equal(half(15n, "half-even"), 2n);
  assert.equal(half(25n, "half-even"), 2n);
});

test("G6: per-bracket vs total rounding can differ and both are explicit", () => {
  const two = [
    { upToCents: 5n, rateBps: 1_000n },
    { upToCents: null, rateBps: 1_000n },
  ];
  const per = applyProgressiveBrackets({
    baseCents: 10n, brackets: two, rounding: "half-up", roundingStage: "per-bracket",
  });
  const total = applyProgressiveBrackets({
    baseCents: 10n, brackets: two, rounding: "half-up", roundingStage: "total",
  });
  assert.equal(per.totalTaxCents, 2n); // 0.5->1 twice
  assert.equal(total.totalTaxCents, 1n); // exact 1.0
});

test("G7: malformed input throws, nothing is sorted/extended/defaulted", () => {
  assert.throws(() => run(-1n), RangeError);
  assert.throws(() => run(1n, { brackets: [] }), TypeError);
  assert.throws(() => run(1n, { rounding: undefined }), TypeError);
  assert.throws(() => run(1n, { roundingStage: undefined }), TypeError);
  assert.throws(() => run(1n, { extra: 1 }), TypeError);
  // last bracket finite: base would be uncovered
  assert.throws(
    () => run(1n, { brackets: [{ upToCents: 10n, rateBps: 1n }] }),
    RangeError,
  );
  // null before last
  assert.throws(
    () => run(1n, { brackets: [{ upToCents: null, rateBps: 1n }, { upToCents: null, rateBps: 1n }] }),
    RangeError,
  );
  // non-increasing thresholds
  assert.throws(
    () => run(1n, {
      brackets: [
        { upToCents: 10n, rateBps: 1n },
        { upToCents: 10n, rateBps: 1n },
        { upToCents: null, rateBps: 1n },
      ],
    }),
    RangeError,
  );
  assert.throws(
    () => run(1n, { brackets: [{ upToCents: null, rateBps: -1n }] }),
    RangeError,
  );
  assert.throws(
    () => run(1n, { brackets: [{ upToCents: null, rateBps: 10 }] }),
    TypeError,
  );
});

test("G8: exact beyond 2^53 and sanity caps", () => {
  const base = 9_007_199_254_740_993n; // 2^53+1
  const r = applyProgressiveBrackets({
    baseCents: base,
    brackets: [{ upToCents: null, rateBps: 10_000n }],
    rounding: "truncate",
    roundingStage: "total",
  });
  assert.equal(r.totalTaxCents, base);
  assert.throws(() => run(1n << 257n), RangeError);
  assert.throws(
    () => run(1n, { brackets: [{ upToCents: null, rateBps: 1_000_001n }] }),
    RangeError,
  );
});

test("G9: sweep — slices sum to base, tax is monotonic in base", () => {
  let previous = -1n;
  for (let base = 0n; base <= 400_000n; base += 9_973n) {
    const r = run(base);
    assert.equal(r.slices.reduce((acc, s) => acc + s.taxableCents, 0n), base);
    assert.ok(r.totalTaxCents >= previous);
    previous = r.totalTaxCents;
  }
});
