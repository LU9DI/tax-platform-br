import { test } from "node:test";
import assert from "node:assert/strict";
import { generalizedEntropy2 } from "../src/domain/generalizedEntropy2.js";

const run = (valuesCents: bigint[], scaleDigits = 6, rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  generalizedEntropy2({ valuesCents, scaleDigits, rounding });

test("G1 igualdade GE2=0", () => {
  const r = run([100n, 100n, 100n]);
  assert.equal(r.numerator, 0n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "equal"); assert.equal(r.scaled, 0n);
  assert.equal(r.isExactScaled, true);
});
test("G2 [0,100] GE2=1/2, CV2=1", () => {
  const r = run([0n, 100n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.cvSquaredNumerator, 1n); assert.equal(r.cvSquaredDenominator, 1n);
  assert.equal(r.zeroCount, 1); assert.equal(r.classification, "unequal");
});
test("G3 [100,200,300] GE2=1/12", () => {
  const r = run([100n, 200n, 300n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 12n);
  assert.equal(r.meanNumerator, 200n); assert.equal(r.meanDenominator, 1n);
  assert.equal(r.sumSquaresCents, 140000n);
});
test("G4 invariancia a ordem e escala", () => {
  const a = run([300n, 100n, 200n]); const b = run([1000n, 2000n, 3000n]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G5 teto (n-1)/2: um detem tudo", () => {
  const r = run([0n, 0n, 0n, 400n]); // (4-1)/2 = 3/2
  assert.equal(r.numerator, 3n); assert.equal(r.denominator, 2n);
});
test("G6 arredondamentos de 1/12 em 2 casas", () => {
  assert.equal(run([100n,200n,300n],2,"truncate").scaled, 8n);
  assert.equal(run([100n,200n,300n],2,"floor").scaled, 8n);
  assert.equal(run([100n,200n,300n],2,"ceil").scaled, 9n);
  assert.equal(run([100n,200n,300n],2,"half-up").scaled, 8n);
  assert.equal(run([100n,200n,300n],2,"half-up").isExactScaled, false);
});
test("G7 empate half-up vs half-even (1/2 em 0 casas)", () => {
  assert.equal(run([0n,100n],0,"half-up").scaled, 1n);
  assert.equal(run([0n,100n],0,"half-even").scaled, 0n);
});
test("G8 varredura 0<=GE2<=(n-1)/2 e CV2=2*GE2", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const vals = Array.from({length: 2 + (seed % 9)}, (_, i) =>
      BigInt((seed * 37 + i * 91) % 500));
    if (vals.every(v => v === 0n)) continue;
    const r = run(vals);
    assert.ok(r.numerator >= 0n);
    // GE2 <= (n-1)/2  <=>  2*num <= (n-1)*den
    assert.ok(2n*r.numerator <= BigInt(r.count-1)*r.denominator);
    assert.equal(2n*r.numerator*r.cvSquaredDenominator,
      r.cvSquaredNumerator*r.denominator);
  }
});
test("G9 malformados", () => {
  assert.throws(() => run([100n]), TypeError);
  assert.throws(() => run([0n, 0n]), RangeError);
  assert.throws(() => run([-1n, 100n]), RangeError);
  assert.throws(() => generalizedEntropy2({ valuesCents: [1n,2n], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => generalizedEntropy2({ valuesCents: [1n,2n], scaleDigits: 2 } as never), TypeError);
  assert.throws(() => generalizedEntropy2({ valuesCents: [1,2] as never, scaleDigits: 2, rounding: "half-up" }), TypeError);
});
