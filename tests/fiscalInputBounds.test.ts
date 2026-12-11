import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFiscalText, parseRawData } from "../src/core/fiscalDocumentInput.js";

test("fiscal text fields are trimmed and bounded per field", () => {
  assert.equal(parseFiscalText("  NF-e  ", "documentType"), "NF-e");
  assert.equal(parseFiscalText("", "documentType"), null);
  assert.equal(parseFiscalText(null, "accessKey"), null);
  assert.equal(parseFiscalText(undefined, "series"), null);
  assert.equal(parseFiscalText("x".repeat(60), "documentType"), "x".repeat(60));
  assert.equal(parseFiscalText("x".repeat(61), "documentType"), undefined);
  assert.equal(parseFiscalText("x".repeat(501), "classificationBasis"), undefined);
});

test("non-string fiscal text values are rejected, not stringified", () => {
  assert.equal(parseFiscalText({ evil: true }, "accessKey"), undefined);
  assert.equal(parseFiscalText(12345, "documentNumber"), undefined);
  assert.equal(parseFiscalText(["a"], "source"), undefined);
});

test("raw data must be a bounded JSON object", () => {
  assert.deepEqual(parseRawData(undefined), {});
  assert.deepEqual(parseRawData(null), {});
  assert.deepEqual(parseRawData({ a: 1 }), { a: 1 });
  assert.equal(parseRawData([1, 2, 3]), undefined);
  assert.equal(parseRawData("string"), undefined);
  assert.equal(parseRawData({ blob: "x".repeat(70000) }), undefined);
});
