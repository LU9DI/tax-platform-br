import { test } from "node:test";
import assert from "node:assert/strict";
import { ac1GwetExato } from "../src/domain/ac1GwetExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  ac1GwetExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 Po=4/5 Pe=1/2 AC1=3/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,5n);
  assert.equal(r.observedAgreementNumerator,4n); assert.equal(r.observedAgreementDenominator,5n);
  assert.equal(r.expectedAgreementNumerator,1n); assert.equal(r.expectedAgreementDenominator,2n);
  assert.equal(r.classification,"positive"); assert.equal(r.isPerfectAgreement,false);
  assert.equal(r.total,20n); assert.equal(r.scaled,600000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo: 2/2/8/8 AC1=-3/5", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-600000n);
});
test("G3 zero valido: 5/5/5/5", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
});
test("G4 fronteira 1: FP=FN=0, inclusive classe unica (distinto de Scott 128)", () => {
  const r = run(8n,8n,0n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.isPerfectAgreement,true); assert.equal(r.scaled,1000000n);
  const single = run(5n,0n,0n,0n);
  assert.equal(single.numerator,1n); assert.equal(single.denominator,1n);
  assert.equal(single.expectedAgreementNumerator,0n);
  assert.equal(run(0n,5n,0n,0n).numerator,1n);
});
test("G5 escala x10 invariante", () => {
  const a=run(9n,3n,6n,1n), b=run(90n,30n,60n,10n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,100n*a.rawNumerator);
});
test("G6 assimetrico 9/3/6/1: Po=12/19 Pe=325/722 AC1=131/397", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,131n); assert.equal(r.denominator,397n);
  assert.equal(r.expectedAgreementNumerator,325n); assert.equal(r.expectedAgreementDenominator,722n);
  assert.equal(r.pooledPositiveNumerator,25n); assert.equal(r.pooledPositiveDenominator,38n);
  assert.equal(r.scaled,329975n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento em empate: AC1=1/2 (3/3/1/1) e AC1=-1/2 (1/1/3/3), escala 0", () => {
  assert.equal(run(3n,3n,1n,1n,0,"truncate").scaled,0n);
  assert.equal(run(3n,3n,1n,1n,0,"floor").scaled,0n);
  assert.equal(run(3n,3n,1n,1n,0,"ceil").scaled,1n);
  assert.equal(run(3n,3n,1n,1n,0,"half-up").scaled,1n);
  assert.equal(run(3n,3n,1n,1n,0,"half-even").scaled,0n);
  assert.equal(run(1n,1n,3n,3n,0,"truncate").scaled,0n);
  assert.equal(run(1n,1n,3n,3n,0,"floor").scaled,-1n);
  assert.equal(run(1n,1n,3n,3n,0,"ceil").scaled,0n);
  assert.equal(run(1n,1n,3n,3n,0,"half-up").scaled,-1n);
  assert.equal(run(1n,1n,3n,3n,0,"half-even").scaled,0n);
});
test("G8 identidade AC1=(Po-Pe)/(1-Pe), Pe=2pq e -1<=AC1<=1", () => {
  const r=run(9n,3n,6n,1n);
  // AC1 = (poNum/poDen - peNum/peDen) / (1 - peNum/peDen)
  const lhs = r.numerator * (r.expectedAgreementDenominator - r.expectedAgreementNumerator) * r.observedAgreementDenominator;
  const rhs = (r.observedAgreementNumerator*r.expectedAgreementDenominator
    - r.expectedAgreementNumerator*r.observedAgreementDenominator) * r.denominator;
  assert.equal(lhs, rhs);
  assert.ok(r.numerator<=r.denominator); assert.ok(r.numerator>=-r.denominator);
  // Pe = 2*p*q com p/q agrupados reduzidos
  assert.equal(r.expectedAgreementNumerator*r.pooledPositiveDenominator*r.pooledNegativeDenominator,
    2n*r.pooledPositiveNumerator*r.pooledNegativeNumerator*r.expectedAgreementDenominator);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>ac1GwetExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
