// Spec 017 — multa e juros de mora (módulo puro).
//
// Mecânica de cálculo apenas: TODAS as alíquotas são parâmetros explícitos
// do chamador, em ppm (partes por milhão) inteiros, e valores monetários em
// centavos inteiros. Nenhuma alíquota legal é hardcoded aqui — os valores
// reais (multa diária, teto, juros) só podem ser fornecidos após o gate de
// verificação V-01..V-07 registrado em specs/017-multa-juros-mora/spec.md
// (fonte oficial + revisão de contador). Ver também
// .agents/skills/tax-rule-verification/SKILL.md: separar mecânica de cálculo
// da seleção da regra; arredondamento explícito (half-up, via BigInt).

export type LateInterestParameters =
  // Juros acumulados no período (ex.: Selic acumulada), já apurados pelo
  // chamador a partir de fonte oficial. Este módulo não busca índice algum.
  | { kind: "accumulated"; ratePpm: number }
  // Juros fixos pro-rata: taxa mensal proporcional aos dias de atraso,
  // sobre uma base de dias por mês explícita (padrão 30).
  | { kind: "fixedProRata"; monthlyRatePpm: number; daysPerMonth?: number };

export interface LateChargeParameters {
  /** Multa por dia de atraso, em ppm do principal (ex.: 1000 = 0,1%/dia). */
  fineDailyRatePpm: number;
  /** Teto da multa acumulada, em ppm do principal (ex.: 20000 = 2%). */
  fineCapPpm: number;
  interest: LateInterestParameters;
}

export interface LateChargeInput {
  principalCents: number;
  daysLate: number;
  parameters: LateChargeParameters;
}

export interface LateChargeBreakdown {
  principalCents: number;
  daysLate: number;
  /** Alíquota de multa efetivamente aplicada (após o teto), em ppm. */
  appliedFineRatePpm: number;
  /** true quando multa diária × dias excedeu o teto. */
  fineCapped: boolean;
  fineCents: number;
  /** Alíquota de juros efetivamente aplicada, em ppm. */
  appliedInterestRatePpm: number;
  interestCents: number;
  totalCents: number;
}

const PPM_DENOMINATOR = 1_000_000n;
// Multa é fração do principal: teto/alíquota diária acima de 100% é erro de
// parâmetro, não regra. Juros acumulados podem passar de 100% em atrasos
// longos, por isso o limite é maior.
const MAX_FINE_PPM = 1_000_000;
const MAX_INTEREST_PPM = 10_000_000;

function requireInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`invalid ${name}: expected integer in [${min}, ${max}]`);
  }
}

/**
 * principalCents × ratePpm / 1e6, arredondado half-up, sem ponto flutuante.
 * Resultado acima de Number.MAX_SAFE_INTEGER lança erro: devolver um
 * `number` impreciso quebraria a exatidão em centavos do breakdown.
 */
function applyPpm(principalCents: number, ratePpm: number): number {
  const numerator = BigInt(principalCents) * BigInt(ratePpm);
  const rounded = (numerator + PPM_DENOMINATOR / 2n) / PPM_DENOMINATOR;
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("invalid result: charge exceeds Number.MAX_SAFE_INTEGER cents");
  }
  return Number(rounded);
}

export function calculateLateCharges(input: LateChargeInput): LateChargeBreakdown {
  if (!input || typeof input !== "object" || !input.parameters || typeof input.parameters !== "object") {
    throw new Error("invalid input: expected { principalCents, daysLate, parameters }");
  }
  // Normaliza -0 para 0 no breakdown (Object.is/deepEqual distinguem).
  const principalCents = input.principalCents === 0 ? 0 : input.principalCents;
  const daysLate = input.daysLate === 0 ? 0 : input.daysLate;
  const { parameters } = input;
  if (!parameters.interest || typeof parameters.interest !== "object") {
    throw new Error("invalid interest: expected accumulated or fixedProRata parameters");
  }
  requireInteger("principalCents", principalCents, 0, Number.MAX_SAFE_INTEGER);
  requireInteger("daysLate", daysLate, 0, 36_500);
  requireInteger("fineDailyRatePpm", parameters.fineDailyRatePpm, 0, MAX_FINE_PPM);
  requireInteger("fineCapPpm", parameters.fineCapPpm, 0, MAX_FINE_PPM);

  let appliedInterestRatePpm: number;
  if (parameters.interest.kind === "accumulated") {
    requireInteger("interest.ratePpm", parameters.interest.ratePpm, 0, MAX_INTEREST_PPM);
    appliedInterestRatePpm = parameters.interest.ratePpm;
  } else if (parameters.interest.kind === "fixedProRata") {
    const daysPerMonth = parameters.interest.daysPerMonth ?? 30;
    requireInteger("interest.monthlyRatePpm", parameters.interest.monthlyRatePpm, 0, MAX_INTEREST_PPM);
    requireInteger("interest.daysPerMonth", daysPerMonth, 1, 31);
    // monthlyRatePpm × daysLate / daysPerMonth, half-up em ppm inteiro.
    // A alíquota aplicada é quantizada em ppm antes dos centavos de
    // propósito: o breakdown reproduz o cálculo exatamente a partir dela.
    const numerator = BigInt(parameters.interest.monthlyRatePpm) * BigInt(daysLate);
    const denominator = BigInt(daysPerMonth);
    appliedInterestRatePpm = Number((numerator + denominator / 2n) / denominator);
  } else {
    throw new Error("invalid interest kind");
  }

  // Sem atraso não há encargo, mesmo se o chamador passar juros acumulados.
  if (daysLate === 0) {
    return {
      principalCents,
      daysLate,
      appliedFineRatePpm: 0,
      fineCapped: false,
      fineCents: 0,
      appliedInterestRatePpm: 0,
      interestCents: 0,
      totalCents: principalCents,
    };
  }

  const rawFineRatePpm = parameters.fineDailyRatePpm * daysLate;
  const fineCapped = rawFineRatePpm > parameters.fineCapPpm;
  const appliedFineRatePpm = fineCapped ? parameters.fineCapPpm : rawFineRatePpm;
  const fineCents = applyPpm(principalCents, appliedFineRatePpm);
  const interestCents = applyPpm(principalCents, appliedInterestRatePpm);
  const totalCents = principalCents + fineCents + interestCents;
  if (!Number.isSafeInteger(totalCents)) {
    throw new Error("invalid result: total exceeds Number.MAX_SAFE_INTEGER cents");
  }

  return {
    principalCents,
    daysLate,
    appliedFineRatePpm,
    fineCapped,
    fineCents,
    appliedInterestRatePpm,
    interestCents,
    totalCents,
  };
}
