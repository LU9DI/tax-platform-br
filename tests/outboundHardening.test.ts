import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSentinelUrl } from "../src/integrations/sentinel.js";
import { readCappedText } from "../src/services/acquisitionProvider.js";

test("sentinel URL requires https outside loopback", () => {
  assert.equal(validateSentinelUrl("https://sentinel.example.com"), "https://sentinel.example.com");
  assert.equal(validateSentinelUrl("https://sentinel.example.com/"), "https://sentinel.example.com");
  assert.equal(validateSentinelUrl("https://sentinel.example.com/base"), "https://sentinel.example.com/base");
  assert.equal(validateSentinelUrl("http://sentinel.example.com"), null);
  assert.equal(validateSentinelUrl("http://169.254.169.254/latest/meta-data"), null);
  assert.equal(validateSentinelUrl("http://localhost:8787"), "http://localhost:8787");
  assert.equal(validateSentinelUrl("http://127.0.0.1:8787"), "http://127.0.0.1:8787");
  assert.equal(validateSentinelUrl("http://[::1]:8787"), "http://[::1]:8787");
});

test("sentinel URL rejects credentials, query, fragment and garbage", () => {
  assert.equal(validateSentinelUrl("https://user:pass@sentinel.example.com"), null);
  assert.equal(validateSentinelUrl("https://sentinel.example.com/?next=/x"), null);
  assert.equal(validateSentinelUrl("https://sentinel.example.com/#frag"), null);
  assert.equal(validateSentinelUrl("https://sentinel.example.com/?"), null);
  assert.equal(validateSentinelUrl("https://sentinel.example.com/#"), null);
  assert.equal(validateSentinelUrl("ftp://sentinel.example.com"), null);
  assert.equal(validateSentinelUrl("not a url"), null);
  assert.equal(validateSentinelUrl(""), null);
});

test("provider response reader enforces the byte cap while streaming", async () => {
  const small = new Response("hello");
  assert.equal(await readCappedText(small, 10), "hello");

  const big = new Response("x".repeat(100));
  await assert.rejects(() => readCappedText(big, 10), /too large/);
});

test("provider response reader rejects an oversized declared length up front", async () => {
  const res = new Response("ok", { headers: { "content-length": "999999" } });
  await assert.rejects(() => readCappedText(res, 10), /too large/);
});
