import test from "node:test";
import assert from "node:assert/strict";
import { planInstallments, MAX_INSTALLMENTS } from "../src/domain/installmentPlan.js";

// Golden vectors SINTÉTICOS (spec 018): parâmetros inventados só para travar
// a mecânica (divisão exata, resto, piso). Não são limites legais — valores
// reais dependem do gate V-01..V-06 da spec.

const amounts = (plan: ReturnType<typeof planInstallments>) =>
  plan.installments.map((i) => i.amountCents);

test("G1: exact division, no remainder", () => {
  const plan = planInstallments({ totalCents: 120000, installmentCount: 12 });
  assert.equal(plan.baseCents, 10000);
  assert.equal(plan.remainderCents, 0);
  assert.deepEqual(amounts(plan), Array(12).fill(10000));
});

test("G2: remainder cents go to the first installments by default", () => {
  const plan = planInstallments({ totalCents: 10000, installmentCount: 3 });
  assert.equal(plan.baseCents, 3333);
  assert.equal(plan.remainderCents, 1);
  assert.deepEqual(amounts(plan), [3334, 3333, 3333]);
  assert.deepEqual(
    plan.installments.map((i) => i.sequence),
    [1, 2, 3],
  );
});

test("G3: remainderPlacement last puts remainder cents at the end", () => {
  const plan = planInstallments({
    totalCents: 10001,
    installmentCount: 4,
    remainderPlacement: "last",
  });
  assert.deepEqual(amounts(plan), [2500, 2500, 2500, 2501]);
});

test("G4: single installment equals the total", () => {
  const plan = planInstallments({ totalCents: 12345, installmentCount: 1 });
  assert.deepEqual(amounts(plan), [12345]);
  assert.equal(plan.remainderCents, 0);
});

test("G5: zero total yields zero installments", () => {
  const plan = planInstallments({ totalCents: 0, installmentCount: 6 });
  assert.deepEqual(amounts(plan), [0, 0, 0, 0, 0, 0]);
});

test("G6: total smaller than count: leading 1-cent, trailing 0-cent installments", () => {
  const plan = planInstallments({ totalCents: 2, installmentCount: 5 });
  assert.deepEqual(amounts(plan), [1, 1, 0, 0, 0]);
  const last = planInstallments({
    totalCents: 2,
    installmentCount: 5,
    remainderPlacement: "last",
  });
  assert.deepEqual(amounts(last), [0, 0, 0, 1, 1]);
});

test("G7: sum invariant and max spread of 1 cent across shapes", () => {
  for (const [totalCents, installmentCount] of [
    [99999, 7],
    [1, 360],
    [123456789, 60],
    [500, 500 > MAX_INSTALLMENTS ? MAX_INSTALLMENTS : 500],
  ] as const) {
    for (const remainderPlacement of ["first", "last"] as const) {
      const plan = planInstallments({ totalCents, installmentCount, remainderPlacement });
      const values = amounts(plan);
      assert.equal(values.reduce((a, b) => a + b, 0), totalCents);
      assert.ok(Math.max(...values) - Math.min(...values) <= 1);
    }
  }
});

test("G8: minInstallmentCents boundary — equal passes, one cent above throws", () => {
  const plan = planInstallments({
    totalCents: 10000,
    installmentCount: 4,
    minInstallmentCents: 2500,
  });
  assert.deepEqual(amounts(plan), [2500, 2500, 2500, 2500]);
  assert.throws(
    () =>
      planInstallments({ totalCents: 10000, installmentCount: 4, minInstallmentCents: 2501 }),
    /below minimum/,
  );
  // Remainder placement can decide which installment violates the floor,
  // but any violation throws regardless of placement.
  assert.throws(
    () =>
      planInstallments({
        totalCents: 10001,
        installmentCount: 4,
        remainderPlacement: "last",
        minInstallmentCents: 2501,
      }),
    /below minimum/,
  );
});

test("G9: large total near MAX_SAFE_INTEGER stays exact", () => {
  const totalCents = Number.MAX_SAFE_INTEGER; // 9007199254740991
  const plan = planInstallments({ totalCents, installmentCount: 3 });
  const values = amounts(plan);
  assert.equal(values.reduce((a, b) => a + BigInt(b), 0n), BigInt(totalCents));
  assert.deepEqual(values, [3002399751580331, 3002399751580330, 3002399751580330]);
});

test("G10: installment count ceiling is enforced", () => {
  assert.equal(
    planInstallments({ totalCents: 36000, installmentCount: MAX_INSTALLMENTS }).installments
      .length,
    MAX_INSTALLMENTS,
  );
  assert.throws(
    () => planInstallments({ totalCents: 36000, installmentCount: MAX_INSTALLMENTS + 1 }),
    /invalid installmentCount/,
  );
});

test("G11: invalid numeric parameters throw", () => {
  assert.throws(() => planInstallments({ totalCents: -1, installmentCount: 2 }), /totalCents/);
  assert.throws(() => planInstallments({ totalCents: 100.5, installmentCount: 2 }), /totalCents/);
  assert.throws(
    () => planInstallments({ totalCents: Number.MAX_SAFE_INTEGER + 1, installmentCount: 2 }),
    /totalCents/,
  );
  assert.throws(() => planInstallments({ totalCents: 100, installmentCount: 0 }), /installmentCount/);
  assert.throws(
    () => planInstallments({ totalCents: 100, installmentCount: 2.5 }),
    /installmentCount/,
  );
  assert.throws(
    () => planInstallments({ totalCents: 100, installmentCount: 2, minInstallmentCents: -1 }),
    /minInstallmentCents/,
  );
});

test("G12: malformed runtime shapes throw", () => {
  assert.throws(() => planInstallments(null as never), /invalid input/);
  assert.throws(() => planInstallments(undefined as never), /invalid input/);
  assert.throws(
    () => planInstallments({ totalCents: Number.NaN, installmentCount: 2 }),
    /totalCents/,
  );
  assert.throws(
    () => planInstallments({ totalCents: 100, installmentCount: Number.POSITIVE_INFINITY }),
    /installmentCount/,
  );
  assert.throws(
    () =>
      planInstallments({
        totalCents: 100,
        installmentCount: 2,
        remainderPlacement: "middle" as never,
      }),
    /remainderPlacement/,
  );
});
