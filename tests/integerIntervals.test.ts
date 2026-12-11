import test from "node:test";
import assert from "node:assert/strict";
import {
  findIntegerIntervalGaps,
  isIntegerCovered,
  mergeIntegerIntervals,
  MAX_INTEGER_INTERVALS,
  MAX_INTEGER_INTERVAL_BITS,
  type IntegerInterval,
} from "../src/domain/integerIntervals.js";

// Golden vectors SINTÉTICOS (spec 027): valores inventados só para
// travar a mecânica de intervalos inteiros semiabertos [start, end).
// Não são regra de vigência, competência ou período algum — uso real
// depende do gate V-01..V-06.

const iv = (start: number, end: number): IntegerInterval => ({
  start: BigInt(start),
  end: BigInt(end),
});

test("G1: overlapping intervals merge regardless of input order", () => {
  const intervals = [iv(10, 20), iv(0, 5), iv(4, 12), iv(30, 35)];
  const expected = {
    intervals: [iv(0, 20), iv(30, 35)],
    totalLength: 25n,
    inputCount: 4,
  };
  assert.deepEqual(
    mergeIntegerIntervals({ intervals, adjacency: "keep-adjacent" }),
    expected,
  );
  assert.deepEqual(
    mergeIntegerIntervals({
      intervals: [...intervals].reverse(),
      adjacency: "merge-adjacent",
    }),
    expected,
  );
});

test("G2: adjacency policy, nesting, duplicates, non-mutation", () => {
  const intervals = [iv(0, 5), iv(5, 9), iv(12, 15)];
  assert.deepEqual(
    mergeIntegerIntervals({ intervals, adjacency: "merge-adjacent" }),
    { intervals: [iv(0, 9), iv(12, 15)], totalLength: 12n, inputCount: 3 },
  );
  // keep-adjacent separa os vizinhos, mas o total coberto é o mesmo.
  assert.deepEqual(
    mergeIntegerIntervals({ intervals, adjacency: "keep-adjacent" }),
    {
      intervals: [iv(0, 5), iv(5, 9), iv(12, 15)],
      totalLength: 12n,
      inputCount: 3,
    },
  );
  // Aninhado e duplicado somem dentro do maior.
  assert.deepEqual(
    mergeIntegerIntervals({
      intervals: [iv(2, 3), iv(0, 10), iv(0, 10)],
      adjacency: "merge-adjacent",
    }),
    { intervals: [iv(0, 10)], totalLength: 10n, inputCount: 3 },
  );
  // Entrada congelada: ordenar/fundir trabalha sobre cópias.
  const frozen = Object.freeze([Object.freeze(iv(5, 9)), Object.freeze(iv(0, 5))]);
  assert.deepEqual(
    mergeIntegerIntervals({ intervals: frozen, adjacency: "merge-adjacent" })
      .intervals,
    [iv(0, 9)],
  );
  assert.deepEqual(frozen[0], iv(5, 9));
});

test("G3: negative endpoints and empty list", () => {
  assert.deepEqual(
    mergeIntegerIntervals({
      intervals: [iv(-10, -3), iv(-5, 0)],
      adjacency: "keep-adjacent",
    }),
    { intervals: [iv(-10, 0)], totalLength: 10n, inputCount: 2 },
  );
  assert.deepEqual(
    mergeIntegerIntervals({ intervals: [], adjacency: "merge-adjacent" }),
    { intervals: [], totalLength: 0n, inputCount: 0 },
  );
});

test("G4: gaps inside a bound, with clipping", () => {
  assert.deepEqual(
    findIntegerIntervalGaps({
      intervals: [iv(2, 4), iv(6, 8)],
      boundStart: 0n,
      boundEnd: 10n,
    }),
    {
      gaps: [iv(0, 2), iv(4, 6), iv(8, 10)],
      coveredLength: 4n,
      gapLength: 6n,
      boundLength: 10n,
    },
  );
  // Fora da faixa é recortado; adjacentes não deixam lacuna.
  assert.deepEqual(
    findIntegerIntervalGaps({
      intervals: [iv(-5, 3), iv(3, 5), iv(8, 99)],
      boundStart: 0n,
      boundEnd: 10n,
    }),
    {
      gaps: [iv(5, 8)],
      coveredLength: 7n,
      gapLength: 3n,
      boundLength: 10n,
    },
  );
  // Cobertura total e cobertura nenhuma.
  assert.deepEqual(
    findIntegerIntervalGaps({
      intervals: [iv(0, 10)],
      boundStart: 0n,
      boundEnd: 10n,
    }).gaps,
    [],
  );
  assert.deepEqual(
    findIntegerIntervalGaps({ intervals: [], boundStart: -2n, boundEnd: 3n }),
    {
      gaps: [iv(-2, 3)],
      coveredLength: 0n,
      gapLength: 5n,
      boundLength: 5n,
    },
  );
});

test("G5: coverage at the endpoints (start in, end out)", () => {
  const intervals = [iv(2, 4), iv(6, 8)];
  for (const [point, expected] of [
    [-1n, false],
    [2n, true],
    [3n, true],
    [4n, false],
    [5n, false],
    [6n, true],
    [8n, false],
  ] as const) {
    assert.equal(isIntegerCovered({ intervals, point }), expected, `${point}`);
  }
  assert.equal(isIntegerCovered({ intervals: [], point: 0n }), false);
  // Malformado em qualquer posição lança, mesmo com ponto já coberto.
  assert.throws(
    () => isIntegerCovered({ intervals: [iv(0, 10), iv(5, 5)], point: 1n }),
    RangeError,
  );
});

test("G6: malformed input throws, no implicit conversion", () => {
  const ok = [iv(0, 5)];
  // Intervalo vazio/invertido.
  assert.throws(
    () => mergeIntegerIntervals({ intervals: [iv(5, 5)], adjacency: "merge-adjacent" }),
    RangeError,
  );
  assert.throws(
    () => mergeIntegerIntervals({ intervals: [iv(6, 5)], adjacency: "merge-adjacent" }),
    RangeError,
  );
  // Extremos number/string não convertem: BigInt obrigatório.
  for (const bad of [0, "0", null, undefined, true] as unknown[]) {
    assert.throws(
      () =>
        mergeIntegerIntervals({
          intervals: [{ start: bad as bigint, end: 5n }],
          adjacency: "merge-adjacent",
        }),
      TypeError,
    );
  }
  for (const bad of [null, undefined, {}, "x", 5] as unknown[]) {
    assert.throws(
      () =>
        mergeIntegerIntervals({
          intervals: bad as IntegerInterval[],
          adjacency: "merge-adjacent",
        }),
      TypeError,
    );
    assert.throws(
      () =>
        mergeIntegerIntervals({
          intervals: [bad as IntegerInterval],
          adjacency: "merge-adjacent",
        }),
      TypeError,
    );
  }
  assert.throws(
    () =>
      mergeIntegerIntervals({
        intervals: ok,
        adjacency: "padrao" as "merge-adjacent",
      }),
    TypeError,
  );
  assert.throws(
    () => mergeIntegerIntervals(null as unknown as { intervals: []; adjacency: "merge-adjacent" }),
    TypeError,
  );
  // Faixa vazia/invertida e ponto não-bigint.
  assert.throws(
    () => findIntegerIntervalGaps({ intervals: ok, boundStart: 5n, boundEnd: 5n }),
    RangeError,
  );
  assert.throws(
    () => findIntegerIntervalGaps({ intervals: ok, boundStart: 6n, boundEnd: 5n }),
    RangeError,
  );
  assert.throws(
    () =>
      findIntegerIntervalGaps({
        intervals: ok,
        boundStart: 0 as unknown as bigint,
        boundEnd: 5n,
      }),
    TypeError,
  );
  assert.throws(
    () => isIntegerCovered({ intervals: ok, point: 1 as unknown as bigint }),
    TypeError,
  );
});

test("G7: sanity ceilings at the boundary", () => {
  const many = Array.from({ length: MAX_INTEGER_INTERVALS }, (_, i) =>
    iv(i * 2, i * 2 + 1),
  );
  const merged = mergeIntegerIntervals({
    intervals: many,
    adjacency: "keep-adjacent",
  });
  assert.equal(merged.intervals.length, MAX_INTEGER_INTERVALS);
  assert.equal(merged.totalLength, BigInt(MAX_INTEGER_INTERVALS));
  assert.throws(
    () =>
      mergeIntegerIntervals({
        intervals: [...many, iv(99_999, 100_000)],
        adjacency: "keep-adjacent",
      }),
    RangeError,
  );
  // Extremos no teto de bits: ±2^255 tem 256 bits; comprimento 2^256.
  const edge = 1n << BigInt(MAX_INTEGER_INTERVAL_BITS - 1);
  assert.deepEqual(
    mergeIntegerIntervals({
      intervals: [{ start: -edge, end: edge }],
      adjacency: "merge-adjacent",
    }).totalLength,
    edge * 2n,
  );
  assert.throws(
    () =>
      mergeIntegerIntervals({
        intervals: [{ start: 0n, end: edge * 2n }],
        adjacency: "merge-adjacent",
      }),
    RangeError,
  );
});

test("G8: exhaustive subsets vs brute-force covered points", () => {
  const pool = [
    iv(0, 2), iv(1, 4), iv(4, 5), iv(3, 7),
    iv(6, 8), iv(0, 8), iv(2, 3), iv(5, 6),
  ];
  for (let mask = 0; mask < 1 << pool.length; mask++) {
    const intervals = pool.filter((_, i) => (mask & (1 << i)) !== 0);
    const coveredPoints = new Set<number>();
    for (let p = 0; p < 8; p++) {
      if (intervals.some((i) => i.start <= BigInt(p) && BigInt(p) < i.end)) {
        coveredPoints.add(p);
      }
    }
    for (const adjacency of ["merge-adjacent", "keep-adjacent"] as const) {
      const { intervals: merged, totalLength, inputCount } =
        mergeIntegerIntervals({ intervals, adjacency });
      assert.equal(inputCount, intervals.length);
      // Comprimento total = nº de pontos inteiros cobertos (semiaberto).
      assert.equal(totalLength, BigInt(coveredPoints.size));
      for (let i = 0; i < merged.length; i++) {
        assert.ok(merged[i]!.start < merged[i]!.end);
        if (i > 0) {
          // Disjuntos e ordenados; com merge-adjacent, nem encostam.
          if (adjacency === "merge-adjacent") {
            assert.ok(merged[i]!.start > merged[i - 1]!.end);
          } else {
            assert.ok(merged[i]!.start >= merged[i - 1]!.end);
          }
        }
        for (let p = Number(merged[i]!.start); p < Number(merged[i]!.end); p++) {
          assert.ok(coveredPoints.has(p));
        }
      }
    }
    const { gaps, coveredLength, gapLength, boundLength } =
      findIntegerIntervalGaps({ intervals, boundStart: 0n, boundEnd: 8n });
    assert.equal(boundLength, 8n);
    assert.equal(coveredLength + gapLength, boundLength);
    assert.equal(coveredLength, BigInt(coveredPoints.size));
    for (const gap of gaps) {
      for (let p = Number(gap.start); p < Number(gap.end); p++) {
        assert.ok(!coveredPoints.has(p));
      }
    }
    for (let p = 0; p < 8; p++) {
      assert.equal(
        isIntegerCovered({ intervals, point: BigInt(p) }),
        coveredPoints.has(p),
      );
    }
  }
});
