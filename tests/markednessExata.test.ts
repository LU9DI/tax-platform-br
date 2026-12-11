import { test } from "node:test";
import assert from "node:assert/strict";
import { markednessExata } from "../src/domain/markednessExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  markednessExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 zero 5/5/5/5: PPV=NPV=1/2 MK=0", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.scaled,0n);
});
test("G2 positivo 8/8/2/2: PPV=NPV=4/5 MK=3/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"positive");
  assert.equal(r.ppvNumerator,4n); assert.equal(r.npvNumerator,4n);
});
test("G3 negativo 2/2/8/8: MK=-3/5", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"negative"); assert.equal(r.scaled,-600000n);
});
test("G4 extremos: sem erros => 1; so erros => -1", () => {
  assert.equal(run(8n,8n,0n,0n).classification,"one");
  assert.equal(run(0n,0n,8n,8n).classification,"minus-one");
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/1/6: PPV=9/10 NPV=1/3 MK=7/30", () => {
  const r=run(9n,3n,1n,6n);
  assert.equal(r.ppvNumerator,9n); assert.equal(r.ppvDenominator,10n);
  assert.equal(r.npvNumerator,1n); assert.equal(r.npvDenominator,3n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,30n);
});
test("G7 arredondamento com sinal MK=-1/4 (1/1/1/3)", () => {
  assert.equal(run(1n,1n,1n,3n,2).scaled,-25n);
  assert.equal(run(1n,1n,1n,3n,2).isExactScaled,true);
  assert.equal(run(1n,1n,1n,3n,1,"truncate").scaled,-2n);
  assert.equal(run(1n,1n,1n,3n,1,"floor").scaled,-3n);
  assert.equal(run(1n,1n,1n,3n,1,"ceil").scaled,-2n);
  assert.equal(run(1n,1n,1n,3n,1,"half-up").scaled,-3n);
  assert.equal(run(1n,1n,1n,3n,1,"half-even").scaled,-2n);
});
test("G8 identidade MK=PPV+NPV-1 exata e faixa [-1,1]", () => {
  for (const [tp,tn,fp,fn] of [[1n,1n,1n,9n],[9n,9n,1n,1n],[5n,5n,5n,0n],[0n,0n,8n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    // num/den = pNum/pDen + nNum/nDen - 1
    assert.equal(r.numerator*r.ppvDenominator*r.npvDenominator,
      r.denominator*(r.ppvNumerator*r.npvDenominator
        + r.npvNumerator*r.ppvDenominator - r.ppvDenominator*r.npvDenominator));
    assert.ok(r.numerator>=-r.denominator && r.numerator<=r.denominator && r.denominator>0n);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,5n,0n,5n),RangeError);
  assert.throws(()=>run(5n,0n,5n,0n),RangeError);
  assert.throws(()=>markednessExata({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>markednessExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>markednessExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>markednessExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  markednessExata(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
