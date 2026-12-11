import { test } from "node:test";
import assert from "node:assert/strict";
import { efeitoVertical } from "../src/domain/efeitoVertical.js";

const run = (preCents: bigint[], postCents: bigint[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  efeitoVertical({ preCents, postCents, scaleDigits, rounding });

test("G1 proporcional: pre [100,300] post [90,270] => V=0, G_pre=C=1/4", () => {
  const r = run([100n, 300n], [90n, 270n]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
  assert.equal(r.giniPreNumerator, 1n); assert.equal(r.giniPreDenominator, 4n);
  assert.equal(r.concentracaoPostNumerator, 1n);
  assert.equal(r.concentracaoPostDenominator, 4n);
});
test("G2 equalizador sem reranking: post [150,250] => V=1/8", () => {
  const r = run([100n, 300n], [150n, 250n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 8n);
  assert.equal(r.classification, "positive");
  assert.equal(r.rerankingNumerator, 0n);
});
test("G3 desequalizador: post [50,350] => C=3/8, V=-1/8", () => {
  const r = run([100n, 300n], [50n, 350n]);
  assert.equal(r.concentracaoPostNumerator, 3n);
  assert.equal(r.concentracaoPostDenominator, 8n);
  assert.equal(r.numerator, -1n); assert.equal(r.denominator, 8n);
  assert.equal(r.classification, "negative");
});
test("G4 reversao total: post [300,100] => V=1/2, R=1/2, RS=0", () => {
  const r = run([100n, 300n], [300n, 100n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.rerankingNumerator, 1n); assert.equal(r.rerankingDenominator, 2n);
  assert.equal(r.reynoldsSmolenskyNumerator, 0n);
});
test("G5 parcial: pre [100,200,300] post [100,300,200] => V=R=1/9, RS=0", () => {
  const r = run([100n, 200n, 300n], [100n, 300n, 200n]);
  assert.equal(r.giniPreNumerator, 2n); assert.equal(r.giniPreDenominator, 9n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 9n);
  assert.equal(r.rerankingNumerator, 1n); assert.equal(r.rerankingDenominator, 9n);
  assert.equal(r.reynoldsSmolenskyNumerator, 0n);
});
test("G6 pos igual: post [200,200] => C=0, V=G_pre=1/4", () => {
  const r = run([100n, 300n], [200n, 200n]);
  assert.equal(r.concentracaoPostNumerator, 0n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 4n);
});
test("G7 arredondamento com sinal: V=-1/8, scale 2", () => {
  // -12.5 escalado: floor -13, ceil/truncate -12, half-up -13, half-even -12
  assert.equal(run([100n,300n],[50n,350n],2,"floor").scaled, -13n);
  assert.equal(run([100n,300n],[50n,350n],2,"ceil").scaled, -12n);
  assert.equal(run([100n,300n],[50n,350n],2,"truncate").scaled, -12n);
  assert.equal(run([100n,300n],[50n,350n],2,"half-up").scaled, -13n);
  assert.equal(run([100n,300n],[50n,350n],2,"half-even").scaled, -12n);
  assert.equal(run([100n,300n],[50n,350n],3,"half-up").isExactScaled, true);
  assert.equal(run([100n,300n],[50n,350n],3,"half-up").scaled, -125n);
});
test("G8 identidade RS=V-R e permutar pares nao muda V", () => {
  const cases: [bigint[], bigint[]][] = [
    [[100n,300n],[90n,270n]], [[100n,300n],[300n,100n]],
    [[100n,200n,300n],[100n,300n,200n]], [[10n,20n,70n],[30n,30n,40n]],
    [[5n,5n,90n],[90n,5n,5n]],
  ];
  for (const [pre, post] of cases) {
    const r = run(pre, post);
    // V - R == RS em fracoes exatas (multiplicacao cruzada)
    const lhsNum = r.numerator*r.rerankingDenominator - r.rerankingNumerator*r.denominator;
    const lhsDen = r.denominator*r.rerankingDenominator;
    assert.equal(lhsNum*r.reynoldsSmolenskyDenominator,
                 r.reynoldsSmolenskyNumerator*lhsDen);
    assert.ok(r.rerankingNumerator >= 0n);
  }
  const a = run([300n,100n,200n],[200n,100n,300n]);
  const b = run([100n,200n,300n],[100n,300n,200n]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G9 malformados lancam e entrada nao e mutada", () => {
  assert.throws(() => run([100n],[100n]), TypeError);
  assert.throws(() => run([100n,200n,300n],[100n,100n]), RangeError);
  assert.throws(() => run([100n,-1n],[100n,100n]), RangeError);
  assert.throws(() => run([0n,0n],[100n,100n]), RangeError);
  assert.throws(() => run([100n,300n],[0n,0n]), RangeError);
  assert.throws(() => efeitoVertical({preCents:[100n,300n],postCents:[100n,100n],scaleDigits:19,rounding:"half-up"}), RangeError);
  assert.throws(() => efeitoVertical({preCents:[100n,300n],postCents:[100n,100n],scaleDigits:2,rounding:"x" as never}), TypeError);
  assert.throws(() => efeitoVertical({preCents:[100n,300n],postCents:[100n,100n],scaleDigits:2,rounding:"half-up",extra:1} as never), TypeError);
  const pre=[300n,100n]; const post=[100n,300n];
  run(pre, post);
  assert.deepEqual(pre,[300n,100n]); assert.deepEqual(post,[100n,300n]);
});
