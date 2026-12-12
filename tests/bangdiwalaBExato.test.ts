import { test } from "node:test";
import assert from "node:assert/strict";
import { bangdiwalaBExato } from "../src/domain/bangdiwalaBExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  bangdiwalaBExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 B=16/25 Po=4/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,16n); assert.equal(r.denominator,25n);
  assert.equal(r.observedAgreementNumerator,4n); assert.equal(r.observedAgreementDenominator,5n);
  assert.equal(r.diagonalSquareSum,128n); assert.equal(r.marginalProductSum,200n);
  assert.equal(r.classification,"positive"); assert.equal(r.isPerfectAgreement,false);
  assert.equal(r.total,20n); assert.equal(r.scaled,640000n); assert.equal(r.isExactScaled,true);
});
test("G2 baixo: 2/2/8/8 B=1/25 (sem negativo, distinto de AC1)", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,25n); assert.equal(r.scaled,40000n);
});
test("G3 zero valido: 0/0/5/5; e 5/5/5/5 B=1/4", () => {
  const r = run(0n,0n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(run(5n,5n,5n,5n).numerator,1n); assert.equal(run(5n,5n,5n,5n).denominator,4n);
});
test("G4 fronteira 1: FP=FN=0, inclusive classe unica", () => {
  const r = run(8n,8n,0n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.isPerfectAgreement,true); assert.equal(r.scaled,1000000n);
  assert.equal(run(5n,0n,0n,0n).numerator,1n);
  assert.equal(run(0n,5n,0n,0n).numerator,1n);
});
test("G5 escala x10 invariante", () => {
  const a=run(9n,3n,6n,1n), b=run(90n,30n,60n,10n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,100n*a.rawNumerator);
});
test("G6 assimetrico 9/3/6/1: B=15/31 Po=12/19", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,15n); assert.equal(r.denominator,31n);
  assert.equal(r.diagonalSquareSum,90n); assert.equal(r.marginalProductSum,186n);
  assert.equal(r.positiveMarginalProduct,150n); assert.equal(r.negativeMarginalProduct,36n);
  assert.equal(r.scaled,483871n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento em empate: B=1/2 (1/0/1/0), escala 0", () => {
  assert.equal(run(1n,0n,1n,0n,0,"truncate").scaled,0n);
  assert.equal(run(1n,0n,1n,0n,0,"floor").scaled,0n);
  assert.equal(run(1n,0n,1n,0n,0,"ceil").scaled,1n);
  assert.equal(run(1n,0n,1n,0n,0,"half-up").scaled,1n);
  assert.equal(run(1n,0n,1n,0n,0,"half-even").scaled,0n);
});
test("G8 identidade B=diag2/produtos e 0<=B<=1", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator*r.marginalProductSum, r.diagonalSquareSum*r.denominator);
  assert.equal(r.marginalProductSum, r.positiveMarginalProduct+r.negativeMarginalProduct);
  assert.ok(r.numerator>=0n); assert.ok(r.numerator<=r.denominator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(0n,0n,5n,0n), RangeError);
  assert.throws(()=>run(0n,0n,0n,5n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>bangdiwalaBExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
