// Spec 019 — mecânica de compensação/restituição (módulo puro).
//
// Mecânica de alocação apenas: um crédito em centavos inteiros é aplicado
// contra uma lista de débitos, em ordem configurável pelo chamador, com
// divisão exata e saldo remanescente explícito. Nenhuma regra legal é
// hardcoded aqui — elegibilidade do crédito, prescrição/decadência, ordem
// oficial de imputação, atualização monetária e restituibilidade do saldo
// só podem ser decididos após o gate de verificação V-01..V-06 registrado
// em specs/019-compensacao-restituicao-mecanica/spec.md (fonte oficial +
// revisão de contador). Ver também
// .agents/skills/tax-rule-verification/SKILL.md: separar mecânica de
// cálculo da seleção da regra.

export type OffsetOrder = "as-given" | "smallest-first" | "largest-first";

export type AllocationStatus = "settled" | "partial" | "untouched";

export interface OffsetDebt {
  /** Identificador do débito, único na lista (ex.: id interno do chamador). */
  id: string;
  /** Valor do débito, em centavos inteiros (>= 0). */
  amountCents: number;
}

export interface CreditOffsetInput {
  /** Crédito disponível para compensar, em centavos inteiros (>= 0). */
  creditCents: number;
  /** Débitos candidatos à compensação (pode ser lista vazia). */
  debts: OffsetDebt[];
  /**
   * Ordem de alocação: "as-given" (padrão, ordem da lista),
   * "smallest-first" ou "largest-first" (empates pela posição original).
   * A ordem oficial de imputação é do chamador após o gate V-03 da spec;
   * para ordem arbitrária, ordene a lista e use "as-given".
   */
  order?: OffsetOrder;
  /**
   * Se false, débito que o saldo não cobre integralmente é pulado (recebe
   * 0) e a alocação continua nos próximos. Padrão true: o último débito
   * alcançado pode ficar parcial.
   */
  allowPartial?: boolean;
}

export interface DebtAllocation {
  /** Posição na ordem de alocação, a partir de 1. */
  sequence: number;
  id: string;
  debtCents: number;
  allocatedCents: number;
  remainingDebtCents: number;
  status: AllocationStatus;
}

export interface CreditOffset {
  creditCents: number;
  order: OffsetOrder;
  allowPartial: boolean;
  totalDebtCents: number;
  allocatedCents: number;
  /** Saldo remanescente do crédito após a alocação. */
  remainingCreditCents: number;
  remainingDebtCents: number;
  /** Alocações na ordem em que o crédito foi aplicado. */
  allocations: DebtAllocation[];
}

// Teto de sanidade da mecânica, não regra legal: evita alocação absurda
// por erro de parâmetro do chamador.
export const MAX_DEBTS = 1000;

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function requireInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`invalid ${name}: expected integer in [${min}, ${max}]`);
  }
}

export function allocateCredit(input: CreditOffsetInput): CreditOffset {
  if (input === null || typeof input !== "object") {
    throw new Error("invalid input: expected object");
  }
  const { creditCents, debts } = input;
  const order = input.order ?? "as-given";
  const allowPartial = input.allowPartial ?? true;

  requireInteger("creditCents", creditCents, 0, Number.MAX_SAFE_INTEGER);
  if (!Array.isArray(debts)) {
    throw new Error("invalid debts: expected array");
  }
  if (debts.length > MAX_DEBTS) {
    throw new Error(`invalid debts: expected at most ${MAX_DEBTS} debts`);
  }
  if (order !== "as-given" && order !== "smallest-first" && order !== "largest-first") {
    throw new Error(
      'invalid order: expected "as-given", "smallest-first" or "largest-first"',
    );
  }
  if (typeof allowPartial !== "boolean") {
    throw new Error("invalid allowPartial: expected boolean");
  }

  const seenIds = new Set<string>();
  let totalDebt = 0n;
  const indexed = debts.map((debt, index) => {
    if (debt === null || typeof debt !== "object") {
      throw new Error(`invalid debts[${index}]: expected object`);
    }
    const { id, amountCents } = debt;
    if (typeof id !== "string" || id.trim().length === 0) {
      throw new Error(`invalid debts[${index}].id: expected non-empty string`);
    }
    if (seenIds.has(id)) {
      throw new Error(`invalid debts[${index}].id: duplicate id "${id}"`);
    }
    seenIds.add(id);
    requireInteger(
      `debts[${index}].amountCents`,
      amountCents,
      0,
      Number.MAX_SAFE_INTEGER,
    );
    // BigInt para a soma ser exata e o overflow ser detectado, não arredondado.
    totalDebt += BigInt(amountCents);
    return { id, amountCents, index };
  });
  if (totalDebt > MAX_SAFE) {
    throw new Error("invalid debts: total exceeds Number.MAX_SAFE_INTEGER cents");
  }

  const sorted = [...indexed].sort((a, b) => {
    if (order !== "as-given" && a.amountCents !== b.amountCents) {
      // Comparação em BigInt: diferença em float perderia o sinal perto de
      // MAX_SAFE_INTEGER.
      const diff = BigInt(a.amountCents) - BigInt(b.amountCents);
      const ascending = diff < 0n ? -1 : 1;
      return order === "smallest-first" ? ascending : -ascending;
    }
    return a.index - b.index;
  });

  let remainingCredit = BigInt(creditCents);
  let allocatedTotal = 0n;
  const allocations: DebtAllocation[] = sorted.map((debt, position) => {
    const amount = BigInt(debt.amountCents);
    let allocated = 0n;
    if (remainingCredit >= amount) {
      allocated = amount;
    } else if (allowPartial) {
      allocated = remainingCredit;
    }
    remainingCredit -= allocated;
    allocatedTotal += allocated;
    const remainingDebt = amount - allocated;
    const status: AllocationStatus =
      remainingDebt === 0n ? "settled" : allocated > 0n ? "partial" : "untouched";
    return {
      sequence: position + 1,
      id: debt.id,
      debtCents: debt.amountCents,
      allocatedCents: Number(allocated),
      remainingDebtCents: Number(remainingDebt),
      status,
    };
  });

  return {
    creditCents,
    order,
    allowPartial,
    totalDebtCents: Number(totalDebt),
    allocatedCents: Number(allocatedTotal),
    remainingCreditCents: Number(remainingCredit),
    remainingDebtCents: Number(totalDebt - allocatedTotal),
    allocations,
  };
}
