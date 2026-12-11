import { test } from "node:test";
import assert from "node:assert/strict";
import { fracaoPrevenidaPopulacionalExata } from "../src/domain/fracaoPrevenidaPopulacionalExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  fracaoPrevenidaPopulacionalExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 2/2/8/8: riscoPop=1/2, riscoNeg=4/5, PFpop=3/8", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,8n);
  assert.equal(r.populationRiskNumerator,1n); assert.equal(r.populationRiskDenominator,2n);
  assert.equal(r.riskNegativeNumerator,4n); assert.equal(r.riskNegativeDenominator,5n);
  assert.equal(r.prevalenceNumerator,1n); assert.equal(r.prevalenceDenominator,2n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,375000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo 8/8/2/2: PFpop=-3/2 (sem piso)", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,2n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-1500000n);
});
test("G3 zero 5/5/5/5: PFpop=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero");
});
test("G4 TP=0 nao da 1: 0/8/2/2 PFpop=1/6 (difere da 115)", () => {
  const r = run(0n,8n,2n,2n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,6n);
  assert.equal(r.relativeRiskNumerator,0n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(2n,2n,8n,8n), b=run(20n,20n,80n,80n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: PFpop=-7/38", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,-7n); assert.equal(r.denominator,38n);
  assert.equal(r.rawNumerator,-21n); assert.equal(r.rawDenominator,114n);
});
test("G7 arredondamento c/ sinal: +1/2 (0/1/1/2) e -5/2 (5/6/1/0)", () => {
  assert.equal(run(0n,1n,1n,2n,0,"truncate").scaled,0n);
  assert.equal(run(0n,1n,1n,2n,0,"floor").scaled,0n);
  assert.equal(run(0n,1n,1n,2n,0,"ceil").scaled,1n);
  assert.equal(run(0n,1n,1n,2n,0,"half-up").scaled,1n);
  assert.equal(run(0n,1n,1n,2n,0,"half-even").scaled,0n);
  assert.equal(run(5n,6n,1n,0n,0,"truncate").scaled,-2n);
  assert.equal(run(5n,6n,1n,0n,0,"floor").scaled,-3n);
  assert.equal(run(5n,6n,1n,0n,0,"ceil").scaled,-2n);
  assert.equal(run(5n,6n,1n,0n,0,"half-up").scaled,-3n);
  assert.equal(run(5n,6n,1n,0n,0,"half-even").scaled,-2n);
});
test("G8 identidade PFpop=1-riscoPop/riscoNeg e PFpop<1", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[0n,8n,2n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    // PFpop = 1 - (rpopNum/rpopDen)/(rnNum/rnDen)
    const ratioNum = r.populationRiskNumerator*r.riskNegativeDenominator;
    const ratioDen = r.populationRiskDenominator*r.riskNegativeNumerator;
    assert.equal(r.numerator*ratioDen, r.denominator*(ratioDen-ratioNum));
    assert.ok(r.denominator>0n);
    assert.ok(r.numerator<r.denominator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(8n,8n,0n,2n),RangeError); // FP=0
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>fracaoPrevenidaPopulacionalExata({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>fracaoPrevenidaPopulacionalExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>fracaoPrevenidaPopulacionalExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>fracaoPrevenidaPopulacionalExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:2n,trueNegatives:2n,falsePositives:8n,falseNegatives:8n,scaleDigits:6,rounding:"half-up" as const};
  fracaoPrevenidaPopulacionalExata(input);
  assert.deepEqual(input,{truePositives:2n,trueNegatives:2n,falsePositives:8n,falseNegatives:8n,scaleDigits:6,rounding:"half-up"});
});
