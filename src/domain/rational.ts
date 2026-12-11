// Spec 030 — mecânica pura de fração racional exata (módulo puro).
//
// Só aritmética exata sobre numerador/denominador BigInt: normalização
// (denominador positivo, fração reduzida, zero canônico 0/1), soma,
// subtração, multiplicação, divisão, recíproco, negação, valor
// absoluto, comparação e teste de inteiro. Nenhuma regra legal está
// hardcoded aqui: qual fração representa alíquota, fator, proporção ou
// índice, e como o resultado vira centavos (arredondamento é das specs
// 021/024 e do chamador), é decisão do gate V-01..V-06 em
// specs/030-fracao-racional-mecanica/spec.md (fonte oficial +
// contador). Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Sem float em nenhum ponto: 1/3 + 1/6 é exatamente 1/2, e valores
// além de Number.MAX_SAFE_INTEGER não perdem precisão. Entrada
// malformada lança — nada é convertido de number/string nem
// "corrigido" (denominador zero não vira 1, sinal não é descartado).

/** Fração racional normalizada: denominator > 0, gcd(|num|, den) = 1. */
export interface Rational {
  numerator: bigint;
  denominator: bigint;
}

/** Teto de sanidade anti-DoS: bits de |numerator| e de denominator. */
export const MAX_RATIONAL_BITS = 16_384n;

function bitLength(value: bigint): bigint {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0n : BigInt(abs.toString(2).length);
}

function requireWithinCap(value: Rational): Rational {
  if (
    bitLength(value.numerator) > MAX_RATIONAL_BITS ||
    bitLength(value.denominator) > MAX_RATIONAL_BITS
  ) {
    throw new RangeError(
      `rational exceeds MAX_RATIONAL_BITS=${MAX_RATIONAL_BITS} bits`,
    );
  }
  return value;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const rest = x % y;
    x = y;
    y = rest;
  }
  return x;
}

function requireRationalShape(value: Rational, label: string): Rational {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object { numerator, denominator }`);
  }
  const keys = Object.keys(value);
  if (
    keys.length !== 2 ||
    !keys.includes("numerator") ||
    !keys.includes("denominator")
  ) {
    throw new TypeError(
      `${label} must have exactly { numerator, denominator }`,
    );
  }
  if (typeof value.numerator !== "bigint") {
    throw new TypeError(`${label}.numerator must be a bigint`);
  }
  if (typeof value.denominator !== "bigint") {
    throw new TypeError(`${label}.denominator must be a bigint`);
  }
  if (value.denominator === 0n) {
    throw new RangeError(`${label}.denominator must not be zero`);
  }
  return requireWithinCap(value);
}

/**
 * Normaliza para a forma canônica: denominador positivo, fração
 * reduzida pelo gcd, zero como 0/1. O sinal fica só no numerador.
 */
export function normalizeRational(value: Rational): Rational {
  const { numerator, denominator } = requireRationalShape(value, "rational");
  if (numerator === 0n) {
    return { numerator: 0n, denominator: 1n };
  }
  const divisor = gcd(numerator, denominator);
  const sign = denominator < 0n ? -1n : 1n;
  return requireWithinCap({
    numerator: (sign * numerator) / divisor,
    denominator: (sign * denominator) / divisor,
  });
}

/** Inteiro exato como fração n/1. Não-bigint lança TypeError. */
export function rationalFromInteger(value: bigint): Rational {
  if (typeof value !== "bigint") {
    throw new TypeError("value must be a bigint");
  }
  return requireWithinCap({ numerator: value, denominator: 1n });
}

export function addRationals(a: Rational, b: Rational): Rational {
  const x = normalizeRational(a);
  const y = normalizeRational(b);
  return normalizeRational({
    numerator: x.numerator * y.denominator + y.numerator * x.denominator,
    denominator: x.denominator * y.denominator,
  });
}

export function subtractRationals(a: Rational, b: Rational): Rational {
  const x = normalizeRational(a);
  const y = normalizeRational(b);
  return normalizeRational({
    numerator: x.numerator * y.denominator - y.numerator * x.denominator,
    denominator: x.denominator * y.denominator,
  });
}

export function multiplyRationals(a: Rational, b: Rational): Rational {
  const x = normalizeRational(a);
  const y = normalizeRational(b);
  return normalizeRational({
    numerator: x.numerator * y.numerator,
    denominator: x.denominator * y.denominator,
  });
}

/** Divisão exata; divisor zero lança RangeError, nunca Infinity/NaN. */
export function divideRationals(a: Rational, b: Rational): Rational {
  const x = normalizeRational(a);
  const y = normalizeRational(b);
  if (y.numerator === 0n) {
    throw new RangeError("cannot divide by a zero rational");
  }
  return normalizeRational({
    numerator: x.numerator * y.denominator,
    denominator: x.denominator * y.numerator,
  });
}

/** Recíproco exato; zero lança RangeError. */
export function reciprocalRational(value: Rational): Rational {
  const x = normalizeRational(value);
  if (x.numerator === 0n) {
    throw new RangeError("zero rational has no reciprocal");
  }
  return normalizeRational({
    numerator: x.denominator,
    denominator: x.numerator,
  });
}

export function negateRational(value: Rational): Rational {
  const x = normalizeRational(value);
  return { numerator: -x.numerator, denominator: x.denominator };
}

export function absoluteRational(value: Rational): Rational {
  const x = normalizeRational(value);
  return {
    numerator: x.numerator < 0n ? -x.numerator : x.numerator,
    denominator: x.denominator,
  };
}

/** Comparação exata por multiplicação cruzada: -1 | 0 | 1. */
export function compareRationals(a: Rational, b: Rational): -1 | 0 | 1 {
  const x = normalizeRational(a);
  const y = normalizeRational(b);
  const left = x.numerator * y.denominator;
  const right = y.numerator * x.denominator;
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function rationalsEqual(a: Rational, b: Rational): boolean {
  return compareRationals(a, b) === 0;
}

/** true se, normalizada, a fração é inteiro (denominador 1). */
export function isIntegerRational(value: Rational): boolean {
  return normalizeRational(value).denominator === 1n;
}
