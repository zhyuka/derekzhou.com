// birds-flock.mjs: how a flock's birds fly together (the hub's flock physics spec, .work/hub/physics/birds.md), measured in
// the headless sim (tools/birds/sim.mjs) with the eye held still and a flock made in view.
//   physics: birds/phase   an ibis or a goose in a skein beats with the bird ahead on its leg in wake bouts at the spatial
//                          phase (doi:10.1038/nature12939, doi:10.1073/pnas.1413589112); directly behind in a line, in antiphase; every other flock free
//   physics: birds/leaving together   a take-off's strong beats hand over to its schedule at their own phase (BW.skip)
//   physics: birds/day   the sky decides the commute's way (to the roost at dusk, away at first light) and who flies at night
//   node --test test/birds-flock.mjs        CI (tools/checks/35-birds.sh: a process a test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../tools/birds/sim.mjs';
import { SCENES } from './birds-scenes.mjs';

/* a flock of n of kind in pattern pat, made 400 m ahead crossing the view, flown straight for secs: each follower's phase to
   the bird it locks to (or, unlocked, to its leader), in its wake bouts (the lock full on) and out of them; the glide share */
function phases(kind, pat, n, secs, seed) {
  const sc = SCENES.natural(seed || 1, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.speed = 0; sc.opt.yaw = 0;
  const sim = makeSim(sc.opt); sc.setup(sim);
  for (let k = 0; k < 60; k++) sim.step();
  const B = sim.B, C = sim.C, BW = B.BW, psi0 = Math.atan2(C.f[0], C.f[2]) + Math.PI / 2;
  const F = B.newFlock(C.pos[0] + 400 * C.f[0], C.pos[1] + 20, C.pos[2] + 400 * C.f[2], psi0, 'day', [pat, kind, n]);
  const g = B.newGoal(F, 'commute', F.r, 'day'); g.psi = psi0; g.T = 1e9; g.y = F.lead.p[1]; F.goal = g; F.lead.goal = g;
  const inB = [0, 0, 0], out = [0, 0, 0], ST = {}; let lockN = 0, n1 = 0, fl = 0, all = 0;
  for (let k = 0; k < 60 * secs; k++) {
    sim.step(); assert.ok(!F.out, 'the flock went out');
    for (const b of F.m) {
      const w = b.w && b.w.wing; if (!w || b.st !== 'fly') continue;
      const S = BW.state(w, b.age, ST); all++; if (S.flap > 0.5) fl++;
      if (b === F.lead) continue;
      let s;
      if (w.lead) s = BW.psiAt(w.lead, b.age + w.loff) - w.f * w.lock.d / w.lock.U - BW.psiAt(w, b.age);
      else { const L = F.lead; s = BW.psiAt(L.w.wing, L.age) - BW.psiAt(w, b.age); }
      s -= Math.round(s);
      const on = !!w.lead && S.lock > 0.99; n1++; if (on) lockN++;
      if (!(S.flap > 0.5)) continue;   // (a glide has no beat to keep)
      const a = on ? inB : out; a[0] += Math.cos(2 * Math.PI * s); a[1] += Math.sin(2 * Math.PI * s); a[2]++;
    }
  }
  const st = (a) => ({ mean: Math.atan2(a[1], a[0]) / (2 * Math.PI), R: Math.hypot(a[0], a[1]) / Math.max(1, a[2]), n: a[2] });
  return { inB: st(inB), out: st(out), share: lockN / Math.max(1, n1), glide: 1 - fl / Math.max(1, all) };
}
const show = (k, p) => console.log(`# ${k}: in bouts ${p.inB.mean.toFixed(3)} cycle, R ${p.inB.R.toFixed(2)} (${p.inB.n}); out R ${p.out.R.toFixed(2)}; locked ${(100 * p.share).toFixed(0)} %; gliding ${(100 * p.glide).toFixed(1)} %`);

test('a skein beats in its wake bouts at the spatial phase (ibis and goose: -0.18 cycle, R 0.8, a third of the time)', () => {
  for (const [kind, n] of [['ibis', 5], ['goose', 7]]) {
    const p = phases(kind, 'skein', n, 180); show(`${kind} skein of ${n}`, p);
    assert.ok(Math.abs(p.inB.mean + 0.18) <= 0.05, `${kind}: the spatial phase in bouts is ${p.inB.mean.toFixed(3)} cycle, not -0.18 +- 0.05`);
    assert.ok(p.inB.R >= 0.8, `${kind}: R in bouts ${p.inB.R.toFixed(2)} < 0.8`);
    assert.ok(p.out.R <= 0.3, `${kind}: R out of bouts ${p.out.R.toFixed(2)} > 0.3 (never lockstep)`);
    assert.ok(p.share >= 0.25 && p.share <= 0.4, `${kind}: locked ${(100 * p.share).toFixed(0)} % of the time, not 25-40 %`);
  }
});

test('a line\'s bird directly behind beats in antiphase in its bouts (+0.46 cycle)', () => {
  const p = phases('ibis', 'line', 4, 180); show('ibis line of 4', p);
  assert.ok(Math.abs(p.inB.mean - 0.46) <= 0.06, `the phase in bouts is ${p.inB.mean.toFixed(3)} cycle, not 0.46 +- 0.06`);
  assert.ok(p.inB.n > 1000, 'too few locked frames');
});

test('gulls, loose flocks and pairs beat free (R to their leader at most 0.3 over 60 s)', () => {
  for (const [kind, pat, n] of [['gull', 'line', 4], ['gull', 'cloud', 6], ['crow', 'cloud', 8], ['goose', 'pair', 2]]) {
    const p = phases(kind, pat, n, 60); show(`${kind} ${pat} of ${n}`, p);
    assert.equal(p.inB.n, 0, `${kind} ${pat}: locked`);
    assert.ok(p.out.R <= 0.3, `${kind} ${pat}: R to the leader ${p.out.R.toFixed(2)} > 0.3`);
  }
});

test('an ibis in a skein flies the ibis-in-a-V schedule (gliding a few % of the time, as measured: 3 %)', () => {
  const p = phases('ibis', 'skein', 5, 120); show('ibis skein of 5', p);
  assert.ok(p.glide < 0.1, `an ibis in a skein glides ${(100 * p.glide).toFixed(1)} % of the time`);
});

/* physics: birds/glides. A flock made in view and flown 120 s, level or with its way 200 m down: the share of its birds'
   flying time gliding; and each glide its leader is sent into, its followers' starts against their lag (distance back over
   speed, and their reaction): a glide begins at a beat's end, so to within a beat */
function glides(kind, pat, n, down) {
  const sc = SCENES.natural(1, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.speed = 0; sc.opt.yaw = 0;
  const sim = makeSim(sc.opt); sc.setup(sim);
  for (let k = 0; k < 60; k++) sim.step();
  const B = sim.B, C = sim.C, BW = B.BW, psi0 = Math.atan2(C.f[0], C.f[2]) + Math.PI / 2;
  const F = B.newFlock(C.pos[0] + 400 * C.f[0], C.pos[1] + 60 + down, C.pos[2] + 400 * C.f[2], psi0, 'day', [pat, kind, n]);
  const g = B.newGoal(F, 'commute', F.r, 'day'); g.psi = psi0; g.T = 1e9; g.y = F.lead.p[1] - down; F.goal = g; F.lead.goal = g;
  const ST = {}, req = new Map(), prev = new Map(), g0 = BW.glide; let fl = 0, all = 0, LS = -1; const err = [];
  BW.glide = (w, age, dur) => { req.set(w, sim.t); return g0(w, age, dur); };
  try {
    for (let k = 0; k < 60 * 120; k++) {
      sim.step(); assert.ok(!F.out, 'the flock went out');
      for (const b of F.m) {
        const w = b.w && b.w.wing; if (!w || b.st !== 'fly') continue;
        const f = BW.state(w, b.age, ST).flap > 0.5, was = prev.get(b); prev.set(b, f); all++; if (f) fl++;
        if (was && !f && req.has(w)) { req.delete(w); if (b === F.lead) LS = sim.t; else if (LS >= 0) err.push(Math.abs(sim.t - LS - (Math.max(0, b.slot[0] * F.lead.sz) / Math.max(F.lead.V, 3) + b.lat))); }
      }
    }
  } finally { BW.glide = g0; }
  err.sort((a, b) => a - b);
  return { glide: 1 - fl / Math.max(1, all), med: err.length ? err[err.length >> 1] : NaN, n: err.length };
}

test('every kind glides more going down than level (geese and herons too: the owner, 2026-11-04)', () => {
  for (const [kind, pat, n] of [['goose', 'skein', 5], ['heron', 'single', 1], ['ibis', 'skein', 5], ['gull', 'cloud', 5], ['crow', 'cloud', 6]]) {
    const lv = glides(kind, pat, n, 0), dn = glides(kind, pat, n, 200);
    console.log(`# ${kind}: gliding ${(100 * lv.glide).toFixed(1)} % level, ${(100 * dn.glide).toFixed(1)} % going down`);
    assert.ok(dn.glide > lv.glide + 0.02, `${kind}: glides ${(100 * dn.glide).toFixed(1)} % going down against ${(100 * lv.glide).toFixed(1)} % level`);
  }
});

test('a skein glides in turn after its leader, each bird as it reaches where its leader began (median within 0.15 s)', () => {
  for (const [kind, n] of [['goose', 7], ['ibis', 5]]) {
    const p = glides(kind, 'skein', n, 200);
    console.log(`# ${kind} skein: ${p.n} follower glides, their start off their lag by ${p.med.toFixed(3)} s (median)`);
    assert.ok(p.n >= 10, `${kind}: only ${p.n} follower glides`);
    assert.ok(p.med <= 0.15, `${kind}: followers' glides off their lag by ${p.med.toFixed(3)} s (median)`);
  }
});

/* (physics: birds/leaving together) a take-off's strong beats hand over to the bird's own schedule with no half-beat:
   at the burst's end the schedule is skipped on (BW.skip) so its phase continues the burst's, within 0.02 cycle
   (before: a gap of up to half a cycle, median 0.33, eased over by a frozen pose) */
/* (the sweep: 18 scenes, each bird made to leave 2-4 s after it lands, so the burst ends at many phases of the
   schedule's bouts: one step to the schedule's phase left up to 0.028 cycle where its rate in the bout is not f;
   on today's scene it leaves 0.007 there, and 0.030 on seed 26 left 3.37 s down, a 2.2 s burst of 5, so that one is flown too) */
/* (the life on the words, 2026-12-27) with each bird's own pitch and ledges on every word the sweep's take-offs moved: the
   three steps leave 0.0001 cycle at the worst (seed 16, left 4.03 s down, a 1.32 s burst of 3), one step 0.0067 there (the
   plant), under the old 0.02: the bar 0.002 */
const HANDOVERS = [];
for (let seed = 1; seed <= 18; seed++) for (const delay of [2, 2.29, 2.58, 4.03]) HANDOVERS.push([seed, delay]);
HANDOVERS.push([26, 3.37]);
test('a take-off\'s burst hands over to the schedule at its own phase (gap at most 0.002 cycle)', () => {
  const gaps = []; let at = '', worst = 0;
  for (const [seed, delay] of HANDOVERS) {
    const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let perchT = -1, left = false, bu = null;
    for (let k = 0; k < 40 * 60; k++) {
      sim.frame(1 / 60); const B = sim.B;
      if (b.st === 'perch' && perchT < 0) perchT = sim.t;
      if (perchT >= 0 && !left && sim.t - perchT > delay && b.st === 'perch') { B.leave(b, 'own'); left = true; }
      if (bu && !b.burst && b.st === 'fly' && b.w && b.w.wing) {
        const nb = (B.TD() - bu.t0) * (b.w.f || 3) * 1.2, g0 = B.BW.psiAt(b.w.wing, b.age - (b.stT - B.TD())) - nb, g = Math.abs(g0 - Math.round(g0));   // (its own age as drawn (240 poseDrawn's AD, back from its last step to the frame's time): B.AD() is the last bird drawn's, another's when the sky holds more)
        gaps.push(g); if (g > worst) { worst = g; at = `seed ${seed}, left ${delay} s down, a ${(B.TD() - bu.t0).toFixed(3)} s burst of ${bu.n}`; }
        break;
      }
      bu = b.burst;
    }
  }
  console.log(`# handovers ${gaps.length}; the worst phase gap ${worst.toFixed(4)} cycle (${at})`);
  assert.ok(gaps.length >= 40, `only ${gaps.length} take-offs handed over`);
  assert.ok(worst <= 0.002, `a burst handed over ${worst.toFixed(4)} cycle off its phase (${at})`);
});

/* (physics: birds/day) the sky decides the commute's way and who is up (no day in this world: afterglow, blue hour, night,
   first light). A goal is judged once, as it is made; commutes aimed at the eye to bring a flock into view (g.home) or
   flown on from a pass (T 60) are not the sky's */
function daySky(sky, seeds, each) {
  for (let seed = 1; seed <= seeds; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = sky;
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); const seen = new Set();
    for (let k = 0; k < 20 * 300; k++) { sim.step(); each(sim, seen, k); }
  }
}
const angOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
test('at afterglow commuters fly toward the roost, at first light away from it (at least 80 % within 30 deg)', () => {
  for (const [sky, back] of [['afterglow', 0], ['firstlight', Math.PI]]) {
    let n = 0, on = 0;
    daySky(sky, 8, (sim, seen) => {
      for (const F of sim.B.FLOCKS) {
        const g = F.goal; if (!g || seen.has(g)) continue; seen.add(g);
        if (g.k !== 'commute' || g.home || g.T === 60) continue;
        n++; if (angOff(g.psi, sim.B.POP.line + back) <= Math.PI / 6) on++;
      }
    });
    console.log(`# ${sky}: ${n} commutes, ${(100 * on / n).toFixed(0)} % within 30 deg of ${back ? 'away from ' : ''}the roost's bearing`);
    assert.ok(n >= 40, `only ${n} commutes at ${sky}`);
    assert.ok(on >= 0.8 * n, `${sky}: only ${on} of ${n} commutes within 30 deg`);
  }
});
test('at night only geese, gulls and herons fly, about 4 flocks (crows, swallows and finches roost)', () => {
  let sum = 0, m = 0; const kinds = new Set();
  daySky('moonlit', 4, (sim, seen, k) => {
    if (k < 20 * 60) return;   // (a minute in: the night's own flocks)
    sum += sim.B.liveCount(); m++; for (const F of sim.B.FLOCKS) if (F.lead) kinds.add(F.kind);
  });
  const mean = sum / m, odd = [...kinds].filter((k) => !['goose', 'gull', 'heron'].includes(k));
  console.log(`# night: ${mean.toFixed(2)} flocks live on average; kinds ${[...kinds].join(', ')}`);
  assert.deepEqual(odd, [], `${odd.join(', ')} flew at night`);
  assert.ok(mean <= 4.25, `${mean.toFixed(2)} flocks at night on average (3-4 wanted)`);
  /* night falling: every crow, swallow or finch still up near the eye goes down to roost or away at its next goal */
  let up = 0, n = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = 'afterglow';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    for (let k = 0; k < 20 * 300; k++) { if (k === 20 * 60) sc.opt.sky = 'moonlit'; sim.step(); }   // (night from 60 s; judged 4 min after)
    for (const F of sim.B.FLOCKS) if (F.lead && !F.far && !['goose', 'gull', 'heron'].includes(F.kind)) { n++; if (F.lead.st === 'fly' && F.goal && !['sink', 'out'].includes(F.goal.k)) up++; }
  }
  console.log(`# 4 min into the night: ${n} crow, swallow or finch flocks near, ${up} of them not roosting or leaving`);
  assert.equal(up, 0, `${up} day kinds still about their day 4 min into the night`);
});

/* (the hub's audit, 2026-11-30, 7; the owner, 2026-11-04: geese and herons glide "only on descents and turns") a skein of
   geese and a lone heron commuting, their way turned 40-90 deg every 20 s, 4 seeds of 240 s: at least half of their
   turns over 30 deg include a glide of the leader's, and the geese still beat 85-95 % of the time (before: their bank,
   held to 14 and 8 deg by their turn rates, never passed the turn glide's 15: 15 and 20 % of turns, geese beating 97 %) */
function turnGlides(kind, pat, n) {
  let turns = 0, withG = 0, fl = 0, all = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = [0, 0];
    const sim = makeSim(sc.opt); sc.setup(sim); for (let k = 0; k < 60; k++) sim.step();
    const B = sim.B, C = sim.C, BW = B.BW, psi0 = Math.atan2(C.f[0], C.f[2]) + Math.PI / 2;
    const F = B.newFlock(C.pos[0] + 400 * C.f[0], C.pos[1] + 60, C.pos[2] + 400 * C.f[2], psi0, 'day', [pat, kind, n]);
    const g = B.newGoal(F, 'commute', F.r, 'day'); g.psi = psi0; g.T = 1e9; g.y = F.lead.p[1]; F.goal = g; F.lead.goal = g;
    const ST = {}, g0 = BW.glide; let asked = false; BW.glide = (w, age, dur) => { if (F.lead.w && w === F.lead.w.wing) asked = true; return g0(w, age, dur); };
    let r = seed * 7, ps = F.lead.psi, inTurn = false, acc = 0, got = false;
    try {
      for (let k = 0; k < 60 * 240; k++) {
        if (k % (60 * 20) === 600) { r = (r * 9301 + 49297) % 233280; g.psi += (r / 233280 < 0.5 ? -1 : 1) * (40 + 50 * ((r * 7) % 100) / 100) * Math.PI / 180; g.T = 1e9; }
        sim.step(); if (F.out) break;
        let d = F.lead.psi - ps; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; ps = F.lead.psi;
        if (Math.abs(d) * 60 * 180 / Math.PI > 2) { if (!inTurn) { inTurn = true; acc = 0; got = false; asked = false; } acc += Math.abs(d) * 180 / Math.PI; if (asked) got = true; }
        else if (inTurn) { inTurn = false; if (acc > 30) { turns++; if (got || asked) withG++; } }
        for (const b of F.m) { const w = b.w && b.w.wing; if (!w || b.st !== 'fly') continue; all++; if (BW.state(w, b.age, ST).flap > 0.5) fl++; }
      }
    } finally { BW.glide = g0; }
  }
  return { turns, share: withG / Math.max(1, turns), flap: fl / Math.max(1, all) };
}
test('geese and herons glide in their turns (at least half of turns over 30 deg), geese beating 85-95 % of the time', () => {
  for (const [kind, pat, n] of [['goose', 'skein', 5], ['heron', 'single', 1]]) {
    const r = turnGlides(kind, pat, n);
    console.log(`# ${kind}: ${r.turns} turns over 30 deg, ${(100 * r.share).toFixed(0)} % with a glide; beating ${(100 * r.flap).toFixed(1)} %`);
    assert.ok(r.turns >= 8, `${kind}: too few turns (${r.turns})`);
    assert.ok(r.share >= 0.5, `${kind}: ${(100 * r.share).toFixed(0)} % of its turns over 30 deg with a glide (half at least)`);
    if (kind === 'goose') assert.ok(r.flap >= 0.85 && r.flap <= 0.95, `geese beating ${(100 * r.flap).toFixed(1)} % of the time (85-95)`);
  }
});

/* (the hub's review of #736, 2026-12-27 05:19Z: "a bigger flock is sent by first") recruit, among the sky's flocks of a
   perching kind in its reach, sends the one nearest by its distance squared over its size squared (its size up to 8, as a
   group lands): of a loose 6 at 600 m and a pair at 300 m, the 6; of a lone gull at 200 m and a loose 6 at 1,000 m, the 6;
   of a loose 12 at 1,300 m and a loose 8 at 1,000 m, the 8 (its size counted to 8 only). Made in view of an eye held still
   (none behind it), the sky's own flocks out of the count (a crossing, which recruit never sends) */
test('recruit sends a bigger flock first: its distance squared over its size squared, its size counted up to 8', () => {
  const run = (a, b) => {
    const sc = SCENES.natural(1, '960x600'); sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); sc.setup(sim); for (let k = 0; k < 30; k++) sim.step();
    const B = sim.B, C = sim.C; for (const F of B.FLOCKS) F.crossA = 1;
    const mk = ([n, d], side) => { const x = C.pos[0] + d * C.f[0] + side * 60 * C.r[0], z = C.pos[2] + d * C.f[2] + side * 60 * C.r[2]; return B.newFlock(x, C.pos[1] + 30, z, Math.atan2(C.r[0], C.r[2]), 'day', [n > 2 ? 'loose' : n > 1 ? 'pair' : 'single', 'gull', n], 1); };
    const Fa = mk(a, -1), Fb = mk(b, 1); Fa.goal = null; Fb.goal = null; B.recruit(0);
    const ga = Fa.goal && Fa.goal.k === 'pass', gb = Fb.goal && Fb.goal.k === 'pass';
    assert.ok(ga !== gb, `recruit sent ${ga && gb ? 'both' : 'neither'} (${JSON.stringify(a)} against ${JSON.stringify(b)})`);
    return ga ? a : b;
  };
  const cases = [[[6, 600], [2, 300], [6, 600]], [[1, 200], [6, 1000], [6, 1000]], [[12, 1300], [8, 1000], [8, 1000]]];
  for (const [a, b, want] of cases) { const got = run(a, b); console.log(`# ${a[0]} at ${a[1]} m against ${b[0]} at ${b[1]} m: sent the ${got[0]} at ${got[1]} m`); assert.deepEqual(got, want); }
});
