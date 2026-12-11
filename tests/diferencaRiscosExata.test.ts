import { test } from "node:test";
import assert from "node:assert/strict";
import { diferencaRiscosExata } from "../src/domain/diferencaRiscosExata.js";
const run = (tp: bigint, tn: bigint, fp: bigint, fn: bigint, scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  diferencaRiscosExata({ truePositives: tp, trueNegatives: tn, falsePositives: fp, falseNegatives: fn, scaleDigits, rounding });
test("G1 neutro 5/5/5/5: RD=0, riscos 1/2 e 1/2", () => {
  const r = run(5n,5n,5n,5n);
  assert.equal(r.numerator,0n); assert.equal(r.denominator,1n);
  assert.equal(r.classification,"zero"); assert.equal(r.total,20n);
  assert.equal(r.riskPositiveNumerator,1n); assert.equal(r.riskNegativeDenominator,2n);
});
test("G2 acima 8/8/2/2: RD=8/10-2/10=3/5", () => {
  const r = run(8n,8n,2n,2n);
  assert.equal(r.numerator,3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"positive");
});
test("G3 abaixo 2/2/8/8: RD=-3/5 (sinal no numerador)", () => {
  const r = run(2n,2n,8n,8n);
  assert.equal(r.numerator,-3n); assert.equal(r.denominator,5n);
  assert.equal(r.classification,"negative");
});
test("G4 extremos +-1 e FP=0 valido", () => {
  const a = run(10n,10n,0n,0n);
  assert.equal(a.numerator,1n); assert.equal(a.denominator,1n);
  const b = run(0n,0n,10n,10n);
  assert.equal(b.numerator,-1n); assert.equal(b.denominator,1n);
});
test("G5 invariancia de escala x10", () => {
  const a=run(8n,8n,2n,2n), b=run(80n,80n,20n,20n);
  assert.equal(a.numerator,b.numerator); assert.equal(a.denominator,b.denominator);
});
test("G6 assimetrico 9/3/6/1: RD=9/10-6/9=21/90=7/30 (nao e RR 27/20)", () => {
  const r=run(9n,3n,6n,1n);
  assert.equal(r.numerator,7n); assert.equal(r.denominator,30n);
  assert.equal(r.rawNumerator,21n); assert.equal(r.rawDenominator,90n);
});
test("G7 arredondamento c/ sinal RD=-1/4 (1/5/5/3) e +1/4 (5/5/1/3 invertido)", () => {
  // -1/4: riscoPos=1/4, riscoNeg=1/2
  assert.equal(run(1n,5n,5n,3n,2).scaled,-25n);
  assert.equal(run(1n,5n,5n,3n,2).isExactScaled,true);
  assert.equal(run(1n,5n,5n,3n,1,"truncate").scaled,-2n);
  assert.equal(run(1n,5n,5n,3n,1,"floor").scaled,-3n);
  assert.equal(run(1n,5n,5n,3n,1,"ceil").scaled,-2n);
  assert.equal(run(1n,5n,5n,3n,1,"half-up").scaled,-3n); // longe de zero
  assert.equal(run(1n,5n,5n,3n,1,"half-even").scaled,-2n);
  // +1/4: riscoPos=1/2 (5/10), riscoNeg=1/4 (1/4)
  assert.equal(run(5n,3n,1n,5n,1,"truncate").scaled,2n);
  assert.equal(run(5n,3n,1n,5n,1,"floor").scaled,2n);
  assert.equal(run(5n,3n,1n,5n,1,"ceil").scaled,3n);
  assert.equal(run(5n,3n,1n,5n,1,"half-up").scaled,3n);
  assert.equal(run(5n,3n,1n,5n,1,"half-even").scaled,2n);
});
test("G8 identidade RD = riscoPos-riscoNeg e limites [-1,1]", () => {
  for (const [tp,tn,fp,fn] of [[9n,1n,1n,1n],[1n,9n,9n,1n],[5n,5n,5n,5n],[8n,2n,2n,8n],[0n,7n,3n,4n]] as const) {
    const r=run(tp,tn,fp,fn);
    assert.equal(r.numerator*r.rawDenominator, r.denominator*r.rawNumerator);
    // num/den = rpNum/rpDen - rnNum/rnDen (multiplicacao cruzada)
    assert.equal(
      r.numerator*r.riskPositiveDenominator*r.riskNegativeDenominator,
      r.denominator*(r.riskPositiveNumerator*r.riskNegativeDenominator
        - r.riskNegativeNumerator*r.riskPositiveDenominator));
    assert.ok(r.denominator>0n);
    assert.ok(r.numerator>=-r.denominator && r.numerator<=r.denominator);
  }
});
test("G9 malformados, indefinidos e nao-mutacao", () => {
  assert.throws(()=>run(-1n,1n,1n,1n),RangeError);
  assert.throws(()=>run(0n,8n,2n,0n),RangeError); // TP+FN=0
  assert.throws(()=>run(8n,0n,0n,2n),RangeError); // FP+TN=0
  assert.throws(()=>diferencaRiscosExata({truePositives:1,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up"} as never),TypeError);
  assert.throws(()=>diferencaRiscosExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:19,rounding:"half-up"}),RangeError);
  assert.throws(()=>diferencaRiscosExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"x"} as never),TypeError);
  assert.throws(()=>diferencaRiscosExata({truePositives:1n,trueNegatives:1n,falsePositives:1n,falseNegatives:1n,scaleDigits:2,rounding:"half-up",extra:1} as never),TypeError);
  const input={truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up" as const};
  diferencaRiscosExata(input);
  assert.deepEqual(input,{truePositives:8n,trueNegatives:8n,falsePositives:2n,falseNegatives:2n,scaleDigits:6,rounding:"half-up"});
});
