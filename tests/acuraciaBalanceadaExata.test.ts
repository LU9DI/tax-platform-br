import { test } from "node:test";
import assert from "node:assert/strict";
import { acuraciaBalanceadaExata } from "../src/domain/acuraciaBalanceadaExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  acuraciaBalanceadaExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 metade 5/5/5/5: BA=1/2", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,2n);
  assert.equal(r.classification,"half"); assert.equal(r.scaled,500000n);
  assert.equal(r.complementNumerator,1n); assert.equal(r.complementDenominator,2n);
});
test("G2 acima 8/8/2/2: BA=4/5, sens=esp=4/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,4n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"above-half");
  assert.equal(r.sensitivityNumerator,4n); assert.equal(r.sensitivityDenominator,5n);
  assert.equal(r.specificityNumerator,4n); assert.equal(r.specificityDenominator,5n);
});
test("G3 abaixo 2/2/8/8: BA=1/5", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,1n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"below-half");
});
test("G4 extremos: sem erros => 1; so erros => 0", () => {
  assert.equal(run(8n,8n,0n,0n).classification,"one");
  const r = run(0n,0n,8n,8n);
  assert.equal(r.classification,"zero");
  assert.equal(r.complementNumerator,1n); assert.equal(r.complementDenominator,1n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico desbalanceado 9/3/1/6: sens=3/5 esp=3/4 BA=27/40", () => {
  const r=run(9n,3n,1n,6n);
  assert.equal(r.sensitivityNumerator,3n); assert.equal(r.sensitivityDenominator,5n);
  assert.equal(r.specificityNumerator,3n); assert.equal(r.specificityDenominator,4n);
  assert.equal(r.numerator,27n); assert.equal(r.denominator,40n);
});
test("G7 arredondamento BA=1/4=0.25", () => {
  assert.equal(run(1n,1n,3n,3n,2).scaled,25n);
  assert.equal(run(1n,1n,3n,3n,2).isExactScaled,true);
  assert.equal(run(1n,1n,3n,3n,1,"half-up").scaled,3n);
  assert.equal(run(1n,1n,3n,3n,1,"half-even").scaled,2n);
  assert.equal(run(1n,1n,3n,3n,1,"truncate").scaled,2n);
});
test("G8 identidades BA+complemento=1 e 2*BA=sens+esp exatas", () => {
  for (const [tp,tn,fp,fn] of [[1n,1n,1n,9n],[9n,9n,1n,1n],[5n,5n,5n,0n],[0n,0n,8n,2n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.complementDenominator + r.complementNumerator*r.denominator,
      r.denominator*r.complementDenominator);
    // 2*num/den = sNum/sDen + eNum/eDen
    assert.equal(2n*r.numerator*r.sensitivityDenominator*r.specificityDenominator,
      r.denominator*(r.sensitivityNumerator*r.specificityDenominator
        + r.specificityNumerator*r.sensitivityDenominator));
    assert.ok(r.numerator>=0n && r.numerator<=r.denominator && r.denominator>0n);
  }
});
test("G9 malformados, indefinido e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,5n,5n,0n),RangeError);
  assert.throws(()=>run(5n,0n,0n,5n),RangeError);
  assert.throws(()=>acuraciaBalanceadaExata({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>acuraciaBalanceadaExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>acuraciaBalanceadaExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x" as never}),TypeError);
  assert.throws(()=>acuraciaBalanceadaExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  acuraciaBalanceadaExata(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
