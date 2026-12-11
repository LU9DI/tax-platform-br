// Spec 018 — mecânica de parcelamento (módulo puro).
//
// Mecânica de divisão apenas: total em centavos inteiros dividido em N
// parcelas iguais (diferença máxima de 1 centavo), com o resto distribuído
// deterministicamente. Número de parcelas, piso por parcela e posicionamento
// do resto são parâmetros explícitos do chamador. Nenhuma regra legal é
// hardcoded aqui — limites reais (máximo de parcelas, valor mínimo,
// elegibilidade, juros) só podem ser fornecidos após o gate de verificação
// V-01..V-06 registrado em specs/018-parcelamento-mecanica/spec.md (fonte
// oficial + revisão de contador). Ver também
// .agents/skills/tax-rule-verification/SKILL.md: separar mecânica de cálculo
// da seleção da regra.

export type RemainderPlacement = "first" | "last";

export interface InstallmentPlanInput {
  /** Total a parcelar, em centavos inteiros (>= 0). */
  totalCents: number;
  /** Número de parcelas (inteiro em [1, MAX_INSTALLMENTS]). */
  installmentCount: number;
  /**
   * Onde vão os centavos do resto: "first" (padrão) soma 1 centavo às
   * primeiras parcelas; "last", às últimas. A escolha oficial é do chamador
   * após o gate V-05 da spec.
   */
  remainderPlacement?: RemainderPlacement;
  /**
   * Piso por parcela em centavos inteiros (>= 0, padrão 0). Se qualquer
   * parcela ficar abaixo do piso, lança erro — sem ajuste silencioso.
   */
  minInstallmentCents?: number;
}

export interface Installment {
  /** Posição da parcela, a partir de 1. */
  sequence: number;
  amountCents: number;
}

export interface InstallmentPlan {
  totalCents: number;
  installmentCount: number;
  /** Valor base de cada parcela antes do resto, em centavos. */
  baseCents: number;
  /** Centavos distribuídos 1 a 1 (sempre < installmentCount). */
  remainderCents: number;
  remainderPlacement: RemainderPlacement;
  installments: Installment[];
}

// Teto de sanidade da mecânica (30 anos de parcelas mensais), não regra
// legal: evita alocação absurda por erro de parâmetro do chamador.
export const MAX_INSTALLMENTS = 360;

function requireInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`invalid ${name}: expected integer in [${min}, ${max}]`);
  }
}

export function planInstallments(input: InstallmentPlanInput): InstallmentPlan {
  if (input === null || typeof input !== "object") {
    throw new Error("invalid input: expected object");
  }
  const { totalCents, installmentCount } = input;
  const remainderPlacement = input.remainderPlacement ?? "first";
  const minInstallmentCents = input.minInstallmentCents ?? 0;

  requireInteger("totalCents", totalCents, 0, Number.MAX_SAFE_INTEGER);
  requireInteger("installmentCount", installmentCount, 1, MAX_INSTALLMENTS);
  requireInteger("minInstallmentCents", minInstallmentCents, 0, Number.MAX_SAFE_INTEGER);
  if (remainderPlacement !== "first" && remainderPlacement !== "last") {
    throw new Error('invalid remainderPlacement: expected "first" or "last"');
  }

  // BigInt para a divisão ser exata mesmo perto de MAX_SAFE_INTEGER.
  const total = BigInt(totalCents);
  const count = BigInt(installmentCount);
  const baseCents = Number(total / count);
  const remainderCents = Number(total % count);

  const installments: Installment[] = [];
  for (let sequence = 1; sequence <= installmentCount; sequence += 1) {
    const getsRemainderCent =
      remainderPlacement === "first"
        ? sequence <= remainderCents
        : sequence > installmentCount - remainderCents;
    const amountCents = baseCents + (getsRemainderCent ? 1 : 0);
    if (amountCents < minInstallmentCents) {
      throw new Error(
        `installment ${sequence} below minimum: ${amountCents} < ${minInstallmentCents} cents`,
      );
    }
    installments.push({ sequence, amountCents });
  }

  return {
    totalCents,
    installmentCount,
    baseCents,
    remainderCents,
    remainderPlacement,
    installments,
  };
}
