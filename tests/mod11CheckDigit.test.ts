import test from "node:test";
import assert from "node:assert/strict";
import {
  appendMod11CheckDigit,
  computeMod11CheckDigit,
  verifyMod11CheckDigit,
  MAX_MOD11_DIGITS_LENGTH,
  MAX_MOD11_WEIGHT,
  type Mod11CheckDigitInput,
} from "../src/domain/mod11CheckDigit.js";

// Golden vectors SINTÉTICOS (spec 026): valores inventados só para
// travar a mecânica módulo 11 parametrizada. Não são regra de CPF,
// CNPJ, boleto ou documento algum — uso real depende do gate
// V-01..V-06.

const base: Mod11CheckDigitInput = {
  digits: "12345",
  minWeight: 2n,
  maxWeight: 9n,
  direction: "right-to-left",
  mapping: "complement-zero-if-ten-plus",
};

test("G1: right-to-left weighted sum, remainder and digit", () => {
  // 5*2 + 4*3 + 3*4 + 2*5 + 1*6 = 50; 50 mod 11 = 6; 11 - 6 = 5.
  assert.deepEqual(computeMod11CheckDigit(base), {
    weightedSum: 50n,
    remainder: 6n,
    checkDigit: 5,
  });
  assert.equal(
    computeMod11CheckDigit({ ...base, mapping: "remainder-zero-if-ten" })
      .checkDigit,
    6,
  );
  assert.equal(
    computeMod11CheckDigit({
      ...base,
      mapping: "complement-one-if-out-of-range",
    }).checkDigit,
    5,
  );
});

test("G2: left-to-right direction changes the weights", () => {
  // 1*2 + 2*3 + 3*4 + 4*5 + 5*6 = 70; 70 mod 11 = 4; 11 - 4 = 7.
  assert.deepEqual(
    computeMod11CheckDigit({ ...base, direction: "left-to-right" }),
    { weightedSum: 70n, remainder: 4n, checkDigit: 7 },
  );
});

test("G3: weight cycle wraps and constant weight works", () => {
  // Nove uns, pesos da direita: 2,3,4,5,6,7,8,9,2 -> soma 46;
  // 46 mod 11 = 2; 11 - 2 = 9.
  assert.deepEqual(
    computeMod11CheckDigit({ ...base, digits: "111111111" }),
    { weightedSum: 46n, remainder: 2n, checkDigit: 9 },
  );
  // minWeight == maxWeight: peso constante 3; (1+2+3)*3 = 18;
  // 18 mod 11 = 7; 11 - 7 = 4.
  assert.deepEqual(
    computeMod11CheckDigit({
      ...base,
      digits: "123",
      minWeight: 3n,
      maxWeight: 3n,
    }),
    { weightedSum: 18n, remainder: 7n, checkDigit: 4 },
  );
});

test("G4: three mappings at remainder boundaries 0, 1, 10", () => {
  // Um dígito com peso 2: soma = 2*d.
  // "0" -> soma 0, resto 0; "6" -> soma 12, resto 1;
  // "5" -> soma 10, resto 10; "1" -> soma 2, resto 2.
  const cases: Array<[string, bigint, number, number, number]> = [
    // digits, remainder, zero-if-ten-plus, one-if-out, remainder-zero
    ["0", 0n, 0, 1, 0],
    ["6", 1n, 0, 1, 1],
    ["5", 10n, 1, 1, 0],
    ["1", 2n, 9, 9, 2],
  ];
  for (const [digits, remainder, zeroPlus, oneOut, remainderZero] of cases) {
    const input = { ...base, digits };
    assert.equal(computeMod11CheckDigit(input).remainder, remainder);
    assert.equal(computeMod11CheckDigit(input).checkDigit, zeroPlus);
    assert.equal(
      computeMod11CheckDigit({
        ...input,
        mapping: "complement-one-if-out-of-range",
      }).checkDigit,
      oneOut,
    );
    assert.equal(
      computeMod11CheckDigit({ ...input, mapping: "remainder-zero-if-ten" })
        .checkDigit,
      remainderZero,
    );
  }
});

test("G5: append and verify, leading zeros preserved", () => {
  assert.equal(appendMod11CheckDigit(base), "123455");
  assert.equal(verifyMod11CheckDigit({ ...base, checkDigit: 5 }), true);
  assert.equal(verifyMod11CheckDigit({ ...base, checkDigit: 4 }), false);
  // Zeros à esquerda contribuem 0 à soma (mesma soma 50) e são
  // preservados no append.
  const padded = { ...base, digits: "0012345" };
  assert.equal(computeMod11CheckDigit(padded).weightedSum, 50n);
  assert.equal(appendMod11CheckDigit(padded), "00123455");
  // Formato malformado lança em vez de virar false silencioso.
  assert.throws(
    () => verifyMod11CheckDigit({ ...base, digits: "12.345", checkDigit: 5 }),
    SyntaxError,
  );
});

test("G6: malformed input throws, no implicit conversion", () => {
  for (const digits of [
    "", " ", " 123", "123 ", "12.345", "123-45", "123/45", "+123",
    "-123", "12a", "1e3", "١٢٣", "1_234",
  ]) {
    assert.throws(
      () => computeMod11CheckDigit({ ...base, digits }),
      SyntaxError,
      JSON.stringify(digits),
    );
  }
  for (const v of [12345, null, undefined, true, {}, []] as unknown[]) {
    assert.throws(
      () => computeMod11CheckDigit({ ...base, digits: v as string }),
      TypeError,
    );
  }
  // Pesos number não convertem: BigInt obrigatório.
  assert.throws(
    () => computeMod11CheckDigit({ ...base, minWeight: 2 as unknown as bigint }),
    TypeError,
  );
  assert.throws(
    () => computeMod11CheckDigit({ ...base, minWeight: 0n }),
    RangeError,
  );
  assert.throws(
    () => computeMod11CheckDigit({ ...base, minWeight: 9n, maxWeight: 2n }),
    RangeError,
  );
  assert.throws(
    () =>
      computeMod11CheckDigit({
        ...base,
        direction: "diagonal" as Mod11CheckDigitInput["direction"],
      }),
    TypeError,
  );
  assert.throws(
    () =>
      computeMod11CheckDigit({
        ...base,
        mapping: "padrao" as Mod11CheckDigitInput["mapping"],
      }),
    TypeError,
  );
  assert.throws(
    () => computeMod11CheckDigit(null as unknown as Mod11CheckDigitInput),
    TypeError,
  );
  // checkDigit fora de 0-9 / não inteiro.
  assert.throws(() => verifyMod11CheckDigit({ ...base, checkDigit: 10 }), RangeError);
  assert.throws(() => verifyMod11CheckDigit({ ...base, checkDigit: -1 }), RangeError);
  assert.throws(() => verifyMod11CheckDigit({ ...base, checkDigit: 1.5 }), TypeError);
  assert.throws(
    () => verifyMod11CheckDigit({ ...base, checkDigit: "5" as unknown as number }),
    TypeError,
  );
});

test("G7: sanity ceilings at the boundary", () => {
  const maxDigits = "1".repeat(MAX_MOD11_DIGITS_LENGTH);
  const result = computeMod11CheckDigit({ ...base, digits: maxDigits });
  assert.ok(result.checkDigit >= 0 && result.checkDigit <= 9);
  assert.equal(result.remainder, result.weightedSum % 11n);
  assert.throws(
    () =>
      computeMod11CheckDigit({
        ...base,
        digits: "1".repeat(MAX_MOD11_DIGITS_LENGTH + 1),
      }),
    SyntaxError,
  );
  // Peso no teto: "1" * 10000 = 10000; 10000 mod 11 = 1; dígito 0.
  assert.deepEqual(
    computeMod11CheckDigit({
      ...base,
      digits: "1",
      minWeight: MAX_MOD11_WEIGHT,
      maxWeight: MAX_MOD11_WEIGHT,
    }),
    { weightedSum: 10_000n, remainder: 1n, checkDigit: 0 },
  );
  assert.throws(
    () =>
      computeMod11CheckDigit({
        ...base,
        minWeight: 2n,
        maxWeight: MAX_MOD11_WEIGHT + 1n,
      }),
    RangeError,
  );
});

test("G8: sweep append/verify invariants across mappings", () => {
  const mappings = [
    "complement-zero-if-ten-plus",
    "complement-one-if-out-of-range",
    "remainder-zero-if-ten",
  ] as const;
  for (const mapping of mappings) {
    for (let n = 0; n < 1000; n++) {
      const input = { ...base, digits: String(n).padStart(4, "0"), mapping };
      const { weightedSum, remainder, checkDigit } =
        computeMod11CheckDigit(input);
      assert.equal(remainder, weightedSum % 11n);
      assert.ok(checkDigit >= 0 && checkDigit <= 9);
      assert.equal(appendMod11CheckDigit(input), `${input.digits}${checkDigit}`);
      assert.equal(verifyMod11CheckDigit({ ...input, checkDigit }), true);
      assert.equal(
        verifyMod11CheckDigit({ ...input, checkDigit: (checkDigit + 1) % 10 }),
        false,
      );
    }
  }
});
