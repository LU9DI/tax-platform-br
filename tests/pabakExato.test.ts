import { test } from "node:test";
import assert from "node:assert/strict";
import { pabakExato } from "../src/domain/pabakExato.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  pabakExato({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 zero 5/5/5/5: Po=1/2 PABAK=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.poNumerator,1n); assert.equal(r.poDenominator,2n);
  assert.equal(r.total,20n); assert.equal(r.classification,"zero");
});
test("G2 positivo 8/8/2/2: Po=4/5 PABAK=3/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"positive"); assert.equal(r.scaled,600000n);
});
test("G3 negativo 2/2/8/8: PABAK=-3/5", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-600000n);
});
test("G4 extremos: sem erros => 1; so erros => -1; classe unica sem erro => 1", () => {
  assert.equal(run(8n,8n,0n,0n).classification,"one");
  assert.equal(run(0n,0n,8n,8n).classification,"minus-one");
  assert.equal(run(8n,0n,0n,0n).classification,"one");
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/1/6: Po=12/19 PABAK=5/19", () => {
  const r=run(9n,3n,1n,6n);
  assert.equal(r.poNumerator,12n); assert.equal(r.poDenominator,19n);
  assert.equal(r.numerator,5n); assert.equal(r.denominator,19n); assert.equal(r.total,19n);
});
test("G7 arredondamento com sinal PABAK=-1/4 (1/2/2/3)", () => {
  assert.equal(run(1n,2n,2n,3n,2).scaled,-25n);
  assert.equal(run(1n,2n,2n,3n,2).isExactScaled,true);
  assert.equal(run(1n,2n,2n,3n,1,"truncate").scaled,-2n);
  assert.equal(run(1n,2n,2n,3n,1,"floor").scaled,-3n);
  assert.equal(run(1n,2n,2n,3n,1,"ceil").scaled,-2n);
  assert.equal(run(1n,2n,2n,3n,1,"half-up").scaled,-3n);
  assert.equal(run(1n,2n,2n,3n,1,"half-even").scaled,-2n);
});
test("G8 identidade PABAK=2*Po-1 exata e faixa [-1,1]", () => {
  for (const [tp,tn,fp,fn] of [[1n,1n,1n,9n],[9n,9n,1n,1n],[5n,5n,5n,0n],[0n,0n,8n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.poDenominator,
      r.denominator*(2n*r.poNumerator-r.poDenominator));
    assert.ok(r.numerator>=-r.denominator && r.numerator<=r.denominator && r.denominator>0n);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,0n,0n,0n),RangeError);
  assert.throws(()=>pabakExato({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>pabakExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>pabakExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>pabakExato({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  pabakExato(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
