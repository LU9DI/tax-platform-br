// Spec 023 — mecânica pura de rateio proporcional por maior resto
// (largest remainder), módulo puro.
//
// Mecânica aritmética apenas: total em centavos, pesos e critério de
// desempate são TODOS parâmetros obrigatórios fornecidos pelo
// chamador, sem padrão. Nenhuma regra legal está hardcoded aqui
// (nenhuma alíquota, base de cálculo, ente, tributo ou critério
// oficial de rateio embutido ou buscado): se algum rateio real deve
// usar este método, com quais pesos e qual desempate, é decisão do
// gate de verificação V-01..V-07 registrado em
// specs/023-rateio-maior-resto-mecanica/spec.md (fonte oficial +
// revisão de contador). Ver também
// .agents/skills/tax-rule-verification/SKILL.md: separar mecânica de
// cálculo da seleção da regra.
//
// Tudo em BigInt: total e pesos são inteiros exatos (centavos e
// pesos inteiros adimensionais), sem float em nenhum passo — a quota
// exata de cada parcela é a fração totalCents * weight / totalWeight,
// e o resto fracionário é comparado como numerador sobre o
// denominador comum totalWeight, sem arredondamento intermediário.

/**
 * Desempate entre restos fracionários iguais, obrigatório e sem
 * padrão:
 * - "input-order": a parcela que aparece antes na entrada recebe o
 *   centavo extra primeiro (menor índice vence);
 * - "reverse-input-order": a parcela que aparece depois vence
 *   (maior índice vence).
 * O desempate só decide entre restos exatamente iguais; resto maior
 * sempre vence resto menor, nos dois modos.
 */
export type ApportionmentTieBreak = "input-order" | "reverse-input-order";

export interface LargestRemainderApportionmentInput {
  /** Total a ratear, em centavos inteiros (>= 0). */
  totalCents: bigint;
  /**
   * Pesos inteiros adimensionais, um por parcela, na ordem de
   * entrada (a ordem importa para o desempate). Cada peso >= 0 e a
   * soma deve ser > 0; peso zero recebe exatamente 0.
   */
  weights: readonly bigint[];
  /** Critério de desempate de restos iguais (obrigatório). */
  tieBreak: ApportionmentTieBreak;
}

export interface ApportionmentShareBreakdown {
  /** Posição da parcela na entrada (0-based). */
  index: number;
  /** Peso fornecido para esta parcela. */
  weight: bigint;
  /** Numerador da quota exata: totalCents * weight. */
  quotaNumerator: bigint;
  /** Denominador da quota exata: soma de todos os pesos. */
  quotaDenominator: bigint;
  /** Piso da quota exata, em centavos. */
  floorCents: bigint;
  /**
   * Numerador do resto fracionário: quotaNumerator mod
   * quotaDenominator. A fração do resto é
   * remainderNumerator / remainderDenominator; como o denominador é
   * comum a todas as parcelas, comparar numeradores compara os
   * restos exatamente, sem float.
   */
  remainderNumerator: bigint;
  /** Denominador do resto fracionário (igual a quotaDenominator). */
  remainderDenominator: bigint;
  /**
   * Posição (1-based) na ordem de distribuição dos centavos extras:
   * resto decrescente, desempate conforme `tieBreak`.
   */
  remainderRank: number;
  /** True se esta parcela recebeu 1 centavo extra pelo maior resto. */
  receivedExtraCent: boolean;
  /** Valor final da parcela, em centavos: floorCents + (extra ? 1 : 0). */
  amountCents: bigint;
}

export interface LargestRemainderApportionmentResult {
  /** Eco do total fornecido, em centavos. */
  totalCents: bigint;
  /** Eco dos pesos fornecidos, na ordem de entrada (cópia). */
  weights: bigint[];
  /** Soma de todos os pesos (denominador comum das quotas). */
  totalWeight: bigint;
  /** Eco do critério de desempate fornecido. */
  tieBreak: ApportionmentTieBreak;
  /**
   * Centavos distribuídos pelo maior resto:
   * totalCents - soma dos pisos. Sempre 0 <= valor < nº de parcelas
   * (e < nº de parcelas com resto positivo, logo peso zero nunca
   * recebe centavo extra).
   */
  distributedExtraCents: bigint;
  /** Breakdown por parcela, na ordem de entrada. */
  shares: ApportionmentShareBreakdown[];
}

/**
 * Teto de sanidade (não é regra legal): no máximo 10.000 parcelas
 * por rateio, para o breakdown auditável não virar vetor ilimitado.
 */
export const MAX_APPORTIONMENT_SHARES = 10_000;

/**
 * Teto de sanidade (não é regra legal): total e cada peso têm no
 * máximo 256 bits. O produto totalCents * weight fica então abaixo
 * de 512 bits, exato em BigInt e longe de qualquer custo patológico.
 */
export const MAX_APPORTIONMENT_BITS = 256;

const INPUT_FIELDS = new Set(["totalCents", "weights", "tieBreak"]);

function bitLength(value: bigint): number {
  // value >= 0 nos pontos de chamada (negativos já lançaram).
  return value === 0n ? 0 : value.toString(2).length;
}

function requireNonNegativeBigInt(
  value: unknown,
  name: string,
): bigint {
  if (typeof value !== "bigint") {
    throw new Error(
      `invalid ${name}: expected bigint (no implicit conversion), got ${typeof value}`,
    );
  }
  if (value < 0n) {
    throw new Error(`invalid ${name}: must be >= 0, got ${value}`);
  }
  if (bitLength(value) > MAX_APPORTIONMENT_BITS) {
    throw new Error(
      `invalid ${name}: exceeds sanity cap of ${MAX_APPORTIONMENT_BITS} bits`,
    );
  }
  return value;
}

/**
 * Rateia `totalCents` proporcionalmente a `weights` pelo método do
 * maior resto: cada parcela recebe o piso da sua quota exata e os
 * centavos restantes (total - soma dos pisos) vão, um por parcela,
 * para os maiores restos fracionários, com desempate determinístico
 * conforme `tieBreak`. A soma das parcelas é exatamente
 * `totalCents`. Entrada inválida lança erro explícito, nunca
 * normaliza; a entrada não é mutada.
 */
export function apportionLargestRemainder(
  input: LargestRemainderApportionmentInput,
): LargestRemainderApportionmentResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error("invalid input: expected object");
  }
  for (const key of Object.keys(input)) {
    if (!INPUT_FIELDS.has(key)) {
      throw new Error(`invalid input.${key}: unknown field`);
    }
  }

  const totalCents = requireNonNegativeBigInt(input.totalCents, "totalCents");

  if (
    input.tieBreak !== "input-order" &&
    input.tieBreak !== "reverse-input-order"
  ) {
    throw new Error(
      'invalid tieBreak: expected "input-order" or "reverse-input-order" (no default)',
    );
  }
  const tieBreak = input.tieBreak;

  if (!Array.isArray(input.weights)) {
    throw new Error("invalid weights: expected array of bigint");
  }
  if (input.weights.length === 0) {
    throw new Error("invalid weights: expected at least one share");
  }
  if (input.weights.length > MAX_APPORTIONMENT_SHARES) {
    throw new Error(
      `invalid weights: exceeds sanity cap of ${MAX_APPORTIONMENT_SHARES} shares`,
    );
  }
  const weights: bigint[] = [];
  let totalWeight = 0n;
  for (let index = 0; index < input.weights.length; index += 1) {
    const weight = requireNonNegativeBigInt(
      input.weights[index],
      `weights[${index}]`,
    );
    weights.push(weight);
    totalWeight += weight;
  }
  if (totalWeight === 0n) {
    // Quota seria 0/0: indefinida mesmo com total zero — lança em
    // vez de inventar parcelas zeradas sem quota auditável.
    throw new Error(
      "invalid weights: sum of weights must be > 0 (quota undefined for all-zero weights)",
    );
  }

  const quotas = weights.map((weight) => {
    const quotaNumerator = totalCents * weight;
    return {
      weight,
      quotaNumerator,
      floorCents: quotaNumerator / totalWeight,
      remainderNumerator: quotaNumerator % totalWeight,
    };
  });

  const floorSum = quotas.reduce((sum, quota) => sum + quota.floorCents, 0n);
  const distributedExtraCents = totalCents - floorSum;
  // Invariante do método: 0 <= extras < nº de parcelas, pois cada
  // resto é < totalWeight e a soma dos restos é extras * totalWeight.
  // Logo a conversão para Number é exata.
  const extraCount = Number(distributedExtraCents);

  const distributionOrder = quotas
    .map((quota, index) => ({ index, remainderNumerator: quota.remainderNumerator }))
    .sort((a, b) => {
      if (a.remainderNumerator !== b.remainderNumerator) {
        return a.remainderNumerator > b.remainderNumerator ? -1 : 1;
      }
      return tieBreak === "input-order"
        ? a.index - b.index
        : b.index - a.index;
    });

  const remainderRankByIndex = new Array<number>(quotas.length);
  const receivedExtraByIndex = new Array<boolean>(quotas.length).fill(false);
  distributionOrder.forEach((entry, position) => {
    remainderRankByIndex[entry.index] = position + 1;
    if (position < extraCount) {
      receivedExtraByIndex[entry.index] = true;
    }
  });

  const shares: ApportionmentShareBreakdown[] = quotas.map((quota, index) => {
    const receivedExtraCent = receivedExtraByIndex[index] as boolean;
    return {
      index,
      weight: quota.weight,
      quotaNumerator: quota.quotaNumerator,
      quotaDenominator: totalWeight,
      floorCents: quota.floorCents,
      remainderNumerator: quota.remainderNumerator,
      remainderDenominator: totalWeight,
      remainderRank: remainderRankByIndex[index] as number,
      receivedExtraCent,
      amountCents: quota.floorCents + (receivedExtraCent ? 1n : 0n),
    };
  });

  const amountSum = shares.reduce((sum, share) => sum + share.amountCents, 0n);
  if (amountSum !== totalCents) {
    // Inalcançável pela invariante acima; guarda contra regressão.
    throw new Error("invalid result: shares do not sum to totalCents");
  }

  return {
    totalCents,
    weights,
    totalWeight,
    tieBreak,
    distributedExtraCents,
    shares,
  };
}
