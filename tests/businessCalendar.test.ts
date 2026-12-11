import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adjustDueDate,
  brazilBankNonBusinessDays,
  brazilNationalHolidays,
  dasMeiDueDate,
  easterSunday,
  isBusinessDay,
  lastBusinessDayOfMonth,
  nextBusinessDay,
  previousBusinessDay,
} from "../src/domain/businessCalendar.js";

// Golden vectors, spec 016. Weekdays verified against the civil calendar;
// holiday legal bases are asserted so a source cannot silently disappear.

test("easter computus matches known Easters", () => {
  assert.equal(easterSunday(2024), "2024-03-31");
  assert.equal(easterSunday(2025), "2025-04-20");
  assert.equal(easterSunday(2026), "2026-04-05");
  assert.equal(easterSunday(2027), "2027-03-28");
});

test("2026 national holidays include fixed dates and Good Friday, with legal basis", () => {
  const holidays = brazilNationalHolidays(2026);
  const byDate = new Map(holidays.map((h) => [h.date, h]));
  assert.equal(holidays.length, 10); // 9 fixed + Paixão de Cristo
  assert.equal(byDate.get("2026-11-20")?.name, "Dia Nacional de Zumbi e da Consciência Negra");
  assert.match(byDate.get("2026-11-20")?.legalBasis ?? "", /14\.759\/2023/);
  assert.equal(byDate.get("2026-04-03")?.name, "Paixão de Cristo");
  assert.equal(byDate.get("2026-10-12")?.name, "Nossa Senhora Aparecida");
  for (const h of holidays) {
    assert.equal(h.kind, "feriado_nacional");
    assert.ok(h.legalBasis.length > 0, h.date);
  }
  const dates = holidays.map((h) => h.date);
  assert.deepEqual(dates, [...dates].sort());
});

test("20 November is only a national holiday from 2024 (Lei 14.759/2023)", () => {
  assert.equal(
    brazilNationalHolidays(2023).some((h) => h.date === "2023-11-20"),
    false,
  );
  assert.equal(isBusinessDay("2023-11-20"), true); // Monday, pre-law
  assert.equal(isBusinessDay("2024-11-20"), false); // Wednesday, holiday
});

test("Carnival and Corpus Christi are bank non-business, not national holidays", () => {
  const bank = brazilBankNonBusinessDays(2026);
  assert.deepEqual(
    bank.map((h) => h.date),
    ["2026-02-16", "2026-02-17", "2026-06-04"],
  );
  for (const h of bank) {
    assert.equal(h.kind, "ponto_facultativo_sem_expediente_bancario");
  }
  assert.equal(isBusinessDay("2026-02-17"), false); // Carnival Tuesday
  assert.equal(isBusinessDay("2026-02-17", { includeBankHolidays: false }), true);
  assert.equal(isBusinessDay("2026-02-18"), true); // Ash Wednesday: partial bank service
  assert.equal(isBusinessDay("2026-06-04"), false); // Corpus Christi
});

test("isBusinessDay covers weekends and extra local holidays", () => {
  assert.equal(isBusinessDay("2026-06-20"), false); // Saturday
  assert.equal(isBusinessDay("2026-06-21"), false); // Sunday
  assert.equal(isBusinessDay("2026-06-22"), true); // Monday
  assert.equal(isBusinessDay("2026-06-22", { extraHolidays: ["2026-06-22"] }), false);
});

test("DAS-MEI golden vectors 2026 (Resolução CGSN 140/2018 art. 40)", () => {
  // Competence Oct/2026: nominal 2026-11-20 is a Friday national holiday,
  // postponed over the weekend to Monday 2026-11-23 (RFB agenda).
  assert.equal(dasMeiDueDate(2026, 10), "2026-11-23");
  assert.equal(dasMeiDueDate(2026, 5), "2026-06-22"); // 20 Jun = Saturday
  assert.equal(dasMeiDueDate(2026, 8), "2026-09-21"); // 20 Sep = Sunday
  assert.equal(dasMeiDueDate(2026, 11), "2026-12-21"); // 20 Dec = Sunday
  assert.equal(dasMeiDueDate(2026, 12), "2027-01-20"); // Wednesday, no shift
  assert.equal(dasMeiDueDate(2025, 12), "2026-01-20"); // Tuesday, no shift
});

test("adjustDueDate postpones or anticipates only as directed", () => {
  assert.equal(adjustDueDate("2026-11-20", "next"), "2026-11-23");
  assert.equal(adjustDueDate("2026-11-20", "previous"), "2026-11-19");
  assert.equal(nextBusinessDay("2026-12-25"), "2026-12-28"); // Natal Fri -> Mon
  assert.equal(previousBusinessDay("2026-01-01"), "2025-12-31"); // year crossing
});

test("lastBusinessDayOfMonth skips weekend month ends and holidays", () => {
  assert.equal(lastBusinessDayOfMonth(2026, 1), "2026-01-30"); // 31 = Saturday
  assert.equal(lastBusinessDayOfMonth(2026, 2), "2026-02-27"); // 28 = Saturday
  assert.equal(lastBusinessDayOfMonth(2026, 12), "2026-12-31"); // Thursday
});

test("invalid inputs are rejected, never normalized", () => {
  assert.throws(() => isBusinessDay("2026-02-30"), RangeError);
  assert.throws(() => isBusinessDay("20/11/2026"), RangeError);
  assert.throws(() => isBusinessDay("2026-6-2"), RangeError);
  assert.throws(() => dasMeiDueDate(2026, 13), RangeError);
  assert.throws(() => dasMeiDueDate(2026, 0), RangeError);
  assert.throws(() => easterSunday(1800), RangeError);
  assert.throws(
    () => isBusinessDay("2026-06-22", { extraHolidays: ["not-a-date"] }),
    RangeError,
  );
});
