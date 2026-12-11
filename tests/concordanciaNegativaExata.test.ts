import { test } from "node:test";
import assert from "node:assert/strict";
import { concordanciaNegativaExata } from "../src/domain/concordanciaNegativaExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  concordanciaNegativaExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 metade 5/5/5/5: NSA=10/20=1/2, complemento 1/2", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,2n);
  assert.equal(r.complementNumerator,1n); assert.equal(r.complementDenominator,2n);
  assert.equal(r.classification,"half"); assert.equal(r.total,20n);
});
test("G2 alta 0/8/1/1: NSA=16/18=8/9", () => {
  const r = run(0n,8n,1n,1n);
  assert.equal(r.numerator,8n); assert.equal(r.denominator,9n);
  assert.equal(r.classification,"above-half");
});
test("G3 baixa 9/1/4/4: NSA=2/10=1/5 (TP nao entra)", () => {
  const r = run(9n,1n,4n,4n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"below-half");
  assert.equal(run(0n,1n,4n,4n).numerator,1n);
});
test("G4 extremos: so TN => 1; TN=0 com discordancia => 0", () => {
  assert.equal(run(0n,8n,0n,0n).classification,"one");
  assert.equal(run(8n,0n,3n,5n).classification,"zero");
});
test("G5 invariancia de escala x10", () => {
  const a=run(2n,8n,1n,1n), b=run(20n,80n,10n,10n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: NSA=6/13 (nao e NPV 3/4)", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,6n); assert.equal(r.denominator,13n);
  assert.equal(r.rawNumerator,6n); assert.equal(r.rawDenominator,13n);
});
test("G7 arredondamento NSA=1/4 (0/1/3/3)", () => {
  assert.equal(run(0n,1n,3n,3n,2).scaled,25n);
  assert.equal(run(0n,1n,3n,3n,2).isExactScaled,true);
  assert.equal(run(0n,1n,3n,3n,1,"truncate").scaled,2n);
  assert.equal(run(0n,1n,3n,3n,1,"floor").scaled,2n);
  assert.equal(run(0n,1n,3n,3n,1,"ceil").scaled,3n);
  assert.equal(run(0n,1n,3n,3n,1,"half-up").scaled,3n);
  assert.equal(run(0n,1n,3n,3n,1,"half-even").scaled,2n);
});
test("G8 identidade, complemento soma 1, troca FP/FN invariante", () => {
  for (const [tp,tn,fp,fn] of [[1n,9n,1n,1n],[1n,1n,9n,1n],[5n,0n,5n,5n],[8n,2n,0n,8n]] as const) {
    const r=run(tp,tn,fp,fn), s=run(tp,tn,fn,fp);
    assert.equal(r.numerator*r.rawDenominator, r.denominator*2n*tn);
    assert.equal(r.numerator*r.complementDenominator + r.complementNumerator*r.denominator,
      r.denominator*r.complementDenominator);
    assert.ok(r.numerator>=0n && r.numerator<=r.denominator && r.denominator>0n);
    assert.equal(s.numerator,r.numerator); assert.equal(s.denominator,r.denominator);
  }
});
test("G9 malformados, indefinido (so TP) e nao-mutacao", () => {
  assert.throws(()=>run(1n,-1n,1n,1n),RangeError);
  assert.throws(()=>run(8n,0n,0n,0n),RangeError);
  assert.throws(()=>run(0n,0n,0n,0n),RangeError);
  assert.throws(()=>concordanciaNegativaExata({truePositives:1n,trueNegatives:1,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>concordanciaNegativaExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>concordanciaNegativaExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>concordanciaNegativaExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:0n,trueNegatives:8n,falsePositives:1n,falseNegatives:1n,scaleDigits:6,rounding:"half-up" as const};
  concordanciaNegativaExata(input);
  assert.deepEqual(input,{truePositives:0n,trueNegatives:8n,falsePositives:1n,falseNegatives:1n,scaleDigits:6,rounding:"half-up"});
});
