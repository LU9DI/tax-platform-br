import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";

// Malformed company id on dashboard routes must be a clean 404
// ("company not found"), never a leaked PostgreSQL error message
// ("invalid input syntax for type uuid") or a generic 500.

const databaseUrl = process.env.TAX_TEST_DATABASE_URL;
const skip = !databaseUrl;
const port = 21000 + Math.floor(Math.random() * 8000);
const base = `http://127.0.0.1:${port}`;

let server: ChildProcess | undefined;

async function api(path: string, options: { method?: string; token?: string; body?: unknown } = {}) {
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* non-JSON body */ }
  return { status: response.status, json, text };
}

before(async () => {
  if (skip) return;
  server = spawn("node_modules/.bin/tsx", ["server.ts"], {
    detached: true,
    cwd: new URL("..", import.meta.url).pathname,
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      JWT_SECRET: `dashboard-uuid-test-${randomUUID()}`,
      OBLIGATION_AUTOMATION_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const health = await api("/api/health");
      if (health.status === 200 && health.json?.database === "ok") break;
    } catch { /* server not up yet */ }
    if (Date.now() > deadline) throw new Error("server did not become healthy");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
});

after(() => {
  if (server?.pid) {
    try { process.kill(-server.pid, "SIGTERM"); } catch { server.kill("SIGTERM"); }
  }
});

test("dashboard with malformed company id returns 404 without leaking database errors", { skip }, async () => {
  const email = `dashboard-uuid-${randomUUID()}@example.com`;
  const registered = await api("/api/auth/register", {
    method: "POST",
    body: { email, password: "senha-teste-uuid-1212" },
  });
  assert.equal(registered.status, 201);
  const token = registered.json.token as string;
  assert.ok(token);

  for (const path of [
    "/api/dashboard/nao-uuid",
    "/api/dashboard/nao-uuid/mei",
    "/api/dashboard/nao-uuid/analytics",
    "/api/dashboard/nao-uuid/calendar",
  ]) {
    const result = await api(path, { token });
    assert.ok(
      result.status === 400 || result.status === 404,
      `${path} expected 400/404, got ${result.status}: ${result.text}`,
    );
    assert.doesNotMatch(result.text, /invalid input syntax|uuid:/i);
  }
});
