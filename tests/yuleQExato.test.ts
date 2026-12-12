import { test } from "node:test";
import assert from "node:assert/strict";
import { yuleQExato } from "../src/domain/yuleQExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  yuleQExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 Q=(64-4)/(64+4)=15/17", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,15n); assert.equal(r.denominator,17n);
  assert.equal(r.classification,"positive"); assert.equal(r.isBoundary,false);
  assert.equal(r.crossPositive,64n); assert.equal(r.crossNegative,4n);
  assert.equal(r.total,20n);
  assert.equal(r.scaled,882353n); assert.equal(r.isExactScaled,false);
});
test("G2 negativo: 2/2/8/8 Q=-15/17", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-15n); assert.equal(r.denominator,17n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-882353n);
});
test("G3 zero valido: 5/5/5/5", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(r.isExactScaled,true);
});
test("G4 fronteira +1: FP=0 com TP*TN>0", () => {
  const r = run(8n,8n,0n,2n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.isBoundary,true); assert.equal(r.scaled,1000000n);
});
test("G5 fronteira -1: TP=0 com FP*FN>0; escala x10 invariante", () => {
  const r = run(0n,5n,5n,5n);
  assert.equal(r.numerator,-1n); assert.equal(r.denominator,1n);
  assert.equal(r.isBoundary,true);
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,100n*a.rawNumerator);
  assert.equal(b.rawDenominator,100n*a.rawDenominator);
});
test("G6 assimetrico 9/3/6/1: Q=(27-6)/(27+6)=7/11", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,11n);
  assert.equal(r.rawNumerator,21n); assert.equal(r.rawDenominator,33n);
  assert.equal(r.scaled,636364n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento com sinal: Q=1/2 e -1/2 na escala 0", () => {
  // TP*TN=3, FP*FN=1 => Q=2/4=1/2 ; inverso => -1/2
  assert.equal(run(3n,1n,1n,1n,0,"truncate").scaled,0n);
  assert.equal(run(3n,1n,1n,1n,0,"floor").scaled,0n);
  assert.equal(run(3n,1n,1n,1n,0,"ceil").scaled,1n);
  assert.equal(run(3n,1n,1n,1n,0,"half-up").scaled,1n);
  assert.equal(run(3n,1n,1n,1n,0,"half-even").scaled,0n);
  assert.equal(run(1n,1n,3n,1n,0,"truncate").scaled,0n);
  assert.equal(run(1n,1n,3n,1n,0,"floor").scaled,-1n);
  assert.equal(run(1n,1n,3n,1n,0,"ceil").scaled,0n);
  assert.equal(run(1n,1n,3n,1n,0,"half-up").scaled,-1n);
  assert.equal(run(1n,1n,3n,1n,0,"half-even").scaled,0n);
});
test("G8 identidade Q=(OR-1)/(OR+1) e |Q|<=1", () => {
  const r=run(9n,3n,6n,1n);
  // OR = crossPos/crossNeg; Q = (crossPos-crossNeg)/(crossPos+crossNeg)
  assert.equal(r.rawNumerator, r.crossPositive-r.crossNegative);
  assert.equal(r.rawDenominator, r.crossPositive+r.crossNegative);
  const absNum = r.numerator<0n?-r.numerator:r.numerator;
  assert.ok(absNum<=r.denominator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(5n,0n,0n,5n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>yuleQExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
