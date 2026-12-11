import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeCsvCell, UUID_PATTERN } from "../src/core/csv.js";

test("csv cells are quoted and embedded quotes doubled", () => {
  assert.equal(escapeCsvCell("plain"), '"plain"');
  assert.equal(escapeCsvCell('a"b'), '"a""b"');
  assert.equal(escapeCsvCell(null), '""');
  assert.equal(escapeCsvCell(undefined), '""');
  assert.equal(escapeCsvCell(42), '"42"');
});

test("formula-leading cells are neutralized with a leading quote", () => {
  for (const payload of ["=2+5", "+2+5", "-2+5", "@SUM(A1:A9)", "\t=2+5", "\r=2+5", " =2+5", "\n=2+5", "\u00a0=2+5", "\ufeff=2+5"]) {
    assert.equal(escapeCsvCell(payload), `"'${payload}"`, payload);
  }
  // JSON payloads and ordinary text are untouched.
  assert.equal(escapeCsvCell('{"a":1}'), '"{""a"":1}"');
  assert.equal(escapeCsvCell("mei"), '"mei"');
});

test("uuid pattern accepts real uuids and rejects header-breaking input", () => {
  assert.equal(UUID_PATTERN.test("123e4567-e89b-42d3-a456-426614174000"), true);
  assert.equal(UUID_PATTERN.test('x"; filename="evil.csv'), false);
  assert.equal(UUID_PATTERN.test("../../etc/passwd"), false);
  assert.equal(UUID_PATTERN.test(""), false);
});
