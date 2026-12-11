import { test } from "node:test";
import assert from "node:assert/strict";
import { viesByrtExato } from "../src/domain/viesByrtExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  viesByrtExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 zero FP=FN 5/5/5/5: BI=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.difference,0n); assert.equal(r.total,20n);
  assert.equal(r.classification,"zero");
});
test("G2 positivo 2/2/8/2: BI=6/14=3/7", () => {
  const r = run(2n,2n,8n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,7n);
  assert.equal(r.difference,6n); assert.equal(r.classification,"positive");
});
test("G3 negativo 2/2/2/8: BI=-3/7", () => {
  const r = run(2n,2n,2n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,7n);
  assert.equal(r.classification,"negative");
});
test("G4 extremos: so FP => 1; so FN => -1; acertos diluem", () => {
  assert.equal(run(0n,0n,8n,0n).classification,"one");
  assert.equal(run(0n,0n,0n,8n).classification,"minus-one");
  const r=run(8n,0n,8n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,2n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(2n,2n,8n,2n), b=run(20n,20n,80n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: BI=5/19 (nao e PI 6/19)", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,5n); assert.equal(r.denominator,19n);
  assert.equal(r.difference,5n); assert.equal(r.total,19n);
});
test("G7 arredondamento com sinal BI=-1/4 (2/2/1/3)", () => {
  assert.equal(run(2n,2n,1n,3n,2).scaled,-25n);
  assert.equal(run(2n,2n,1n,3n,2).isExactScaled,true);
  assert.equal(run(2n,2n,1n,3n,1,"truncate").scaled,-2n);
  assert.equal(run(2n,2n,1n,3n,1,"floor").scaled,-3n);
  assert.equal(run(2n,2n,1n,3n,1,"ceil").scaled,-2n);
  assert.equal(run(2n,2n,1n,3n,1,"half-up").scaled,-3n);
  assert.equal(run(2n,2n,1n,3n,1,"half-even").scaled,-2n);
});
test("G8 identidade BI*N=FP-FN exata e faixa [-1,1]; troca FP/FN inverte sinal", () => {
  for (const [tp,tn,fp,fn] of [[1n,9n,1n,1n],[1n,1n,9n,1n],[5n,0n,5n,5n],[8n,2n,0n,8n]] as const) {
    const r=run(tp,tn,fp,fn), s=run(tp,tn,fn,fp);
    assert.equal(r.numerator*r.total, r.denominator*(fp-fn));
    assert.ok(r.numerator>=-r.denominator && r.numerator<=r.denominator && r.denominator>0n);
    assert.equal(s.numerator,-r.numerator); assert.equal(s.denominator,r.denominator);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(()=>run(1n,1n,-1n,1n),RangeError);
  assert.throws(()=>run(0n,0n,0n,0n),RangeError);
  assert.throws(()=>viesByrtExato({truePositives:1n,trueNegatives:1n,falsePositives:1,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>viesByrtExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>viesByrtExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>viesByrtExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:2n,trueNegatives:2n,falsePositives:8n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  viesByrtExato(input);
  assert.deepEqual(input,{truePositives:2n,trueNegatives:2n,falsePositives:8n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
