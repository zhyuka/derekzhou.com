// test/unit/letters.mjs: the name's letter draw (260 pickLedge), measured where it is made. A landing on the name draws its
// letter first, each letter with a ledge alike, then a ledge on it. Drawn 1,000 times at each size, every letter with a
// ledge takes at least 10 % (an even share of six is 16.7 %). The sim's own landings (test/birds-motion.mjs) hold too few
// to bound the draw: about 120 in 12 seeds, where the h took 9.9 % (the hub, 2026-12-11 01:11Z)
// plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "var lt = PKT[Math.floor(r() * PKT.length)];", "with": "var li0 = Math.floor(r() * PKT.length); if (li0 === 0 && r() < 0.5) li0 = 1; var lt = PKT[li0];", "why": "a word's first letter's weight in the letter draw halved: the D's share under 10 %"}
// plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "    var j, q, Q = L[I ? I[Math.floor(r() * n)] : Math.floor(r() * n)], blk = Q.blk;", "with": "    var j, q, Q = L[I ? I[Math.floor(r() * n)] : Math.floor(r() * n)], blk = Q.blk; return I ? I[Math.floor(r() * n)] : Math.floor(r() * n);", "why": "the ledges drawn one by one again, not by word and letter: the Z's top takes most of the name's draws"}
import { test, assert } from '../unit-lib.mjs';
import { makeSim } from '../../tools/birds/sim.mjs';
import { SCENES } from '../birds-scenes.mjs';

// (the name's letters, in the drawing's own units: x from its left, the drawing 1310 wide; test/birds-motion.mjs's)
const LETTERS = [['D', 0, 230], ['e', 230, 300], ['r', 300, 420], ['e2', 420, 500], ['k', 500, 700], ['Z', 700, 950], ['h', 950, 1050], ['o', 1050, 1180], ['u', 1180, 1310]];

test('the name\'s letter draw: every letter with a ledge 10 % of 1,000 draws or more, at both sizes', () => {
  for (const size of ['960x600', '390x844']) {
    const sc = SCENES.natural(1, size); sc.opt.draw = null;
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); sim.step();
    const B = sim.B, nm = B.nameMap(); assert.ok(nm, 'no name on the page');
    const letterOf = (x) => { const u = (x - nm[0]) / nm[2], q = LETTERS.find((v) => u >= v[1] && u < v[2]); return q ? q[0] : '?'; };
    const held = new Set(B.ledges().filter((l) => l.kind === 'name').map((l) => letterOf(l.x)));
    const b = B.BIRDS[0]; assert.ok(b, 'no bird to draw for');
    let x = 0x2545f491; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };   // (xorshift32: a stream of its own)
    /* (the draw on an empty name: the visit's first arrival has two gulls coming in by now, and each keeps its distance,
       0.7 of a 92 px span on 960x600, so between them every ledge but the D's is taken; the spacing is perchTaken's, not
       the draw's, and test/birds-motion.mjs measures it in flight) */
    const PD = B.PERCHED.splice(0), by = {}, N = 1000; let none = 0;
    for (let i = 0; i < N; i++) { const P = B.pickLedge(b, r, 'name'); if (!P) { none++; continue; } const k = letterOf(P.x); by[k] = (by[k] || 0) + 1; }
    B.PERCHED.push(...PD);
    const n = N - none;
    console.log(`# ${size}: ${n} of ${N} draws found a ledge; by letter ${[...held].map((k) => `${k} ${by[k] || 0} (${(100 * (by[k] || 0) / n).toFixed(1)} %)`).join(', ')}`);
    assert.ok(n >= 0.9 * N, `only ${n} of ${N} draws found a ledge on the name`);
    assert.ok(held.size >= 6, `ledges on only ${held.size} letters`);
    for (const k of held) assert.ok((by[k] || 0) >= 0.1 * n, `the ${k} drawn ${by[k] || 0} of ${n} times (under 10 %)`);
  }
});
