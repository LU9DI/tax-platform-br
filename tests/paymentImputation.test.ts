import test from "node:test";
import assert from "node:assert/strict";
import {
  imputePayment,
  type ImputationComponentKind,
} from "../src/domain/paymentImputation.js";

// Golden vectors SINTÉTICOS (spec 020): valores e ordens inventados só
// para travar a mecânica (waterfall exato, saldo, excesso). Não são
// regras legais — a ordem oficial de imputação depende do gate
// V-01..V-06 da spec; as ordens abaixo são exemplos de parâmetro.

const summary = (result: ReturnType<typeof imputePayment>) =>
  result.allocations.map((a) => [a.kind, a.allocatedCents, a.remainingCents, a.status]);

const ALL_KINDS: ImputationComponentKind[] = ["principal", "fine", "interest", "other"];

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

test("G1: payment exactly covers all components", () => {
  const result = imputePayment({
    paymentCents: 115000,
    components: {
      principalCents: 100000,
      fineCents: 5000,
      interestCents: 8000,
      otherCents: 2000,
    },
    order: ["fine", "interest", "principal", "other"],
  });
  assert.deepEqual(summary(result), [
    ["fine", 5000, 0, "settled"],
    ["interest", 8000, 0, "settled"],
    ["principal", 100000, 0, "settled"],
    ["other", 2000, 0, "settled"],
  ]);
  assert.equal(result.totalDebtCents, 115000);
  assert.equal(result.allocatedCents, 115000);
  assert.equal(result.remainingPaymentCents, 0);
  assert.equal(result.remainingDebtCents, 0);
  assert.equal(result.fullySettled, true);
});

test("G2: partial payment stops mid-waterfall: partial then untouched", () => {
  const result = imputePayment({
    paymentCents: 10000,
    components: {
      principalCents: 100000,
      fineCents: 5000,
      interestCents: 8000,
      otherCents: 2000,
    },
    order: ["fine", "interest", "principal", "other"],
  });
  assert.deepEqual(summary(result), [
    ["fine", 5000, 0, "settled"],
    ["interest", 5000, 3000, "partial"],
    ["principal", 0, 100000, "untouched"],
    ["other", 0, 2000, "untouched"],
  ]);
  assert.equal(result.allocatedCents, 10000);
  assert.equal(result.remainingPaymentCents, 0);
  assert.equal(result.remainingDebtCents, 105000);
  assert.equal(result.fullySettled, false);
  assert.deepEqual(
    result.allocations.map((a) => a.sequence),
    [1, 2, 3, 4],
  );
});

test("G3: same input, opposite orders give opposite allocations (order is a parameter)", () => {
  const base = {
    paymentCents: 6000,
    components: { principalCents: 10000, fineCents: 4000, interestCents: 4000 },
  };
  const chargesFirst = imputePayment({
    ...base,
    order: ["fine", "interest", "principal", "other"],
  });
  assert.deepEqual(summary(chargesFirst), [
    ["fine", 4000, 0, "settled"],
    ["interest", 2000, 2000, "partial"],
    ["principal", 0, 10000, "untouched"],
    ["other", 0, 0, "settled"],
  ]);
  const principalFirst = imputePayment({
    ...base,
    order: ["principal", "interest", "fine", "other"],
  });
  assert.deepEqual(summary(principalFirst), [
    ["principal", 6000, 4000, "partial"],
    ["interest", 0, 4000, "untouched"],
    ["fine", 0, 4000, "untouched"],
    ["other", 0, 0, "settled"],
  ]);
  // Totals are order-independent; only the split changes.
  assert.equal(chargesFirst.allocatedCents, principalFirst.allocatedCents);
  assert.equal(chargesFirst.remainingDebtCents, principalFirst.remainingDebtCents);
});

test("G4: payment exceeds the debt: excess stays as remaining payment", () => {
  const result = imputePayment({
    paymentCents: 200000,
    components: { principalCents: 100000, fineCents: 5000 },
    order: ["principal", "fine", "interest", "other"],
  });
  assert.equal(result.allocatedCents, 105000);
  assert.equal(result.remainingPaymentCents, 95000);
  assert.equal(result.remainingDebtCents, 0);
  assert.equal(result.fullySettled, true);
});

test("G5: zero payment allocates nothing", () => {
  const result = imputePayment({
    paymentCents: 0,
    components: { principalCents: 100, fineCents: 0 },
    order: ["principal", "fine", "interest", "other"],
  });
  assert.deepEqual(summary(result), [
    ["principal", 0, 100, "untouched"],
    ["fine", 0, 0, "settled"],
    ["interest", 0, 0, "settled"],
    ["other", 0, 0, "settled"],
  ]);
  assert.equal(result.remainingPaymentCents, 0);
  assert.equal(result.fullySettled, false);
});

test("G6: missing components default to zero; all-zero debt keeps whole payment", () => {
  const result = imputePayment({
    paymentCents: 4242,
    components: {},
    order: ["other", "interest", "fine", "principal"],
  });
  assert.equal(result.totalDebtCents, 0);
  assert.equal(result.allocatedCents, 0);
  assert.equal(result.remainingPaymentCents, 4242);
  assert.equal(result.fullySettled, true);
  assert.ok(result.allocations.every((a) => a.status === "settled"));
});

test("G7: one cent short leaves exactly one cent of debt", () => {
  const result = imputePayment({
    paymentCents: 114999,
    components: {
      principalCents: 100000,
      fineCents: 5000,
      interestCents: 8000,
      otherCents: 2000,
    },
    order: ["principal", "fine", "interest", "other"],
  });
  assert.deepEqual(summary(result), [
    ["principal", 100000, 0, "settled"],
    ["fine", 5000, 0, "settled"],
    ["interest", 8000, 0, "settled"],
    ["other", 1999, 1, "partial"],
  ]);
  assert.equal(result.remainingDebtCents, 1);
});

test("G8: invariants hold across shapes and all 24 order permutations", () => {
  const shapes: Array<[number, Record<string, number>]> = [
    [1, { principalCents: 1, fineCents: 1, interestCents: 1, otherCents: 1 }],
    [99999, { principalCents: 33333, fineCents: 33333, interestCents: 33333, otherCents: 1 }],
    [0, { principalCents: 500, interestCents: 500 }],
    [123456789, { principalCents: 98765432, fineCents: 1, otherCents: 22222222 }],
    [50, { principalCents: 100 }],
    [1000000, {}],
  ];
  const orders = permutations(ALL_KINDS);
  assert.equal(orders.length, 24);
  for (const [paymentCents, components] of shapes) {
    for (const order of orders) {
      const result = imputePayment({ paymentCents, components, order });
      assert.equal(result.allocatedCents + result.remainingPaymentCents, paymentCents);
      assert.equal(
        result.allocations.reduce((sum, a) => sum + a.allocatedCents, 0),
        result.allocatedCents,
      );
      assert.equal(result.allocatedCents + result.remainingDebtCents, result.totalDebtCents);
      assert.equal(result.fullySettled, result.remainingDebtCents === 0);
      assert.deepEqual(result.order, order);
      // Waterfall shape: at most one partial, and nothing after it gets paid
      // unless it was already zero.
      let sawPartialOrUntouched = false;
      for (const a of result.allocations) {
        assert.ok(a.allocatedCents >= 0 && a.allocatedCents <= a.componentCents);
        assert.equal(a.allocatedCents + a.remainingCents, a.componentCents);
        if (sawPartialOrUntouched) assert.equal(a.allocatedCents, 0);
        if (a.status !== "settled") sawPartialOrUntouched = true;
      }
    }
  }
});

test("G9: returned order is a copy, mutating input order does not leak", () => {
  const order: ImputationComponentKind[] = ["fine", "interest", "principal", "other"];
  const result = imputePayment({
    paymentCents: 100,
    components: { principalCents: 100 },
    order,
  });
  order.reverse();
  assert.deepEqual(result.order, ["fine", "interest", "principal", "other"]);
});

test("G10: large values near MAX_SAFE_INTEGER stay exact; sum overflow throws", () => {
  const max = Number.MAX_SAFE_INTEGER; // 9007199254740991
  const result = imputePayment({
    paymentCents: max,
    components: { principalCents: max - 1, fineCents: 1 },
    order: ["principal", "fine", "interest", "other"],
  });
  assert.equal(result.totalDebtCents, max);
  assert.equal(result.allocatedCents, max);
  assert.equal(result.remainingPaymentCents, 0);
  assert.throws(
    () =>
      imputePayment({
        paymentCents: max,
        components: { principalCents: max, fineCents: 1 },
        order: ["principal", "fine", "interest", "other"],
      }),
    /total exceeds/,
  );
});

test("G11: invalid numeric parameters throw", () => {
  const order = ALL_KINDS;
  assert.throws(
    () => imputePayment({ paymentCents: -1, components: {}, order }),
    /paymentCents/,
  );
  assert.throws(
    () => imputePayment({ paymentCents: 100.5, components: {}, order }),
    /paymentCents/,
  );
  assert.throws(
    () =>
      imputePayment({
        paymentCents: Number.MAX_SAFE_INTEGER + 1,
        components: {},
        order,
      }),
    /paymentCents/,
  );
  assert.throws(
    () => imputePayment({ paymentCents: 100, components: { fineCents: -1 }, order }),
    /fineCents/,
  );
  assert.throws(
    () =>
      imputePayment({ paymentCents: 100, components: { interestCents: 1.5 }, order }),
    /interestCents/,
  );
  assert.throws(
    () =>
      imputePayment({
        paymentCents: 100,
        components: { otherCents: Number.POSITIVE_INFINITY },
        order,
      }),
    /otherCents/,
  );
});

test("G12: malformed order throws (no implicit default order)", () => {
  const base = { paymentCents: 100, components: { principalCents: 100 } };
  assert.throws(
    () => imputePayment({ ...base, order: undefined as never }),
    /invalid order/,
  );
  assert.throws(() => imputePayment({ ...base, order: [] }), /invalid order/);
  assert.throws(
    () => imputePayment({ ...base, order: ["principal", "fine", "interest"] }),
    /invalid order/,
  );
  assert.throws(
    () =>
      imputePayment({
        ...base,
        order: ["principal", "principal", "fine", "interest"],
      }),
    /duplicate component/,
  );
  assert.throws(
    () =>
      imputePayment({
        ...base,
        order: ["principal", "fine", "interest", "correction" as never],
      }),
    /order\[3\]/,
  );
  assert.throws(
    () => imputePayment({ ...base, order: "principal-first" as never }),
    /invalid order/,
  );
});

test("G13: malformed runtime shapes throw", () => {
  const order = ALL_KINDS;
  assert.throws(() => imputePayment(null as never), /invalid input/);
  assert.throws(() => imputePayment(undefined as never), /invalid input/);
  assert.throws(
    () => imputePayment({ paymentCents: Number.NaN, components: {}, order }),
    /paymentCents/,
  );
  assert.throws(
    () => imputePayment({ paymentCents: 100, components: null as never, order }),
    /invalid components/,
  );
  assert.throws(
    () => imputePayment({ paymentCents: 100, components: [] as never, order }),
    /invalid components/,
  );
  assert.throws(
    () =>
      imputePayment({
        paymentCents: 100,
        components: { correctionCents: 1 } as never,
        order,
      }),
    /unknown component/,
  );
});
