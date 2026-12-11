import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCentsToDecimal,
  parseDecimalToCents,
  MAX_DECIMAL_CENTS_BITS,
  MAX_DECIMAL_CENTS_TEXT_LENGTH,
} from "../src/domain/decimalCents.js";

// Golden vectors SINTÉTICOS (spec 025): valores inventados só para
// travar a mecânica de conversão centavos <-> string decimal. Não são
// formato oficial de exibição nem regra legal — uso real depende do
// gate V-01..V-06.

test("G1: format canonical basics", () => {
  assert.equal(formatCentsToDecimal(0n), "0.00");
  assert.equal(formatCentsToDecimal(1n), "0.01");
  assert.equal(formatCentsToDecimal(10n), "0.10");
  assert.equal(formatCentsToDecimal(99n), "0.99");
  assert.equal(formatCentsToDecimal(100n), "1.00");
  assert.equal(formatCentsToDecimal(123_456n), "1234.56");
  assert.equal(formatCentsToDecimal(-5n), "-0.05");
  assert.equal(formatCentsToDecimal(-100n), "-1.00");
  assert.equal(formatCentsToDecimal(-123_456n), "-1234.56");
});

test("G2: parse accepted forms", () => {
  assert.equal(parseDecimalToCents("0"), 0n);
  assert.equal(parseDecimalToCents("0.00"), 0n);
  assert.equal(parseDecimalToCents("0.0"), 0n);
  assert.equal(parseDecimalToCents("7"), 700n);
  assert.equal(parseDecimalToCents("7.5"), 750n); // 1 casa = dezenas de centavos
  assert.equal(parseDecimalToCents("7.50"), 750n);
  assert.equal(parseDecimalToCents("7.05"), 705n);
  assert.equal(parseDecimalToCents("-0.05"), -5n);
  assert.equal(parseDecimalToCents("1234.56"), 123_456n);
});

test("G3: round-trip format -> parse is identity", () => {
  const values = [
    0n, 1n, 9n, 10n, 99n, 100n, 101n, 999n, 100_000n, 123_456_789n,
    -1n, -99n, -100n, -123_456_789n,
    9_007_199_254_740_993n, // 2^53 + 1: float perderia o centavo
    10n ** 30n + 1n,
    -(10n ** 30n + 1n),
  ];
  for (const v of values) {
    assert.equal(parseDecimalToCents(formatCentsToDecimal(v)), v);
  }
  // E a forma canônica é ponto fixo: parse -> format normaliza.
  assert.equal(formatCentsToDecimal(parseDecimalToCents("7.5")), "7.50");
  assert.equal(formatCentsToDecimal(parseDecimalToCents("7")), "7.00");
});

test("G4: exact beyond Number (no float anywhere)", () => {
  assert.equal(formatCentsToDecimal(9_007_199_254_740_993n), "90071992547409.93");
  assert.equal(parseDecimalToCents("90071992547409.93"), 9_007_199_254_740_993n);
  assert.equal(formatCentsToDecimal(10n ** 30n + 1n), `${10n ** 28n}.01`);
});

test("G5: malformed or ambiguous text throws", () => {
  const bad = [
    "", " ", " 1.00", "1.00 ", "+1.00", "1,00", "1.234,56", "1,234.56",
    "1.234", "1.005", // 3 casas: arredondaria em silêncio
    ".5", "1.", ".", "-", "-.5", "01.00", "00", "0x10", "1e3", "1E3",
    "R$1.00", "1_000.00", "1..00", "--1", "1-", "١.٠٠", "1.0\n",
    "-0", "-0.0", "-0.00", // zero negativo não é canônico
  ];
  for (const text of bad) {
    assert.throws(() => parseDecimalToCents(text), SyntaxError, JSON.stringify(text));
  }
});

test("G6: no implicit conversion of non-string / non-bigint", () => {
  for (const v of [123, 1.5, null, undefined, true, {}, []] as unknown[]) {
    assert.throws(() => parseDecimalToCents(v as string), TypeError);
  }
  for (const v of [123, "123", null, undefined, true, {}] as unknown[]) {
    assert.throws(() => formatCentsToDecimal(v as bigint), TypeError);
  }
});

test("G7: bit ceiling at the boundary", () => {
  const max = (1n << BigInt(MAX_DECIMAL_CENTS_BITS)) - 1n; // 256 bits
  assert.equal(parseDecimalToCents(formatCentsToDecimal(max)), max);
  assert.equal(parseDecimalToCents(formatCentsToDecimal(-max)), -max);
  const over = 1n << BigInt(MAX_DECIMAL_CENTS_BITS); // 257 bits
  assert.throws(() => formatCentsToDecimal(over), RangeError);
  assert.throws(() => formatCentsToDecimal(-over), RangeError);
  // String longa demais barra antes da conversão; longa mas dentro do
  // comprimento e acima dos bits também lança RangeError.
  assert.throws(
    () => parseDecimalToCents("9".repeat(MAX_DECIMAL_CENTS_TEXT_LENGTH + 1)),
    SyntaxError,
  );
  assert.throws(() => parseDecimalToCents("9".repeat(90)), RangeError);
});

test("G8: sweep round-trip and canonical shape", () => {
  const canonical = /^-?(0|[1-9][0-9]*)\.[0-9]{2}$/;
  for (let cents = -100_000n; cents <= 100_000n; cents += 37n) {
    const text = formatCentsToDecimal(cents);
    assert.match(text, canonical);
    assert.equal(parseDecimalToCents(text), cents);
  }
});
