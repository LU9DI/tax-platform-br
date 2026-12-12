import { test } from "node:test";
import assert from "node:assert/strict";
import { contingenciaQuadradoExato } from "../src/domain/contingenciaQuadradoExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  contingenciaQuadradoExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo: 8/8/2/2 phi^2=9/25, C^2=9/34", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,9n); assert.equal(r.denominator,34n);
  assert.equal(r.phiSquareNumerator,9n); assert.equal(r.phiSquareDenominator,25n);
  assert.equal(r.classification,"positive"); assert.equal(r.isPerfectAssociation,false);
  assert.equal(r.crossDifference,60n); assert.equal(r.total,20n);
  assert.equal(r.scaled,264706n); assert.equal(r.isExactScaled,false);
});
test("G2 negativo: 2/2/8/8 mesmo C^2, sinal a parte", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,9n); assert.equal(r.denominator,34n);
  assert.equal(r.classification,"negative"); assert.equal(r.crossDifference,-60n);
});
test("G3 zero valido: 5/5/5/5", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
  assert.equal(r.chiSquareNumerator,0n);
});
test("G4 fronteira 1/2: FP=FN=0 com TP,TN>0", () => {
  const r = run(8n,8n,0n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,2n);
  assert.equal(r.isPerfectAssociation,true); assert.equal(r.scaled,500000n);
  assert.equal(r.chiSquareNumerator,16n); assert.equal(r.chiSquareDenominator,1n);
});
test("G5 escala x10 invariante", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(b.numerator,a.numerator); assert.equal(b.denominator,a.denominator);
  assert.equal(b.rawNumerator,10000n*a.rawNumerator);
});
test("G6 assimetrico 9/3/6/1: phi^2=49/600, C^2=49/649", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,49n); assert.equal(r.denominator,649n);
  assert.equal(r.rawNumerator,441n); assert.equal(r.rawDenominator,5841n);
  assert.equal(r.scaled,75501n); assert.equal(r.isExactScaled,false);
});
test("G7 arredondamento em empate: C^2=1/2 na escala 0 (perfeito negativo)", () => {
  assert.equal(run(0n,0n,1n,1n,0,"truncate").scaled,0n);
  assert.equal(run(0n,0n,1n,1n,0,"floor").scaled,0n);
  assert.equal(run(0n,0n,1n,1n,0,"ceil").scaled,1n);
  assert.equal(run(0n,0n,1n,1n,0,"half-up").scaled,1n);
  assert.equal(run(0n,0n,1n,1n,0,"half-even").scaled,0n);
  assert.equal(run(0n,0n,1n,1n).classification,"negative");
});
test("G8 identidade C^2 = phi^2/(1+phi^2) e C^2<=1/2", () => {
  const r=run(9n,3n,6n,1n);
  // C2 = p/(1+p) <=> num/den = phiNum/(phiDen+phiNum) apos reducao: cruzar
  assert.equal(r.numerator*(r.phiSquareDenominator+r.phiSquareNumerator),
               r.phiSquareNumerator*r.denominator);
  assert.ok(2n*r.numerator<=r.denominator);
  assert.equal(r.chiSquareNumerator,931n); assert.equal(r.chiSquareDenominator,600n);
});
test("G9 malformados/indefinidos", () => {
  assert.throws(()=>run(0n,0n,0n,0n), RangeError);
  assert.throws(()=>run(0n,5n,0n,5n), RangeError);
  assert.throws(()=>run(5n,0n,5n,0n), RangeError);
  assert.throws(()=>run(-1n,8n,2n,2n), RangeError);
  assert.throws(()=>run(8n,8n,2n,2n,19), RangeError);
  assert.throws(()=>contingenciaQuadradoExato({truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up",extra:1} as never), TypeError);
});
