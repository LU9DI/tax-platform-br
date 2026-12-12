import test from "node:test";
import assert from "node:assert/strict";
import { isLocalDatabaseUrl } from "../src/core/db.js";

// Regression: the previous check was /localhost|127\\.0.0.1/ on the whole URL.
// The double-escaped dots never matched "127.0.0.1", so a loopback database
// was treated as remote and pg demanded SSL ("The server does not support
// SSL connections"). CI masked it by using "localhost".
test("loopback database URLs are local, remote ones are not", () => {
  assert.equal(isLocalDatabaseUrl("postgres://tax:tax@localhost:5432/tax_platform_test"), true);
  assert.equal(isLocalDatabaseUrl("postgres://tax:tax@127.0.0.1:5432/tax_platform_test"), true);
  assert.equal(isLocalDatabaseUrl("postgres://tax:tax@[::1]:5432/tax_platform_test"), true);
  assert.equal(isLocalDatabaseUrl("postgres://tax:tax@db.example.com:5432/app"), false);
  // "localhost" inside credentials must not disable TLS for a remote host.
  assert.equal(isLocalDatabaseUrl("postgres://localhost:secret@db.example.com:5432/app"), false);
  assert.equal(isLocalDatabaseUrl("not a url"), false);
});
