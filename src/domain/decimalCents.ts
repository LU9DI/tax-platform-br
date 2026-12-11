// Spec 025 — mecânica pura de conversão centavos (BigInt) <-> string
// decimal canônica (módulo puro).
//
// Mecânica de representação apenas: converte entre centavos inteiros
// em BigInt e uma string decimal exata com ponto e duas casas, sem
// float em nenhum ponto. Não afirma formato oficial de exibição,
// moeda, separador ou arredondamento de documento algum: como um
// valor deve ser apresentado/aceito em contexto real (pt-BR com
// vírgula, agrupamento de milhar, símbolo, casas exigidas) é decisão
// do gate V-01..V-06 em specs/025-decimal-centavos-mecanica/spec.md
// (fonte oficial + contador).
//
// Gramática estrita e sem ambiguidade: qualquer entrada fora dela
// lança — nada é "corrigido", arredondado ou interpretado por chute.
// Em especial, vírgula é rejeitada (em pt-BR ela é separador decimal
// E pode aparecer em agrupamento; aceitar sem regra explícita seria
// ambíguo) e fração com mais de 2 casas é rejeitada (exigiria
// arredondamento silencioso para caber em centavos).

/**
 * Teto de sanidade: centavos com no máximo 256 bits (mesmo teto das
 * specs 023/024); acima lança RangeError. Na string, isso limita a
 * parte inteira a ~76 dígitos — o teto de comprimento abaixo barra
 * entrada patológica antes de qualquer conversão.
 */
export const MAX_DECIMAL_CENTS_BITS = 256;

/** Comprimento máximo aceito da string de entrada (sinal + dígitos). */
export const MAX_DECIMAL_CENTS_TEXT_LENGTH = 100;

// Sinal opcional; parte inteira "0" ou sem zero à esquerda; fração
// opcional com ponto e 1 ou 2 dígitos. Nada além disso.
const DECIMAL_CENTS_PATTERN = /^(-?)(0|[1-9][0-9]*)(?:\.([0-9]{1,2}))?$/;

function bitLength(value: bigint): number {
  const abs = value < 0n ? -value : value;
  return abs === 0n ? 0 : abs.toString(2).length;
}

function assertCentsWithinLimit(cents: bigint): void {
  if (bitLength(cents) > MAX_DECIMAL_CENTS_BITS) {
    throw new RangeError(
      `cents exceeds ${MAX_DECIMAL_CENTS_BITS}-bit sanity limit`,
    );
  }
}

/**
 * Formata centavos inteiros como string decimal canônica:
 * sinal "-" só se negativo, parte inteira sem agrupamento e sem zero
 * à esquerda, ponto, exatamente duas casas. Ex.: 123456n -> "1234.56",
 * -5n -> "-0.05", 0n -> "0.00". Sem símbolo de moeda nem separador
 * de milhar — apresentação localizada é do chamador/gate.
 */
export function formatCentsToDecimal(cents: bigint): string {
  if (typeof cents !== "bigint") {
    throw new TypeError("cents must be a bigint (no implicit conversion)");
  }
  assertCentsWithinLimit(cents);
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const units = abs / 100n;
  const fraction = abs % 100n;
  const fractionText = fraction.toString().padStart(2, "0");
  return `${negative ? "-" : ""}${units.toString()}.${fractionText}`;
}

/**
 * Converte string decimal estrita em centavos inteiros, sem float.
 * Aceita: "0", "0.00", "7", "7.5" (= 750n), "7.50", "-0.05",
 * "1234.56". Rejeita (TypeError/SyntaxError/RangeError): não-string,
 * vazio, espaços, "+", vírgula, agrupamento ("1.234,56", "1,234.56"),
 * expoente, ".5", "1.", zero à esquerda ("01.00"), fração com 3+
 * casas ("1.005" — arredondaria em silêncio), zero negativo
 * ("-0", "-0.00" — a forma canônica nunca o emite) e valor acima do
 * teto de bits.
 */
export function parseDecimalToCents(text: string): bigint {
  if (typeof text !== "string") {
    throw new TypeError("text must be a string (no implicit conversion)");
  }
  if (text.length === 0 || text.length > MAX_DECIMAL_CENTS_TEXT_LENGTH) {
    throw new SyntaxError("decimal text length out of bounds");
  }
  const match = DECIMAL_CENTS_PATTERN.exec(text);
  if (match === null) {
    throw new SyntaxError(`malformed or ambiguous decimal text: ${JSON.stringify(text)}`);
  }
  const [, sign, unitsText, fractionText] = match;
  const fractionCents =
    fractionText === undefined
      ? 0n
      : BigInt(fractionText.padEnd(2, "0"));
  const cents = BigInt(unitsText) * 100n + fractionCents;
  if (sign === "-" && cents === 0n) {
    throw new SyntaxError("negative zero is not canonical");
  }
  const signed = sign === "-" ? -cents : cents;
  assertCentsWithinLimit(signed);
  return signed;
}
