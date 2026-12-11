import test from "node:test";
import assert from "node:assert/strict";
import {
  applyMonetaryCorrection,
  MAX_MONETARY_CORRECTION_PERIODS,
  type MonetaryCorrectionPeriod,
  type MonetaryRoundingMode,
  type MonetaryRoundingStage,
} from "../src/domain/monetaryCorrection.js";

// Golden vectors SINTÉTICOS (spec 021): fatores inventados só para
// travar a mecânica (composição exata, deflação, arredondamento). Não
// são índices nem regras legais — a série oficial, o termo e o
// tratamento da deflação dependem do gate V-01..V-07 da spec.

const MODES: MonetaryRoundingMode[] = ["half-up", "half-even", "truncate", "ceil"];
const STAGES: MonetaryRoundingStage[] = ["final", "per-period"];

const apply = (
  principalCents: number,
  periods: MonetaryCorrectionPeriod[],
  rounding: MonetaryRoundingMode = "half-up",
  roundingStage: MonetaryRoundingStage = "final",
) => applyMonetaryCorrection({ principalCents, periods, rounding, roundingStage });

test("G1: empty series is identity in every rounding mode and stage", () => {
  for (const rounding of MODES) {
    for (const roundingStage of STAGES) {
      const result = apply(123456, [], rounding, roundingStage);
      assert.equal(result.correctedCents, 123456);
      assert.equal(result.correctionCents, 0);
      assert.equal(result.periodsApplied, 0);
      assert.deepEqual(result.steps, []);
    }
  }
  // Neutral factor 1/1 is also identity, with a recorded step.
  const neutral = apply(123456, [{ numerator: 1, denominator: 1 }]);
  assert.equal(neutral.correctedCents, 123456);
  assert.deepEqual(neutral.steps, [
    { sequence: 1, numerator: 1, denominator: 1, balanceAfterCents: null },
  ]);
});

test("G2: one period applies the exact rational factor", () => {
  const result = apply(100000, [{ numerator: 101, denominator: 100 }]);
  assert.equal(result.correctedCents, 101000);
  assert.equal(result.correctionCents, 1000);
  assert.equal(result.periodsApplied, 1);
  // Non-reduced factor representing the same ratio gives the same result.
  assert.equal(
    apply(100000, [{ numerator: 1010, denominator: 1000 }]).correctedCents,
    101000,
  );
});

test("G3: composition multiplies factors exactly (equals the single composed factor)", () => {
  const series = [
    { numerator: 101, denominator: 100 },
    { numerator: 102, denominator: 100 },
  ];
  // 100000 * 101/100 * 102/100 = 103020 exactly.
  assert.equal(apply(100000, series).correctedCents, 103020);
  assert.equal(apply(100000, series, "half-up", "per-period").correctedCents, 103020);
  // 101*102 / (100*100) = 10302/10000 as one period.
  assert.equal(
    apply(100000, [{ numerator: 10302, denominator: 10000 }]).correctedCents,
    103020,
  );
  // Order of composition does not change the exact final result.
  assert.equal(apply(100000, [...series].reverse()).correctedCents, 103020);
  const perPeriod = apply(100000, series, "half-up", "per-period");
  assert.deepEqual(
    perPeriod.steps.map((s) => s.balanceAfterCents),
    [101000, 103020],
  );
});

test("G4: deflation (factor < 1) reduces the value; inverse factor restores it", () => {
  const deflated = apply(100000, [{ numerator: 99, denominator: 100 }]);
  assert.equal(deflated.correctedCents, 99000);
  assert.equal(deflated.correctionCents, -1000);
  assert.equal(apply(99000, [{ numerator: 100, denominator: 99 }]).correctedCents, 100000);
  // Deflation followed by its exact inverse cancels in final composition.
  const roundTrip = apply(100000, [
    { numerator: 99, denominator: 100 },
    { numerator: 100, denominator: 99 },
  ]);
  assert.equal(roundTrip.correctedCents, 100000);
  assert.equal(roundTrip.correctionCents, 0);
});

test("G5: rounding modes on exact half, below half, above half and exact values", () => {
  // [principal, numerator, denominator, half-up, half-even, truncate, ceil]
  const cases: Array<[number, number, number, number, number, number, number]> = [
    [105, 1, 2, 53, 52, 52, 53], // 52.5: half-even goes to even 52
    [115, 1, 2, 58, 58, 57, 58], // 57.5: half-even goes to even 58
    [100, 1001, 1000, 100, 100, 100, 101], // 100.1 below half
    [100, 1049, 1000, 105, 105, 104, 105], // 104.9 above half
    [100, 101, 100, 101, 101, 101, 101], // exact integer, no rounding
    [1, 1, 3, 0, 0, 0, 1], // 0.333... can round down to zero cents
  ];
  for (const [principal, numerator, denominator, ...expected] of cases) {
    MODES.forEach((rounding, i) => {
      assert.equal(
        apply(principal, [{ numerator, denominator }], rounding).correctedCents,
        expected[i],
        `${principal} * ${numerator}/${denominator} with ${rounding}`,
      );
    });
  }
});

test("G6: rounding stage is explicit and can change the result by cents", () => {
  const series = [
    { numerator: 1, denominator: 2 },
    { numerator: 1, denominator: 2 },
  ];
  // Final: 101/4 = 25.25 -> 25 (half-up), no intermediate cent balance.
  const final = apply(101, series, "half-up", "final");
  assert.equal(final.correctedCents, 25);
  assert.deepEqual(
    final.steps.map((s) => s.balanceAfterCents),
    [null, null],
  );
  // Per-period: 101/2 = 50.5 -> 51, then 51/2 = 25.5 -> 26.
  const perPeriod = apply(101, series, "half-up", "per-period");
  assert.equal(perPeriod.correctedCents, 26);
  assert.deepEqual(
    perPeriod.steps.map((s) => s.balanceAfterCents),
    [51, 26],
  );
  assert.deepEqual(
    perPeriod.steps.map((s) => s.sequence),
    [1, 2],
  );
});

test("G7: zero principal stays zero under any valid series", () => {
  for (const roundingStage of STAGES) {
    const result = apply(
      0,
      [
        { numerator: 150, denominator: 100 },
        { numerator: 50, denominator: 100 },
      ],
      "ceil",
      roundingStage,
    );
    assert.equal(result.correctedCents, 0);
    assert.equal(result.correctionCents, 0);
  }
  assert.equal(apply(0, []).correctedCents, 0);
});

test("G8: large values near MAX_SAFE_INTEGER stay exact; cancelling peak only overflows per-period", () => {
  const max = Number.MAX_SAFE_INTEGER; // 9007199254740991
  assert.equal(apply(max, [{ numerator: 1, denominator: 1 }]).correctedCents, max);
  // Huge non-reduced identity factor cancels exactly via gcd.
  assert.equal(
    apply(max, [{ numerator: max, denominator: max }]).correctedCents,
    max,
  );
  // Final composition: *2 then *1/2 cancels exactly, no overflow.
  const cancelled = apply(max, [
    { numerator: 2, denominator: 1 },
    { numerator: 1, denominator: 2 },
  ]);
  assert.equal(cancelled.correctedCents, max);
  assert.equal(cancelled.correctionCents, 0);
  // Per-period: the intermediate balance 2*max is not representable.
  assert.throws(
    () =>
      apply(
        max,
        [
          { numerator: 2, denominator: 1 },
          { numerator: 1, denominator: 2 },
        ],
        "half-up",
        "per-period",
      ),
    /balance after period 1 exceeds/,
  );
});

test("G9: overflow of the corrected value throws instead of returning imprecise cents", () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.throws(() => apply(max, [{ numerator: 2, denominator: 1 }]), /corrected value exceeds/);
  // 2^60 cents from 1 cent over 60 doubling periods exceeds the safe range.
  const doubling = Array.from({ length: 60 }, () => ({ numerator: 2, denominator: 1 }));
  assert.throws(() => apply(1, doubling), /exceeds/);
  // 2^52 is still exact and representable.
  const withinRange = apply(1, doubling.slice(0, 52));
  assert.equal(withinRange.correctedCents, 4503599627370496);
  assert.equal(withinRange.correctionCents, 4503599627370495);
  // Adversarial series forcing a giant exact fraction hits the sanity cap.
  const adversarial = Array.from({ length: MAX_MONETARY_CORRECTION_PERIODS }, () => ({
    numerator: 999999937,
    denominator: 999999929,
  }));
  assert.throws(() => apply(100, adversarial), /exact composed fraction exceeds sanity limit/);
});

test("G10: invalid numeric parameters throw (even with zero principal)", () => {
  const one = [{ numerator: 101, denominator: 100 }];
  assert.throws(() => apply(-1, one), /principalCents/);
  assert.throws(() => apply(100.5, one), /principalCents/);
  assert.throws(() => apply(Number.NaN, one), /principalCents/);
  assert.throws(() => apply(Number.POSITIVE_INFINITY, one), /principalCents/);
  assert.throws(() => apply(Number.MAX_SAFE_INTEGER + 1, one), /principalCents/);
  assert.throws(() => apply(0, [{ numerator: 0, denominator: 100 }]), /numerator/);
  assert.throws(() => apply(0, [{ numerator: 101, denominator: 0 }]), /denominator/);
  assert.throws(() => apply(100, [{ numerator: -101, denominator: 100 }]), /numerator/);
  assert.throws(() => apply(100, [{ numerator: 101, denominator: -100 }]), /denominator/);
  assert.throws(() => apply(100, [{ numerator: 101.5, denominator: 100 }]), /numerator/);
  assert.throws(
    () => apply(100, [{ numerator: 101, denominator: Number.MAX_SAFE_INTEGER + 1 }]),
    /denominator/,
  );
  // A malformed later period throws even if earlier periods are fine.
  assert.throws(
    () => apply(100, [...one, { numerator: 0, denominator: 1 }]),
    /periods\[1\]\.numerator/,
  );
});

test("G11: malformed runtime shapes throw (no implicit rounding or series)", () => {
  const base = {
    principalCents: 100,
    periods: [{ numerator: 101, denominator: 100 }],
    rounding: "half-up" as const,
    roundingStage: "final" as const,
  };
  assert.throws(() => applyMonetaryCorrection(null as never), /invalid input/);
  assert.throws(() => applyMonetaryCorrection([] as never), /invalid input/);
  assert.throws(
    () => applyMonetaryCorrection({ ...base, indexName: "synthetic" } as never),
    /unknown field/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, periods: undefined as never }),
    /invalid periods/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, periods: "101/100" as never }),
    /invalid periods/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, periods: [null] as never }),
    /periods\[0\]/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, periods: [[101, 100]] as never }),
    /periods\[0\]/,
  );
  assert.throws(
    () =>
      applyMonetaryCorrection({
        ...base,
        periods: [{ numerator: 101, denominator: 100, rateBps: 100 }],
      } as never),
    /unknown field/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, periods: [{ numerator: 101 }] } as never),
    /denominator/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, rounding: undefined as never }),
    /invalid rounding/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, rounding: "bankers" as never }),
    /invalid rounding/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, roundingStage: undefined as never }),
    /invalid roundingStage/,
  );
  assert.throws(
    () => applyMonetaryCorrection({ ...base, roundingStage: "monthly" as never }),
    /invalid roundingStage/,
  );
});

test("G12: period sanity cap is enforced at the boundary", () => {
  const neutral = { numerator: 1, denominator: 1 };
  const atCap = Array.from({ length: MAX_MONETARY_CORRECTION_PERIODS }, () => neutral);
  const result = apply(777, atCap);
  assert.equal(result.correctedCents, 777);
  assert.equal(result.periodsApplied, MAX_MONETARY_CORRECTION_PERIODS);
  assert.throws(() => apply(777, [...atCap, neutral]), /exceeds sanity limit/);
});

test("G13: invariants hold across shapes, modes and stages; input is not mutated", () => {
  const principals = [0, 1, 3, 101, 99999, 123456789];
  const seriesList: Array<{ periods: MonetaryCorrectionPeriod[]; direction: 1 | -1 | 0 }> = [
    { periods: [], direction: 0 },
    {
      periods: [
        { numerator: 101, denominator: 100 },
        { numerator: 1005, denominator: 1000 },
      ],
      direction: 1,
    },
    {
      periods: [
        { numerator: 99, denominator: 100 },
        { numerator: 995, denominator: 1000 },
      ],
      direction: -1,
    },
    {
      periods: [
        { numerator: 110, denominator: 100 },
        { numerator: 90, denominator: 100 },
        { numerator: 103, denominator: 100 },
      ],
      direction: 0,
    },
  ];
  for (const principalCents of principals) {
    for (const { periods, direction } of seriesList) {
      for (const rounding of MODES) {
        for (const roundingStage of STAGES) {
          const snapshot = periods.map((p) => ({ ...p }));
          const result = apply(principalCents, periods, rounding, roundingStage);
          assert.ok(result.correctedCents >= 0);
          assert.equal(result.correctionCents, result.correctedCents - principalCents);
          assert.equal(result.periodsApplied, periods.length);
          assert.equal(result.steps.length, periods.length);
          result.steps.forEach((step, i) => {
            assert.equal(step.sequence, i + 1);
            assert.equal(step.numerator, periods[i]?.numerator);
            assert.equal(step.denominator, periods[i]?.denominator);
            if (roundingStage === "final") assert.equal(step.balanceAfterCents, null);
            else assert.ok(Number.isInteger(step.balanceAfterCents));
          });
          if (direction === 1) assert.ok(result.correctedCents >= principalCents);
          if (direction === -1) assert.ok(result.correctedCents <= principalCents);
          assert.deepEqual(periods, snapshot);
        }
      }
    }
  }
  // Mutating the caller's periods after the call does not leak into steps.
  const periods = [{ numerator: 101, denominator: 100 }];
  const result = apply(100000, periods);
  periods[0]!.numerator = 999;
  assert.equal(result.steps[0]?.numerator, 101);
  assert.equal(result.correctedCents, 101000);
});
