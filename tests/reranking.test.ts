import { test } from "node:test";
import assert from "node:assert/strict";
import { reranking } from "../src/domain/reranking.js";

const run = (preCents: bigint[], postCents: bigint[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  reranking({ preCents, postCents, scaleDigits, rounding });

test("G1 sem reordenamento: pre [100,300] post [90,270] => R=0, G=C=1/4", () => {
  const r = run([100n, 300n], [90n, 270n]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "zero");
  assert.equal(r.giniPostNumerator, 1n); assert.equal(r.giniPostDenominator, 4n);
  assert.equal(r.concentracaoPostNumerator, 1n);
  assert.equal(r.concentracaoPostDenominator, 4n);
});
test("G2 reversao total: post [300,100] => G=1/4, C=-1/4, R=1/2", () => {
  const r = run([100n, 300n], [300n, 100n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.classification, "positive");
  assert.equal(r.concentracaoPostNumerator, -1n);
  assert.equal(r.concentracaoPostDenominator, 4n);
});
test("G3 pos igual para todos => G=C=R=0", () => {
  const r = run([100n, 300n], [200n, 200n]);
  assert.equal(r.numerator, 0n);
  assert.equal(r.giniPostNumerator, 0n);
  assert.equal(r.concentracaoPostNumerator, 0n);
});
test("G4 parcial: pre [100,200,300] post [100,300,200] => G=2/9, C=1/9, R=1/9", () => {
  const r = run([100n, 200n, 300n], [100n, 300n, 200n]);
  assert.equal(r.giniPostNumerator, 2n); assert.equal(r.giniPostDenominator, 9n);
  assert.equal(r.concentracaoPostNumerator, 1n);
  assert.equal(r.concentracaoPostDenominator, 9n);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 9n);
});
test("G5 permutar pares juntos nao muda R", () => {
  const a = run([300n, 100n, 200n], [200n, 100n, 300n]);
  const b = run([100n, 200n, 300n], [100n, 300n, 200n]);
  assert.equal(a.numerator, b.numerator); assert.equal(a.denominator, b.denominator);
});
test("G6 empate de pre: desempate por post asc => C=G, R=0 deterministico", () => {
  const a = run([100n, 100n], [300n, 100n]);
  const b = run([100n, 100n], [100n, 300n]);
  assert.equal(a.numerator, 0n); assert.equal(a.numerator, b.numerator);
});
test("G7 arredondamentos: R=1/2 em 0 casas; R=1/9 em 6 casas", () => {
  assert.equal(run([100n,300n],[300n,100n],0,"half-up").scaled, 1n);
  assert.equal(run([100n,300n],[300n,100n],0,"half-even").scaled, 0n);
  assert.equal(run([100n,300n],[300n,100n],0,"truncate").scaled, 0n);
  assert.equal(run([100n,300n],[300n,100n],0,"floor").scaled, 0n);
  assert.equal(run([100n,300n],[300n,100n],0,"ceil").scaled, 1n);
  const r = run([100n,200n,300n],[100n,300n,200n],6,"half-up");
  assert.equal(r.scaled, 111111n); assert.equal(r.isExactScaled, false);
});
test("G8 varredura: R=G-C, R>=0; entrada nao mutada", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const n = 2 + (seed % 9);
    const pre = Array.from({length: n}, (_, i) => BigInt(10 + ((seed * 37 + i * 91) % 500)));
    const post = Array.from({length: n}, (_, i) => BigInt(5 + ((seed * 53 + i * 29) % 500)));
    const copy = [...pre]; const copyPost = [...post];
    const r = run(pre, post);
    assert.deepEqual(pre, copy); assert.deepEqual(post, copyPost);
    assert.ok(r.numerator >= 0n);
    const lhs = r.numerator * r.giniPostDenominator * r.concentracaoPostDenominator;
    const rhs = r.denominator * (r.giniPostNumerator * r.concentracaoPostDenominator -
      r.concentracaoPostNumerator * r.giniPostDenominator);
    assert.equal(lhs, rhs);
  }
});
test("G9 malformados", () => {
  assert.throws(() => run([100n], [100n]), TypeError);
  assert.throws(() => run([100n,200n], [100n]), TypeError);
  assert.throws(() => run([0n,0n], [1n,1n]), RangeError);
  assert.throws(() => run([100n,300n], [0n,0n]), RangeError);
  assert.throws(() => run([100n,300n], [-1n,100n]), RangeError);
  assert.throws(() => reranking({ preCents: [1n,2n], postCents: [1n,1n], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => reranking({ preCents: [1n,2n], postCents: [1n,1n], scaleDigits: 2 } as never), TypeError);
  assert.throws(() => reranking({ preCents: [1,2] as never, postCents: [1n,1n], scaleDigits: 2, rounding: "half-up" }), TypeError);
});
