import { test } from "node:test";
import assert from "node:assert/strict";
import { configuredPublicBase, publicBaseUrl } from "../src/core/publicSite.js";

test("configured public base must be a clean http(s) URL", () => {
  assert.equal(configuredPublicBase("https://tax.example.com/"), "https://tax.example.com");
  assert.equal(configuredPublicBase("https://tax.example.com/app"), "https://tax.example.com/app");
  assert.equal(configuredPublicBase("javascript:alert(1)"), null);
  assert.equal(configuredPublicBase("https://user:pass@tax.example.com"), null);
  assert.equal(configuredPublicBase("https://tax.example.com/?x=1"), null);
  assert.equal(configuredPublicBase("not a url"), null);
  assert.equal(configuredPublicBase(undefined), null);
});

test("host fallback only accepts syntactically valid hostnames", () => {
  assert.equal(publicBaseUrl(undefined, "https", "tax.example.com"), "https://tax.example.com");
  assert.equal(publicBaseUrl(undefined, "http", "localhost:3000"), "http://localhost:3000");
  assert.equal(publicBaseUrl(undefined, "https", 'evil.com"><script>'), "");
  assert.equal(publicBaseUrl(undefined, "https", "evil.com/path"), "");
  assert.equal(publicBaseUrl(undefined, "https", "user@evil.com"), "");
  assert.equal(publicBaseUrl(undefined, "https", undefined), "");
});

test("configured base wins over the request host", () => {
  assert.equal(
    publicBaseUrl("https://tax.example.com", "https", "other.example.com"),
    "https://tax.example.com",
  );
  // Invalid configuration falls back to a valid host instead of breaking SEO.
  assert.equal(publicBaseUrl("::bad::", "https", "tax.example.com"), "https://tax.example.com");
});
