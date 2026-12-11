// Spec 039 — mecânica pura de moda exata.
//
// Só estatística descritiva exata: moda(s) de valores em centavos
// (BigInt, sinal permitido) fornecidos pelo chamador, sem float e sem
// padrão de seleção/arredondamento. Nenhum valor ou regra legal está
// hardcoded: amostra, janela, exclusões, desempate e convenção oficial
// são decisões do gate V-01..V-06 em specs/039-moda-exata/spec.md
// (fonte oficial + contador).
//
// Todas as modas sempre expostas (ordenadas), além da seleção pedida,
// frequência e participação em ppm arredondada, p/ auditoria. Entrada
// malformada lança — nada convertido/descartado/corrigido; entrada
// nunca mutada. Amostra toda distinta: toda moda tem frequência 1
// (não inventa "sem moda" — o chamador decide pelo isUniqueMode).

export type ModeSelection = "all" | "smallest" | "largest";
export type ModeRounding =
  | "truncate" | "ceil" | "floor" | "half-up" | "half-even";

export interface ModeInput {
  valuesCents: bigint[];
  selection: ModeSelection;
  rounding: ModeRounding;
}

export interface ModeResult {
  /** Todas as modas, ordenadas crescente. */
  modesCents: bigint[];
  /** Modas após a seleção pedida (all = modesCents). */
  selectedModesCents: bigint[];
  /** Ocorrências de cada moda (≥1). */
  frequency: number;
  /** frequency/count ×1.000.000, arredondado pela convenção pedida. */
  frequencyPpm: bigint;
  isUniqueMode: boolean;
  count: number;
  distinctCount: number;
  selection: ModeSelection;
  rounding: ModeRounding;
}

export const MAX_VALUES = 1_000;
const MAX_VALUE_BITS = 256n;
const PPM = 1_000_000n;

function bitLength(value: bigint): bigint {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0n : BigInt(abs.toString(2).length);
}
function roundRational(num: bigint, den: bigint, rounding: ModeRounding): bigint {
  // num ≥ 0 e den > 0 sempre neste módulo (frequência ≥ 0).
  const q = num / den;
  const r = num % den;
  if (r === 0n || rounding === "truncate" || rounding === "floor") return q;
  if (rounding === "ceil") return q + 1n;
  const twice = r * 2n;
  if (twice < den) return q;
  if (twice > den) return q + 1n;
  if (rounding === "half-up") return q + 1n; // empate para cima
  return q % 2n === 0n ? q : q + 1n; // half-even
}

export function mode(input: ModeInput): ModeResult {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("input must be an object");
  }
  const keys = Object.keys(input).sort();
  const expected = ["rounding", "selection", "valuesCents"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new TypeError("input must have exactly { valuesCents, selection, rounding }");
  }
  if (!["all", "smallest", "largest"].includes(input.selection)) {
    throw new TypeError("selection must be all|smallest|largest (no default)");
  }
  if (!["truncate", "ceil", "floor", "half-up", "half-even"].includes(input.rounding)) {
    throw new TypeError("rounding must be truncate|ceil|floor|half-up|half-even (no default)");
  }
  if (!Array.isArray(input.valuesCents) || input.valuesCents.length < 1) {
    throw new TypeError("valuesCents must be a non-empty array");
  }
  if (input.valuesCents.length > MAX_VALUES) {
    throw new RangeError(`values exceed MAX_VALUES=${MAX_VALUES}`);
  }
  const counts = new Map<bigint, number>();
  for (let i = 0; i < input.valuesCents.length; i++) {
    const v = input.valuesCents[i];
    if (typeof v !== "bigint") throw new TypeError(`valuesCents[${i}] must be a bigint`);
    if (bitLength(v) > MAX_VALUE_BITS) {
      throw new RangeError(`valuesCents[${i}] exceeds ${MAX_VALUE_BITS} bits`);
    }
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }

  let frequency = 0;
  for (const c of counts.values()) if (c > frequency) frequency = c;
  const modesCents = [...counts.entries()]
    .filter(([, c]) => c === frequency)
    .map(([v]) => v)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const selectedModesCents =
    input.selection === "all" ? [...modesCents]
    : input.selection === "smallest" ? [modesCents[0]]
    : [modesCents[modesCents.length - 1]];

  return {
    modesCents,
    selectedModesCents,
    frequency,
    frequencyPpm: roundRational(
      BigInt(frequency) * PPM, BigInt(input.valuesCents.length), input.rounding),
    isUniqueMode: modesCents.length === 1,
    count: input.valuesCents.length,
    distinctCount: counts.size,
    selection: input.selection,
    rounding: input.rounding,
  };
}
