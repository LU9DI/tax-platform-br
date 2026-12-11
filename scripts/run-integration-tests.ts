/**
 * Run the full test suite against a real PostgreSQL, with zero silent skips.
 *
 * Database resolution, in order:
 *   1. TAX_TEST_DATABASE_URL / DATABASE_URL if set (CI service container,
 *      local Postgres, Neon branch...). Must be a disposable database.
 *   2. An ephemeral `postgres:16` Docker container on a random loopback
 *      port, removed when the run finishes.
 *   3. Otherwise fail loudly. Integration tests must never pass by skipping.
 *
 * The baseline schema and every migration are applied from scratch
 * (ci-bootstrap + migrate, both idempotent) before the suite runs, and the
 * run fails if the TAP summary reports any skipped or failed test.
 */
import { spawn, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";

const root = new URL("..", import.meta.url).pathname;

function run(command: string, args: string[], env: NodeJS.ProcessEnv): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; process.stdout.write(chunk); });
    child.stderr.on("data", (chunk) => { output += chunk; process.stderr.write(chunk); });
    child.on("close", (code) => resolve({ code: code ?? 1, output }));
    child.on("error", (error) => resolve({ code: 1, output: String(error) }));
  });
}

async function waitForPostgres(url: string, attempts = 60): Promise<void> {
  let last: unknown;
  for (let i = 0; i < attempts; i += 1) {
    const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 2000 });
    try {
      await pool.query("SELECT 1");
      await pool.end();
      return;
    } catch (error) {
      last = error;
      await pool.end().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw last instanceof Error ? last : new Error("PostgreSQL did not become ready");
}

function dockerAvailable(): boolean {
  return spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0;
}

async function startEphemeralPostgres(): Promise<{ url: string; stop: () => void }> {
  const name = `tax-test-pg-${randomUUID().slice(0, 8)}`;
  const started = spawnSync("docker", [
    "run", "-d", "--rm", "--name", name,
    "-e", "POSTGRES_USER=tax",
    "-e", "POSTGRES_PASSWORD=tax-test-only",
    "-e", "POSTGRES_DB=tax_platform_test",
    "-p", "127.0.0.1::5432",
    "postgres:16",
  ], { encoding: "utf8" });
  if (started.status !== 0) {
    throw new Error(`failed to start ephemeral PostgreSQL container: ${started.stderr}`);
  }
  const stop = () => { spawnSync("docker", ["rm", "-f", name], { stdio: "ignore" }); };
  try {
    const portOut = spawnSync("docker", ["port", name, "5432/tcp"], { encoding: "utf8" }).stdout.trim();
    const port = portOut.split(":").pop();
    if (!port) throw new Error(`could not resolve ephemeral PostgreSQL port: ${portOut}`);
    const url = `postgres://tax:tax-test-only@127.0.0.1:${port}/tax_platform_test`;
    await waitForPostgres(url);
    return { url, stop };
  } catch (error) {
    stop();
    throw error;
  }
}

let stopContainer: (() => void) | undefined;
try {
  let url = process.env.TAX_TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (url) {
    console.log("integration tests: using TAX_TEST_DATABASE_URL/DATABASE_URL (must be disposable)");
    await waitForPostgres(url);
  } else if (dockerAvailable()) {
    console.log("integration tests: starting ephemeral postgres:16 container");
    const ephemeral = await startEphemeralPostgres();
    url = ephemeral.url;
    stopContainer = ephemeral.stop;
  } else {
    console.error([
      "integration tests: no database available and Docker not found.",
      "Set TAX_TEST_DATABASE_URL to a disposable PostgreSQL, e.g.:",
      "  docker compose up -d db",
      "  TAX_TEST_DATABASE_URL=postgres://app:app@localhost:5432/app npm run test:integration",
      "Refusing to run with silently skipped integration tests.",
    ].join("\n"));
    process.exit(2);
  }

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: url,
    TAX_TEST_DATABASE_URL: url,
    TAX_REQUIRE_INTEGRATION: "1",
  };

  for (const script of ["scripts/ci-bootstrap.ts", "scripts/migrate.ts"]) {
    const step = await run("npx", ["tsx", script], env);
    if (step.code !== 0) {
      console.error(`integration tests: ${script} failed`);
      process.exit(step.code);
    }
  }

  const testFiles = readdirSync(`${root}tests`)
    .filter((file) => file.endsWith(".test.ts"))
    .sort()
    .map((file) => `tests/${file}`);
  const suite = await run(
    "npx",
    ["tsx", "--test", "--test-reporter=tap", "--test-timeout=180000", ...testFiles],
    env,
  );

  const summary = (label: string) => {
    const match = suite.output.match(new RegExp(`^# ${label} (\\d+)`, "m"));
    return match ? Number(match[1]) : null;
  };
  const tests = summary("tests");
  const pass = summary("pass");
  const fail = summary("fail");
  const skipped = summary("skipped");
  console.log(`integration tests summary: tests=${tests} pass=${pass} fail=${fail} skipped=${skipped}`);

  if (suite.code !== 0 || fail === null || fail > 0) process.exit(suite.code || 1);
  if (skipped === null || skipped > 0) {
    console.error("integration tests: skipped tests are not allowed in this run");
    process.exit(1);
  }
} finally {
  stopContainer?.();
}
