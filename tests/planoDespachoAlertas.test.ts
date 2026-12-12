import { test } from "node:test";
import assert from "node:assert/strict";
import { planoDespachoAlertas } from "../src/domain/planoDespachoAlertas.js";
import { mensagemAlertaObrigacao } from "../src/domain/mensagemAlertaObrigacao.js";
import { planoNotificacaoAlertas } from "../src/domain/planoNotificacaoAlertas.js";

const messages = () => mensagemAlertaObrigacao({
  notifications: planoNotificacaoAlertas({
    channels: { email: true, push: true, inApp: true },
    alreadyNotifiedKeys: [],
    alerts: [{ id: "das-2026-12", title: "DAS", dueDate: "2026-12-21", level: "proxima" }],
  }).notifications,
}).messages;
const recipients = { email: "Dono@Exemplo.com.br", push: "token-push-123", inApp: "user-1" };

test("G1 golden: outbox por canal, email normalizado, chave deterministica", () => {
  const r = planoDespachoAlertas({ messages: messages(), recipients, alreadyQueuedKeys: [] });
  assert.deepEqual([r.suppressedDuplicates, r.skippedAlreadyQueued, r.skippedNoRecipient], [0, 0, 0]);
  assert.deepEqual(r.entries.map(e => [e.channel, e.recipient, e.status]), [
    ["email", "dono@exemplo.com.br", "queued"],
    ["push", "token-push-123", "queued"],
    ["in_app", "user-1", "queued"],
  ]);
  assert.equal(r.entries[0].dispatchKey,
    `142|email|${"dono@exemplo.com.br".length}:dono@exemplo.com.br|` +
    `${r.entries[0].dedupeKey.length}:${r.entries[0].dedupeKey}`);
  assert.equal(r.entries[0].subject, "Obrigação vence em breve: DAS (21/12/2026)");
});

test("G2 canal sem destinatario declarado e pulado e contado, sem inferir", () => {
  const r = planoDespachoAlertas({ messages: messages(),
    recipients: { email: "dono@exemplo.com.br", push: null, inApp: null },
    alreadyQueuedKeys: [] });
  assert.equal(r.entries.length, 1);
  assert.equal(r.skippedNoRecipient, 2);
});

test("G3 ja enfileirada pula; duplicata exata colapsa; conflito lanca", () => {
  const first = planoDespachoAlertas({ messages: messages(), recipients, alreadyQueuedKeys: [] });
  const again = planoDespachoAlertas({ messages: messages(), recipients,
    alreadyQueuedKeys: first.entries.map(e => e.dispatchKey) });
  assert.deepEqual([again.entries.length, again.skippedAlreadyQueued], [0, 3]);
  const m = messages();
  const dup = planoDespachoAlertas({ messages: [...m, m[0]], recipients, alreadyQueuedKeys: [] });
  assert.equal(dup.suppressedDuplicates, 1);
  assert.throws(() => planoDespachoAlertas(
    { messages: [m[0], { ...m[0], body: "outro corpo" }], recipients, alreadyQueuedKeys: [] }),
    RangeError);
});

test("G4 vazio sem erro; entrada nao mutada", () => {
  assert.deepEqual(planoDespachoAlertas({ messages: [], recipients, alreadyQueuedKeys: [] }),
    { entries: [], suppressedDuplicates: 0, skippedAlreadyQueued: 0, skippedNoRecipient: 0 });
  const m = messages(); const snap = JSON.stringify(m);
  planoDespachoAlertas({ messages: m, recipients, alreadyQueuedKeys: [] });
  assert.equal(JSON.stringify(m), snap);
});

test("G5 malformados lancam: destinatario, canal, assunto, extra/ausente", () => {
  const m = messages();
  assert.throws(() => planoDespachoAlertas({ messages: m,
    recipients: { ...recipients, email: "sem-arroba" }, alreadyQueuedKeys: [] }), RangeError);
  assert.throws(() => planoDespachoAlertas({ messages: m,
    recipients: { ...recipients, email: "a@b" }, alreadyQueuedKeys: [] }), RangeError);
  assert.throws(() => planoDespachoAlertas({ messages: m,
    recipients: { ...recipients, push: "curto" }, alreadyQueuedKeys: [] }), RangeError);
  assert.throws(() => planoDespachoAlertas({ messages: m,
    recipients: { ...recipients, inApp: "user 1" }, alreadyQueuedKeys: [] }), RangeError);
  assert.throws(() => planoDespachoAlertas(
    { messages: [{ ...m[0], channel: "sms" }] as never, recipients, alreadyQueuedKeys: [] }),
    TypeError);
  assert.throws(() => planoDespachoAlertas(
    { messages: [{ ...m[0], subject: "DAS\nBcc: x" }], recipients, alreadyQueuedKeys: [] }),
    RangeError);
  assert.throws(() => planoDespachoAlertas(
    { messages: m, recipients, alreadyQueuedKeys: [], extra: 1 } as never), TypeError);
  assert.throws(() => planoDespachoAlertas({ messages: m } as never), TypeError);
});
