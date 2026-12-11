import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCorsOrigins } from "../src/core/corsOrigins.js";

test("valid exact origins are kept and deduplicated", () => {
  assert.deepEqual(parseCorsOrigins("https://app.example.com, https://app.example.com"), [
    "https://app.example.com",
  ]);
  assert.deepEqual(parseCorsOrigins("http://localhost:5173"), ["http://localhost:5173"]);
  assert.deepEqual(parseCorsOrigins(undefined), []);
  assert.deepEqual(parseCorsOrigins(""), []);
});

test("wildcard and malformed entries never widen access", () => {
  assert.deepEqual(parseCorsOrigins("*"), []);
  assert.deepEqual(parseCorsOrigins("https://*.example.com"), []);
  assert.deepEqual(parseCorsOrigins("*,https://app.example.com"), ["https://app.example.com"]);
  assert.deepEqual(parseCorsOrigins("not a url"), []);
  assert.deepEqual(parseCorsOrigins("javascript:alert(1)"), []);
  assert.deepEqual(parseCorsOrigins("https://user:pass@app.example.com"), []);
  assert.deepEqual(parseCorsOrigins("https://app.example.com/path"), []);
  assert.deepEqual(parseCorsOrigins("https://app.example.com/?x=1"), []);
});
