import { test } from "node:test";
import assert from "node:assert/strict";
import { alertNotificationDedupeKey, planoNotificacaoAlertas } from "../src/domain/planoNotificacaoAlertas.js";
const a = (over: object = {}) => ({ id: "das-2026-12", title: "DAS", dueDate: "2026-12-21", level: "proxima" as const, ...over });
const all = { email: true, push: true, inApp: true };

test("G1 golden: expande canais declarados, ordem nivel/vencimento/canal", () => {
  const r = planoNotificacaoAlertas({ channels: { email: true, push: false, inApp: true },
    alreadyNotifiedKeys: [], alerts: [a(), a({ id: "x", title: "Atrasada", dueDate: "2026-12-01", level: "vencida" })] });
  assert.deepEqual(r.notifications.map(n => [n.obligationId, n.channel]),
    [["x", "email"], ["x", "in_app"], ["das-2026-12", "email"], ["das-2026-12", "in_app"]]);
  assert.deepEqual(r.countsByChannel, { email: 2, push: 0, in_app: 2 });
  assert.equal(r.suppressedAlreadyNotified, 0); assert.equal(r.suppressedDuplicates, 0);
});
test("G2 idempotencia: ja notificado suprime so aquele canal; escalada nao suprime", () => {
  const key = alertNotificationDedupeKey("das-2026-12", "proxima", "2026-12-21", "email");
  const r = planoNotificacaoAlertas({ channels: all, alreadyNotifiedKeys: [key, key],
    alerts: [a(), a({ level: "hoje", dueDate: "2026-12-21" })] });
  assert.equal(r.suppressedAlreadyNotified, 1);
  assert.equal(r.notifications.length, 5); // 2 alertas x 3 canais - 1 suprimida
  assert.ok(r.notifications.some(n => n.level === "hoje" && n.channel === "email"));
});
test("G3 duplicata exata colapsa; deterministico e sem mutar entrada", () => {
  const alerts = [a(), a(), a({ id: "b", title: "B" })];
  const snapshot = JSON.stringify(alerts);
  const r1 = planoNotificacaoAlertas({ channels: all, alreadyNotifiedKeys: [], alerts });
  const r2 = planoNotificacaoAlertas({ channels: all, alreadyNotifiedKeys: [], alerts: [...alerts].reverse() });
  assert.equal(r1.suppressedDuplicates, 3); assert.equal(r1.notifications.length, 6);
  assert.deepEqual(r1.notifications, r2.notifications);
  assert.equal(JSON.stringify(alerts), snapshot);
});
test("G4 nenhum canal / vazio: plano vazio sem erro", () => {
  const r = planoNotificacaoAlertas({ channels: { email: false, push: false, inApp: false },
    alreadyNotifiedKeys: [], alerts: [a()] });
  assert.deepEqual(r.notifications, []);
  assert.deepEqual(r.countsByChannel, { email: 0, push: 0, in_app: 0 });
  assert.deepEqual(planoNotificacaoAlertas({ channels: all, alreadyNotifiedKeys: [], alerts: [] }).notifications, []);
});
test("G5 malformados lancam, sem default nem correcao silenciosa", () => {
  const base = { channels: all, alreadyNotifiedKeys: [], alerts: [a()] };
  assert.throws(() => planoNotificacaoAlertas({ ...base, alerts: [a({ level: "futura" })] } as never), TypeError);
  assert.throws(() => planoNotificacaoAlertas({ ...base, alerts: [a({ dueDate: "2026-02-30" })] }), RangeError);
  assert.throws(() => planoNotificacaoAlertas({ ...base, channels: { email: true, push: true } } as never), TypeError);
  assert.throws(() => planoNotificacaoAlertas({ ...base, channels: { ...all, email: "sim" } } as never), TypeError);
  assert.throws(() => planoNotificacaoAlertas({ ...base, alreadyNotifiedKeys: [""] }), RangeError);
  assert.throws(() => planoNotificacaoAlertas({ ...base, extra: 1 } as never), TypeError);
  assert.throws(() => planoNotificacaoAlertas({ alerts: [] } as never), TypeError);
});
