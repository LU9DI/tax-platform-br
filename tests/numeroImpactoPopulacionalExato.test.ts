import { test } from "node:test";
import assert from "node:assert/strict";
import { numeroImpactoPopulacionalExato } from "../src/domain/numeroImpactoPopulacionalExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  numeroImpactoPopulacionalExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 8/8/2/2: PAR=3/10, PIN=10/3", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,10n); assert.equal(r.denominator,3n);
  assert.equal(r.parNumerator,3n); assert.equal(r.parDenominator,10n);
  assert.equal(r.populationRiskNumerator,1n); assert.equal(r.populationRiskDenominator,2n);
  assert.equal(r.riskNegativeNumerator,1n); assert.equal(r.riskNegativeDenominator,5n);
  assert.equal(r.prevalenceNumerator,1n); assert.equal(r.prevalenceDenominator,2n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,3333333n); assert.equal(r.isExactScaled,false);
});
test("G2 negativo 2/2/8/8: PIN=-10/3", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-10n); assert.equal(r.denominator,3n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-3333333n);
});
test("G3 PAR=0 indefinido: 5/5/5/5 lanca RangeError", () => {
  assert.throws(()=>run(5n,5n,5n,5n),RangeError);
});
test("G4 FP=0 valido: 8/2/0/2 PAR=2/3, PIN=3/2", () => {
  const r = run(8n,2n,0n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,2n);
  assert.equal(r.scaled,1500000n); assert.equal(r.isExactScaled,true);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: PAR=7/57, PIN=57/7", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,57n); assert.equal(r.denominator,7n);
  assert.equal(r.rawNumerator,171n); assert.equal(r.rawDenominator,21n);
});
test("G7 arredondamento c/ sinal: PIN=5/2 (2/3/0/0) e -5/2 (0/0/3/2)", () => {
  assert.equal(run(2n,3n,0n,0n,0,"truncate").scaled,2n);
  assert.equal(run(2n,3n,0n,0n,0,"floor").scaled,2n);
  assert.equal(run(2n,3n,0n,0n,0,"ceil").scaled,3n);
  assert.equal(run(2n,3n,0n,0n,0,"half-up").scaled,3n);
  assert.equal(run(2n,3n,0n,0n,0,"half-even").scaled,2n);
  assert.equal(run(0n,0n,3n,2n,0,"truncate").scaled,-2n);
  assert.equal(run(0n,0n,3n,2n,0,"floor").scaled,-3n);
  assert.equal(run(0n,0n,3n,2n,0,"ceil").scaled,-2n);
  assert.equal(run(0n,0n,3n,2n,0,"half-up").scaled,-3n);
  assert.equal(run(0n,0n,3n,2n,0,"half-even").scaled,-2n);
});
test("G8 identidade PIN*PAR=1 e |PIN|>1", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[8n,2n,0n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.parNumerator, r.denominator*r.parDenominator);
    assert.ok(r.denominator>0n);
    assert.ok(r.numerator>r.denominator || r.numerator<-r.denominator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>run(0n,5n,0n,5n),RangeError); // PAR=0 com FP=0
  assert.throws(()=>numeroImpactoPopulacionalExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>numeroImpactoPopulacionalExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>numeroImpactoPopulacionalExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>numeroImpactoPopulacionalExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  numeroImpactoPopulacionalExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
