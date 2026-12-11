import { test } from "node:test";
import assert from "node:assert/strict";
import { prevalenciaByrtExata } from "../src/domain/prevalenciaByrtExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  prevalenciaByrtExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 zero TP=TN 5/5/5/5: PI=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.difference,0n); assert.equal(r.total,20n);
  assert.equal(r.classification,"zero");
});
test("G2 positivo 8/2/2/2: PI=6/14=3/7", () => {
  const r = run(8n,2n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,7n);
  assert.equal(r.difference,6n); assert.equal(r.classification,"positive");
});
test("G3 negativo 2/8/2/2: PI=-3/7", () => {
  const r = run(2n,8n,2n,2n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,7n);
  assert.equal(r.classification,"negative");
});
test("G4 extremos: so TP => 1; so TN => -1; erros diluem", () => {
  assert.equal(run(8n,0n,0n,0n).classification,"one");
  assert.equal(run(0n,8n,0n,0n).classification,"minus-one");
  const r=run(8n,0n,8n,0n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,2n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,2n,2n,2n), b=run(80n,20n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/1/6: PI=6/19 (nao e prevalencia 15/19)", () => {
  const r=run(9n,3n,1n,6n);
  assert.equal(r.numerator,6n); assert.equal(r.denominator,19n);
  assert.equal(r.difference,6n); assert.equal(r.total,19n);
});
test("G7 arredondamento com sinal PI=-1/4 (1/3/2/2)", () => {
  assert.equal(run(1n,3n,2n,2n,2).scaled,-25n);
  assert.equal(run(1n,3n,2n,2n,2).isExactScaled,true);
  assert.equal(run(1n,3n,2n,2n,1,"truncate").scaled,-2n);
  assert.equal(run(1n,3n,2n,2n,1,"floor").scaled,-3n);
  assert.equal(run(1n,3n,2n,2n,1,"ceil").scaled,-2n);
  assert.equal(run(1n,3n,2n,2n,1,"half-up").scaled,-3n);
  assert.equal(run(1n,3n,2n,2n,1,"half-even").scaled,-2n);
});
test("G8 identidade PI*N=TP-TN exata e faixa [-1,1]; troca TP/TN inverte sinal", () => {
  for (const [tp,tn,fp,fn] of [[1n,1n,1n,9n],[9n,1n,1n,1n],[5n,5n,5n,0n],[0n,8n,8n,2n]] as const) {
    const r=run(tp,tn,fp,fn), s=run(tn,tp,fp,fn);
    assert.equal(r.numerator*r.total, r.denominator*(tp-tn));
    assert.ok(r.numerator>=-r.denominator && r.numerator<=r.denominator && r.denominator>0n);
    assert.equal(s.numerator,-r.numerator); assert.equal(s.denominator,r.denominator);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,0n,0n,0n),RangeError);
  assert.throws(()=>prevalenciaByrtExata({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>prevalenciaByrtExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>prevalenciaByrtExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>prevalenciaByrtExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:2n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  prevalenciaByrtExata(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:2n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
