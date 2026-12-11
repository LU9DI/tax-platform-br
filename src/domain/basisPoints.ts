// Spec 024 — mecânica pura de percentual em basis points (módulo puro).
//
// Mecânica aritmética apenas: base, taxa em bps e modo de
// arredondamento são TODOS parâmetros obrigatórios do chamador, sem
// padrão. Nenhuma alíquota, base de cálculo ou regra legal está
// hardcoded aqui: se algum tributo usa percentual, qual taxa vale e
// qual arredondamento a fonte manda é decisão do gate V-01..V-06 em
// specs/024-percentual-bps-mecanica/spec.md (fonte oficial + contador).
// Ver .agents/skills/tax-rule-verification/SKILL.md.
//
// Tudo em BigInt: valor exato = baseCents * rateBps / 10_000, fração
// exata sem float; o arredondamento para centavos inteiros segue só o
// modo fornecido.

/**
 * Arredondamento da fração exata para centavos, obrigatório:
 * - "truncate": piso (descarta a fração);
 * - "ceil": teto (sobe se houver qualquer fração);
 * - "half-up": sobe se fração >= 1/2;
 * - "half-even": sobe se fração > 1/2; em empate exato, vai ao par.
 */
export type BasisPointsRounding = "truncate" | "ceil" | "half-up" | "half-even";

export interface BasisPointsInput {
  /** Base em centavos inteiros (>= 0). */
  baseCents: bigint;
  /** Taxa em basis points inteiros (>= 0); 10_000 bps = 100%. */
  rateBps: bigint;
  /** Modo de arredondamento (obrigatório, sem padrão). */
  rounding: BasisPointsRounding;
}

export interface BasisPointsResult {
  /** Resultado final em centavos inteiros, após o arredondamento. */
  amountCents: bigint;
  /** Numerador exato: baseCents * rateBps. */
  numerator: bigint;
  /** Denominador exato: sempre 10_000. */
  denominator: bigint;
  /** Piso da fração exata (numerator / denominator). */
  floorCents: bigint;
  /** Resto exato: numerator mod denominator, em [0, 9_999]. */
  remainder: bigint;
  /** true se o arredondamento somou 1 centavo ao piso. */
  roundedUp: boolean;
}

/** Denominador de basis points: 10_000 bps = 100%. */
export const BASIS_POINTS_DENOMINATOR = 10_000n;

/**
 * Teto de sanidade: base e taxa com no máximo 256 bits cada; o
 * produto fica abaixo de 512 bits, exato e sem custo patológico.
 */
export const MAX_BASIS_POINTS_BITS = 256;

const ROUNDING_MODES: readonly BasisPointsRounding[] = [
  "truncate",
  "ceil",
  "half-up",
  "half-even",
];

function bitLength(value: bigint): number {
  return value === 0n ? 0 : value.toString(2).length;
}

function assertNonNegativeBigInt(name: string, value: unknown): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new TypeError(`invalid ${name}: expected bigint, no implicit conversion`);
  }
  if (value < 0n) {
    throw new RangeError(`invalid ${name}: must be >= 0`);
  }
  if (bitLength(value) > MAX_BASIS_POINTS_BITS) {
    throw new RangeError(
      `invalid ${name}: exceeds sanity cap of ${MAX_BASIS_POINTS_BITS} bits`,
    );
  }
}

export function applyBasisPoints(input: BasisPointsInput): BasisPointsResult {
  if (!input || typeof input !== "object") {
    throw new TypeError("invalid input: expected object");
  }
  assertNonNegativeBigInt("baseCents", input.baseCents);
  assertNonNegativeBigInt("rateBps", input.rateBps);
  if (!ROUNDING_MODES.includes(input.rounding)) {
    throw new TypeError(
      `invalid rounding: expected one of ${ROUNDING_MODES.join(", ")}`,
    );
  }

  const numerator = input.baseCents * input.rateBps;
  const denominator = BASIS_POINTS_DENOMINATOR;
  const floorCents = numerator / denominator;
  const remainder = numerator % denominator;
  const half = denominator / 2n;

  let roundedUp = false;
  switch (input.rounding) {
    case "truncate":
      roundedUp = false;
      break;
    case "ceil":
      roundedUp = remainder > 0n;
      break;
    case "half-up":
      roundedUp = remainder >= half;
      break;
    case "half-even":
      roundedUp =
        remainder > half || (remainder === half && floorCents % 2n === 1n);
      break;
  }

  return {
    amountCents: roundedUp ? floorCents + 1n : floorCents,
    numerator,
    denominator,
    floorCents,
    remainder,
    roundedUp,
  };
}
