import { test } from "node:test";
import assert from "node:assert/strict";
import { lambert } from "../src/domain/lambert.js";

const run = (preCents: bigint[], postCents: bigint[], scaleDigits = 6,
  rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor" = "half-up") =>
  lambert({ preCents, postCents, scaleDigits, rounding });

test("G1 igualacao total: pre [100,300] post [200,200] => L=1", () => {
  const r = run([100n, 300n], [200n, 200n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "equalizing");
  assert.equal(r.giniPreNumerator, 1n); assert.equal(r.giniPreDenominator, 4n);
  assert.equal(r.giniPostNumerator, 0n);
});
test("G2 neutro: post = pre => L=0", () => {
  const r = run([100n, 300n], [100n, 300n]);
  assert.equal(r.numerator, 0n); assert.equal(r.classification, "neutral");
});
test("G3 desigulizador: post [0,400] G=1/2 => L=-1", () => {
  const r = run([100n, 300n], [0n, 400n]);
  assert.equal(r.numerator, -1n); assert.equal(r.denominator, 1n);
  assert.equal(r.classification, "disequalizing");
});
test("G4 metade removida: pre [0,100] G=1/2, post [25,75] G=1/4 => L=1/2", () => {
  const r = run([0n, 100n], [25n, 75n]);
  assert.equal(r.numerator, 1n); assert.equal(r.denominator, 2n);
  assert.equal(r.scaled, 500000n); assert.equal(r.isExactScaled, true);
});
test("G5 escala nao muda L (post proporcional ao pre)", () => {
  const r = run([100n, 300n], [200n, 600n]);
  assert.equal(r.numerator, 0n);
});
test("G6 ordem nao importa (Gini ordena internamente)", () => {
  const a = run([300n, 100n], [75n, 25n]);
  const b = run([100n, 300n], [25n, 75n]);
  // Gpre=1/4, Gpost: [25,75] soma100 => 1/4 => L=0 nos dois
  assert.equal(a.numerator, b.numerator); assert.equal(a.numerator, 0n);
});
test("G7 arredondamentos com sinal: L=1/2 e L=-1/2 em 0 casas", () => {
  assert.equal(run([0n,100n],[25n,75n],0,"half-up").scaled, 1n);
  assert.equal(run([0n,100n],[25n,75n],0,"half-even").scaled, 0n);
  assert.equal(run([0n,100n],[25n,75n],0,"truncate").scaled, 0n);
  // pre G=1/4, post [50,350] G=3/8 => L=-1/2
  const neg = (rounding: "half-up"|"ceil"|"truncate"|"half-even"|"floor") =>
    run([100n,300n],[50n,350n],0,rounding);
  assert.equal(neg("half-up").numerator, -1n);
  assert.equal(neg("truncate").scaled, 0n);
  assert.equal(neg("floor").scaled, -1n);
  assert.equal(neg("ceil").scaled, 0n);
  assert.equal(neg("half-up").scaled, 0n);
  assert.equal(neg("half-even").scaled, 0n);
});
test("G8 varredura L=1-Gpost/Gpre, L<=1; entrada nao mutada", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const n = 2 + (seed % 9);
    const pre = Array.from({length: n}, (_, i) => BigInt(10 + ((seed * 37 + i * 91) % 500)));
    const post = Array.from({length: n}, (_, i) => BigInt(10 + ((seed * 53 + i * 29) % 400)));
    const copy = [...pre];
    const r = run(pre, post);
    assert.deepEqual(pre, copy);
    // L * Gpre = Gpre - Gpost por multiplicacao cruzada
    const lhs = r.numerator * r.giniPreNumerator * r.giniPostDenominator;
    const rhs = r.denominator * (r.giniPreNumerator * r.giniPostDenominator -
      r.giniPostNumerator * r.giniPreDenominator);
    assert.equal(lhs, rhs);
    assert.ok(r.numerator <= r.denominator);
  }
});
test("G9 malformados", () => {
  assert.throws(() => run([100n], [100n]), TypeError);
  assert.throws(() => run([100n,200n], [100n]), TypeError);
  assert.throws(() => run([200n,200n], [100n,300n]), RangeError); // Gpre=0
  assert.throws(() => run([0n,0n], [1n,1n]), RangeError);
  assert.throws(() => run([100n,300n], [0n,0n]), RangeError);
  assert.throws(() => run([-1n,100n], [0n,1n]), RangeError);
  assert.throws(() => lambert({ preCents: [1n,2n], postCents: [1n,1n], scaleDigits: 19, rounding: "half-up" }), RangeError);
  assert.throws(() => lambert({ preCents: [1n,2n], postCents: [1n,1n], scaleDigits: 2 } as never), TypeError);
  assert.throws(() => lambert({ preCents: [1,2] as never, postCents: [1n,1n], scaleDigits: 2, rounding: "half-up" }), TypeError);
});
