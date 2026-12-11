import test from "node:test";
import assert from "node:assert/strict";
import {
  absoluteRational,
  addRationals,
  compareRationals,
  divideRationals,
  isIntegerRational,
  multiplyRationals,
  negateRational,
  normalizeRational,
  rationalFromInteger,
  rationalsEqual,
  reciprocalRational,
  subtractRationals,
  MAX_RATIONAL_BITS,
} from "../src/domain/rational.js";

// Golden vectors SINTÉTICOS (spec 030): valores inventados só para
// travar a mecânica de fração racional exata. Não são alíquota,
// fator, índice ou regra alguma — uso real depende do gate V-01..V-06.

const r = (numerator: bigint, denominator: bigint) => ({
  numerator,
  denominator,
});

test("G1: normalization — reduced, sign on numerator, canonical zero", () => {
  assert.deepEqual(normalizeRational(r(6n, 8n)), r(3n, 4n));
  assert.deepEqual(normalizeRational(r(6n, -8n)), r(-3n, 4n));
  assert.deepEqual(normalizeRational(r(-6n, -8n)), r(3n, 4n));
  assert.deepEqual(normalizeRational(r(0n, -99n)), r(0n, 1n));
  assert.deepEqual(normalizeRational(r(-7n, 1n)), r(-7n, 1n));
  assert.deepEqual(rationalFromInteger(-42n), r(-42n, 1n));
});

test("G2: malformed input throws, nothing is converted or fixed", () => {
  assert.throws(() => normalizeRational(r(1n, 0n)), RangeError);
  assert.throws(
    () => normalizeRational({ numerator: 1, denominator: 2n } as never),
    TypeError,
  );
  assert.throws(
    () => normalizeRational({ numerator: "1", denominator: 2n } as never),
    TypeError,
  );
  assert.throws(() => normalizeRational(null as never), TypeError);
  assert.throws(
    () => normalizeRational({ numerator: 1n, denominator: 2n, extra: 1n } as never),
    TypeError,
  );
  assert.throws(() => rationalFromInteger(1 as never), TypeError);
});

test("G3: exact add/subtract, including the float trap 1/3 + 1/6", () => {
  assert.deepEqual(addRationals(r(1n, 3n), r(1n, 6n)), r(1n, 2n));
  assert.deepEqual(addRationals(r(1n, 10n), r(2n, 10n)), r(3n, 10n));
  assert.deepEqual(subtractRationals(r(1n, 2n), r(3n, 4n)), r(-1n, 4n));
  assert.deepEqual(subtractRationals(r(5n, 5n), r(1n, 1n)), r(0n, 1n));
  // Entradas não normalizadas são aceitas e o resultado é canônico.
  assert.deepEqual(addRationals(r(2n, 4n), r(2n, 4n)), r(1n, 1n));
});

test("G4: exact multiply/divide/reciprocal; zero divisor throws", () => {
  assert.deepEqual(multiplyRationals(r(2n, 3n), r(9n, 4n)), r(3n, 2n));
  assert.deepEqual(multiplyRationals(r(-2n, 3n), r(3n, -2n)), r(1n, 1n));
  assert.deepEqual(divideRationals(r(3n, 4n), r(9n, 8n)), r(2n, 3n));
  assert.deepEqual(reciprocalRational(r(-4n, 6n)), r(-3n, 2n));
  assert.throws(() => divideRationals(r(1n, 2n), r(0n, 5n)), RangeError);
  assert.throws(() => reciprocalRational(r(0n, 5n)), RangeError);
});

test("G5: negate, absolute, integer test", () => {
  assert.deepEqual(negateRational(r(3n, -4n)), r(3n, 4n));
  assert.deepEqual(absoluteRational(r(-3n, 4n)), r(3n, 4n));
  assert.deepEqual(absoluteRational(r(0n, 7n)), r(0n, 1n));
  assert.equal(isIntegerRational(r(10n, 5n)), true);
  assert.equal(isIntegerRational(r(10n, 4n)), false);
  assert.equal(isIntegerRational(r(0n, 4n)), true);
});

test("G6: exact comparison and equality across representations", () => {
  assert.equal(compareRationals(r(1n, 3n), r(2n, 5n)), -1);
  assert.equal(compareRationals(r(2n, 4n), r(1n, 2n)), 0);
  assert.equal(compareRationals(r(-1n, 2n), r(-2n, 3n)), 1);
  assert.equal(rationalsEqual(r(6n, -9n), r(-2n, 3n)), true);
  assert.equal(rationalsEqual(r(1n, 3n), r(333n, 1000n)), false);
});

test("G7: precision beyond Number.MAX_SAFE_INTEGER is preserved", () => {
  const big = 9_007_199_254_740_993n; // 2^53 + 1, float viraria 2^53
  assert.deepEqual(
    addRationals(r(big, 1n), r(1n, 1n)),
    r(big + 1n, 1n),
  );
  assert.equal(compareRationals(r(big, 3n), r(big - 1n, 3n)), 1);
  assert.deepEqual(
    multiplyRationals(r(big, big - 1n), r(big - 1n, big)),
    r(1n, 1n),
  );
});

test("G8: bit cap is enforced on input and on results", () => {
  const atCap = (1n << (MAX_RATIONAL_BITS - 1n)) - 1n;
  assert.deepEqual(normalizeRational(r(atCap, 1n)), r(atCap, 1n));
  const overCap = 1n << MAX_RATIONAL_BITS;
  assert.throws(() => normalizeRational(r(overCap, 1n)), RangeError);
  assert.throws(() => rationalFromInteger(overCap), RangeError);
  // Produto de dois valores dentro do teto pode estourar o teto.
  const half = 1n << (MAX_RATIONAL_BITS / 2n);
  assert.throws(
    () => multiplyRationals(r(half, 1n), r(half, 1n)),
    RangeError,
  );
});

test("G9: sweep — identities hold for small signed fractions", () => {
  for (let n = -20n; n <= 20n; n++) {
    for (let d = 1n; d <= 12n; d++) {
      const x = r(n, d);
      const y = r(d - 5n, n === 0n ? 7n : n < 0n ? -n : n);
      assert.deepEqual(subtractRationals(addRationals(x, y), y), normalizeRational(x));
      if (n !== 0n) {
        assert.deepEqual(multiplyRationals(x, reciprocalRational(x)), r(1n, 1n));
        assert.deepEqual(divideRationals(x, x), r(1n, 1n));
      }
      assert.equal(compareRationals(x, y) + compareRationals(y, x), 0);
    }
  }
});
