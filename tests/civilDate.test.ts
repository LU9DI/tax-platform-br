import test from "node:test";
import assert from "node:assert/strict";
import {
  addCivilDays,
  civilDateFromOrdinal,
  civilDateOrdinal,
  civilDaysBetween,
  civilWeekdayIso,
  compareCivilDates,
  enumerateCivilDates,
  formatCivilDate,
  parseCivilDateValue,
  MAX_CIVIL_DATE_ORDINAL,
  MAX_CIVIL_DAY_OFFSET,
  MAX_ENUMERATED_CIVIL_DATES,
} from "../src/domain/civilDate.js";

// Golden vectors SINTÉTICOS (spec 029): valores inventados só para
// travar a mecânica de data civil "YYYY-MM-DD". Não são regra de
// prazo, vencimento, dia útil ou obrigação alguma — uso real
// depende do gate V-01..V-06.

test("G1: strict parse and format round-trip", () => {
  assert.deepEqual(parseCivilDateValue("2026-12-11"), {
    year: 2026n,
    month: 12n,
    day: 11n,
  });
  assert.deepEqual(parseCivilDateValue("0001-01-01"), {
    year: 1n,
    month: 1n,
    day: 1n,
  });
  assert.equal(
    formatCivilDate({ year: 42n, month: 7n, day: 3n }),
    "0042-07-03",
  );
  for (const value of ["0001-01-01", "1900-02-28", "2024-02-29", "9999-12-31"]) {
    assert.equal(formatCivilDate(parseCivilDateValue(value)), value);
  }
});

test("G2: malformed or nonexistent dates throw, nothing is normalized", () => {
  for (const bad of [
    "2026-02-30", // Date normalizaria para março; aqui lança
    "2023-02-29", // ano não bissexto
    "1900-02-29", // século não divisível por 400
    "2026-04-31",
    "2026-13-01",
    "2026-00-10",
    "2026-01-00",
    "0000-01-01",
    "2026-1-01",
    "2026-01-1",
    "26-01-01",
    "2026/01/01",
    "20260101",
    " 2026-01-01",
    "2026-01-01 ",
    "2026-01-01T00:00:00Z",
    "-2026-01-01",
    "",
  ]) {
    assert.throws(() => parseCivilDateValue(bad), RangeError, bad);
  }
  // 2000 é divisível por 400: 29/02 existe.
  assert.equal(formatCivilDate(parseCivilDateValue("2000-02-29")), "2000-02-29");
  assert.throws(
    () => parseCivilDateValue(20260101 as unknown as string),
    TypeError,
  );
  assert.throws(
    () => formatCivilDate({ year: 2026, month: 1n, day: 1n } as never),
    TypeError,
  );
  assert.throws(
    () => formatCivilDate({ year: 2026n, month: 2n, day: 30n }),
    RangeError,
  );
});

test("G3: ordinal anchors and exact inverse", () => {
  assert.equal(civilDateOrdinal("0001-01-01"), 0n);
  assert.equal(civilDateOrdinal("1970-01-01"), 719162n);
  assert.equal(civilDateOrdinal("2000-01-01"), 730119n);
  assert.equal(civilDateOrdinal("9999-12-31"), MAX_CIVIL_DATE_ORDINAL);
  assert.equal(civilDateFromOrdinal(0n), "0001-01-01");
  assert.equal(civilDateFromOrdinal(719162n), "1970-01-01");
  assert.equal(civilDateFromOrdinal(MAX_CIVIL_DATE_ORDINAL), "9999-12-31");
  assert.throws(() => civilDateFromOrdinal(-1n), RangeError);
  assert.throws(() => civilDateFromOrdinal(MAX_CIVIL_DATE_ORDINAL + 1n), RangeError);
  assert.throws(() => civilDateFromOrdinal(0 as unknown as bigint), TypeError);
});

test("G4: compare and signed difference", () => {
  assert.equal(compareCivilDates("2026-12-11", "2026-12-12"), -1);
  assert.equal(compareCivilDates("2026-12-11", "2026-12-11"), 0);
  assert.equal(compareCivilDates("2027-01-01", "2026-12-31"), 1);
  assert.equal(civilDaysBetween("2026-12-11", "2026-12-11"), 0n);
  assert.equal(civilDaysBetween("2024-02-28", "2024-03-01"), 2n); // bissexto
  assert.equal(civilDaysBetween("1900-02-28", "1900-03-01"), 1n); // não bissexto
  assert.equal(civilDaysBetween("2027-01-01", "2026-01-01"), -365n);
  assert.equal(civilDaysBetween("0001-01-01", "9999-12-31"), MAX_CIVIL_DATE_ORDINAL);
});

test("G5: add days across month/year/leap boundaries, negative offsets", () => {
  assert.equal(addCivilDays("2026-12-11", 0n), "2026-12-11");
  assert.equal(addCivilDays("2026-12-31", 1n), "2027-01-01");
  assert.equal(addCivilDays("2027-01-01", -1n), "2026-12-31");
  assert.equal(addCivilDays("2024-02-28", 1n), "2024-02-29");
  assert.equal(addCivilDays("1900-02-28", 1n), "1900-03-01");
  assert.equal(addCivilDays("2026-12-11", 365n), "2027-12-11");
  assert.equal(addCivilDays("0001-01-01", MAX_CIVIL_DAY_OFFSET), "9999-12-31");
  assert.equal(addCivilDays("9999-12-31", -MAX_CIVIL_DAY_OFFSET), "0001-01-01");
  // Invariante: add(from, between(from, to)) === to.
  for (const [from, to] of [
    ["2026-12-11", "2030-06-15"],
    ["2030-06-15", "2026-12-11"],
    ["1999-12-31", "2000-02-29"],
  ] as const) {
    assert.equal(addCivilDays(from, civilDaysBetween(from, to)), to);
  }
});

test("G6: overflow and offset caps throw, no wrap or saturation", () => {
  assert.throws(() => addCivilDays("9999-12-31", 1n), RangeError);
  assert.throws(() => addCivilDays("0001-01-01", -1n), RangeError);
  assert.throws(() => addCivilDays("2026-12-11", MAX_CIVIL_DAY_OFFSET + 1n), RangeError);
  assert.throws(() => addCivilDays("2026-12-11", -MAX_CIVIL_DAY_OFFSET - 1n), RangeError);
  assert.throws(() => addCivilDays("2026-12-11", 1 as unknown as bigint), TypeError);
});

test("G7: ISO weekday anchors (mechanical data, not business day)", () => {
  assert.equal(civilWeekdayIso("0001-01-01"), 1n); // segunda (proléptico)
  assert.equal(civilWeekdayIso("1970-01-01"), 4n); // quinta
  assert.equal(civilWeekdayIso("2000-01-01"), 6n); // sábado
  assert.equal(civilWeekdayIso("2024-02-29"), 4n); // quinta
  assert.equal(civilWeekdayIso("2026-12-11"), 5n); // sexta
  assert.equal(civilWeekdayIso("2026-12-13"), 7n); // domingo
  // Semana seguinte repete o dia da semana.
  assert.equal(
    civilWeekdayIso(addCivilDays("2026-12-11", 7n)),
    civilWeekdayIso("2026-12-11"),
  );
});

test("G8: inclusive enumeration, mandatory direction, exact cap", () => {
  assert.deepEqual(
    enumerateCivilDates({ start: "2024-02-27", end: "2024-03-01", direction: "ascending" }),
    ["2024-02-27", "2024-02-28", "2024-02-29", "2024-03-01"],
  );
  assert.deepEqual(
    enumerateCivilDates({ start: "2027-01-02", end: "2026-12-31", direction: "descending" }),
    ["2027-01-02", "2027-01-01", "2026-12-31"],
  );
  assert.deepEqual(
    enumerateCivilDates({ start: "2026-12-11", end: "2026-12-11", direction: "ascending" }),
    ["2026-12-11"],
  );
  // Sentido incompatível lança — nunca inverte em silêncio.
  assert.throws(
    () => enumerateCivilDates({ start: "2026-12-12", end: "2026-12-11", direction: "ascending" }),
    RangeError,
  );
  assert.throws(
    () => enumerateCivilDates({ start: "2026-12-11", end: "2026-12-12", direction: "descending" }),
    RangeError,
  );
  assert.throws(
    () =>
      enumerateCivilDates({
        start: "2026-12-11",
        end: "2026-12-12",
        direction: undefined as never,
      }),
    TypeError,
  );
  // Teto exato passa; teto + 1 lança.
  const atCap = enumerateCivilDates({
    start: "2026-01-01",
    end: addCivilDays("2026-01-01", MAX_ENUMERATED_CIVIL_DATES - 1n),
    direction: "ascending",
  });
  assert.equal(BigInt(atCap.length), MAX_ENUMERATED_CIVIL_DATES);
  assert.throws(
    () =>
      enumerateCivilDates({
        start: "2026-01-01",
        end: addCivilDays("2026-01-01", MAX_ENUMERATED_CIVIL_DATES),
        direction: "ascending",
      }),
    RangeError,
  );
});

test("G9: sweep vs naive increment, year lengths 1999-2039", () => {
  // Incremento ingênuo independente: avança dia a dia com tabela de
  // meses própria e confere ordinal/format/weekday a cada passo.
  const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const leap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  let [year, month, day] = [1999, 1, 1];
  const startOrdinal = civilDateOrdinal("1999-01-01");
  const startWeekday = civilWeekdayIso("1999-01-01");
  let steps = 0n;
  while (!(year === 2040 && month === 1 && day === 1)) {
    const text = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    assert.equal(civilDateOrdinal(text), startOrdinal + steps, text);
    assert.equal(civilDateFromOrdinal(startOrdinal + steps), text);
    assert.equal(civilWeekdayIso(text), ((startWeekday - 1n + steps) % 7n) + 1n, text);
    const maxDay = month === 2 && leap(year) ? 29 : monthLengths[month - 1];
    day += 1;
    if (day > maxDay) {
      day = 1;
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    steps += 1n;
  }
  // 41 anos: 10 bissextos (2000..2036 de 4 em 4) => 41*365 + 10.
  assert.equal(steps, 14975n);
  for (let y = 1999; y <= 2039; y += 1) {
    assert.equal(
      civilDaysBetween(`${y}-01-01`, `${y + 1}-01-01`),
      leap(y) ? 366n : 365n,
      String(y),
    );
  }
});
