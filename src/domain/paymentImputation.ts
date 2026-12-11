// Spec 020 — mecânica de imputação de pagamento parcial (módulo puro).
//
// Waterfall de alocação apenas: um pagamento em centavos inteiros é
// aplicado aos componentes de um débito (principal, multa, juros, outros)
// na ordem que o chamador passar. Não há ordem padrão de propósito — a
// ordem oficial de imputação é regra legal e só pode ser escolhida após o
// gate de verificação V-01..V-06 registrado em
// specs/020-imputacao-pagamento-parcial/spec.md (fonte oficial + revisão
// de contador). Nenhuma alíquota, ordem ou efeito legal é hardcoded aqui.
// Ver também .agents/skills/tax-rule-verification/SKILL.md: separar
// mecânica de cálculo da seleção da regra.

export type ImputationComponentKind = "principal" | "fine" | "interest" | "other";

export type ImputationStatus = "settled" | "partial" | "untouched";

export interface DebtComponents {
  /** Principal do débito, em centavos inteiros (>= 0). Ausente = 0. */
  principalCents?: number;
  /** Multa do débito, em centavos inteiros (>= 0). Ausente = 0. */
  fineCents?: number;
  /** Juros do débito, em centavos inteiros (>= 0). Ausente = 0. */
  interestCents?: number;
  /** Outros encargos do débito, em centavos inteiros (>= 0). Ausente = 0. */
  otherCents?: number;
}

export interface PaymentImputationInput {
  /** Pagamento a imputar, em centavos inteiros (>= 0). */
  paymentCents: number;
  /** Componentes do débito (chave ausente vale 0). */
  components: DebtComponents;
  /**
   * Ordem de imputação, obrigatória: permutação completa dos quatro
   * componentes, cada um exatamente uma vez. Sem padrão — quem chama
   * decide a ordem após o gate V-01 da spec.
   */
  order: ImputationComponentKind[];
}

export interface ComponentAllocation {
  /** Posição na ordem de imputação, a partir de 1. */
  sequence: number;
  kind: ImputationComponentKind;
  componentCents: number;
  allocatedCents: number;
  remainingCents: number;
  status: ImputationStatus;
}

export interface PaymentImputation {
  paymentCents: number;
  order: ImputationComponentKind[];
  totalDebtCents: number;
  allocatedCents: number;
  /** Excesso do pagamento sobre o débito (destino é da spec 019/gate). */
  remainingPaymentCents: number;
  remainingDebtCents: number;
  fullySettled: boolean;
  /** Alocações na ordem em que o pagamento foi imputado. */
  allocations: ComponentAllocation[];
}

const COMPONENT_KINDS: readonly ImputationComponentKind[] = [
  "principal",
  "fine",
  "interest",
  "other",
];

const COMPONENT_KEYS: Record<ImputationComponentKind, keyof DebtComponents> = {
  principal: "principalCents",
  fine: "fineCents",
  interest: "interestCents",
  other: "otherCents",
};

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function requireInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`invalid ${name}: expected integer in [${min}, ${max}]`);
  }
}

export function imputePayment(input: PaymentImputationInput): PaymentImputation {
  if (input === null || typeof input !== "object") {
    throw new Error("invalid input: expected object");
  }
  const { paymentCents, components, order } = input;

  requireInteger("paymentCents", paymentCents, 0, Number.MAX_SAFE_INTEGER);

  if (components === null || typeof components !== "object" || Array.isArray(components)) {
    throw new Error("invalid components: expected object");
  }
  const knownKeys = new Set<string>(Object.values(COMPONENT_KEYS));
  for (const key of Object.keys(components)) {
    if (!knownKeys.has(key)) {
      throw new Error(`invalid components.${key}: unknown component`);
    }
  }
  const amountByKind = new Map<ImputationComponentKind, number>();
  let totalDebt = 0n;
  for (const kind of COMPONENT_KINDS) {
    const key = COMPONENT_KEYS[kind];
    const value = components[key] ?? 0;
    requireInteger(`components.${key}`, value, 0, Number.MAX_SAFE_INTEGER);
    amountByKind.set(kind, value);
    // BigInt para a soma ser exata e o overflow ser detectado, não arredondado.
    totalDebt += BigInt(value);
  }
  if (totalDebt > MAX_SAFE) {
    throw new Error("invalid components: total exceeds Number.MAX_SAFE_INTEGER cents");
  }

  if (!Array.isArray(order)) {
    throw new Error("invalid order: expected array with each component exactly once");
  }
  const seenKinds = new Set<ImputationComponentKind>();
  for (const [index, kind] of order.entries()) {
    if (!COMPONENT_KINDS.includes(kind)) {
      throw new Error(
        `invalid order[${index}]: expected "principal", "fine", "interest" or "other"`,
      );
    }
    if (seenKinds.has(kind)) {
      throw new Error(`invalid order[${index}]: duplicate component "${kind}"`);
    }
    seenKinds.add(kind);
  }
  if (seenKinds.size !== COMPONENT_KINDS.length) {
    throw new Error("invalid order: expected each component exactly once");
  }

  let remainingPayment = BigInt(paymentCents);
  let allocatedTotal = 0n;
  const allocations: ComponentAllocation[] = order.map((kind, position) => {
    const componentCents = amountByKind.get(kind) ?? 0;
    const amount = BigInt(componentCents);
    const allocated = remainingPayment >= amount ? amount : remainingPayment;
    remainingPayment -= allocated;
    allocatedTotal += allocated;
    const remaining = amount - allocated;
    const status: ImputationStatus =
      remaining === 0n ? "settled" : allocated > 0n ? "partial" : "untouched";
    return {
      sequence: position + 1,
      kind,
      componentCents,
      allocatedCents: Number(allocated),
      remainingCents: Number(remaining),
      status,
    };
  });

  const remainingDebt = totalDebt - allocatedTotal;
  return {
    paymentCents,
    order: [...order],
    totalDebtCents: Number(totalDebt),
    allocatedCents: Number(allocatedTotal),
    remainingPaymentCents: Number(remainingPayment),
    remainingDebtCents: Number(remainingDebt),
    fullySettled: remainingDebt === 0n,
    allocations,
  };
}
