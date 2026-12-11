import { test } from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/middleware/rateLimit.js";

function run(limiter: ReturnType<typeof createRateLimiter>, ip: string, path = "/api/tax") {
  let status = 200;
  let nextCalled = false;
  const headers: Record<string, string> = {};
  const req = { ip, path } as any;
  const res = {
    setHeader(name: string, value: string) {
      headers[name] = value;
    },
    status(code: number) {
      status = code;
      return this;
    },
    json() {
      return this;
    },
  } as any;
  limiter(req, res, () => {
    nextCalled = true;
  });
  return { status, nextCalled, headers };
}

test("requests under the limit pass and over it are rejected", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, apiMax: 2, authMax: 1, maxBuckets: 100 });
  assert.equal(run(limiter, "1.1.1.1").nextCalled, true);
  assert.equal(run(limiter, "1.1.1.1").nextCalled, true);
  const third = run(limiter, "1.1.1.1");
  assert.equal(third.nextCalled, false);
  assert.equal(third.status, 429);
  assert.ok(third.headers["Retry-After"]);
});

test("auth paths use the stricter auth limit", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, apiMax: 100, authMax: 1, maxBuckets: 100 });
  assert.equal(run(limiter, "2.2.2.2", "/api/auth/login").nextCalled, true);
  assert.equal(run(limiter, "2.2.2.2", "/api/auth/login").status, 429);
  // Same IP still has its separate API bucket.
  assert.equal(run(limiter, "2.2.2.2", "/api/tax").nextCalled, true);
});

test("bucket map is hard-capped under IP churn within one window", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, apiMax: 100, authMax: 100, maxBuckets: 3 });
  assert.equal(run(limiter, "10.0.0.1").nextCalled, true);
  assert.equal(run(limiter, "10.0.0.2").nextCalled, true);
  assert.equal(run(limiter, "10.0.0.3").nextCalled, true);
  // A fourth distinct IP cannot grow the map; it is rejected instead.
  const fourth = run(limiter, "10.0.0.4");
  assert.equal(fourth.nextCalled, false);
  assert.equal(fourth.status, 429);
  // Already-tracked IPs keep working.
  assert.equal(run(limiter, "10.0.0.1").nextCalled, true);
});
