import test from "node:test";
import assert from "node:assert/strict";
import {
  apportionLargestRemainder,
  MAX_APPORTIONMENT_BITS,
  MAX_APPORTIONMENT_SHARES,
  type ApportionmentTieBreak,
  type LargestRemainderApportionmentInput,
} from "../src/domain/largestRemainderApportionment.js";

// Golden vectors SINTÉTICOS (spec 023): totais e pesos inventados só
// para travar a mecânica aritmética do maior resto. Não são valores,
// bases nem critérios de rateio legais — qualquer uso tributário
// real depende do gate V-01..V-07 da spec.

const amounts = (result: ReturnType<typeof apportionLargestRemainder>) =>
  result.shares.map((share) => share.amountCents);

const apportion = (
  totalCents: bigint,
  weights: readonly bigint[],
  tieBreak: ApportionmentTieBreak = "input-order",
) => apportionLargestRemainder({ totalCents, weights, tieBreak });

test("G1: exact division leaves no extra cents", () => {
  const result = apportion(100n, [1n, 3n]);
  assert.deepEqual(amounts(result), [25n, 75n]);
  assert.equal(result.distributedExtraCents, 0n);
  assert.equal(result.totalWeight, 4n);
  assert.ok(result.shares.every((share) => !share.receivedExtraCent));
  assert.ok(result.shares.every((share) => share.remainderNumerator === 0n));

  assert.deepEqual(amounts(apportion(99n, [1n, 1n, 1n])), [33n, 33n, 33n]);
  assert.deepEqual(amounts(apportion(7n, [2n, 5n])), [2n, 5n]);
});

test("G2: leftover cents go to the largest remainders, one per share", () => {
  // Quotas 10/6, 20/6, 30/6: floors 1,3,5; remainders 4/6, 2/6, 0.
  const result = apportion(10n, [1n, 2n, 3n]);
  assert.deepEqual(amounts(result), [2n, 3n, 5n]);
  assert.equal(result.distributedExtraCents, 1n);
  assert.deepEqual(
    result.shares.map((share) => share.remainderNumerator),
    [4n, 2n, 0n],
  );
  assert.deepEqual(
    result.shares.map((share) => share.remainderRank),
    [1, 2, 3],
  );

  // Quotas 100/7, 200/7, 400/7: floors 14,28,57 (sum 99);
  // remainders 2/7, 4/7, 1/7 -> the single extra goes to index 1.
  const second = apportion(100n, [1n, 2n, 4n]);
  assert.deepEqual(amounts(second), [14n, 29n, 57n]);
  assert.deepEqual(
    second.shares.map((share) => share.remainderRank),
    [2, 1, 3],
  );
});

test("G3: equal remainders tie-break by input order or its reverse", () => {
  // Quotas 100/3 each: floors 33, one extra, all remainders equal.
  assert.deepEqual(amounts(apportion(100n, [1n, 1n, 1n])), [34n, 33n, 33n]);
  assert.deepEqual(
    amounts(apportion(100n, [1n, 1n, 1n], "reverse-input-order")),
    [33n, 33n, 34n],
  );
  // Quotas 101/3 each: floors 33, two extras.
  assert.deepEqual(amounts(apportion(101n, [1n, 1n, 1n])), [34n, 34n, 33n]);
  assert.deepEqual(
    amounts(apportion(101n, [1n, 1n, 1n], "reverse-input-order")),
    [33n, 34n, 34n],
  );
  // Tie-break never overrides a strictly larger remainder:
  // quotas 10/6, 20/6, 30/6 -> extra to index 0 in both modes.
  assert.deepEqual(
    amounts(apportion(10n, [1n, 2n, 3n], "reverse-input-order")),
    [2n, 3n, 5n],
  );
});

test("G4: zero weight receives exactly zero, never an extra cent", () => {
  const result = apportion(101n, [0n, 1n, 1n]);
  assert.deepEqual(amounts(result), [0n, 51n, 50n]);
  assert.equal(result.shares[0]?.quotaNumerator, 0n);
  assert.equal(result.shares[0]?.remainderNumerator, 0n);
  assert.equal(result.shares[0]?.receivedExtraCent, false);
  assert.deepEqual(
    amounts(apportion(101n, [0n, 1n, 1n], "reverse-input-order")),
    [0n, 50n, 51n],
  );
  assert.deepEqual(amounts(apportion(5n, [0n, 0n, 1n, 0n])), [0n, 0n, 5n, 0n]);
});

test("G5: zero total apportions zero to every share", () => {
  const result = apportion(0n, [5n, 0n, 7n]);
  assert.deepEqual(amounts(result), [0n, 0n, 0n]);
  assert.equal(result.distributedExtraCents, 0n);
  assert.ok(result.shares.every((share) => share.floorCents === 0n));
  // All remainders are 0, so ranks follow the tie-break order.
  assert.deepEqual(
    result.shares.map((share) => share.remainderRank),
    [1, 2, 3],
  );
  assert.deepEqual(
    apportion(0n, [5n, 0n, 7n], "reverse-input-order").shares.map(
      (share) => share.remainderRank,
    ),
    [3, 2, 1],
  );
});

test("G6: total smaller than the number of shares", () => {
  assert.deepEqual(amounts(apportion(2n, [1n, 1n, 1n, 1n])), [1n, 1n, 0n, 0n]);
  assert.deepEqual(
    amounts(apportion(2n, [1n, 1n, 1n, 1n], "reverse-input-order")),
    [0n, 0n, 1n, 1n],
  );
  assert.deepEqual(amounts(apportion(1n, [1n, 1n, 1n])), [1n, 0n, 0n]);
  // Weighted: quotas 20/12, 2/12, 2/12 -> floors 1,0,0, extra to
  // the largest remainder (8/12 at index 0), not spread thin.
  assert.deepEqual(amounts(apportion(2n, [10n, 1n, 1n])), [2n, 0n, 0n]);
});

test("G7: large BigInt values stay exact beyond Number precision", () => {
  // 2^53 + 1 is not representable as a Number; quotas are x.5 each.
  const odd = 9007199254740993n;
  assert.deepEqual(amounts(apportion(odd, [1n, 1n])), [
    4503599627370497n,
    4503599627370496n,
  ]);

  const huge = 10n ** 30n + 1n;
  const equal = apportion(huge, [2n ** 128n, 2n ** 128n]);
  assert.deepEqual(amounts(equal), [(huge + 1n) / 2n, (huge - 1n) / 2n]);
  assert.equal(
    equal.shares.reduce((sum, share) => sum + share.amountCents, 0n),
    huge,
  );

  // Exact proportional split at large scale, no extras.
  const exact = apportion(3n * 10n ** 30n, [1n, 2n]);
  assert.deepEqual(amounts(exact), [10n ** 30n, 2n * 10n ** 30n]);
  assert.equal(exact.distributedExtraCents, 0n);
});

test("G8: malformed or negative totalCents throws, never converts", () => {
  for (const bad of [-1n, 100, 100.5, "100", null, undefined, NaN]) {
    assert.throws(
      () =>
        apportionLargestRemainder({
          totalCents: bad,
          weights: [1n],
          tieBreak: "input-order",
        } as unknown as LargestRemainderApportionmentInput),
      /invalid totalCents/,
      `totalCents=${String(bad)}`,
    );
  }
});

test("G9: malformed weights throw, including all-zero weights", () => {
  const badWeights: unknown[] = [
    [],
    [0n, 0n],
    [0n],
    [1n, -1n],
    [1, 1n],
    ["1", 1n],
    [null],
    [undefined],
    "1,1",
    null,
    undefined,
  ];
  for (const weights of badWeights) {
    assert.throws(
      () =>
        apportionLargestRemainder({
          totalCents: 100n,
          weights,
          tieBreak: "input-order",
        } as unknown as LargestRemainderApportionmentInput),
      /invalid weights/,
      `weights=${String(weights)}`,
    );
  }
  // All-zero weights throw even when the total is zero (quota 0/0).
  assert.throws(() => apportion(0n, [0n, 0n]), /sum of weights must be > 0/);
  // Sparse array: the hole is not a bigint.
  const sparse = [1n, , 1n] as unknown as bigint[];
  assert.throws(() => apportion(10n, sparse), /invalid weights\[1\]/);
});

test("G10: malformed input or tieBreak throws; no silent defaults", () => {
  for (const bad of [null, undefined, [], "x", 42]) {
    assert.throws(
      () =>
        apportionLargestRemainder(
          bad as unknown as LargestRemainderApportionmentInput,
        ),
      /invalid input/,
    );
  }
  assert.throws(
    () =>
      apportionLargestRemainder({
        totalCents: 100n,
        weights: [1n],
        tieBreak: "input-order",
        extra: true,
      } as unknown as LargestRemainderApportionmentInput),
    /unknown field/,
  );
  for (const tieBreak of [undefined, null, "first", "largest-weight"]) {
    assert.throws(
      () =>
        apportionLargestRemainder({
          totalCents: 100n,
          weights: [1n, 1n],
          tieBreak,
        } as unknown as LargestRemainderApportionmentInput),
      /invalid tieBreak/,
      `tieBreak=${String(tieBreak)}`,
    );
  }
});

test("G11: sanity caps on shares and bit length", () => {
  assert.throws(
    () => apportion(1n, new Array(MAX_APPORTIONMENT_SHARES + 1).fill(1n)),
    /sanity cap/,
  );
  // At the cap it works: 10.000 equal shares, 1 cent to the first.
  const atCap = apportion(1n, new Array(MAX_APPORTIONMENT_SHARES).fill(1n));
  assert.equal(atCap.shares.length, MAX_APPORTIONMENT_SHARES);
  assert.equal(atCap.shares[0]?.amountCents, 1n);
  assert.equal(
    atCap.shares.reduce((sum, share) => sum + share.amountCents, 0n),
    1n,
  );

  const maxValue = 2n ** BigInt(MAX_APPORTIONMENT_BITS) - 1n;
  assert.deepEqual(amounts(apportion(maxValue, [1n])), [maxValue]);
  assert.throws(
    () => apportion(maxValue + 1n, [1n]),
    /invalid totalCents: exceeds sanity cap/,
  );
  assert.throws(
    () => apportion(1n, [maxValue + 1n]),
    /invalid weights\[0\]: exceeds sanity cap/,
  );
});

test("G12: breakdown is auditable and input is not mutated", () => {
  const weights = [1n, 2n, 4n];
  const result = apportion(100n, weights);
  assert.deepEqual(weights, [1n, 2n, 4n]);
  assert.deepEqual(result.weights, [1n, 2n, 4n]);
  assert.notEqual(result.weights, weights);
  assert.equal(result.totalCents, 100n);
  assert.equal(result.tieBreak, "input-order");

  // Exact quotas 100/7, 200/7, 400/7 reproduce every field.
  assert.deepEqual(
    result.shares.map((share) => [
      share.index,
      share.weight,
      share.quotaNumerator,
      share.quotaDenominator,
      share.floorCents,
      share.remainderNumerator,
      share.remainderDenominator,
      share.receivedExtraCent,
      share.amountCents,
    ]),
    [
      [0, 1n, 100n, 7n, 14n, 2n, 7n, false, 14n],
      [1, 2n, 200n, 7n, 28n, 4n, 7n, true, 29n],
      [2, 4n, 400n, 7n, 57n, 1n, 7n, false, 57n],
    ],
  );
  for (const share of result.shares) {
    assert.equal(
      share.floorCents * share.quotaDenominator + share.remainderNumerator,
      share.quotaNumerator,
    );
    assert.ok(share.remainderNumerator < share.remainderDenominator);
  }
});

test("G13: single share receives the whole total", () => {
  const result = apportion(12345n, [7n]);
  assert.deepEqual(amounts(result), [12345n]);
  assert.equal(result.distributedExtraCents, 0n);
  assert.equal(result.shares[0]?.remainderRank, 1);
  assert.deepEqual(amounts(apportion(0n, [7n])), [0n]);
});

test("G14: scaling all weights does not change the amounts", () => {
  assert.deepEqual(amounts(apportion(100n, [2n, 2n, 2n])), [34n, 33n, 33n]);
  assert.deepEqual(
    amounts(apportion(100n, [10n, 20n, 40n])),
    amounts(apportion(100n, [1n, 2n, 4n])),
  );
  // Only the quota fraction representation scales.
  const scaled = apportion(100n, [10n, 20n, 40n]);
  assert.equal(scaled.totalWeight, 70n);
  assert.equal(scaled.shares[0]?.quotaNumerator, 1000n);
  assert.equal(scaled.shares[0]?.quotaDenominator, 70n);
});

test("G15: invariants hold across a sweep of totals, weights and tie-breaks", () => {
  const weightSets: bigint[][] = [
    [1n],
    [1n, 1n],
    [1n, 2n, 3n],
    [0n, 5n, 0n, 7n],
    [10n, 1n, 1n, 1n],
    [3n, 3n, 3n, 3n, 3n],
  ];
  for (const weights of weightSets) {
    for (let total = 0n; total <= 50n; total += 1n) {
      for (const tieBreak of [
        "input-order",
        "reverse-input-order",
      ] as ApportionmentTieBreak[]) {
        const result = apportion(total, weights, tieBreak);
        const label = `total=${total} weights=${weights} tieBreak=${tieBreak}`;
        // Sum is exact.
        assert.equal(
          result.shares.reduce((sum, share) => sum + share.amountCents, 0n),
          total,
          label,
        );
        // Extras: count matches, each share is floor or floor + 1,
        // zero weight gets zero, ranks are a permutation of 1..n.
        assert.equal(
          BigInt(result.shares.filter((s) => s.receivedExtraCent).length),
          result.distributedExtraCents,
          label,
        );
        assert.ok(result.distributedExtraCents < BigInt(weights.length), label);
        assert.deepEqual(
          result.shares.map((s) => s.remainderRank).sort((a, b) => a - b),
          weights.map((_, index) => index + 1),
          label,
        );
        for (const share of result.shares) {
          assert.equal(
            share.amountCents,
            share.floorCents + (share.receivedExtraCent ? 1n : 0n),
            label,
          );
          if (share.weight === 0n) {
            assert.equal(share.amountCents, 0n, label);
            assert.equal(share.receivedExtraCent, false, label);
          }
          // No share without an extra may outrank a share with one
          // on remainder, except through the documented tie-break.
          for (const other of result.shares) {
            if (share.receivedExtraCent && !other.receivedExtraCent) {
              assert.ok(
                share.remainderNumerator > other.remainderNumerator ||
                  (share.remainderNumerator === other.remainderNumerator &&
                    (tieBreak === "input-order"
                      ? share.index < other.index
                      : share.index > other.index)),
                label,
              );
            }
          }
        }
      }
    }
  }
});
