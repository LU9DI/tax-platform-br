// Spec 031 — mecânica pura de faixas progressivas (módulo puro).
//
// Só aritmética exata: fatia uma base em centavos (BigInt) pelas faixas
// fornecidas pelo chamador, aplica a alíquota em basis points de cada
// faixa sobre a sua fatia e arredonda no modo/etapa explícitos. Nenhuma
// faixa, limite ou alíquota legal está hardcoded: quais faixas valem,
// para qual tributo/regime/vigência, e onde o arredondamento oficial
// acontece é decisão do gate V-01..V-06 em
// specs/031-faixas-progressivas-mecanica/spec.md (fonte oficial +
// contador). Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Sem float: o imposto exato de cada fatia é taxableCents*rateBps/10000,
// mantido como numerador inteiro até o arredondamento pedido. Entrada
// malformada lança — nada é convertido nem "corrigido" (faixa fora de
// ordem não é ordenada, última faixa finita não é estendida).

export type BracketRounding = "truncate" | "ceil" | "half-up" | "half-even";
export type BracketRoundingStage = "per-bracket" | "total";

export interface ProgressiveBracket {
  /** Limite superior inclusivo da faixa em centavos; null = sem teto (só a última). */
  upToCents: bigint | null;
  /** Alíquota da faixa em basis points (10000 = 100%). */
  rateBps: bigint;
}

export interface ProgressiveBracketsInput {
  baseCents: bigint;
  brackets: ProgressiveBracket[];
  rounding: BracketRounding;
  roundingStage: BracketRoundingStage;
}

export interface ProgressiveBracketSlice {
  index: number;
  lowerCents: bigint;
  upToCents: bigint | null;
  taxableCents: bigint;
  rateBps: bigint;
  /** Imposto exato da fatia = exactNumerator / 10000 centavos. */
  exactNumerator: bigint;
  /** Imposto arredondado da fatia; null quando roundingStage="total". */
  taxCents: bigint | null;
}

export interface ProgressiveBracketsResult {
  baseCents: bigint;
  totalTaxCents: bigint;
  rounding: BracketRounding;
  roundingStage: BracketRoundingStage;
  slices: ProgressiveBracketSlice[];
}

export const MAX_BRACKETS = 1_000;
export const MAX_RATE_BPS = 1_000_000n; // 100x — teto de sanidade, não regra
const MAX_BITS = 256n;
const BPS_DENOMINATOR = 10_000n;

function bitLength(value: bigint): bigint {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0n : BigInt(abs.toString(2).length);
}

function requireCents(value: unknown, label: string): bigint {
  if (typeof value !== "bigint") throw new TypeError(`${label} must be a bigint`);
  if (value < 0n) throw new RangeError(`${label} must not be negative`);
  if (bitLength(value) > MAX_BITS) throw new RangeError(`${label} exceeds ${MAX_BITS} bits`);
  return value;
}

function roundQuotient(numerator: bigint, rounding: BracketRounding): bigint {
  // numerator >= 0 sempre (base, fatias e alíquotas não-negativas).
  const quotient = numerator / BPS_DENOMINATOR;
  const remainder = numerator % BPS_DENOMINATOR;
  if (remainder === 0n || rounding === "truncate") return quotient;
  if (rounding === "ceil") return quotient + 1n;
  const twice = remainder * 2n;
  if (rounding === "half-up") return twice >= BPS_DENOMINATOR ? quotient + 1n : quotient;
  // half-even
  if (twice !== BPS_DENOMINATOR) return twice > BPS_DENOMINATOR ? quotient + 1n : quotient;
  return quotient % 2n === 0n ? quotient : quotient + 1n;
}

export function applyProgressiveBrackets(
  input: ProgressiveBracketsInput,
): ProgressiveBracketsResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  const expected = ["baseCents", "brackets", "rounding", "roundingStage"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new TypeError(`input must have exactly { ${expected.join(", ")} }`);
  }
  const baseCents = requireCents(input.baseCents, "baseCents");
  if (!["truncate", "ceil", "half-up", "half-even"].includes(input.rounding)) {
    throw new TypeError("rounding must be truncate|ceil|half-up|half-even (no default)");
  }
  if (!["per-bracket", "total"].includes(input.roundingStage)) {
    throw new TypeError("roundingStage must be per-bracket|total (no default)");
  }
  if (!Array.isArray(input.brackets) || input.brackets.length === 0) {
    throw new TypeError("brackets must be a non-empty array");
  }
  if (input.brackets.length > MAX_BRACKETS) {
    throw new RangeError(`brackets exceeds MAX_BRACKETS=${MAX_BRACKETS}`);
  }

  let previousUpTo = 0n;
  const brackets = input.brackets.map((bracket, index) => {
    const label = `brackets[${index}]`;
    if (bracket === null || typeof bracket !== "object" || Array.isArray(bracket)) {
      throw new TypeError(`${label} must be an object { upToCents, rateBps }`);
    }
    const bKeys = Object.keys(bracket).sort();
    if (bKeys.length !== 2 || bKeys[0] !== "rateBps" || bKeys[1] !== "upToCents") {
      throw new TypeError(`${label} must have exactly { upToCents, rateBps }`);
    }
    const rateBps = requireCents(bracket.rateBps, `${label}.rateBps`);
    if (rateBps > MAX_RATE_BPS) throw new RangeError(`${label}.rateBps exceeds MAX_RATE_BPS`);
    const isLast = index === input.brackets.length - 1;
    if (bracket.upToCents === null) {
      if (!isLast) throw new RangeError(`${label}.upToCents null is only allowed on the last bracket`);
      return { upToCents: null, rateBps };
    }
    if (isLast) {
      throw new RangeError("last bracket must have upToCents=null so the whole base is covered");
    }
    const upToCents = requireCents(bracket.upToCents, `${label}.upToCents`);
    if (upToCents <= previousUpTo) {
      throw new RangeError(`${label}.upToCents must be strictly increasing`);
    }
    previousUpTo = upToCents;
    return { upToCents, rateBps };
  });

  let lowerCents = 0n;
  let totalExactNumerator = 0n;
  let totalTaxCents = 0n;
  const slices: ProgressiveBracketSlice[] = brackets.map((bracket, index) => {
    const upper = bracket.upToCents === null || baseCents < bracket.upToCents
      ? baseCents
      : bracket.upToCents;
    const taxableCents = upper > lowerCents ? upper - lowerCents : 0n;
    const exactNumerator = taxableCents * bracket.rateBps;
    if (bitLength(exactNumerator) > MAX_BITS + 32n) {
      throw new RangeError("exact numerator exceeds sanity cap");
    }
    totalExactNumerator += exactNumerator;
    const taxCents = input.roundingStage === "per-bracket"
      ? roundQuotient(exactNumerator, input.rounding)
      : null;
    if (taxCents !== null) totalTaxCents += taxCents;
    const slice: ProgressiveBracketSlice = {
      index,
      lowerCents,
      upToCents: bracket.upToCents,
      taxableCents,
      rateBps: bracket.rateBps,
      exactNumerator,
      taxCents,
    };
    if (bracket.upToCents !== null) lowerCents = bracket.upToCents;
    return slice;
  });

  if (input.roundingStage === "total") {
    totalTaxCents = roundQuotient(totalExactNumerator, input.rounding);
  }
  return {
    baseCents,
    totalTaxCents,
    rounding: input.rounding,
    roundingStage: input.roundingStage,
    slices,
  };
}
