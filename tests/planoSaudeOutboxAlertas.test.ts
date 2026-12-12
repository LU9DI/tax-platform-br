import { test } from "node:test";
import assert from "node:assert/strict";
import { planoSaudeOutboxAlertas } from "../src/domain/planoSaudeOutboxAlertas.js";

const nowIso = "2026-12-11T22:00:00Z";
const entry = (k: string, status: "queued" | "retry_scheduled" | "sent" | "dead",
  next: string | null = null) =>
  ({ dispatchKey: k, channel: "email" as const, status,
     attempt: status === "queued" ? 0 : 1,
     nextAttemptAtIso: status === "retry_scheduled" ? (next ?? "2026-12-11T22:05:00Z") : null });
const claim = (k: string, e: string) =>
  ({ dispatchKey: k, workerId: "worker-a", claimedAtIso: "2026-12-11T21:55:00Z", expiresAtIso: e });

test("G1 golden: pronta/bloqueada/aguardando/final e despertar agora", () => {
  const out = planoSaudeOutboxAlertas({ nowIso,
    entries: [entry("ready", "queued"), entry("blocked", "queued"),
      entry("wait", "retry_scheduled"), entry("done", "sent")],
    existingClaims: [claim("blocked", "2026-12-11T22:03:00Z")] });
  assert.deepEqual(out.readyKeys, ["ready"]);
  assert.deepEqual(out.blockedKeys, ["blocked"]);
  assert.deepEqual(out.waitingKeys, ["wait"]);
  assert.deepEqual(out.terminalKeys, ["done"]);
  assert.equal(out.nextWakeAtIso, "2026-12-11T22:00:00.000Z");
  assert.deepEqual(out.counts, { entries: 4, queued: 2, retryScheduled: 1,
    sent: 1, dead: 0, ready: 1, blocked: 1, waiting: 1, terminal: 1,
    claims: 1, activeClaims: 1, expiredClaims: 0, orphanClaims: 0, terminalClaims: 0 });
});

test("G2 sem pronta: despertar é o menor entre retry futura e fim do lease", () => {
  const out = planoSaudeOutboxAlertas({ nowIso,
    entries: [entry("blocked", "queued"),
      entry("wait", "retry_scheduled", "2026-12-11T22:10:00Z")],
    existingClaims: [claim("blocked", "2026-12-11T22:03:00Z")] });
  assert.equal(out.nextWakeAtIso, "2026-12-11T22:03:00.000Z");
  const onlyWait = planoSaudeOutboxAlertas({ nowIso,
    entries: [entry("wait", "retry_scheduled", "2026-12-11T22:10:00Z")],
    existingClaims: [] });
  assert.equal(onlyWait.nextWakeAtIso, "2026-12-11T22:10:00.000Z");
});

test("G3 fronteiras inclusivas: retry == now pronta; lease == now expirado", () => {
  const out = planoSaudeOutboxAlertas({ nowIso,
    entries: [entry("due", "retry_scheduled", nowIso)],
    existingClaims: [claim("due", nowIso)] });
  assert.deepEqual(out.readyKeys, ["due"]);
  assert.equal(out.counts.expiredClaims, 1);
  assert.equal(out.counts.activeClaims, 0);
});

test("G4 claims orfao/final, vazio sem despertar e nao-mutacao", () => {
  const input = { nowIso, entries: [entry("done", "dead")],
    existingClaims: [claim("ghost", "2026-12-11T22:03:00Z"),
      claim("done", "2026-12-11T22:03:00Z")] };
  const snapshot = JSON.stringify(input);
  const out = planoSaudeOutboxAlertas(input);
  assert.deepEqual(out.orphanClaimKeys, ["ghost"]);
  assert.equal(out.counts.terminalClaims, 1);
  assert.equal(out.nextWakeAtIso, null);
  assert.equal(JSON.stringify(input), snapshot);
  const empty = planoSaudeOutboxAlertas({ nowIso, entries: [], existingClaims: [] });
  assert.equal(empty.nextWakeAtIso, null);
  assert.equal(empty.counts.entries, 0);
});

test("G5 malformados rejeitados antes de qualquer classificacao", () => {
  const bad: unknown[] = [
    { nowIso, entries: [], existingClaims: [], extra: 1 },
    { nowIso, entries: [entry("k", "queued"), entry("k", "queued")], existingClaims: [] },
    { nowIso, entries: [{ ...entry("k", "queued"), attempt: 1 }], existingClaims: [] },
    { nowIso, entries: [], existingClaims: [claim("k", "2026-12-11T22:03:00Z"),
      claim("k", "2026-12-11T22:03:00Z")] },
    { nowIso, entries: [], existingClaims: [{ ...claim("k", "2026-12-11T22:03:00Z"),
      expiresAtIso: "2026-12-11T21:55:00Z" }] },
    { nowIso: "2026-12-11 22:00:00", entries: [], existingClaims: [] },
  ];
  for (const b of bad)
    assert.throws(() => planoSaudeOutboxAlertas(b as never));
});
