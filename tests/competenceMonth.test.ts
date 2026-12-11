import test from "node:test";
import assert from "node:assert/strict";
import {
  addCompetenceMonths,
  compareCompetenceMonths,
  competenceMonthCivilBounds,
  competenceMonthFromIndex,
  competenceMonthIndex,
  competenceMonthsBetween,
  enumerateCompetenceMonths,
  formatCompetenceMonth,
  parseCompetenceMonthValue,
  MAX_COMPETENCE_MONTH_OFFSET,
  MAX_ENUMERATED_COMPETENCE_MONTHS,
} from "../src/domain/competenceMonth.js";

// Golden vectors SINTÉTICOS (spec 028): valores inventados só para
// travar a mecânica de competência mensal "YYYY-MM". Não são regra
// de obrigação, vencimento ou periodicidade alguma — uso real
// depende do gate V-01..V-06.

test("G1: strict parse and format round-trip", () => {
  assert.deepEqual(parseCompetenceMonthValue("2026-12"), {
    year: 2026n,
    month: 12n,
  });
  assert.deepEqual(parseCompetenceMonthValue("0001-01"), {
    year: 1n,
    month: 1n,
  });
  assert.deepEqual(parseCompetenceMonthValue("9999-12"), {
    year: 9999n,
    month: 12n,
  });
  assert.equal(formatCompetenceMonth({ year: 2026n, month: 3n }), "2026-03");
  assert.equal(formatCompetenceMonth({ year: 42n, month: 7n }), "0042-07");
  for (const value of ["0001-01", "1900-02", "2026-12", "9999-12"]) {
    assert.equal(
      formatCompetenceMonth(parseCompetenceMonthValue(value)),
      value,
    );
  }
});

test("G2: malformed input throws, nothing is converted or trimmed", () => {
  for (const bad of [
    "2026-13",
    "2026-00",
    "0000-01",
    "2026-1",
    "26-01",
    "2026/01",
    "202601",
    " 2026-01",
    "2026-01 ",
    "2026-01-15",
    "-2026-01",
    "",
  ]) {
    assert.throws(() => parseCompetenceMonthValue(bad), RangeError, bad);
  }
  assert.throws(
    () => parseCompetenceMonthValue(202601 as never),
    TypeError,
  );
  assert.throws(
    () => formatCompetenceMonth({ year: 2026n, month: 13n }),
    RangeError,
  );
  assert.throws(
    () => formatCompetenceMonth({ year: 0n, month: 1n }),
    RangeError,
  );
  assert.throws(
    () => formatCompetenceMonth({ year: 2026 as never, month: 1n }),
    TypeError,
  );
});

test("G3: comparison and signed difference", () => {
  assert.equal(compareCompetenceMonths("2026-01", "2026-02"), -1);
  assert.equal(compareCompetenceMonths("2026-02", "2026-01"), 1);
  assert.equal(compareCompetenceMonths("2026-02", "2026-02"), 0);
  assert.equal(compareCompetenceMonths("2025-12", "2026-01"), -1);
  assert.equal(competenceMonthsBetween("2026-01", "2026-01"), 0n);
  assert.equal(competenceMonthsBetween("2026-01", "2027-03"), 14n);
  assert.equal(competenceMonthsBetween("2027-03", "2026-01"), -14n);
  assert.equal(competenceMonthsBetween("0001-01", "9999-12"), 119_987n);
  // add ∘ between é identidade nos dois sentidos.
  assert.equal(
    addCompetenceMonths(
      "2026-01",
      competenceMonthsBetween("2026-01", "2027-03"),
    ),
    "2027-03",
  );
});

test("G4: add/subtract months across year boundaries", () => {
  assert.equal(addCompetenceMonths("2026-12", 1n), "2027-01");
  assert.equal(addCompetenceMonths("2026-01", -1n), "2025-12");
  assert.equal(addCompetenceMonths("2026-06", 0n), "2026-06");
  assert.equal(addCompetenceMonths("2026-06", 12n), "2027-06");
  assert.equal(addCompetenceMonths("2026-06", -25n), "2024-05");
  assert.equal(addCompetenceMonths("2026-03", 119n), "2036-02");
  assert.equal(addCompetenceMonths("0001-01", 119_987n), "9999-12");
  assert.equal(addCompetenceMonths("9999-12", -119_987n), "0001-01");
});

test("G5: add rejects overflow, oversized and non-bigint offsets", () => {
  assert.throws(() => addCompetenceMonths("9999-12", 1n), RangeError);
  assert.throws(() => addCompetenceMonths("0001-01", -1n), RangeError);
  assert.throws(
    () => addCompetenceMonths("2026-01", MAX_COMPETENCE_MONTH_OFFSET + 1n),
    RangeError,
  );
  assert.throws(
    () => addCompetenceMonths("2026-01", -MAX_COMPETENCE_MONTH_OFFSET - 1n),
    RangeError,
  );
  assert.throws(
    () => addCompetenceMonths("2026-01", 1 as never),
    TypeError,
  );
});

test("G6: inclusive enumeration in both directions, cap at boundary", () => {
  assert.deepEqual(
    enumerateCompetenceMonths({
      start: "2026-11",
      end: "2027-02",
      direction: "ascending",
    }),
    ["2026-11", "2026-12", "2027-01", "2027-02"],
  );
  assert.deepEqual(
    enumerateCompetenceMonths({
      start: "2027-02",
      end: "2026-11",
      direction: "descending",
    }),
    ["2027-02", "2027-01", "2026-12", "2026-11"],
  );
  assert.deepEqual(
    enumerateCompetenceMonths({
      start: "2026-05",
      end: "2026-05",
      direction: "ascending",
    }),
    ["2026-05"],
  );
  // Exatamente no teto passa; um mês além lança.
  const atCap = enumerateCompetenceMonths({
    start: "2026-01",
    end: addCompetenceMonths(
      "2026-01",
      BigInt(MAX_ENUMERATED_COMPETENCE_MONTHS - 1),
    ),
    direction: "ascending",
  });
  assert.equal(atCap.length, MAX_ENUMERATED_COMPETENCE_MONTHS);
  assert.throws(
    () =>
      enumerateCompetenceMonths({
        start: "2026-01",
        end: addCompetenceMonths(
          "2026-01",
          BigInt(MAX_ENUMERATED_COMPETENCE_MONTHS),
        ),
        direction: "ascending",
      }),
    RangeError,
  );
});

test("G7: enumeration direction is mandatory and never auto-inverted", () => {
  assert.throws(
    () =>
      enumerateCompetenceMonths({
        start: "2027-02",
        end: "2026-11",
        direction: "ascending",
      }),
    RangeError,
  );
  assert.throws(
    () =>
      enumerateCompetenceMonths({
        start: "2026-11",
        end: "2027-02",
        direction: "descending",
      }),
    RangeError,
  );
  assert.throws(
    () =>
      enumerateCompetenceMonths({
        start: "2026-11",
        end: "2027-02",
        direction: undefined as never,
      }),
    TypeError,
  );
});

test("G8: civil bounds with correct leap years, incl. centuries", () => {
  assert.deepEqual(competenceMonthCivilBounds("2026-01"), {
    firstDay: "2026-01-01",
    lastDay: "2026-01-31",
    daysInMonth: 31n,
  });
  assert.deepEqual(competenceMonthCivilBounds("2026-04"), {
    firstDay: "2026-04-01",
    lastDay: "2026-04-30",
    daysInMonth: 30n,
  });
  // Fevereiro: comum 28, bissexto 29, século não-400 28, século-400 29.
  assert.equal(competenceMonthCivilBounds("2026-02").lastDay, "2026-02-28");
  assert.equal(competenceMonthCivilBounds("2028-02").lastDay, "2028-02-29");
  assert.equal(competenceMonthCivilBounds("1900-02").lastDay, "1900-02-28");
  assert.equal(competenceMonthCivilBounds("2000-02").lastDay, "2000-02-29");
  assert.equal(competenceMonthCivilBounds("2100-02").daysInMonth, 28n);
  assert.equal(competenceMonthCivilBounds("2400-02").daysInMonth, 29n);
  assert.equal(competenceMonthCivilBounds("0004-02").daysInMonth, 29n);
  assert.equal(competenceMonthCivilBounds("9999-12").lastDay, "9999-12-31");
});

test("G9: index round-trip and exhaustive sweep vs naive increment", () => {
  assert.equal(competenceMonthIndex("0001-01"), 12n);
  assert.equal(competenceMonthIndex("2026-01"), 2026n * 12n);
  assert.equal(competenceMonthFromIndex(12n), "0001-01");
  assert.throws(() => competenceMonthFromIndex(11n), RangeError);
  assert.throws(
    () => competenceMonthFromIndex(competenceMonthIndex("9999-12") + 1n),
    RangeError,
  );
  assert.throws(() => competenceMonthFromIndex(12 as never), TypeError);

  // Varredura: 480 meses (40 anos) avançando por incremento ingênuo
  // ano/mês e conferindo add, between, compare, índice e enumeração.
  let year = 1999;
  let month = 7;
  const naive: string[] = [];
  for (let i = 0; i < 480; i += 1) {
    naive.push(
      `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`,
    );
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  assert.deepEqual(
    enumerateCompetenceMonths({
      start: naive[0],
      end: naive[naive.length - 1],
      direction: "ascending",
    }),
    naive,
  );
  for (let i = 0; i < naive.length; i += 1) {
    assert.equal(addCompetenceMonths(naive[0], BigInt(i)), naive[i]);
    assert.equal(competenceMonthsBetween(naive[0], naive[i]), BigInt(i));
    assert.equal(competenceMonthFromIndex(competenceMonthIndex(naive[i])), naive[i]);
    if (i > 0) {
      assert.equal(compareCompetenceMonths(naive[i - 1], naive[i]), -1);
    }
  }
  // Comprimentos civis somam 365/366 conforme bissexto, 1999..2039.
  for (let y = 1999; y <= 2039; y += 1) {
    let total = 0n;
    for (let m = 1; m <= 12; m += 1) {
      total += competenceMonthCivilBounds(
        `${y}-${String(m).padStart(2, "0")}`,
      ).daysInMonth;
    }
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    assert.equal(total, leap ? 366n : 365n, `year ${y}`);
  }
});
