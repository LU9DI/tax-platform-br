import test from "node:test";
import assert from "node:assert/strict";
import {
  computeDeadlineDate,
  MAX_DEADLINE_DAY_COUNT,
  MAX_DEADLINE_HOLIDAYS,
  type DeadlineCounting,
  type DeadlineCountingInput,
  type DeadlineEndAdjustment,
  type DeadlineStartDay,
} from "../src/domain/deadlineCounting.js";

// Golden vectors SINTÉTICOS (spec 022): datas, fins de semana e
// "feriados" inventados só para travar a mecânica de contagem. Não
// são prazos nem calendários legais — a combinação real de parâmetros
// depende do gate V-01..V-07 da spec. Referência de dias da semana:
// 2026-12-11 é sexta; 12 sábado, 13 domingo, 14 segunda, 18 sexta.

const compute = (overrides: Partial<DeadlineCountingInput> = {}) =>
  computeDeadlineDate({
    startDate: "2026-12-11",
    dayCount: 1,
    counting: "calendar",
    startDay: "exclude",
    endAdjustment: "none",
    weekendWeekdays: [0, 6],
    holidays: [],
    ...overrides,
  });

test("G1: calendar counting, include vs exclude start day", () => {
  assert.equal(compute({ dayCount: 3 }).endDate, "2026-12-14");
  assert.equal(compute({ dayCount: 3, startDay: "include" }).endDate, "2026-12-13");
  assert.equal(compute({ dayCount: 1, startDay: "include" }).endDate, "2026-12-11");
  assert.equal(compute({ dayCount: 1 }).endDate, "2026-12-12");
  // Zero is identity in both modes (nominal end is the start date).
  for (const startDay of ["include", "exclude"] as DeadlineStartDay[]) {
    const zero = compute({ dayCount: 0, startDay });
    assert.equal(zero.endDate, "2026-12-11");
    assert.deepEqual(zero.countedDates, []);
    assert.equal(zero.elapsedCalendarDays, 0);
  }
  // Calendar counting ignores weekend/holidays for the count itself.
  assert.equal(
    compute({ dayCount: 3, holidays: ["2026-12-14"] }).endDate,
    "2026-12-14",
  );
});

test("G2: end adjustment postpones only when asked, over weekend and holidays", () => {
  const saturday = compute({ dayCount: 1 });
  assert.equal(saturday.nominalEndDate, "2026-12-12");
  assert.equal(saturday.endDate, "2026-12-12");
  assert.equal(saturday.adjustmentDays, 0);

  const postponed = compute({
    dayCount: 1,
    endAdjustment: "postpone-to-next-business-day",
  });
  assert.equal(postponed.nominalEndDate, "2026-12-12");
  assert.equal(postponed.endDate, "2026-12-14");
  assert.equal(postponed.adjustmentDays, 2);
  assert.equal(postponed.elapsedCalendarDays, 3);

  // Synthetic holiday on the Monday pushes one more day.
  const overHoliday = compute({
    dayCount: 1,
    endAdjustment: "postpone-to-next-business-day",
    holidays: ["2026-12-14"],
  });
  assert.equal(overHoliday.endDate, "2026-12-15");
  assert.equal(overHoliday.adjustmentDays, 3);

  // Nominal end already a business day: adjustment is a no-op.
  const alreadyBusiness = compute({
    dayCount: 3,
    endAdjustment: "postpone-to-next-business-day",
  });
  assert.equal(alreadyBusiness.endDate, "2026-12-14");
  assert.equal(alreadyBusiness.adjustmentDays, 0);

  // Zero-day count from a Saturday start still postpones when asked.
  const zeroSaturday = compute({
    startDate: "2026-12-12",
    dayCount: 0,
    endAdjustment: "postpone-to-next-business-day",
  });
  assert.equal(zeroSaturday.nominalEndDate, "2026-12-12");
  assert.equal(zeroSaturday.endDate, "2026-12-14");
});

test("G3: business counting skips weekend days", () => {
  const one = compute({ counting: "business", dayCount: 1 });
  assert.equal(one.endDate, "2026-12-14");
  assert.deepEqual(one.countedDates, ["2026-12-14"]);

  const five = compute({ counting: "business", dayCount: 5 });
  assert.equal(five.endDate, "2026-12-18");
  assert.deepEqual(five.countedDates, [
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-18",
  ]);

  // Business nominal end is already a business day: no adjustment.
  const adjusted = compute({
    counting: "business",
    dayCount: 1,
    endAdjustment: "postpone-to-next-business-day",
  });
  assert.equal(adjusted.endDate, "2026-12-14");
  assert.equal(adjusted.adjustmentDays, 0);
});

test("G4: business counting including the start day", () => {
  assert.equal(
    compute({ counting: "business", dayCount: 1, startDay: "include" }).endDate,
    "2026-12-11",
  );
  assert.equal(
    compute({ counting: "business", dayCount: 2, startDay: "include" }).endDate,
    "2026-12-14",
  );
  // Non-business start does not consume the count when included.
  const saturdayStart = compute({
    startDate: "2026-12-12",
    counting: "business",
    dayCount: 1,
    startDay: "include",
  });
  assert.equal(saturdayStart.endDate, "2026-12-14");
  assert.deepEqual(saturdayStart.countedDates, ["2026-12-14"]);
  // Same for a start date that is a (synthetic) holiday.
  const holidayStart = compute({
    startDate: "2026-12-14",
    counting: "business",
    dayCount: 1,
    startDay: "include",
    holidays: ["2026-12-14"],
  });
  assert.equal(holidayStart.endDate, "2026-12-15");
});

test("G5: supplied holidays are skipped in business counting", () => {
  assert.equal(
    compute({ counting: "business", dayCount: 1, holidays: ["2026-12-14"] })
      .endDate,
    "2026-12-15",
  );
  // Holiday on a weekend day changes nothing.
  assert.equal(
    compute({ counting: "business", dayCount: 1, holidays: ["2026-12-12"] })
      .endDate,
    "2026-12-14",
  );
  // Consecutive synthetic holidays plus weekend.
  assert.equal(
    compute({
      counting: "business",
      dayCount: 1,
      holidays: ["2026-12-14", "2026-12-15"],
    }).endDate,
    "2026-12-16",
  );
});

test("G6: weekend definition is caller data, not hardcoded", () => {
  // Only Friday is non-business: Saturday counts.
  assert.equal(
    compute({
      startDate: "2026-12-10",
      counting: "business",
      dayCount: 1,
      weekendWeekdays: [5],
    }).endDate,
    "2026-12-12",
  );
  // No weekend at all: business counting only skips holidays.
  assert.equal(
    compute({ counting: "business", dayCount: 1, weekendWeekdays: [] }).endDate,
    "2026-12-12",
  );
  assert.equal(
    compute({
      counting: "business",
      dayCount: 1,
      weekendWeekdays: [],
      holidays: ["2026-12-12"],
    }).endDate,
    "2026-12-13",
  );
  // All 7 weekdays non-business is allowed only when nothing needs a
  // business day (calendar counting, no adjustment).
  assert.equal(
    compute({ dayCount: 1, weekendWeekdays: [0, 1, 2, 3, 4, 5, 6] }).endDate,
    "2026-12-12",
  );
  assert.throws(
    () =>
      compute({
        counting: "business",
        weekendWeekdays: [0, 1, 2, 3, 4, 5, 6],
      }),
    /no business day exists/,
  );
  assert.throws(
    () =>
      compute({
        endAdjustment: "postpone-to-next-business-day",
        weekendWeekdays: [0, 1, 2, 3, 4, 5, 6],
      }),
    /no business day exists/,
  );
});

test("G7: month, year and leap boundaries are exact civil arithmetic", () => {
  assert.equal(
    compute({ startDate: "2024-02-28", dayCount: 1 }).endDate,
    "2024-02-29",
  );
  assert.equal(
    compute({ startDate: "2024-02-28", dayCount: 2 }).endDate,
    "2024-03-01",
  );
  assert.equal(
    compute({ startDate: "2023-02-28", dayCount: 1 }).endDate,
    "2023-03-01",
  );
  // Century rule: 2000 is leap, 1900 is not.
  assert.equal(
    compute({ startDate: "2000-02-28", dayCount: 1 }).endDate,
    "2000-02-29",
  );
  assert.equal(
    compute({ startDate: "1900-02-28", dayCount: 1 }).endDate,
    "1900-03-01",
  );
  assert.equal(
    compute({ startDate: "2026-12-31", dayCount: 1 }).endDate,
    "2027-01-01",
  );
  // Business across the year turn, synthetic holiday on 2027-01-01
  // (Friday): Thu 2026-12-31 + 1 business day = Mon 2027-01-04.
  assert.equal(
    compute({
      startDate: "2026-12-31",
      counting: "business",
      dayCount: 1,
      holidays: ["2027-01-01"],
    }).endDate,
    "2027-01-04",
  );
});

test("G8: breakdown echoes normalized inputs and does not mutate them", () => {
  const holidays = ["2026-12-15", "2026-12-14", "2026-12-14"];
  const weekendWeekdays = [6, 0];
  const result = compute({
    counting: "business",
    dayCount: 1,
    holidays,
    weekendWeekdays,
  });
  assert.equal(result.endDate, "2026-12-16");
  assert.deepEqual(result.holidays, ["2026-12-14", "2026-12-15"]);
  assert.deepEqual(result.weekendWeekdays, [0, 6]);
  assert.deepEqual(holidays, ["2026-12-15", "2026-12-14", "2026-12-14"]);
  assert.deepEqual(weekendWeekdays, [6, 0]);
  assert.equal(result.startDate, "2026-12-11");
  assert.equal(result.dayCount, 1);
  assert.equal(result.counting, "business");
  assert.equal(result.startDay, "exclude");
  assert.equal(result.endAdjustment, "none");
  assert.equal(result.elapsedCalendarDays, 5);
  // -0 is normalized to 0 in the breakdown.
  assert.ok(Object.is(compute({ dayCount: -0 }).dayCount, 0));
});

test("G9: malformed dates are rejected, never normalized", () => {
  for (const startDate of [
    "2026-02-30",
    "2026-13-01",
    "2026-00-10",
    "2026-12-00",
    "2026-2-3",
    "2026/12/11",
    "2026-12-11T00:00:00Z",
    " 2026-12-11",
    "",
    "0000-01-01",
    "10000-01-01",
  ]) {
    assert.throws(() => compute({ startDate }), /invalid startDate/, startDate);
  }
  assert.throws(
    () => compute({ startDate: 20261211 as unknown as string }),
    /invalid startDate/,
  );
  // Holiday calendar is validated whole, even when unused.
  assert.throws(
    () => compute({ holidays: ["2026-12-14", "2026-02-30"] }),
    /invalid holidays\[1\]/,
  );
  assert.throws(
    () => compute({ holidays: [null as unknown as string] }),
    /invalid holidays\[0\]/,
  );
});

test("G10: invalid parameters throw; required parameters have no default", () => {
  for (const dayCount of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => compute({ dayCount }), /invalid dayCount/, String(dayCount));
  }
  assert.throws(
    () => compute({ dayCount: MAX_DEADLINE_DAY_COUNT + 1 }),
    /invalid dayCount/,
  );
  assert.throws(
    () => compute({ counting: undefined as unknown as DeadlineCounting }),
    /invalid counting/,
  );
  assert.throws(
    () => compute({ counting: "uteis" as unknown as DeadlineCounting }),
    /invalid counting/,
  );
  assert.throws(
    () => compute({ startDay: undefined as unknown as DeadlineStartDay }),
    /invalid startDay/,
  );
  assert.throws(
    () =>
      compute({
        endAdjustment: undefined as unknown as DeadlineEndAdjustment,
      }),
    /invalid endAdjustment/,
  );
  assert.throws(
    () => compute({ weekendWeekdays: undefined as unknown as number[] }),
    /invalid weekendWeekdays/,
  );
  assert.throws(() => compute({ weekendWeekdays: [7] }), /weekendWeekdays\[0\]/);
  assert.throws(() => compute({ weekendWeekdays: [-1] }), /weekendWeekdays\[0\]/);
  assert.throws(() => compute({ weekendWeekdays: [0, 0] }), /duplicate weekday/);
  assert.throws(
    () => compute({ holidays: undefined as unknown as string[] }),
    /invalid holidays/,
  );
  assert.throws(
    () => compute({ holidays: "2026-12-14" as unknown as string[] }),
    /invalid holidays/,
  );
  assert.throws(
    () =>
      compute({
        holidays: Array.from({ length: MAX_DEADLINE_HOLIDAYS + 1 }, () =>
          "2026-12-14",
        ),
      }),
    /invalid holidays/,
  );
  assert.throws(
    () =>
      computeDeadlineDate({
        ...{
          startDate: "2026-12-11",
          dayCount: 1,
          counting: "calendar",
          startDay: "exclude",
          endAdjustment: "none",
          weekendWeekdays: [0, 6],
          holidays: [],
        },
        timezone: "America/Sao_Paulo",
      } as unknown as DeadlineCountingInput),
    /unknown field/,
  );
  assert.throws(
    () => computeDeadlineDate(null as unknown as DeadlineCountingInput),
    /invalid input/,
  );
});

test("G11: overflow past the supported civil range throws", () => {
  assert.throws(
    () => compute({ startDate: "9999-12-31", dayCount: 1 }),
    /overflows supported civil dates/,
  );
  assert.throws(
    () =>
      compute({
        startDate: "9999-12-31",
        counting: "business",
        dayCount: 1,
      }),
    /overflows supported civil dates/,
  );
  // Postponement that would cross the range end also throws:
  // 9999-12-31 is a Friday; synthetic holiday on it, weekend Sat/Sun.
  assert.throws(
    () =>
      compute({
        startDate: "9999-12-31",
        dayCount: 0,
        endAdjustment: "postpone-to-next-business-day",
        holidays: ["9999-12-31"],
      }),
    /overflows supported civil dates/,
  );
  // The range end itself is reachable exactly.
  assert.equal(
    compute({ startDate: "9999-12-30", dayCount: 1 }).endDate,
    "9999-12-31",
  );
  assert.equal(
    compute({ startDate: "0001-01-01", dayCount: 1 }).endDate,
    "0001-01-02",
  );
});

test("G12: invariants across counting x startDay x adjustment sweep", () => {
  const holidays = ["2026-12-14", "2026-12-25"];
  const toUtcMs = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  for (const counting of ["calendar", "business"] as DeadlineCounting[]) {
    for (const startDay of ["include", "exclude"] as DeadlineStartDay[]) {
      for (const endAdjustment of [
        "none",
        "postpone-to-next-business-day",
      ] as DeadlineEndAdjustment[]) {
        for (let dayCount = 0; dayCount <= 10; dayCount++) {
          const input: DeadlineCountingInput = {
            startDate: "2026-12-11",
            dayCount,
            counting,
            startDay,
            endAdjustment,
            weekendWeekdays: [0, 6],
            holidays,
          };
          const result = computeDeadlineDate(input);
          // Deterministic: same input, same breakdown.
          assert.deepEqual(computeDeadlineDate(input), result);
          assert.equal(result.countedDates.length, dayCount);
          assert.ok(result.endDate >= result.nominalEndDate);
          assert.ok(result.nominalEndDate >= result.startDate);
          assert.equal(
            result.elapsedCalendarDays,
            (toUtcMs(result.endDate) - toUtcMs(result.startDate)) / 86400000,
          );
          assert.equal(
            result.adjustmentDays,
            (toUtcMs(result.endDate) - toUtcMs(result.nominalEndDate)) / 86400000,
          );
          if (dayCount > 0) {
            assert.equal(
              result.countedDates[result.countedDates.length - 1],
              result.nominalEndDate,
            );
          }
          if (counting === "business") {
            for (const counted of result.countedDates) {
              const weekday = new Date(toUtcMs(counted)).getUTCDay();
              assert.ok(weekday !== 0 && weekday !== 6, counted);
              assert.ok(!holidays.includes(counted), counted);
            }
          }
          if (endAdjustment === "postpone-to-next-business-day") {
            const weekday = new Date(toUtcMs(result.endDate)).getUTCDay();
            assert.ok(weekday !== 0 && weekday !== 6, result.endDate);
            assert.ok(!holidays.includes(result.endDate), result.endDate);
          }
        }
      }
    }
  }
});
