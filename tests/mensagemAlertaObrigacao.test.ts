import { test } from "node:test";
import assert from "node:assert/strict";
import { mensagemAlertaObrigacao } from "../src/domain/mensagemAlertaObrigacao.js";
import { planoNotificacaoAlertas } from "../src/domain/planoNotificacaoAlertas.js";

const plan = () => planoNotificacaoAlertas({
  channels: { email: true, push: false, inApp: true },
  alreadyNotifiedKeys: [],
  alerts: [
    { id: "das-2026-12", title: "DAS", dueDate: "2026-12-21", level: "proxima" },
    { id: "dasn", title: "DASN-SIMEI", dueDate: "2026-05-31", level: "vencida" },
  ],
}).notifications;

test("G1 golden: assunto/corpo texto puro por nivel, data civil DD/MM/AAAA", () => {
  const r = mensagemAlertaObrigacao({ notifications: plan() });
  assert.equal(r.suppressedDuplicates, 0);
  assert.deepEqual(r.messages.map(m => [m.channel, m.subject]), [
    ["email", "Obrigação vencida: DASN-SIMEI (31/05/2026)"],
    ["in_app", "Obrigação vencida: DASN-SIMEI (31/05/2026)"],
    ["email", "Obrigação vence em breve: DAS (21/12/2026)"],
    ["in_app", "Obrigação vence em breve: DAS (21/12/2026)"],
  ]);
  assert.equal(r.messages[2].body,
    'A obrigação "DAS" vence em breve.\nVencimento: 21/12/2026.\n' +
    "Confira os detalhes no painel e, em caso de dúvida, fale com seu contador.");
  assert.ok(r.messages.every(m => !/[<>]/.test(m.subject + m.body)));
});

test("G2 nivel hoje e titulo com caracteres especiais ficam literais", () => {
  const n = planoNotificacaoAlertas({ channels: { email: true, push: false, inApp: false },
    alreadyNotifiedKeys: [],
    alerts: [{ id: "x|1", title: 'Guia "A" & B', dueDate: "2027-01-05", level: "hoje" }] }).notifications;
  const r = mensagemAlertaObrigacao({ notifications: n });
  assert.equal(r.messages[0].subject, 'Obrigação vence hoje: Guia "A" & B (05/01/2027)');
});

test("G3 duplicata exata colapsa; mesma chave com titulo distinto conflita", () => {
  const n = plan();
  const r = mensagemAlertaObrigacao({ notifications: [...n, n[0]] });
  assert.equal(r.suppressedDuplicates, 1);
  assert.equal(r.messages.length, n.length);
  assert.throws(() => mensagemAlertaObrigacao(
    { notifications: [n[0], { ...n[0], title: "Outro" }] }), RangeError);
});

test("G4 vazio sem erro; entrada nao mutada", () => {
  assert.deepEqual(mensagemAlertaObrigacao({ notifications: [] }),
    { messages: [], suppressedDuplicates: 0 });
  const n = plan(); const snap = JSON.stringify(n);
  mensagemAlertaObrigacao({ notifications: n });
  assert.equal(JSON.stringify(n), snap);
});

test("G5 malformados lancam: chave adulterada, canal/nivel/data, extra/ausente", () => {
  const n = plan();
  assert.throws(() => mensagemAlertaObrigacao(
    { notifications: [{ ...n[0], dedupeKey: "adulterada" }] }), RangeError);
  assert.throws(() => mensagemAlertaObrigacao(
    { notifications: [{ ...n[0], channel: "sms" }] } as never), TypeError);
  assert.throws(() => mensagemAlertaObrigacao(
    { notifications: [{ ...n[0], level: "futura" }] } as never), TypeError);
  assert.throws(() => mensagemAlertaObrigacao(
    { notifications: [{ ...n[0], dueDate: "2026-02-30" }] }), RangeError);
  assert.throws(() => mensagemAlertaObrigacao(
    { notifications: [{ ...n[0], title: "DAS\nBcc: x" }] }), RangeError);
  assert.throws(() => mensagemAlertaObrigacao({ notifications: n, extra: 1 } as never), TypeError);
  assert.throws(() => mensagemAlertaObrigacao({} as never), TypeError);
});
