import { test } from "node:test";
import assert from "node:assert/strict";
import { isLoopbackDatabaseUrl } from "../src/core/db.js";

test("exact loopback hosts skip TLS", () => {
  assert.equal(isLoopbackDatabaseUrl("postgres://u:p@localhost:5432/db"), true);
  assert.equal(isLoopbackDatabaseUrl("postgres://u:p@127.0.0.1:5432/db"), true);
  assert.equal(isLoopbackDatabaseUrl("postgres://u:p@[::1]:5432/db"), true);
});

test("remote hosts containing the word localhost still require TLS", () => {
  assert.equal(isLoopbackDatabaseUrl("postgres://u:p@localhost.evil.example:5432/db"), false);
  assert.equal(isLoopbackDatabaseUrl("postgres://u:p@db-localhost.example.com/db"), false);
  assert.equal(isLoopbackDatabaseUrl("postgres://u:localhost@db.example.com/db"), false);
  assert.equal(isLoopbackDatabaseUrl("postgres://u:p@db.example.com/localhost"), false);
});

test("unparseable URLs fail closed (TLS required)", () => {
  assert.equal(isLoopbackDatabaseUrl("not a url"), false);
  assert.equal(isLoopbackDatabaseUrl(""), false);
});
