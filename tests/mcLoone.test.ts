import { test } from "node:test";
import assert from "node:assert/strict";
import { mcLoone } from "../src/domain/mcLoone.js";

const run = (valuesCents: bigint[], scaleDigits = 6, rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  mcLoone({ valuesCents, scaleDigits, rounding });

test("G1 igualdade McLoone=1", () => {
  const r = run([100n, 100n, 100n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "at-median"); assert.equal(r.belowCount, 0);
});
test("G2 [0,100,200] mediana 100, abaixo soma 0 => 0", () => {
  const r = run([0n, 100n, 200n]);
  assert.equal(r.numerator, 0n); assert.equal(r.belowCount, 1);
  assert.equal(r.deficitNumerator, 100n); assert.equal(r.gapNumerator, 1n);
});
test("G3 [50,100,200] = 50/(1*100)=1/2", () => {
  const r = run([50n, 100n, 200n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.medianNumerator, 100n);
});
test("G4 n par mediana racional: [0,100,200,300] med 150, abaixo 0+100 => 100/300=1/3", () => {
  const r = run([0n, 100n, 200n, 300n]);
  assert.equal(r.medianNumerator, 150n); assert.equal(r.belowCount, 2);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 3n);
});
test("G5 invariancia a ordem e escala; entrada nao mutada", () => {
  const input = [300n, 50n, 100n];
  const a = run(input); const b = run([500n, 1000n, 3000n]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
  assert.deepEqual(input, [300n, 50n, 100n]);
});
test("G6 ninguem abaixo (mediana>0) =1 mesmo com topo maior", () => {
  const r = run([100n, 100n, 900n]);
  assert.equal(r.numerator, 1n); assert.equal(r.belowCount, 0);
});
test("G7 arredondamentos de 1/3 em 2 casas e empate 1/2 em 0", () => {
  assert.equal(run([0n,100n,200n,300n],2,"truncate").scaled, 33n);
  assert.equal(run([0n,100n,200n,300n],2,"ceil").scaled, 34n);
  assert.equal(run([0n,100n,200n,300n],2,"half-up").isExactScaled, false);
  assert.equal(run([50n,100n,200n],0,"half-up").scaled, 1n);
  assert.equal(run([50n,100n,200n],0,"half-even").scaled, 0n);
});
test("G8 varredura 0<=McLoone<=1 e gap=1-McLoone", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const vals = Array.from({length: 2 + (seed % 9)}, (_, i) =>
      BigInt(10 + ((seed * 37 + i * 91) % 500)));
    const r = run(vals);
    assert.ok(r.numerator >= 0n && r.numerator <= r.denominator);
    assert.equal((r.denominator-r.numerator)*r.gapDenominator,
      r.gapNumerator*r.denominator);
  }
});
test("G9 malformados", () => {
  assert.throws(() => run([100n]), TypeError);
  assert.throws(() => run([0n, 0n, 100n]), RangeError); // mediana 0
  assert.throws(() => run([-1n, 100n]), RangeError);
  assert.throws(() => mcLoone({ valuesCents: [1n,2n], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => mcLoone({ valuesCents: [1n,2n], scaleDigits: 2 } as never), TypeError);
  assert.throws(() => mcLoone({ valuesCents: [1,2] as never, scaleDigits: 2, rounding: "half-up" }), TypeError);
});
