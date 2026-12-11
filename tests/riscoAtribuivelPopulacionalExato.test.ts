import { test } from "node:test";
import assert from "node:assert/strict";
import { riscoAtribuivelPopulacionalExato } from "../src/domain/riscoAtribuivelPopulacionalExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  riscoAtribuivelPopulacionalExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 8/8/2/2: riscoPop=1/2, riscoNeg=1/5, PAR=3/10", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,10n);
  assert.equal(r.populationRiskNumerator,1n); assert.equal(r.populationRiskDenominator,2n);
  assert.equal(r.riskNegativeNumerator,1n); assert.equal(r.riskNegativeDenominator,5n);
  assert.equal(r.prevalenceNumerator,1n); assert.equal(r.prevalenceDenominator,2n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,300000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo 2/2/8/8: PAR=-3/10", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,10n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-300000n);
});
test("G3 zero 5/5/5/5: PAR=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero");
});
test("G4 FP=0 valido: 8/2/0/2 PAR=2/3 (difere das 114/116)", () => {
  const r = run(8n,2n,0n,2n);
  assert.equal(r.numerator,2n); assert.equal(r.denominator,3n);
  assert.equal(r.riskNegativeNumerator,0n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: PAR=7/57", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,57n);
  assert.equal(r.rawNumerator,21n); assert.equal(r.rawDenominator,171n);
});
test("G7 arredondamento c/ sinal: +1/2 (2/2/0/0) e -1/2 (0/0/2/2)", () => {
  assert.equal(run(2n,2n,0n,0n,0,"truncate").scaled,0n);
  assert.equal(run(2n,2n,0n,0n,0,"floor").scaled,0n);
  assert.equal(run(2n,2n,0n,0n,0,"ceil").scaled,1n);
  assert.equal(run(2n,2n,0n,0n,0,"half-up").scaled,1n);
  assert.equal(run(2n,2n,0n,0n,0,"half-even").scaled,0n);
  assert.equal(run(0n,0n,2n,2n,0,"truncate").scaled,0n);
  assert.equal(run(0n,0n,2n,2n,0,"floor").scaled,-1n);
  assert.equal(run(0n,0n,2n,2n,0,"ceil").scaled,0n);
  assert.equal(run(0n,0n,2n,2n,0,"half-up").scaled,-1n);
  assert.equal(run(0n,0n,2n,2n,0,"half-even").scaled,0n);
});
test("G8 identidade PAR=riscoPop-riscoNeg e |PAR|<1", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[8n,2n,0n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    const diffNum = r.populationRiskNumerator*r.riskNegativeDenominator
      - r.riskNegativeNumerator*r.populationRiskDenominator;
    const diffDen = r.populationRiskDenominator*r.riskNegativeDenominator;
    assert.equal(r.numerator*diffDen, r.denominator*diffNum);
    assert.ok(r.denominator>0n);
    assert.ok(r.numerator<r.denominator && r.numerator>-r.denominator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>riscoAtribuivelPopulacionalExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>riscoAtribuivelPopulacionalExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>riscoAtribuivelPopulacionalExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>riscoAtribuivelPopulacionalExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  riscoAtribuivelPopulacionalExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
