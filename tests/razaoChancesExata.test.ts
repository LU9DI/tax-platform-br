import { test } from "node:test";
import assert from "node:assert/strict";
import { razaoChancesExata } from "../src/domain/razaoChancesExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  razaoChancesExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 acima de 1: 8/8/2/2 OR=16", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,16n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"above-one"); assert.equal(r.total,20n);
  assert.equal(r.inverseNumerator,1n); assert.equal(r.inverseDenominator,16n);
  assert.equal(r.oddsPositiveNumerator,4n); assert.equal(r.oddsPositiveDenominator,1n);
  assert.equal(r.scaled,16000000n); assert.equal(r.isExactScaled,true);
});
test("G2 abaixo de 1: 2/2/8/8 OR=1/16", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,16n);
  assert.equal(r.classification,"below-one");
  assert.equal(r.inverseNumerator,16n); assert.equal(r.inverseDenominator,1n);
  assert.equal(r.scaled,62500n); assert.equal(r.isExactScaled,true);
});
test("G3 OR=1 valido: 5/5/5/5", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"equal-one"); assert.equal(r.scaled,1000000n);
});
test("G4 TP=0: OR=0 valido, inverso nulo", () => {
  const r = run(0n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.inverseNumerator,null); assert.equal(r.inverseDenominator,null);
  assert.equal(r.classification,"below-one");
});
test("G5 escala x10 nas contagens => OR invariante", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,100n*a.rawNumerator);
});
test("G6 assimetrico 9/3/6/1: OR=9/2, raw 27/6", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,9n); assert.equal(r.denominator,2n);
  assert.equal(r.rawNumerator,27n); assert.equal(r.rawDenominator,6n);
  assert.equal(r.scaled,4500000n); assert.equal(r.isExactScaled,true);
});
test("G7 arredondamento: OR=3/2 e 5/2 na escala 0", () => {
  assert.equal(run(3n,1n,1n,2n,0,"truncate").scaled,1n);
  assert.equal(run(3n,1n,1n,2n,0,"floor").scaled,1n);
  assert.equal(run(3n,1n,1n,2n,0,"ceil").scaled,2n);
  assert.equal(run(3n,1n,1n,2n,0,"half-up").scaled,2n);
  assert.equal(run(3n,1n,1n,2n,0,"half-even").scaled,2n);
  assert.equal(run(5n,1n,1n,2n,0,"half-up").scaled,3n);
  assert.equal(run(5n,1n,1n,2n,0,"half-even").scaled,2n);
  assert.equal(run(3n,1n,1n,2n,0,"half-up").isExactScaled,false);
});
test("G8 identidade OR*inverso=1 e OR=(TP*TN)/(FP*FN)", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator*r.inverseNumerator!, r.denominator*r.inverseDenominator!);
  assert.equal(r.numerator*r.rawDenominator, r.denominator*r.rawNumerator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(8n,8n,0n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,0n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>razaoChancesExata({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
