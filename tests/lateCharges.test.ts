import test from "node:test";
import assert from "node:assert/strict";
import { calculateLateCharges } from "../src/domain/lateCharges.js";

// Golden vectors SINTÉTICOS (spec 017): parâmetros inventados só para travar
// a mecânica (teto, pro-rata, arredondamento). Não são alíquotas legais —
// valores reais dependem do gate V-01..V-07 da spec.

const PARAMS = {
  fineDailyRatePpm: 1000, // 0,1%/dia (sintético)
  fineCapPpm: 20000, // teto 2% (sintético)
  interest: { kind: "accumulated" as const, ratePpm: 5000 }, // 0,5% (sintético)
};

test("G1: zero days late charges nothing, even with accumulated interest", () => {
  const r = calculateLateCharges({ principalCents: 100000, daysLate: 0, parameters: PARAMS });
  assert.deepEqual(r, {
    principalCents: 100000,
    daysLate: 0,
    appliedFineRatePpm: 0,
    fineCapped: false,
    fineCents: 0,
    appliedInterestRatePpm: 0,
    interestCents: 0,
    totalCents: 100000,
  });
});

test("G2: fine below cap plus accumulated interest", () => {
  const r = calculateLateCharges({ principalCents: 100000, daysLate: 10, parameters: PARAMS });
  assert.equal(r.appliedFineRatePpm, 10000); // 10 × 0,1% = 1%
  assert.equal(r.fineCapped, false);
  assert.equal(r.fineCents, 1000);
  assert.equal(r.interestCents, 500);
  assert.equal(r.totalCents, 101500);
});

test("G3: fine stops at the cap", () => {
  const r = calculateLateCharges({ principalCents: 100000, daysLate: 30, parameters: PARAMS });
  assert.equal(r.appliedFineRatePpm, 20000);
  assert.equal(r.fineCapped, true);
  assert.equal(r.fineCents, 2000);
  assert.equal(r.totalCents, 102500);
});

test("G4: fine exactly at the cap is not flagged as capped", () => {
  const r = calculateLateCharges({ principalCents: 100000, daysLate: 20, parameters: PARAMS });
  assert.equal(r.appliedFineRatePpm, 20000);
  assert.equal(r.fineCapped, false);
  assert.equal(r.fineCents, 2000);
});

test("G5: cent rounding is half-up without floating point", () => {
  // 333 × 15000ppm = 4,995 centavos -> 5; 1 × 500000ppm = 0,5 -> 1.
  const a = calculateLateCharges({
    principalCents: 333,
    daysLate: 15,
    parameters: { ...PARAMS, interest: { kind: "accumulated", ratePpm: 0 } },
  });
  assert.equal(a.fineCents, 5);
  const b = calculateLateCharges({
    principalCents: 1,
    daysLate: 1,
    parameters: {
      fineDailyRatePpm: 500000,
      fineCapPpm: 1000000,
      interest: { kind: "accumulated", ratePpm: 0 },
    },
  });
  assert.equal(b.fineCents, 1);
});

test("G6: fixed interest is pro-rata over the explicit days-per-month basis", () => {
  const r = calculateLateCharges({
    principalCents: 100000,
    daysLate: 15,
    parameters: {
      fineDailyRatePpm: 0,
      fineCapPpm: 0,
      interest: { kind: "fixedProRata", monthlyRatePpm: 10000, daysPerMonth: 30 },
    },
  });
  assert.equal(r.appliedInterestRatePpm, 5000); // metade do mês
  assert.equal(r.interestCents, 500);
  assert.equal(r.totalCents, 100500);
});

test("G7: invalid inputs are rejected", () => {
  assert.throws(() =>
    calculateLateCharges({ principalCents: -1, daysLate: 1, parameters: PARAMS }),
  );
  assert.throws(() =>
    calculateLateCharges({ principalCents: 100.5, daysLate: 1, parameters: PARAMS }),
  );
  assert.throws(() =>
    calculateLateCharges({ principalCents: 100000, daysLate: -1, parameters: PARAMS }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: { ...PARAMS, fineCapPpm: 1000001 },
    }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: {
        fineDailyRatePpm: 0,
        fineCapPpm: 0,
        interest: { kind: "fixedProRata", monthlyRatePpm: 10000, daysPerMonth: 0 },
      },
    }),
  );
});

test("G8: large principal keeps exact integer precision", () => {
  // 999.999.999 × 123456ppm = 123.455.999,876544 -> 123.456.000 centavos.
  const r = calculateLateCharges({
    principalCents: 999999999,
    daysLate: 1,
    parameters: {
      fineDailyRatePpm: 0,
      fineCapPpm: 0,
      interest: { kind: "accumulated", ratePpm: 123456 },
    },
  });
  assert.equal(r.interestCents, 123456000);
  assert.equal(r.totalCents, 999999999 + 123456000);
});

test("G9: zero principal, zero rates and zero cap", () => {
  const zeroPrincipal = calculateLateCharges({ principalCents: 0, daysLate: 30, parameters: PARAMS });
  assert.equal(zeroPrincipal.appliedFineRatePpm, 20000);
  assert.equal(zeroPrincipal.fineCapped, true);
  assert.equal(zeroPrincipal.fineCents, 0);
  assert.equal(zeroPrincipal.interestCents, 0);
  assert.equal(zeroPrincipal.totalCents, 0);

  const zeroRates = calculateLateCharges({
    principalCents: 100000,
    daysLate: 36500, // limite superior de daysLate
    parameters: { fineDailyRatePpm: 0, fineCapPpm: 0, interest: { kind: "accumulated", ratePpm: 0 } },
  });
  assert.equal(zeroRates.fineCapped, false);
  assert.equal(zeroRates.totalCents, 100000);

  // Teto zero com multa diária positiva: capped já no primeiro dia.
  const zeroCap = calculateLateCharges({
    principalCents: 100000,
    daysLate: 1,
    parameters: { ...PARAMS, fineCapPpm: 0 },
  });
  assert.equal(zeroCap.appliedFineRatePpm, 0);
  assert.equal(zeroCap.fineCapped, true);
  assert.equal(zeroCap.fineCents, 0);

  // Diária maior que o teto: capped no primeiro dia.
  const dailyOverCap = calculateLateCharges({
    principalCents: 100000,
    daysLate: 1,
    parameters: { ...PARAMS, fineDailyRatePpm: 50000 },
  });
  assert.equal(dailyOverCap.appliedFineRatePpm, 20000);
  assert.equal(dailyOverCap.fineCapped, true);

  // -0 é normalizado para 0 no breakdown.
  const negZero = calculateLateCharges({ principalCents: -0, daysLate: -0, parameters: PARAMS });
  assert.equal(Object.is(negZero.principalCents, -0), false);
  assert.equal(Object.is(negZero.totalCents, -0), false);
});

test("G10: half-up boundaries in cents and in pro-rata ppm", () => {
  const belowHalf = calculateLateCharges({
    principalCents: 1,
    daysLate: 1,
    parameters: {
      fineDailyRatePpm: 499999, // 0,499999 centavo -> 0
      fineCapPpm: 1000000,
      interest: { kind: "accumulated", ratePpm: 0 },
    },
  });
  assert.equal(belowHalf.fineCents, 0);
  const aboveHalf = calculateLateCharges({
    principalCents: 1,
    daysLate: 1,
    parameters: {
      fineDailyRatePpm: 500001, // 0,500001 centavo -> 1
      fineCapPpm: 1000000,
      interest: { kind: "accumulated", ratePpm: 0 },
    },
  });
  assert.equal(aboveHalf.fineCents, 1);

  // Pro-rata: 1ppm/mês × 15/30 = 0,5ppm -> 1ppm (half-up); 14/30 -> 0ppm.
  const proRata = (daysLate: number, daysPerMonth: number) =>
    calculateLateCharges({
      principalCents: 1000000,
      daysLate,
      parameters: {
        fineDailyRatePpm: 0,
        fineCapPpm: 0,
        interest: { kind: "fixedProRata", monthlyRatePpm: 1, daysPerMonth },
      },
    });
  assert.equal(proRata(15, 30).appliedInterestRatePpm, 1);
  assert.equal(proRata(15, 30).interestCents, 1);
  assert.equal(proRata(14, 30).appliedInterestRatePpm, 0);
  // Denominador ímpar: 15/31 < 0,5 -> 0ppm; 16/31 > 0,5 -> 1ppm.
  assert.equal(proRata(15, 31).appliedInterestRatePpm, 0);
  assert.equal(proRata(16, 31).appliedInterestRatePpm, 1);
});

test("G11: ppm extremes accepted, beyond extremes rejected", () => {
  const fullFine = calculateLateCharges({
    principalCents: 100000,
    daysLate: 1,
    parameters: {
      fineDailyRatePpm: 1000000, // 100%/dia, teto 100%
      fineCapPpm: 1000000,
      interest: { kind: "accumulated", ratePpm: 10000000 }, // 1000%
    },
  });
  assert.equal(fullFine.fineCents, 100000);
  assert.equal(fullFine.fineCapped, false);
  assert.equal(fullFine.interestCents, 1000000);
  assert.equal(fullFine.totalCents, 1200000);

  assert.throws(() =>
    calculateLateCharges({ principalCents: 100000, daysLate: 36501, parameters: PARAMS }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: { ...PARAMS, fineDailyRatePpm: 1000001 },
    }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: { ...PARAMS, interest: { kind: "accumulated", ratePpm: 10000001 } },
    }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: {
        fineDailyRatePpm: 0,
        fineCapPpm: 0,
        interest: { kind: "fixedProRata", monthlyRatePpm: 10000001, daysPerMonth: 30 },
      },
    }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: {
        fineDailyRatePpm: 0,
        fineCapPpm: 0,
        interest: { kind: "fixedProRata", monthlyRatePpm: 10000, daysPerMonth: 32 },
      },
    }),
  );
  assert.throws(() =>
    calculateLateCharges({
      principalCents: 100000,
      daysLate: 1,
      parameters: { ...PARAMS, interest: { kind: "accumulated", ratePpm: -1 } },
    }),
  );
});

test("G12: results beyond MAX_SAFE_INTEGER cents throw instead of losing precision", () => {
  const max = Number.MAX_SAFE_INTEGER;
  // Encargo isolado já inseguro (1000% sobre o principal máximo).
  assert.throws(
    () =>
      calculateLateCharges({
        principalCents: max,
        daysLate: 1,
        parameters: {
          fineDailyRatePpm: 0,
          fineCapPpm: 0,
          interest: { kind: "accumulated", ratePpm: 10000000 },
        },
      }),
    /MAX_SAFE_INTEGER/,
  );
  // Encargo seguro, mas total inseguro (principal máximo + 1ppm de juros).
  assert.throws(
    () =>
      calculateLateCharges({
        principalCents: max,
        daysLate: 1,
        parameters: {
          fineDailyRatePpm: 0,
          fineCapPpm: 0,
          interest: { kind: "accumulated", ratePpm: 1 },
        },
      }),
    /MAX_SAFE_INTEGER/,
  );
  // Multa de 100% sobre o principal máximo: total inseguro.
  assert.throws(
    () =>
      calculateLateCharges({
        principalCents: max,
        daysLate: 1,
        parameters: {
          fineDailyRatePpm: 1000000,
          fineCapPpm: 1000000,
          interest: { kind: "accumulated", ratePpm: 0 },
        },
      }),
    /MAX_SAFE_INTEGER/,
  );
  // Principal máximo sem encargos continua exato.
  const noCharges = calculateLateCharges({
    principalCents: max,
    daysLate: 1,
    parameters: { fineDailyRatePpm: 0, fineCapPpm: 0, interest: { kind: "accumulated", ratePpm: 0 } },
  });
  assert.equal(noCharges.totalCents, max);
});

test("G13: malformed runtime shapes are rejected with invalid-input errors", () => {
  assert.throws(() => calculateLateCharges(null as never), /invalid input/);
  assert.throws(
    () => calculateLateCharges({ principalCents: 1, daysLate: 1, parameters: null } as never),
    /invalid input/,
  );
  assert.throws(
    () =>
      calculateLateCharges({
        principalCents: 1,
        daysLate: 1,
        parameters: { fineDailyRatePpm: 0, fineCapPpm: 0, interest: null },
      } as never),
    /invalid interest/,
  );
  assert.throws(
    () =>
      calculateLateCharges({
        principalCents: 1,
        daysLate: 1,
        parameters: { fineDailyRatePpm: 0, fineCapPpm: 0, interest: { kind: "bogus", ratePpm: 0 } },
      } as never),
    /invalid interest kind/,
  );
  assert.throws(() =>
    calculateLateCharges({ principalCents: Number.NaN, daysLate: 1, parameters: PARAMS }),
  );
  assert.throws(() =>
    calculateLateCharges({ principalCents: 100000, daysLate: Number.POSITIVE_INFINITY, parameters: PARAMS }),
  );
  assert.throws(() =>
    calculateLateCharges({ principalCents: "100000", daysLate: 1, parameters: PARAMS } as never),
  );
});
