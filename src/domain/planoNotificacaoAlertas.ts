// Spec 136 — plano de notificação de alertas (módulo puro, determinístico).
// Expande alertas já classificados (spec 135) nos canais declarados pelo
// chamador, com chave de idempotência estável e supressão do que já foi
// notificado. Não envia nada, não guarda preferência e não infere prazo,
// regra fiscal ou destinatário; envio/auth/isolamento são fatia própria
// + gate V-01..V-06.
import { parseCivilDateValue } from "./civilDate.js";

export type AlertNotificationLevel = "vencida" | "hoje" | "proxima";
export type AlertNotificationChannel = "email" | "push" | "in_app";

export interface AlertNotificationInputAlert {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD civil válida, vinda da spec 135
  level: AlertNotificationLevel;
}
export interface AlertChannelPreferences {
  email: boolean;
  push: boolean;
  inApp: boolean;
}
export interface AlertNotificationPlanInput {
  alerts: readonly AlertNotificationInputAlert[];
  channels: AlertChannelPreferences; // sem padrão: chamador declara
  alreadyNotifiedKeys: readonly string[]; // chaves de planos anteriores
}
export interface PlannedAlertNotification {
  dedupeKey: string; // idempotência: obrigação|nível|vencimento|canal
  obligationId: string;
  title: string;
  dueDate: string;
  level: AlertNotificationLevel;
  channel: AlertNotificationChannel;
}
export interface AlertNotificationPlanResult {
  notifications: PlannedAlertNotification[]; // ordenadas, sem duplicar
  countsByChannel: Record<AlertNotificationChannel, number>;
  suppressedAlreadyNotified: number; // em unidades de notificação
  suppressedDuplicates: number; // alertas exatos repetidos, idem
}
export const MAX_NOTIFICATION_ALERTS = 10_000;
export const MAX_ALREADY_NOTIFIED_KEYS = 100_000;
const INPUT_KEYS = ["alerts", "channels", "alreadyNotifiedKeys"];
const ALERT_KEYS = ["id", "title", "dueDate", "level"];
const CHANNEL_KEYS = ["email", "push", "inApp"];
const CHANNELS: { key: keyof AlertChannelPreferences; channel: AlertNotificationChannel }[] = [
  { key: "email", channel: "email" },
  { key: "push", channel: "push" },
  { key: "inApp", channel: "in_app" },
];
const LEVEL_ORDER: Record<AlertNotificationLevel, number> = { vencida: 0, hoje: 1, proxima: 2 };
const CHANNEL_ORDER: Record<AlertNotificationChannel, number> = { email: 0, push: 1, in_app: 2 };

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
export function alertNotificationDedupeKey(
  obligationId: string, level: AlertNotificationLevel,
  dueDate: string, channel: AlertNotificationChannel,
): string {
  return [obligationId, level, dueDate, channel].map(encodeURIComponent).join("|");
}

export function planoNotificacaoAlertas(
  input: AlertNotificationPlanInput,
): AlertNotificationPlanResult {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { alerts, channels, alreadyNotifiedKeys } = input;
  if (!Array.isArray(alerts)) throw new TypeError("invalid alerts: expected array");
  if (alerts.length > MAX_NOTIFICATION_ALERTS)
    throw new RangeError(`invalid alerts: above ${MAX_NOTIFICATION_ALERTS}`);
  if (channels === null || typeof channels !== "object" || Array.isArray(channels))
    throw new TypeError("invalid channels: expected object");
  exactKeys(channels, CHANNEL_KEYS, "channels");
  for (const { key } of CHANNELS)
    if (typeof channels[key] !== "boolean")
      throw new TypeError(`invalid channels.${key}: expected boolean (no default)`);
  if (!Array.isArray(alreadyNotifiedKeys))
    throw new TypeError("invalid alreadyNotifiedKeys: expected array");
  if (alreadyNotifiedKeys.length > MAX_ALREADY_NOTIFIED_KEYS)
    throw new RangeError(`invalid alreadyNotifiedKeys: above ${MAX_ALREADY_NOTIFIED_KEYS}`);
  const already = new Set(alreadyNotifiedKeys.map((k, i) => text(k, `alreadyNotifiedKeys[${i}]`, 2000)));
  const enabled = CHANNELS.filter(({ key }) => channels[key]).map(({ channel }) => channel);

  const seenAlerts = new Set<string>();
  const notifications: PlannedAlertNotification[] = [];
  let suppressedAlreadyNotified = 0;
  let suppressedDuplicates = 0;
  alerts.forEach((a, i) => {
    if (a === null || typeof a !== "object" || Array.isArray(a))
      throw new TypeError(`invalid alerts[${i}]`);
    exactKeys(a, ALERT_KEYS, `alerts[${i}]`);
    const id = text(a.id, `alerts[${i}].id`);
    const title = text(a.title, `alerts[${i}].title`);
    parseCivilDateValue(a.dueDate);
    if (a.level !== "vencida" && a.level !== "hoje" && a.level !== "proxima")
      throw new TypeError(`invalid alerts[${i}].level: expected vencida|hoje|proxima`);
    // Mesmo id com nível/vencimento distintos é escalada, não duplicata.
    const alertKey = [id, a.level, a.dueDate].map(encodeURIComponent).join("|");
    if (seenAlerts.has(alertKey)) { suppressedDuplicates += enabled.length; return; }
    seenAlerts.add(alertKey);
    for (const channel of enabled) {
      const dedupeKey = alertNotificationDedupeKey(id, a.level, a.dueDate, channel);
      if (already.has(dedupeKey)) { suppressedAlreadyNotified++; continue; }
      notifications.push({ dedupeKey, obligationId: id, title, dueDate: a.dueDate, level: a.level, channel });
    }
  });

  notifications.sort((x, y) =>
    LEVEL_ORDER[x.level] - LEVEL_ORDER[y.level] ||
    (x.dueDate < y.dueDate ? -1 : x.dueDate > y.dueDate ? 1 : 0) ||
    (x.title < y.title ? -1 : x.title > y.title ? 1 : 0) ||
    (x.obligationId < y.obligationId ? -1 : x.obligationId > y.obligationId ? 1 : 0) ||
    CHANNEL_ORDER[x.channel] - CHANNEL_ORDER[y.channel]);
  const countsByChannel: Record<AlertNotificationChannel, number> = { email: 0, push: 0, in_app: 0 };
  for (const n of notifications) countsByChannel[n.channel]++;
  return { notifications, countsByChannel, suppressedAlreadyNotified, suppressedDuplicates };
}
