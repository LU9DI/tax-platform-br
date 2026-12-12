import { test } from "node:test";
import assert from "node:assert/strict";
import { diferencaChancesExata } from "../src/domain/diferencaChancesExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  diferencaChancesExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 OD=4-1/4=15/4", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,15n); assert.equal(r.denominator,4n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.oddsPositiveNumerator,4n); assert.equal(r.oddsPositiveDenominator,1n);
  assert.equal(r.oddsNegativeNumerator,1n); assert.equal(r.oddsNegativeDenominator,4n);
  assert.equal(r.scaled,3750000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo: 2/2/8/8 OD=1/4-4=-15/4", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-15n); assert.equal(r.denominator,4n);
  assert.equal(r.classification,"negative");
  assert.equal(r.scaled,-3750000n); assert.equal(r.isExactScaled,true);
});
test("G3 zero valido: 5/5/5/5", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
});
test("G4 TP=0: OD=-1 valido", () => {
  const r = run(0n,5n,5n,5n);
  assert.equal(r.numerator,-1n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"negative");
});
test("G5 escala x10 nas contagens => OD invariante", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,100n*a.rawNumerator);
  assert.equal(b.rawDenominator,100n*a.rawDenominator);
});
test("G6 assimetrico 9/3/6/1: OD=9-2=7, raw 21/3", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,1n);
  assert.equal(r.rawNumerator,21n); assert.equal(r.rawDenominator,3n);
  assert.equal(r.scaled,7000000n); assert.equal(r.isExactScaled,true);
});
test("G7 arredondamento com sinal: OD=3/2 e -3/2 na escala 0", () => {
  assert.equal(run(3n,1n,0n,2n,0,"truncate").scaled,1n);
  assert.equal(run(3n,1n,0n,2n,0,"floor").scaled,1n);
  assert.equal(run(3n,1n,0n,2n,0,"ceil").scaled,2n);
  assert.equal(run(3n,1n,0n,2n,0,"half-up").scaled,2n);
  assert.equal(run(3n,1n,0n,2n,0,"half-even").scaled,2n);
  assert.equal(run(0n,2n,3n,1n,0,"truncate").scaled,-1n);
  assert.equal(run(0n,2n,3n,1n,0,"floor").scaled,-2n);
  assert.equal(run(0n,2n,3n,1n,0,"ceil").scaled,-1n);
  assert.equal(run(0n,2n,3n,1n,0,"half-up").scaled,-2n);
  assert.equal(run(0n,2n,3n,1n,0,"half-even").scaled,-2n);
  assert.equal(run(3n,1n,0n,2n,0,"half-up").isExactScaled,false);
});
test("G8 identidade OD=chancePos-chanceNeg, sinal de TP*TN-FP*FN", () => {
  const r=run(9n,3n,6n,1n);
  // num/den = opNum/opDen - onNum/onDen (produtos cruzados)
  const lhs = r.numerator*r.oddsPositiveDenominator*r.oddsNegativeDenominator;
  const rhs = (r.oddsPositiveNumerator*r.oddsNegativeDenominator
    - r.oddsNegativeNumerator*r.oddsPositiveDenominator)*r.denominator;
  assert.equal(lhs, rhs);
  assert.equal(r.rawNumerator, 9n*3n-6n*1n);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(8n,8n,2n,0n), RangeError);
  assert.throws(()=>run(8n,0n,2n,2n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>diferencaChancesExata({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
