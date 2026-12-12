// Spec 141 — renderização da mensagem de alerta de obrigação (módulo puro).
// Transforma cada notificação planejada (spec 136) em assunto/corpo de texto
// puro, determinísticos, prontos para um despachante futuro. Não envia nada,
// não conhece destinatário/provedor/preferência e não infere prazo, valor ou
// regra fiscal: só reformata título, nível e vencimento civil já declarados.
// A dedupeKey é conferida contra a recomputada (integridade do plano).
import { parseCivilDateValue } from "./civilDate.js";
import {
  alertNotificationDedupeKey,
  type AlertNotificationChannel,
  type AlertNotificationLevel,
  type PlannedAlertNotification,
} from "./planoNotificacaoAlertas.js";

export interface AlertMessageInput {
  notifications: readonly PlannedAlertNotification[]; // saída da spec 136
}
export interface RenderedAlertMessage {
  dedupeKey: string;
  channel: AlertNotificationChannel;
  subject: string;
  body: string; // texto puro, linhas separadas por \n, sem HTML
}
export interface AlertMessageResult {
  messages: RenderedAlertMessage[]; // mesma ordem determinística da entrada
  suppressedDuplicates: number; // notificações exatas repetidas
}
export const MAX_ALERT_MESSAGES = 30_000; // 10.000 alertas x 3 canais (136)
const INPUT_KEYS = ["notifications"];
const NOTIFICATION_KEYS = ["dedupeKey", "obligationId", "title", "dueDate", "level", "channel"];
const LEVEL_LABEL: Record<AlertNotificationLevel, string> = {
  vencida: "vencida",
  hoje: "vence hoje",
  proxima: "vence em breve",
};
const LEVEL_SENTENCE: Record<AlertNotificationLevel, string> = {
  vencida: "está vencida",
  hoje: "vence hoje",
  proxima: "vence em breve",
};

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}
function text(value: unknown, name: string, max = 500): string {
  if (typeof value !== "string") throw new TypeError(`invalid ${name}: expected string`);
  if (value.length === 0) throw new RangeError(`invalid ${name}: empty`);
  if (value.length > max) throw new RangeError(`invalid ${name}: above ${max} chars`);
  if (value !== value.trim()) throw new RangeError(`invalid ${name}: leading/trailing space`);
  if (/[\u0000-\u001f\u007f]/.test(value)) throw new RangeError(`invalid ${name}: control character`);
  return value;
}

export function mensagemAlertaObrigacao(input: AlertMessageInput): AlertMessageResult {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { notifications } = input;
  if (!Array.isArray(notifications)) throw new TypeError("invalid notifications: expected array");
  if (notifications.length > MAX_ALERT_MESSAGES)
    throw new RangeError(`invalid notifications: above ${MAX_ALERT_MESSAGES}`);

  const seen = new Map<string, string>(); // dedupeKey -> assinatura do conteúdo
  const messages: RenderedAlertMessage[] = [];
  let suppressedDuplicates = 0;
  notifications.forEach((n, i) => {
    if (n === null || typeof n !== "object" || Array.isArray(n))
      throw new TypeError(`invalid notifications[${i}]`);
    exactKeys(n, NOTIFICATION_KEYS, `notifications[${i}]`);
    const obligationId = text(n.obligationId, `notifications[${i}].obligationId`);
    const title = text(n.title, `notifications[${i}].title`);
    const dedupeKey = text(n.dedupeKey, `notifications[${i}].dedupeKey`, 2000);
    const civil = parseCivilDateValue(n.dueDate); // valida; sem fuso, sem Date
    if (n.level !== "vencida" && n.level !== "hoje" && n.level !== "proxima")
      throw new TypeError(`invalid notifications[${i}].level: expected vencida|hoje|proxima`);
    if (n.channel !== "email" && n.channel !== "push" && n.channel !== "in_app")
      throw new TypeError(`invalid notifications[${i}].channel: expected email|push|in_app`);
    const level: AlertNotificationLevel = n.level;
    const channel: AlertNotificationChannel = n.channel;
    const expected = alertNotificationDedupeKey(obligationId, level, n.dueDate, channel);
    if (dedupeKey !== expected)
      throw new RangeError(`invalid notifications[${i}].dedupeKey: does not match notification`);
    // Mesma chave com título distinto é conflito do plano, não duplicata.
    const signature = JSON.stringify([obligationId, title, n.dueDate, level, channel]);
    const prior = seen.get(dedupeKey);
    if (prior !== undefined) {
      if (prior !== signature)
        throw new RangeError(`invalid notifications[${i}]: conflicting duplicate dedupeKey`);
      suppressedDuplicates++;
      return;
    }
    seen.set(dedupeKey, signature);
    const due = `${String(civil.day).padStart(2, "0")}/${String(civil.month).padStart(2, "0")}/${String(civil.year).padStart(4, "0")}`;
    const label = LEVEL_LABEL[level];
    messages.push({
      dedupeKey,
      channel,
      subject: `Obrigação ${label}: ${title} (${due})`,
      body: [
        `A obrigação "${title}" ${LEVEL_SENTENCE[level]}.`,
        `Vencimento: ${due}.`,
        "Confira os detalhes no painel e, em caso de dúvida, fale com seu contador.",
      ].join("\n"),
    });
  });
  return { messages, suppressedDuplicates };
}
