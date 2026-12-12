import test from "node:test";
import assert from "node:assert/strict";

// Database integration tests guard themselves with
// `{ skip: !process.env.TAX_TEST_DATABASE_URL }`. That is convenient locally,
// but in CI (or an explicit integration run) a missing variable must be a
// failure, not a green run that proved nothing about the database.
test("integration database is configured when integration tests are required", () => {
  const required = process.env.CI === "true" || process.env.TAX_REQUIRE_INTEGRATION === "1";
  if (!required) return;
  assert.ok(
    process.env.TAX_TEST_DATABASE_URL,
    "TAX_TEST_DATABASE_URL must be set in CI / TAX_REQUIRE_INTEGRATION=1 runs; " +
      "otherwise every database integration test silently skips",
  );
});
