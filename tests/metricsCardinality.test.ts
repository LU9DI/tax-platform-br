import { test } from "node:test";
import assert from "node:assert/strict";
import { metricsMiddleware, metricsRouteKey, metricsSnapshot } from "../src/core/metrics.js";

test("id-like path segments collapse to :id", () => {
  assert.equal(
    metricsRouteKey("/api/companies/123e4567-e89b-42d3-a456-426614174000"),
    "/api/companies/:id",
  );
  assert.equal(metricsRouteKey("/api/tax/rules/2027"), "/api/tax/rules/:id");
  assert.equal(metricsRouteKey("/api/tax/rules"), "/api/tax/rules");
});

test("route keys are length-bounded", () => {
  assert.equal(metricsRouteKey(`/${"a".repeat(500)}`).length, 200);
});

test("distinct route keys are hard-capped with an overflow bucket", () => {
  const run = (path: string) => {
    let finish: (() => void) | undefined;
    const req = { path } as any;
    const res = {
      statusCode: 200,
      on(event: string, cb: () => void) {
        if (event === "finish") finish = cb;
      },
    } as any;
    metricsMiddleware(req, res, () => undefined);
    finish?.();
  };
  for (let i = 0; i < 250; i++) run(`/probe-${i}`);
  const snapshot = metricsSnapshot();
  const keys = Object.keys(snapshot.routes);
  assert.ok(keys.length <= 201, `expected capped keys, got ${keys.length}`);
  assert.ok(snapshot.routes["__other__"], "overflow bucket exists");
  assert.ok(snapshot.routes["__other__"].count >= 50);
});
