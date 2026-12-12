// Spec 142 — plano de despacho (outbox) de alertas de obrigação (módulo puro).
// Transforma mensagens renderizadas (spec 141) + destinatários declarados por
// canal em entradas de outbox determinísticas e idempotentes, prontas para uma
// fatia futura persistir/despachar. Não envia nada, não conhece provedor, não
// persiste preferência e não infere destinatário: canal sem destinatário
// declarado (null) é pulado e contado, nunca adivinhado.
import type { RenderedAlertMessage } from "./mensagemAlertaObrigacao.js";
import type { AlertNotificationChannel } from "./planoNotificacaoAlertas.js";

export interface AlertRecipients {
  email: string | null; // endereço declarado, ou null = sem destinatário
  push: string | null; // token opaco declarado, ou null
  inApp: string | null; // id do usuário declarado, ou null
}
export interface AlertDispatchInput {
  messages: readonly RenderedAlertMessage[]; // saída da spec 141
  recipients: AlertRecipients;
  alreadyQueuedKeys: readonly string[]; // dispatchKeys já na outbox
}
export interface QueuedAlertDispatch {
  dispatchKey: string; // idempotência: canal + destinatário + dedupeKey
  dedupeKey: string;
  channel: AlertNotificationChannel;
  recipient: string;
  subject: string;
  body: string; // texto puro (spec 141)
  status: "queued";
}
export interface AlertDispatchResult {
  entries: QueuedAlertDispatch[]; // mesma ordem determinística da entrada
  suppressedDuplicates: number; // repetições exatas na mesma entrada
  skippedAlreadyQueued: number; // já estavam na outbox
  skippedNoRecipient: number; // canal sem destinatário declarado
}
export const MAX_ALERT_DISPATCHES = 30_000; // teto da spec 141
const INPUT_KEYS = ["messages", "recipients", "alreadyQueuedKeys"];
const RECIPIENT_KEYS = ["email", "push", "inApp"];
const MESSAGE_KEYS = ["dedupeKey", "channel", "subject", "body"];

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}
function text(value: unknown, name: string, max: number, allowNewline = false): string {
  if (typeof value !== "string") throw new TypeError(`invalid ${name}: expected string`);
  if (value.length === 0) throw new RangeError(`invalid ${name}: empty`);
  if (value.length > max) throw new RangeError(`invalid ${name}: above ${max} chars`);
  const control = allowNewline ? /[\u0000-\u0009\u000b-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/;
  if (control.test(value)) throw new RangeError(`invalid ${name}: control character`);
  return value;
}
function recipient(value: unknown, name: string, kind: "email" | "push" | "inApp"): string | null {
  if (value === null) return null;
  const max = kind === "push" ? 4096 : kind === "email" ? 254 : 128;
  const raw = text(value, name, max);
  if (/\s/.test(raw)) throw new RangeError(`invalid ${name}: whitespace`);
  if (kind === "email") {
    const parts = raw.split("@");
    if (parts.length !== 2 || parts[0].length === 0 || !parts[1].includes(".") ||
        parts[1].startsWith(".") || parts[1].endsWith(".") || raw.includes(".."))
      throw new RangeError(`invalid ${name}: malformed email`);
    return raw.toLowerCase();
  }
  if (kind === "push" && raw.length < 8)
    throw new RangeError(`invalid ${name}: push token too short`);
  return raw;
}

export function planoDespachoAlertas(input: AlertDispatchInput): AlertDispatchResult {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { messages, recipients, alreadyQueuedKeys } = input;
  if (!Array.isArray(messages)) throw new TypeError("invalid messages: expected array");
  if (messages.length > MAX_ALERT_DISPATCHES)
    throw new RangeError(`invalid messages: above ${MAX_ALERT_DISPATCHES}`);
  if (recipients === null || typeof recipients !== "object" || Array.isArray(recipients))
    throw new TypeError("invalid recipients: expected object");
  exactKeys(recipients, RECIPIENT_KEYS, "recipients");
  if (!Array.isArray(alreadyQueuedKeys))
    throw new TypeError("invalid alreadyQueuedKeys: expected array");
  const queued = new Set<string>();
  alreadyQueuedKeys.forEach((k, i) => queued.add(text(k, `alreadyQueuedKeys[${i}]`, 5000)));
  const byChannel: Record<AlertNotificationChannel, string | null> = {
    email: recipient(recipients.email, "recipients.email", "email"),
    push: recipient(recipients.push, "recipients.push", "push"),
    in_app: recipient(recipients.inApp, "recipients.inApp", "inApp"),
  };

  const seen = new Map<string, string>(); // dispatchKey -> assinatura
  const entries: QueuedAlertDispatch[] = [];
  let suppressedDuplicates = 0, skippedAlreadyQueued = 0, skippedNoRecipient = 0;
  messages.forEach((m, i) => {
    if (m === null || typeof m !== "object" || Array.isArray(m))
      throw new TypeError(`invalid messages[${i}]`);
    exactKeys(m, MESSAGE_KEYS, `messages[${i}]`);
    const dedupeKey = text(m.dedupeKey, `messages[${i}].dedupeKey`, 2000);
    if (m.channel !== "email" && m.channel !== "push" && m.channel !== "in_app")
      throw new TypeError(`invalid messages[${i}].channel: expected email|push|in_app`);
    const channel: AlertNotificationChannel = m.channel;
    const subject = text(m.subject, `messages[${i}].subject`, 1000);
    if (subject !== subject.trim())
      throw new RangeError(`invalid messages[${i}].subject: leading/trailing space`);
    const body = text(m.body, `messages[${i}].body`, 5000, true);
    const to = byChannel[channel];
    if (to === null) { skippedNoRecipient++; return; }
    // Prefixo de tamanho: separador dentro de destinatário/chave não colide.
    const dispatchKey = `142|${channel}|${to.length}:${to}|${dedupeKey.length}:${dedupeKey}`;
    const signature = JSON.stringify([dedupeKey, channel, to, subject, body]);
    const prior = seen.get(dispatchKey);
    if (prior !== undefined) {
      if (prior !== signature)
        throw new RangeError(`invalid messages[${i}]: conflicting duplicate dispatchKey`);
      suppressedDuplicates++;
      return;
    }
    seen.set(dispatchKey, signature);
    if (queued.has(dispatchKey)) { skippedAlreadyQueued++; return; }
    entries.push({ dispatchKey, dedupeKey, channel, recipient: to, subject, body, status: "queued" });
  });
  return { entries, suppressedDuplicates, skippedAlreadyQueued, skippedNoRecipient };
}
