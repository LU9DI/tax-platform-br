import { test } from "node:test";
import assert from "node:assert/strict";
import { riscoRelativoExato } from "../src/domain/riscoRelativoExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  riscoRelativoExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 neutro 5/5/5/5: RR=1, riscos 1/2 e 1/2", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"one"); assert.equal(r.total,20n);
  assert.equal(r.riskPositiveNumerator,1n); assert.equal(r.riskNegativeDenominator,2n);
});
test("G2 acima 8/8/2/2: RR=(8/10)/(2/10)=4", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,4n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"above-one");
  assert.equal(r.reciprocalNumerator,1n); assert.equal(r.reciprocalDenominator,4n);
});
test("G3 abaixo 2/2/8/8: RR=1/4", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,4n);
  assert.equal(r.classification,"below-one");
});
test("G4 zero TP=0: RR=0, reciproco null", () => {
  const r = run(0n,8n,2n,8n);
  assert.equal(r.classification,"zero");
  assert.equal(r.reciprocalNumerator,null); assert.equal(r.reciprocalDenominator,null);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: RR=9*9/(6*10)=81/60=27/20 (nao e DOR 9*3/(6*1)=9/2)", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,27n); assert.equal(r.denominator,20n);
  assert.equal(r.rawNumerator,81n); assert.equal(r.rawDenominator,60n);
});
test("G7 arredondamento RR=1/4 (2/2/8/8)", () => {
  assert.equal(run(2n,2n,8n,8n,2).scaled,25n);
  assert.equal(run(2n,2n,8n,8n,2).isExactScaled,true);
  assert.equal(run(2n,2n,8n,8n,1,"truncate").scaled,2n);
  assert.equal(run(2n,2n,8n,8n,1,"floor").scaled,2n);
  assert.equal(run(2n,2n,8n,8n,1,"ceil").scaled,3n);
  assert.equal(run(2n,2n,8n,8n,1,"half-up").scaled,3n);
  assert.equal(run(2n,2n,8n,8n,1,"half-even").scaled,2n);
});
test("G8 identidade RR = riscoPos/riscoNeg e reciproco", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,9n,1n],[5n,5n,5n,5n],[8n,2n,2n,8n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.rawDenominator, r.denominator*r.rawNumerator);
    assert.equal(r.numerator*r.riskNegativeNumerator*r.riskPositiveDenominator,
      r.denominator*r.riskPositiveNumerator*r.riskNegativeDenominator);
    assert.ok(r.numerator>=0n && r.denominator>0n);
    assert.equal(r.reciprocalNumerator,r.denominator);
    assert.equal(r.reciprocalDenominator,r.numerator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>run(8n,8n,0n,2n),RangeError); // FP=0 referencia 0
  assert.throws(()=>run(0n,8n,0n,2n),RangeError); // FP=0 e TP=0 (0/0)
  assert.throws(()=>riscoRelativoExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>riscoRelativoExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>riscoRelativoExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>riscoRelativoExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  riscoRelativoExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
