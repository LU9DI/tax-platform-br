import { test } from "node:test";
import assert from "node:assert/strict";
import { redistribuicaoRelativa } from "../src/domain/redistribuicaoRelativa.js";

const run = (preCents: bigint[], postCents: bigint[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  redistribuicaoRelativa({ preCents, postCents, scaleDigits, rounding });

test("G1 proporcional: pre [100,300] post [90,270] => RR=0, G_pre=1/4", () => {
  const r = run([100n, 300n], [90n, 270n]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
  assert.equal(r.giniPreNumerator, 1n); assert.equal(r.giniPreDenominator, 4n);
});
test("G2 equalizador: post [150,250] => G_post=1/8, RS=1/8, RR=1/2", () => {
  const r = run([100n, 300n], [150n, 250n]);
  assert.equal(r.giniPostNumerator, 1n); assert.equal(r.giniPostDenominator, 8n);
  assert.equal(r.reynoldsSmolenskyNumerator, 1n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "positive");
});
test("G3 desequalizador: post [50,350] => G_post=3/8, RR=-1/2", () => {
  const r = run([100n, 300n], [50n, 350n]);
  assert.equal(r.numerator, -1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "negative");
});
test("G4 pos igual: post [200,200] => G_post=0, RR=1", () => {
  const r = run([100n, 300n], [200n, 200n]);
  assert.equal(r.giniPostNumerator, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
});
test("G5 reversao total: post [300,100] => Gini inalterado, RR=0", () => {
  assert.equal(run([100n, 300n], [300n, 100n]).numerator, 0n);
});
test("G6 parcial: pre [100,200,300] post [100,300,200] => RR=0, G=2/9", () => {
  const r = run([100n, 200n, 300n], [100n, 300n, 200n]);
  assert.equal(r.giniPreNumerator, 2n); assert.equal(r.giniPreDenominator, 9n);
  assert.equal(r.numerator, 0n);
});
test("G7 arredondamento com sinal: RR=+-1/2, scale 0", () => {
  assert.equal(run([100n,300n],[150n,250n],0,"half-up").scaled, 1n);
  assert.equal(run([100n,300n],[150n,250n],0,"half-even").scaled, 0n);
  assert.equal(run([100n,300n],[150n,250n],0,"truncate").scaled, 0n);
  assert.equal(run([100n,300n],[150n,250n],0,"ceil").scaled, 1n);
  assert.equal(run([100n,300n],[150n,250n],0,"floor").scaled, 0n);
  assert.equal(run([100n,300n],[50n,350n],0,"floor").scaled, -1n);
  assert.equal(run([100n,300n],[50n,350n],0,"ceil").scaled, 0n);
  assert.equal(run([100n,300n],[50n,350n],0,"half-up").scaled, -1n);
  assert.equal(run([100n,300n],[50n,350n],0,"half-even").scaled, 0n);
  assert.equal(run([100n,300n],[50n,350n],1,"half-up").isExactScaled, true);
  assert.equal(run([100n,300n],[50n,350n],1,"half-up").scaled, -5n);
});
test("G8 identidade RR*G_pre=RS e permutar pares nao muda RR", () => {
  const cases: [bigint[], bigint[]][] = [
    [[100n,300n],[90n,270n]], [[100n,300n],[50n,350n]],
    [[100n,200n,300n],[150n,200n,250n]], [[10n,20n,70n],[30n,30n,40n]],
    [[5n,5n,90n],[90n,5n,5n]],
  ];
  for (const [pre, post] of cases) {
    const r = run(pre, post);
    // (num/den)*(gPreNum/gPreDen) == rsNum/rsDen, multiplicacao cruzada
    assert.equal(
      r.numerator * r.giniPreNumerator * r.reynoldsSmolenskyDenominator,
      r.reynoldsSmolenskyNumerator * r.denominator * r.giniPreDenominator);
    assert.ok(r.numerator <= r.denominator); // RR <= 1 pois G_post >= 0
  }
  const a = run([300n,100n,200n],[250n,150n,200n]);
  const b = run([100n,200n,300n],[150n,200n,250n]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run([100n],[100n]), TypeError);
  assert.throws(() => run([100n,200n,300n],[100n,100n]), RangeError);
  assert.throws(() => run([100n,-1n],[100n,100n]), RangeError);
  assert.throws(() => run([0n,0n],[100n,100n]), RangeError);
  assert.throws(() => run([100n,300n],[0n,0n]), RangeError);
  assert.throws(() => run([100n,100n],[100n,100n]), RangeError); // G_pre=0
  assert.throws(() => redistribuicaoRelativa({preCents:[100n,300n],postCents:[100n,100n],scaleDigits:19,rounding:"half-up"}), RangeError);
  assert.throws(() => redistribuicaoRelativa({preCents:[100n,300n],postCents:[100n,100n],scaleDigits:2,rounding:"x" as never}), TypeError);
  assert.throws(() => redistribuicaoRelativa({preCents:[100n,300n],postCents:[100n,100n],scaleDigits:2,rounding:"half-up",extra:1} as never), TypeError);
  const pre=[300n,100n]; const post=[100n,300n];
  run(pre, post);
  assert.deepEqual(pre,[300n,100n]); assert.deepEqual(post,[100n,300n]);
});
