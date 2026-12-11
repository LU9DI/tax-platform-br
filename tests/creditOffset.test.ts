import test from "node:test";
import assert from "node:assert/strict";
import { allocateCredit, MAX_DEBTS } from "../src/domain/creditOffset.js";

// Golden vectors SINTÉTICOS (spec 019): valores inventados só para travar a
// mecânica (alocação exata, ordem, saldo remanescente). Não são regras
// legais — valores reais dependem do gate V-01..V-06 da spec.

const summary = (result: ReturnType<typeof allocateCredit>) =>
  result.allocations.map((a) => [a.id, a.allocatedCents, a.remainingDebtCents, a.status]);

test("G1: credit exactly covers all debts", () => {
  const result = allocateCredit({
    creditCents: 30000,
    debts: [
      { id: "a", amountCents: 10000 },
      { id: "b", amountCents: 20000 },
    ],
  });
  assert.deepEqual(summary(result), [
    ["a", 10000, 0, "settled"],
    ["b", 20000, 0, "settled"],
  ]);
  assert.equal(result.allocatedCents, 30000);
  assert.equal(result.remainingCreditCents, 0);
  assert.equal(result.remainingDebtCents, 0);
  assert.equal(result.totalDebtCents, 30000);
});

test("G2: credit runs out mid-debt: last reached is partial, rest untouched", () => {
  const result = allocateCredit({
    creditCents: 15000,
    debts: [
      { id: "a", amountCents: 10000 },
      { id: "b", amountCents: 20000 },
      { id: "c", amountCents: 5000 },
    ],
  });
  assert.deepEqual(summary(result), [
    ["a", 10000, 0, "settled"],
    ["b", 5000, 15000, "partial"],
    ["c", 0, 5000, "untouched"],
  ]);
  assert.equal(result.remainingCreditCents, 0);
  assert.equal(result.remainingDebtCents, 20000);
});

test("G3: credit exceeds debts: remainder stays as remaining credit", () => {
  const result = allocateCredit({
    creditCents: 99999,
    debts: [{ id: "a", amountCents: 12345 }],
  });
  assert.deepEqual(summary(result), [["a", 12345, 0, "settled"]]);
  assert.equal(result.allocatedCents, 12345);
  assert.equal(result.remainingCreditCents, 87654);
});

test("G4: zero credit allocates nothing", () => {
  const result = allocateCredit({
    creditCents: 0,
    debts: [
      { id: "a", amountCents: 100 },
      { id: "b", amountCents: 0 },
    ],
  });
  assert.deepEqual(summary(result), [
    ["a", 0, 100, "untouched"],
    ["b", 0, 0, "settled"],
  ]);
  assert.equal(result.remainingCreditCents, 0);
});

test("G5: empty debt list keeps the whole credit as remainder", () => {
  const result = allocateCredit({ creditCents: 4242, debts: [] });
  assert.deepEqual(result.allocations, []);
  assert.equal(result.allocatedCents, 0);
  assert.equal(result.remainingCreditCents, 4242);
  assert.equal(result.totalDebtCents, 0);
});

test("G6: smallest-first settles more debts than as-given with same credit", () => {
  const debts = [
    { id: "big", amountCents: 9000 },
    { id: "small1", amountCents: 1000 },
    { id: "small2", amountCents: 2000 },
  ];
  const asGiven = allocateCredit({ creditCents: 3000, debts });
  assert.deepEqual(summary(asGiven), [
    ["big", 3000, 6000, "partial"],
    ["small1", 0, 1000, "untouched"],
    ["small2", 0, 2000, "untouched"],
  ]);
  const smallest = allocateCredit({ creditCents: 3000, debts, order: "smallest-first" });
  assert.deepEqual(summary(smallest), [
    ["small1", 1000, 0, "settled"],
    ["small2", 2000, 0, "settled"],
    ["big", 0, 9000, "untouched"],
  ]);
  assert.deepEqual(
    smallest.allocations.map((a) => a.sequence),
    [1, 2, 3],
  );
});

test("G7: largest-first order, ties broken by original position", () => {
  const result = allocateCredit({
    creditCents: 5000,
    order: "largest-first",
    debts: [
      { id: "a", amountCents: 2000 },
      { id: "b", amountCents: 5000 },
      { id: "c", amountCents: 2000 },
    ],
  });
  assert.deepEqual(summary(result), [
    ["b", 5000, 0, "settled"],
    ["a", 0, 2000, "untouched"],
    ["c", 0, 2000, "untouched"],
  ]);
});

test("G8: allowPartial false skips uncovered debt and continues", () => {
  const result = allocateCredit({
    creditCents: 6000,
    allowPartial: false,
    debts: [
      { id: "a", amountCents: 5000 },
      { id: "b", amountCents: 3000 },
      { id: "c", amountCents: 1000 },
    ],
  });
  assert.deepEqual(summary(result), [
    ["a", 5000, 0, "settled"],
    ["b", 0, 3000, "untouched"],
    ["c", 1000, 0, "settled"],
  ]);
  assert.equal(result.remainingCreditCents, 0);
  // Boundary: credit exactly equal to the debt settles it even without partial.
  const exact = allocateCredit({
    creditCents: 3000,
    allowPartial: false,
    debts: [{ id: "x", amountCents: 3000 }],
  });
  assert.deepEqual(summary(exact), [["x", 3000, 0, "settled"]]);
  // One cent short with allowPartial false: nothing allocated, credit remains.
  const short = allocateCredit({
    creditCents: 2999,
    allowPartial: false,
    debts: [{ id: "x", amountCents: 3000 }],
  });
  assert.deepEqual(summary(short), [["x", 0, 3000, "untouched"]]);
  assert.equal(short.remainingCreditCents, 2999);
});

test("G9: zero-amount debt is settled without consuming credit", () => {
  const result = allocateCredit({
    creditCents: 100,
    debts: [
      { id: "zero", amountCents: 0 },
      { id: "a", amountCents: 100 },
    ],
  });
  assert.deepEqual(summary(result), [
    ["zero", 0, 0, "settled"],
    ["a", 100, 0, "settled"],
  ]);
});

test("G10: invariants hold across shapes and orders", () => {
  const shapes: Array<[number, number[]]> = [
    [1, [1, 1, 1]],
    [99999, [33333, 33333, 33333, 1]],
    [0, [500, 500]],
    [123456789, [98765432, 1, 22222222]],
    [50, [100]],
  ];
  for (const [creditCents, amounts] of shapes) {
    const debts = amounts.map((amountCents, i) => ({ id: `d${i}`, amountCents }));
    for (const order of ["as-given", "smallest-first", "largest-first"] as const) {
      for (const allowPartial of [true, false]) {
        const result = allocateCredit({ creditCents, debts, order, allowPartial });
        assert.equal(result.allocatedCents + result.remainingCreditCents, creditCents);
        assert.equal(
          result.allocations.reduce((sum, a) => sum + a.allocatedCents, 0),
          result.allocatedCents,
        );
        assert.equal(result.allocatedCents + result.remainingDebtCents, result.totalDebtCents);
        for (const a of result.allocations) {
          assert.ok(a.allocatedCents >= 0 && a.allocatedCents <= a.debtCents);
          assert.equal(a.allocatedCents + a.remainingDebtCents, a.debtCents);
          if (!allowPartial) {
            assert.ok(a.allocatedCents === 0 || a.allocatedCents === a.debtCents);
          }
        }
      }
    }
  }
});

test("G11: large values near MAX_SAFE_INTEGER stay exact; sum overflow throws", () => {
  const max = Number.MAX_SAFE_INTEGER; // 9007199254740991
  const result = allocateCredit({
    creditCents: max,
    debts: [
      { id: "a", amountCents: max - 1 },
      { id: "b", amountCents: 1 },
    ],
  });
  assert.equal(result.totalDebtCents, max);
  assert.equal(result.allocatedCents, max);
  assert.equal(result.remainingCreditCents, 0);
  assert.throws(
    () =>
      allocateCredit({
        creditCents: max,
        debts: [
          { id: "a", amountCents: max },
          { id: "b", amountCents: 1 },
        ],
      }),
    /total exceeds/,
  );
});

test("G12: debt count ceiling is enforced", () => {
  const debts = Array.from({ length: MAX_DEBTS }, (_, i) => ({
    id: `d${i}`,
    amountCents: 1,
  }));
  assert.equal(allocateCredit({ creditCents: MAX_DEBTS, debts }).allocatedCents, MAX_DEBTS);
  assert.throws(
    () =>
      allocateCredit({
        creditCents: 0,
        debts: [...debts, { id: "extra", amountCents: 1 }],
      }),
    /at most/,
  );
});

test("G13: invalid numeric parameters throw", () => {
  assert.throws(() => allocateCredit({ creditCents: -1, debts: [] }), /creditCents/);
  assert.throws(() => allocateCredit({ creditCents: 100.5, debts: [] }), /creditCents/);
  assert.throws(
    () => allocateCredit({ creditCents: Number.MAX_SAFE_INTEGER + 1, debts: [] }),
    /creditCents/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [{ id: "a", amountCents: -1 }] }),
    /amountCents/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [{ id: "a", amountCents: 1.5 }] }),
    /amountCents/,
  );
});

test("G14: malformed runtime shapes throw", () => {
  assert.throws(() => allocateCredit(null as never), /invalid input/);
  assert.throws(() => allocateCredit(undefined as never), /invalid input/);
  assert.throws(
    () => allocateCredit({ creditCents: Number.NaN, debts: [] }),
    /creditCents/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: "a" as never }),
    /invalid debts/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [null as never] }),
    /debts\[0\]/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [{ id: "", amountCents: 1 }] }),
    /\.id/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [{ id: "  ", amountCents: 1 }] }),
    /\.id/,
  );
  assert.throws(
    () =>
      allocateCredit({
        creditCents: 100,
        debts: [
          { id: "a", amountCents: 1 },
          { id: "a", amountCents: 2 },
        ],
      }),
    /duplicate id/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [], order: "oldest-first" as never }),
    /invalid order/,
  );
  assert.throws(
    () => allocateCredit({ creditCents: 100, debts: [], allowPartial: "yes" as never }),
    /allowPartial/,
  );
  assert.throws(
    () =>
      allocateCredit({
        creditCents: 100,
        debts: [{ id: "a", amountCents: Number.POSITIVE_INFINITY }],
      }),
    /amountCents/,
  );
});
