import pg from "pg";
const { Pool } = pg;

let pool: pg.Pool | undefined;
let shuttingDown = false;

const positiveInt = (value: string | undefined, fallback: number, max: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), max) : fallback;
};

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * TLS is skipped only for an exact loopback host. The previous regex
 * matched "localhost" anywhere in the URL, so a remote host such as
 * "localhost.evil.example" (or a password containing the word) would
 * silently disable TLS for a production database connection.
 */
export function isLoopbackDatabaseUrl(url: string): boolean {
  try {
    return LOOPBACK_HOSTS.has(new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, ""));
  } catch {
    return false;
  }
}

/** Alias mantido para os testes de integração (PR #50). */
export const isLocalDatabaseUrl = isLoopbackDatabaseUrl;

export function initDb() {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is required");

    const isLocal = isLoopbackDatabaseUrl(url);
    // pg warns about legacy sslmode aliases when they are left inside the
    // connection string. TLS policy is configured explicitly below instead.
    const connectionUrl = (() => {
      try {
        const parsed = new URL(url);
        // pg lets connection-string params override explicit config, so
        // strip anything that could undo the TLS/timeout policy below.
        for (const key of ["sslmode", "uselibpqcompat", "ssl", "host", "statement_timeout", "query_timeout"]) {
          parsed.searchParams.delete(key);
        }
        return parsed.toString();
      } catch {
        return url;
      }
    })();
    pool = new Pool({
      connectionString: connectionUrl,
      ssl: isLocal ? false : { rejectUnauthorized: true },
      max: positiveInt(process.env.PG_POOL_MAX, 5, 50),
      connectionTimeoutMillis: positiveInt(process.env.PG_CONNECT_TIMEOUT_MS, 10000, 60000),
      idleTimeoutMillis: positiveInt(process.env.PG_IDLE_TIMEOUT_MS, 30000, 300000),
      maxUses: positiveInt(process.env.PG_MAX_USES, 5000, 100000),
      // Bound runaway queries server-side and client-side.
      statement_timeout: positiveInt(process.env.PG_STATEMENT_TIMEOUT_MS, 30000, 300000),
      query_timeout: positiveInt(process.env.PG_QUERY_TIMEOUT_MS, 35000, 300000),
      allowExitOnIdle: false,
    });
    pool.on("error", (error) =>
      console.error(JSON.stringify({ event: "db.pool_error", error: error.message }))
    );
  }

  return pool;
}

export async function closeDb() {
  if (!pool || shuttingDown) return;
  shuttingDown = true;
  const current = pool;
  pool = undefined;
  try {
    await current.end();
  } finally {
    shuttingDown = false;
  }
}
