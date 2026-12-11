// Spec 032 — mecânica pura de média ponderada exata (módulo puro).
//
// Só aritmética exata: média ponderada de valores em centavos (BigInt,
// sinal permitido) com pesos inteiros fornecidos pelo chamador, sem
// float e sem padrão de arredondamento. Nenhum peso, valor ou regra
// legal está hardcoded: o que entra na média, com que peso, em que
// janela e com que arredondamento oficial é decisão do gate V-01..V-06
// em specs/032-media-ponderada-exata/spec.md (fonte oficial + contador).
// Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// O resultado exato é exposto como fração reduzida
// exactNumerator/exactDenominator (denominador > 0) além do valor
// arredondado, para auditoria sem re-derivar. Entrada malformada lança
// — nada é convertido, descartado ou "corrigido" (peso zero é aceito e
// listado, mas peso total zero lança: média indefinida não vira 0).

export type WeightedAverageRounding =
  | "truncate"
  | "ceil"
  | "floor"
  | "half-up"
  | "half-even";

export interface WeightedAverageEntry {
  /** Valor em centavos; sinal permitido. */
  valueCents: bigint;
  /** Peso inteiro >= 0 (unidade do chamador: dias, quantidade, etc.). */
  weight: bigint;
}

export interface WeightedAverageInput {
  entries: WeightedAverageEntry[];
  rounding: WeightedAverageRounding;
}

export interface WeightedAverageContribution {
  index: number;
  valueCents: bigint;
  weight: bigint;
  /** valueCents * weight, exato. */
  contributionNumerator: bigint;
}

export interface WeightedAverageResult {
  /** Média arredondada no modo explícito, em centavos. */
  averageCents: bigint;
  /** Média exata = exactNumerator / exactDenominator, fração reduzida. */
  exactNumerator: bigint;
  exactDenominator: bigint;
  totalWeight: bigint;
  rounding: WeightedAverageRounding;
  contributions: WeightedAverageContribution[];
}

export const MAX_ENTRIES = 1_000;
const MAX_VALUE_BITS = 256n;
const MAX_WEIGHT_BITS = 128n;
const MAX_NUMERATOR_BITS = 512n;

function bitLength(value: bigint): bigint {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0n : BigInt(abs.toString(2).length);
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x;
}

function roundQuotient(
  numerator: bigint,
  denominator: bigint,
  rounding: WeightedAverageRounding,
): bigint {
  // denominator > 0 sempre. Semântica com sinal, explícita:
  // truncate = em direção a zero; ceil = +infinito; floor = -infinito;
  // half-up = mais próximo, empate para longe de zero;
  // half-even = mais próximo, empate para o par.
  const quotient = numerator / denominator; // BigInt trunca em direção a zero
  const remainder = numerator % denominator; // sinal do numerador
  if (remainder === 0n || rounding === "truncate") return quotient;
  const step = numerator > 0n ? 1n : -1n;
  if (rounding === "ceil") return numerator > 0n ? quotient + 1n : quotient;
  if (rounding === "floor") return numerator > 0n ? quotient : quotient - 1n;
  const twiceAbsRemainder = (remainder < 0n ? -remainder : remainder) * 2n;
  if (twiceAbsRemainder !== denominator) {
    return twiceAbsRemainder > denominator ? quotient + step : quotient;
  }
  // Empate exato em meio centavo.
  if (rounding === "half-up") return quotient + step;
  return quotient % 2n === 0n ? quotient : quotient + step;
}

export function weightedAverageCents(
  input: WeightedAverageInput,
): WeightedAverageResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  if (keys.length !== 2 || keys[0] !== "entries" || keys[1] !== "rounding") {
    throw new TypeError("input must have exactly { entries, rounding }");
  }
  if (
    !["truncate", "ceil", "floor", "half-up", "half-even"].includes(
      input.rounding,
    )
  ) {
    throw new TypeError(
      "rounding must be truncate|ceil|floor|half-up|half-even (no default)",
    );
  }
  if (!Array.isArray(input.entries) || input.entries.length === 0) {
    throw new TypeError("entries must be a non-empty array");
  }
  if (input.entries.length > MAX_ENTRIES) {
    throw new RangeError(`entries exceeds MAX_ENTRIES=${MAX_ENTRIES}`);
  }

  let totalWeight = 0n;
  let totalNumerator = 0n;
  const contributions: WeightedAverageContribution[] = input.entries.map(
    (entry, index) => {
      const label = `entries[${index}]`;
      if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
        throw new TypeError(`${label} must be an object { valueCents, weight }`);
      }
      const eKeys = Object.keys(entry).sort();
      if (eKeys.length !== 2 || eKeys[0] !== "valueCents" || eKeys[1] !== "weight") {
        throw new TypeError(`${label} must have exactly { valueCents, weight }`);
      }
      if (typeof entry.valueCents !== "bigint") {
        throw new TypeError(`${label}.valueCents must be a bigint`);
      }
      if (bitLength(entry.valueCents) > MAX_VALUE_BITS) {
        throw new RangeError(`${label}.valueCents exceeds ${MAX_VALUE_BITS} bits`);
      }
      if (typeof entry.weight !== "bigint") {
        throw new TypeError(`${label}.weight must be a bigint`);
      }
      if (entry.weight < 0n) {
        throw new RangeError(`${label}.weight must not be negative`);
      }
      if (bitLength(entry.weight) > MAX_WEIGHT_BITS) {
        throw new RangeError(`${label}.weight exceeds ${MAX_WEIGHT_BITS} bits`);
      }
      const contributionNumerator = entry.valueCents * entry.weight;
      totalWeight += entry.weight;
      totalNumerator += contributionNumerator;
      if (bitLength(totalNumerator) > MAX_NUMERATOR_BITS) {
        throw new RangeError("exact numerator exceeds sanity cap");
      }
      return {
        index,
        valueCents: entry.valueCents,
        weight: entry.weight,
        contributionNumerator,
      };
    },
  );

  if (totalWeight === 0n) {
    throw new RangeError("total weight is zero: weighted average is undefined");
  }

  const divisor = gcd(totalNumerator, totalWeight);
  const exactNumerator = totalNumerator / divisor;
  const exactDenominator = totalWeight / divisor;
  return {
    averageCents: roundQuotient(totalNumerator, totalWeight, input.rounding),
    exactNumerator,
    exactDenominator,
    totalWeight,
    rounding: input.rounding,
    contributions,
  };
}
