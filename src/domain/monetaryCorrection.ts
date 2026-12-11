// Spec 021 — mecânica de correção monetária por série de fatores (módulo puro).
//
// Mecânica de cálculo apenas: a série de fatores por período é FORNECIDA
// pelo chamador como frações exatas numerador/denominador. Nenhum índice,
// taxa ou série oficial é hardcoded ou buscado aqui — qual índice vale,
// de que fonte, com que termo inicial/final e como tratar deflação são
// decisões do gate de verificação V-01..V-07 registrado em
// specs/021-correcao-monetaria-mecanica/spec.md (fonte oficial + revisão
// de contador). Ver também .agents/skills/tax-rule-verification/SKILL.md:
// separar mecânica de cálculo da seleção da regra; arredondamento
// explícito. Sem ponto flutuante: centavos e fatores em BigInt.

/**
 * Modo de arredondamento para centavos inteiros, obrigatório e sem
 * padrão: quem chama decide após o gate V-04 da spec. Principal e
 * fatores são não-negativos, então "truncate" é em direção a zero
 * (equivale a floor neste domínio).
 */
export type MonetaryRoundingMode = "half-up" | "half-even" | "truncate" | "ceil";

/**
 * Etapa em que o arredondamento acontece, obrigatória e sem padrão:
 * - "final": compõe todos os fatores exatamente (fração reduzida) e
 *   arredonda uma única vez no fim;
 * - "per-period": arredonda o saldo em centavos ao fim de cada período
 *   antes de aplicar o fator seguinte.
 * Os dois resultados podem diferir em centavos; qual vale é do gate V-04.
 */
export type MonetaryRoundingStage = "final" | "per-period";

export interface MonetaryCorrectionPeriod {
  /**
   * Numerador do fator do período (inteiro >= 1). Fator =
   * numerator/denominator: > 1 corrige para cima, = 1 é neutro,
   * < 1 é deflação no período (se ela pode reduzir o valor é do gate
   * V-03; a mecânica apenas aplica o fator fornecido).
   */
  numerator: number;
  /** Denominador do fator do período (inteiro >= 1). */
  denominator: number;
}

export interface MonetaryCorrectionInput {
  /** Valor a corrigir, em centavos inteiros (>= 0). */
  principalCents: number;
  /**
   * Série de fatores por período, na ordem de aplicação, fornecida pelo
   * chamador. Série vazia é identidade. Sem série padrão.
   */
  periods: MonetaryCorrectionPeriod[];
  /** Modo de arredondamento (obrigatório, sem padrão). */
  rounding: MonetaryRoundingMode;
  /** Etapa do arredondamento (obrigatória, sem padrão). */
  roundingStage: MonetaryRoundingStage;
}

export interface MonetaryCorrectionStep {
  /** Posição do período na série, a partir de 1. */
  sequence: number;
  numerator: number;
  denominator: number;
  /**
   * Saldo em centavos após este período quando
   * roundingStage === "per-period". Em "final" não existe saldo
   * intermediário em centavos (a composição é fracionária exata),
   * então é null em todos os passos.
   */
  balanceAfterCents: number | null;
}

export interface MonetaryCorrection {
  principalCents: number;
  periodsApplied: number;
  rounding: MonetaryRoundingMode;
  roundingStage: MonetaryRoundingStage;
  /** Valor corrigido em centavos inteiros (>= 0). */
  correctedCents: number;
  /**
   * correctedCents - principalCents; negativo quando a série composta
   * é deflacionária o bastante para reduzir o valor.
   */
  correctionCents: number;
  /** Passos para auditoria, na ordem de aplicação. */
  steps: MonetaryCorrectionStep[];
}

/**
 * Teto de sanidade de períodos (100 anos de períodos mensais): protege
 * contra série malformada/descontrolada, não é regra legal — o número
 * real de períodos é do gate V-02.
 */
export const MAX_MONETARY_CORRECTION_PERIODS = 1200;

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

// Teto de sanidade do tamanho da fração exata composta em "final"
// (numerador/denominador reduzidos), para uma série adversarial não
// forçar BigInts gigantes. 16 Kibit acomoda com folga 1.200 fatores
// mensais típicos reduzidos; estourar lança erro em vez de travar.
const MAX_FRACTION_BITS = 16384;

const ROUNDING_MODES: readonly MonetaryRoundingMode[] = [
  "half-up",
  "half-even",
  "truncate",
  "ceil",
];

const ROUNDING_STAGES: readonly MonetaryRoundingStage[] = ["final", "per-period"];

function requireInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`invalid ${name}: expected integer in [${min}, ${max}]`);
  }
}

function bitLength(value: bigint): number {
  return value === 0n ? 0 : value.toString(2).length;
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

/**
 * Arredonda a fração não-negativa numerator/denominator para inteiro
 * conforme o modo explícito, sem ponto flutuante.
 */
function roundFraction(
  numerator: bigint,
  denominator: bigint,
  rounding: MonetaryRoundingMode,
): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder === 0n) return quotient;
  switch (rounding) {
    case "truncate":
      return quotient;
    case "ceil":
      return quotient + 1n;
    case "half-up":
      return remainder * 2n >= denominator ? quotient + 1n : quotient;
    case "half-even": {
      const doubled = remainder * 2n;
      if (doubled > denominator) return quotient + 1n;
      if (doubled < denominator) return quotient;
      return quotient % 2n === 0n ? quotient : quotient + 1n;
    }
  }
}

function requireWithinSafeCents(value: bigint, what: string): number {
  if (value > MAX_SAFE) {
    throw new Error(`invalid result: ${what} exceeds Number.MAX_SAFE_INTEGER cents`);
  }
  return Number(value);
}

export function applyMonetaryCorrection(
  input: MonetaryCorrectionInput,
): MonetaryCorrection {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("invalid input: expected object");
  }
  const knownInputKeys = new Set(["principalCents", "periods", "rounding", "roundingStage"]);
  for (const key of Object.keys(input)) {
    if (!knownInputKeys.has(key)) {
      throw new Error(`invalid input.${key}: unknown field`);
    }
  }
  // Normaliza -0 para 0 no breakdown (Object.is/deepEqual distinguem).
  const principalCents = input.principalCents === 0 ? 0 : input.principalCents;
  const { periods, rounding, roundingStage } = input;

  requireInteger("principalCents", principalCents, 0, Number.MAX_SAFE_INTEGER);

  if (!ROUNDING_MODES.includes(rounding)) {
    throw new Error(
      'invalid rounding: expected "half-up", "half-even", "truncate" or "ceil" (no default)',
    );
  }
  if (!ROUNDING_STAGES.includes(roundingStage)) {
    throw new Error('invalid roundingStage: expected "final" or "per-period" (no default)');
  }

  if (!Array.isArray(periods)) {
    throw new Error("invalid periods: expected array of { numerator, denominator } factors");
  }
  if (periods.length > MAX_MONETARY_CORRECTION_PERIODS) {
    throw new Error(
      `invalid periods: ${periods.length} periods exceeds sanity limit of ${MAX_MONETARY_CORRECTION_PERIODS}`,
    );
  }
  // Valida a série inteira antes de calcular: entrada malformada lança
  // mesmo com principal zero ou série que seria identidade.
  const factors = periods.map((period, index) => {
    if (period === null || typeof period !== "object" || Array.isArray(period)) {
      throw new Error(`invalid periods[${index}]: expected { numerator, denominator }`);
    }
    for (const key of Object.keys(period)) {
      if (key !== "numerator" && key !== "denominator") {
        throw new Error(`invalid periods[${index}].${key}: unknown field`);
      }
    }
    requireInteger(
      `periods[${index}].numerator`,
      period.numerator,
      1,
      Number.MAX_SAFE_INTEGER,
    );
    requireInteger(
      `periods[${index}].denominator`,
      period.denominator,
      1,
      Number.MAX_SAFE_INTEGER,
    );
    return { numerator: period.numerator, denominator: period.denominator };
  });

  let corrected: bigint;
  const steps: MonetaryCorrectionStep[] = [];

  if (roundingStage === "per-period") {
    let balance = BigInt(principalCents);
    for (const [index, factor] of factors.entries()) {
      balance = roundFraction(
        balance * BigInt(factor.numerator),
        BigInt(factor.denominator),
        rounding,
      );
      // Overflow intermediário lança: devolver saldo impreciso quebraria
      // a exatidão em centavos do breakdown.
      const balanceAfterCents = requireWithinSafeCents(
        balance,
        `balance after period ${index + 1}`,
      );
      steps.push({
        sequence: index + 1,
        numerator: factor.numerator,
        denominator: factor.denominator,
        balanceAfterCents,
      });
    }
    corrected = balance;
  } else {
    // Composição exata: fração reduzida a cada passo (cancelamento
    // cruzado via gcd), arredondamento único no fim. Um pico
    // intermediário que depois cancela não é overflow neste modo.
    let fractionNumerator = BigInt(principalCents);
    let fractionDenominator = 1n;
    for (const [index, factor] of factors.entries()) {
      const factorNumerator = BigInt(factor.numerator);
      const factorDenominator = BigInt(factor.denominator);
      const cancelA = gcd(fractionNumerator, factorDenominator);
      const cancelB = gcd(factorNumerator, fractionDenominator);
      fractionNumerator =
        (fractionNumerator / cancelA) * (factorNumerator / cancelB);
      fractionDenominator =
        (fractionDenominator / cancelB) * (factorDenominator / cancelA);
      if (
        bitLength(fractionNumerator) > MAX_FRACTION_BITS ||
        bitLength(fractionDenominator) > MAX_FRACTION_BITS
      ) {
        throw new Error(
          `invalid periods: exact composed fraction exceeds sanity limit at period ${index + 1}`,
        );
      }
      steps.push({
        sequence: index + 1,
        numerator: factor.numerator,
        denominator: factor.denominator,
        balanceAfterCents: null,
      });
    }
    corrected = roundFraction(fractionNumerator, fractionDenominator, rounding);
  }

  const correctedCents = requireWithinSafeCents(corrected, "corrected value");
  return {
    principalCents,
    periodsApplied: factors.length,
    rounding,
    roundingStage,
    correctedCents,
    // Diferença de dois inteiros seguros: magnitude <= MAX_SAFE, exata.
    correctionCents: Number(corrected - BigInt(principalCents)),
    steps,
  };
}
