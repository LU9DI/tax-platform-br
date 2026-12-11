import { test } from "node:test";
import assert from "node:assert/strict";
import { nntExato } from "../src/domain/nntExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  nntExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 8/8/2/2: RD=3/5, NNT=5/3", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,5n); assert.equal(r.denominator,3n);
  assert.equal(r.riskDifferenceNumerator,3n); assert.equal(r.riskDifferenceDenominator,5n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,1666667n); assert.equal(r.isExactScaled,false);
});
test("G2 negativo 2/2/8/8: RD=-3/5, NNT=-5/3, |NNT|=5/3", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-5n); assert.equal(r.denominator,3n);
  assert.equal(r.absoluteNumerator,5n); assert.equal(r.absoluteDenominator,3n);
  assert.equal(r.classification,"negative");
});
test("G3 RD=0 indefinido (5/5/5/5), nunca 0/infinito", () => {
  assert.throws(()=>run(5n,5n,5n,5n),RangeError);
  assert.throws(()=>run(1n,1n,1n,1n),RangeError);
});
test("G4 extremos RD=+-1: NNT=+-1 exato", () => {
  const a = run(10n,10n,0n,0n);
  assert.equal(a.numerator,1n); assert.equal(a.denominator,1n); assert.equal(a.isExactScaled,true);
  const b = run(0n,0n,10n,10n);
  assert.equal(b.numerator,-1n); assert.equal(b.denominator,1n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: RD=7/30, NNT=30/7", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,30n); assert.equal(r.denominator,7n);
  assert.equal(r.rawRiskDifferenceNumerator,21n); assert.equal(r.rawRiskDifferenceDenominator,90n);
});
test("G7 arredondamento c/ sinal NNT=+-5/2 (7/7/3/3 e espelho 3/3/7/7)", () => {
  assert.equal(run(7n,7n,3n,3n,0,"truncate").scaled,2n);
  assert.equal(run(7n,7n,3n,3n,0,"floor").scaled,2n);
  assert.equal(run(7n,7n,3n,3n,0,"ceil").scaled,3n);
  assert.equal(run(7n,7n,3n,3n,0,"half-up").scaled,3n);
  assert.equal(run(7n,7n,3n,3n,0,"half-even").scaled,2n);
  assert.equal(run(3n,3n,7n,7n,0,"truncate").scaled,-2n);
  assert.equal(run(3n,3n,7n,7n,0,"floor").scaled,-3n);
  assert.equal(run(3n,3n,7n,7n,0,"ceil").scaled,-2n);
  assert.equal(run(3n,3n,7n,7n,0,"half-up").scaled,-3n); // longe de zero
  assert.equal(run(3n,3n,7n,7n,0,"half-even").scaled,-2n);
});
test("G8 identidade NNT*RD=1 e |NNT|>=1", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[0n,7n,3n,4n],[8n,8n,2n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    // (num/den)*(rdNum/rdDen) = 1
    assert.equal(r.numerator*r.riskDifferenceNumerator, r.denominator*r.riskDifferenceDenominator);
    assert.ok(r.denominator>0n);
    assert.ok(r.absoluteNumerator>=r.absoluteDenominator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>nntExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>nntExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>nntExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>nntExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  nntExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
