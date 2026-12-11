// Spec 026 — mecânica pura de dígito verificador módulo 11 genérico
// parametrizado (módulo puro).
//
// Mecânica aritmética apenas: dígitos, ciclo de pesos, direção e
// mapeamento de resto são TODOS parâmetros obrigatórios do chamador,
// sem padrão. Nenhuma regra de documento (CPF, CNPJ, boleto ou outro)
// está hardcoded aqui: se algum identificador usa módulo 11, quais
// pesos/direção/mapeamento a fonte oficial manda — e as regras além
// do dígito, como comprimento e dígitos repetidos — é decisão do
// gate V-01..V-06 em specs/026-modulo11-generico-mecanica/spec.md
// (fonte oficial + contador).
// Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Soma ponderada em BigInt, sem float em nenhum ponto. Entrada
// malformada lança — nada é "limpo" (separadores removidos),
// convertido ou interpretado por chute.

/** De qual ponta o ciclo de pesos começa (peso mínimo nessa ponta). */
export type Mod11WeightDirection = "right-to-left" | "left-to-right";

/**
 * Como o resto `r = soma mod 11` (0–10) vira dígito 0–9, obrigatório:
 * - "complement-zero-if-ten-plus": d = 11 - r; d >= 10 vira 0
 *   (restos 0 e 1 geram 0);
 * - "complement-one-if-out-of-range": d = 11 - r; d fora de 1–9
 *   vira 1 (restos 0 e 1 geram 1; o dígito nunca é 0);
 * - "remainder-zero-if-ten": d = r; resto 10 vira 0.
 */
export type Mod11RemainderMapping =
  | "complement-zero-if-ten-plus"
  | "complement-one-if-out-of-range"
  | "remainder-zero-if-ten";

export interface Mod11CheckDigitInput {
  /** Só dígitos ASCII [0-9]+; zeros à esquerda são significativos. */
  digits: string;
  /** Menor peso do ciclo (>= 1n); cai no dígito da ponta da direção. */
  minWeight: bigint;
  /** Maior peso do ciclo (>= minWeight); depois dele o ciclo reinicia. */
  maxWeight: bigint;
  /** Direção de aplicação dos pesos (obrigatória, sem padrão). */
  direction: Mod11WeightDirection;
  /** Mapeamento resto -> dígito (obrigatório, sem padrão). */
  mapping: Mod11RemainderMapping;
}

export interface Mod11CheckDigitResult {
  /** Soma ponderada exata: Σ dígito × peso. */
  weightedSum: bigint;
  /** weightedSum mod 11, em [0, 10]. */
  remainder: bigint;
  /** Dígito verificador calculado, 0–9. */
  checkDigit: number;
}

/** Teto de sanidade: no máximo 1000 dígitos por cálculo. */
export const MAX_MOD11_DIGITS_LENGTH = 1000;

/** Teto de sanidade: nenhum peso acima de 10_000. */
export const MAX_MOD11_WEIGHT = 10_000n;

const DIRECTIONS: readonly Mod11WeightDirection[] = [
  "right-to-left",
  "left-to-right",
];

const MAPPINGS: readonly Mod11RemainderMapping[] = [
  "complement-zero-if-ten-plus",
  "complement-one-if-out-of-range",
  "remainder-zero-if-ten",
];

const DIGITS_PATTERN = /^[0-9]+$/;

function assertValidInput(
  input: Mod11CheckDigitInput,
): asserts input is Mod11CheckDigitInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("invalid input: expected object");
  }
  if (typeof input.digits !== "string") {
    throw new TypeError("invalid digits: expected string, no implicit conversion");
  }
  if (
    input.digits.length === 0 ||
    input.digits.length > MAX_MOD11_DIGITS_LENGTH ||
    !DIGITS_PATTERN.test(input.digits)
  ) {
    throw new SyntaxError(
      "invalid digits: expected 1-1000 ASCII digits, no separators or sign",
    );
  }
  for (const name of ["minWeight", "maxWeight"] as const) {
    if (typeof input[name] !== "bigint") {
      throw new TypeError(
        `invalid ${name}: expected bigint, no implicit conversion`,
      );
    }
  }
  if (input.minWeight < 1n) {
    throw new RangeError("invalid minWeight: must be >= 1");
  }
  if (input.maxWeight < input.minWeight) {
    throw new RangeError("invalid maxWeight: must be >= minWeight");
  }
  if (input.maxWeight > MAX_MOD11_WEIGHT) {
    throw new RangeError(
      `invalid maxWeight: exceeds sanity cap of ${MAX_MOD11_WEIGHT}`,
    );
  }
  if (!DIRECTIONS.includes(input.direction)) {
    throw new TypeError(
      `invalid direction: expected one of ${DIRECTIONS.join(", ")}`,
    );
  }
  if (!MAPPINGS.includes(input.mapping)) {
    throw new TypeError(
      `invalid mapping: expected one of ${MAPPINGS.join(", ")}`,
    );
  }
}

export function computeMod11CheckDigit(
  input: Mod11CheckDigitInput,
): Mod11CheckDigitResult {
  assertValidInput(input);
  const { digits, minWeight, maxWeight, direction, mapping } = input;
  const cycleLength = maxWeight - minWeight + 1n;

  let weightedSum = 0n;
  for (let i = 0; i < digits.length; i++) {
    // Posição a partir da ponta onde o ciclo começa: 0 = peso mínimo.
    const position =
      direction === "right-to-left" ? digits.length - 1 - i : i;
    const weight = minWeight + (BigInt(position) % cycleLength);
    weightedSum += BigInt(digits.charCodeAt(i) - 48) * weight;
  }

  const remainder = weightedSum % 11n;
  let checkDigit: bigint;
  switch (mapping) {
    case "complement-zero-if-ten-plus": {
      const complement = 11n - remainder;
      checkDigit = complement >= 10n ? 0n : complement;
      break;
    }
    case "complement-one-if-out-of-range": {
      const complement = 11n - remainder;
      checkDigit = complement < 1n || complement > 9n ? 1n : complement;
      break;
    }
    case "remainder-zero-if-ten":
      checkDigit = remainder === 10n ? 0n : remainder;
      break;
  }

  return { weightedSum, remainder, checkDigit: Number(checkDigit) };
}

/** Retorna `digits` com o dígito calculado anexado (zeros preservados). */
export function appendMod11CheckDigit(input: Mod11CheckDigitInput): string {
  const { checkDigit } = computeMod11CheckDigit(input);
  return `${input.digits}${checkDigit}`;
}

/**
 * true sse `checkDigit` é o dígito calculado para a entrada.
 * Entrada malformada lança (como em computeMod11CheckDigit) em vez de
 * retornar false, para erro de formato não passar por "inválido".
 */
export function verifyMod11CheckDigit(
  input: Mod11CheckDigitInput & { checkDigit: number },
): boolean {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("invalid input: expected object");
  }
  if (typeof input.checkDigit !== "number" || !Number.isInteger(input.checkDigit)) {
    throw new TypeError("invalid checkDigit: expected integer number 0-9");
  }
  if (input.checkDigit < 0 || input.checkDigit > 9) {
    throw new RangeError("invalid checkDigit: must be between 0 and 9");
  }
  return computeMod11CheckDigit(input).checkDigit === input.checkDigit;
}
