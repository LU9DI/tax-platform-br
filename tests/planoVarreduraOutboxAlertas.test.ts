import { test } from "node:test";
import assert from "node:assert/strict";
import { planoVarreduraOutboxAlertas } from "../src/domain/planoVarreduraOutboxAlertas.js";

const nowIso = "2026-12-11T22:00:00Z";
const entry = (k: string, status: "queued" | "retry_scheduled" | "sent" | "dead") =>
  ({ dispatchKey: k, channel: "email" as const, status,
     attempt: status === "queued" ? 0 : 1,
     nextAttemptAtIso: status === "retry_scheduled" ? "2026-12-11T22:05:00Z" : null });
const claim = (k: string, e: string) =>
  ({ dispatchKey: k, workerId: "worker-a", claimedAtIso: "2026-12-11T21:55:00Z", expiresAtIso: e });
const active = (k: string) => claim(k, "2026-12-11T22:03:00Z");

test("G1 golden: ativo sobre pendente mantido; expirado removido", () => {
  const out = planoVarreduraOutboxAlertas({ nowIso,
    entries: [entry("k1", "queued"), entry("k2", "retry_scheduled")],
    existingClaims: [active("k1"), claim("k2", "2026-12-11T21:59:00Z")] });
  assert.deepEqual(out.keepKeys, ["k1"]);
  assert.deepEqual(out.remove, [{ dispatchKey: "k2", reason: "expired" }]);
  assert.deepEqual(out.counts, { entries: 2, claims: 2, remove: 1, keep: 1,
    expired: 1, orphan: 0, terminalEntry: 0 });
});

test("G2 orfao e entrada final removidos mesmo com lease ativo; precedencia", () => {
  const out = planoVarreduraOutboxAlertas({ nowIso,
    entries: [entry("sent1", "sent"), entry("dead1", "dead")],
    existingClaims: [active("ghost"), active("sent1"),
      claim("dead1", "2026-12-11T21:59:00Z")] });
  assert.deepEqual(out.remove, [
    { dispatchKey: "ghost", reason: "orphan" },
    { dispatchKey: "sent1", reason: "terminal_entry" },
    { dispatchKey: "dead1", reason: "terminal_entry" }]);
  assert.equal(out.counts.keep, 0);
});

test("G3 fronteira inclusive: expiresAt == now e expirado", () => {
  const out = planoVarreduraOutboxAlertas({ nowIso,
    entries: [entry("k1", "queued")], existingClaims: [claim("k1", nowIso)] });
  assert.deepEqual(out.remove, [{ dispatchKey: "k1", reason: "expired" }]);
});

test("G4 vazio, ordem dos claims e nao-mutacao", () => {
  const input = { nowIso, entries: [entry("a", "queued"), entry("b", "queued")],
    existingClaims: [claim("b", "2026-12-11T21:59:00Z"), active("a")] };
  const snapshot = JSON.stringify(input);
  const out = planoVarreduraOutboxAlertas(input);
  assert.deepEqual(out.remove.map((r) => r.dispatchKey), ["b"]);
  assert.deepEqual(out.keepKeys, ["a"]);
  assert.equal(JSON.stringify(input), snapshot);
  assert.deepEqual(planoVarreduraOutboxAlertas({ nowIso, entries: [], existingClaims: [] }).counts,
    { entries: 0, claims: 0, remove: 0, keep: 0, expired: 0, orphan: 0, terminalEntry: 0 });
});

test("G5 malformados rejeitados antes de qualquer decisao", () => {
  const bad: unknown[] = [
    { nowIso, entries: [], existingClaims: [], extra: 1 },
    { nowIso, entries: [entry("k", "queued"), entry("k", "queued")], existingClaims: [] },
    { nowIso, entries: [{ ...entry("k", "queued"), attempt: 1 }], existingClaims: [] },
    { nowIso, entries: [], existingClaims: [active("k"), active("k")] },
    { nowIso, entries: [], existingClaims: [{ ...active("k"), expiresAtIso: "2026-12-11T21:55:00Z" }] },
    { nowIso: "2026-12-11 22:00:00", entries: [], existingClaims: [] },
  ];
  for (const b of bad)
    assert.throws(() => planoVarreduraOutboxAlertas(b as never));
});
