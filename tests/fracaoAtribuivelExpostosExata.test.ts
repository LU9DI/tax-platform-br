import { test } from "node:test";
import assert from "node:assert/strict";
import { fracaoAtribuivelExpostosExata } from "../src/domain/fracaoAtribuivelExpostosExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  fracaoAtribuivelExpostosExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 positivo 8/8/2/2: RR=4, AFe=3/4", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,4n);
  assert.equal(r.relativeRiskNumerator,4n); assert.equal(r.relativeRiskDenominator,1n);
  assert.equal(r.classification,"positive"); assert.equal(r.total,20n);
  assert.equal(r.scaled,750000n); assert.equal(r.isExactScaled,true);
});
test("G2 negativo 2/2/8/8: RR=1/4, AFe=-3", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-3000000n);
});
test("G3 zero 5/5/5/5: RR=1, AFe=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero");
});
test("G4 extremo 1 (FP=0, RR null) e TP=0 indefinido", () => {
  const r = run(8n,8n,0n,2n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,1n);
  assert.equal(r.relativeRiskNumerator,null); assert.equal(r.relativeRiskDenominator,null);
  assert.throws(()=>run(0n,8n,2n,2n),RangeError);
  assert.throws(()=>run(0n,8n,0n,2n),RangeError);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: AFe=7/27", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,27n);
  assert.equal(r.rawNumerator,21n); assert.equal(r.rawDenominator,81n);
});
test("G7 arredondamento c/ sinal: +1/2 (2/3/1/2) e -5/2 (2/3/7/8)", () => {
  assert.equal(run(2n,3n,1n,2n,0,"truncate").scaled,0n);
  assert.equal(run(2n,3n,1n,2n,0,"floor").scaled,0n);
  assert.equal(run(2n,3n,1n,2n,0,"ceil").scaled,1n);
  assert.equal(run(2n,3n,1n,2n,0,"half-up").scaled,1n);
  assert.equal(run(2n,3n,1n,2n,0,"half-even").scaled,0n);
  assert.equal(run(2n,3n,7n,8n,0,"truncate").scaled,-2n);
  assert.equal(run(2n,3n,7n,8n,0,"floor").scaled,-3n);
  assert.equal(run(2n,3n,7n,8n,0,"ceil").scaled,-2n);
  assert.equal(run(2n,3n,7n,8n,0,"half-up").scaled,-3n);
  assert.equal(run(2n,3n,7n,8n,0,"half-even").scaled,-2n);
});
test("G8 identidade (1-AFe)*RR=1 quando FP>0 e AFe<=1", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,8n,1n],[8n,2n,2n,7n],[8n,8n,0n,2n],[8n,8n,2n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    if (r.relativeRiskNumerator!==null && r.relativeRiskDenominator!==null) {
      // (den-num)/den * rrNum/rrDen = 1
      assert.equal((r.denominator-r.numerator)*r.relativeRiskNumerator,
        r.denominator*r.relativeRiskDenominator);
    }
    assert.ok(r.denominator>0n);
    assert.ok(r.numerator<=r.denominator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError);
  assert.throws(()=>run(8n,0n,0n,2n),RangeError);
  assert.throws(()=>fracaoAtribuivelExpostosExata({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>fracaoAtribuivelExpostosExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>fracaoAtribuivelExpostosExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>fracaoAtribuivelExpostosExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  fracaoAtribuivelExpostosExata(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
