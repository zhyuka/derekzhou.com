// birds.mjs: the ink birds' behaviour, measured on the headless sim (tools/birds/sim.mjs) over random scenes
// (test/birds-scenes.mjs: seeds, start ranges and bearings, winds, the camera's turn, CI's window sizes (CI_SIZES), pointer
// paths), against numbers from the research (docs/birds-design.md). Each case prints its pass rate and its worst
// scenes, and fails under its bar.
//   node --test test/birds.mjs            CI (validate.yml): 3 scenes a case and size, the long scenes halved (~30 s)
//   BIRDS_N=16 BIRDS_LONG=1 node test/birds.mjs   the full run: the same report, more scenes, full length (~4 min)
//   node test/birds.mjs --svg DIR         also each landing case's paths (perch frame, top and side) as SVG
// A scene that fails names its case, size and seed: `node tools/birds/sim.mjs --case C --size S --seed N` replays it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeSim, svgPaths, DT, groundAt, seaW, gustFine } from '../tools/birds/sim.mjs';
import { SCENES, CI_SIZES, FA_SIZES, SIDE_SIZES } from './birds-scenes.mjs';

const N = +(process.env.BIRDS_N || 4), SIZES = CI_SIZES;
const SVG = process.argv.includes('--svg') ? process.argv[process.argv.indexOf('--svg') + 1] : null;
const G = 9.81, FLY = { fly: 1, appr: 1, round: 1 }, PERCH_M = 4;   // (m: how far under its perch's height a bird coming to it or leaving it may fly: the approach's dip, PDIP_Y of its way in)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* every step of a scene: the watched birds' records, and for every bird in the world the invariants (a turn only by
   its bank; added or taken out only where it cannot be seen) */
/* (the hub, 2026-12-26 21:33Z: ledges on every word) the landing-time cases send their bird where their bars were set: the
   name and the links (LAND_ON, landCase). The line's and the credit's birds stand smaller and so 3-5 times deeper than the
   name's (40-50 m out against 10), and from these scenes' start (a gull 30-90 m ahead, flying the eye's way) a perch at its
   own depth closes at the eye's pace less its own, about 1 m/s (perch 960x600 seed 15, the credit: down at 44-50 s, the
   name 7 s). The page's own landings on them are timed with their flocks (the group test, test/birds-motion.mjs) */
let LAND_ON = null;
function landOn(sim, seed, kinds) {   // (its own draw as ever; if not of those kinds, pick streams of its own tried until one is)
  sim.land = (b, delay) => {
    let P = sim.B.pickLedge(b, b.r); for (let k = 1; k < 400 && !(P && kinds.includes(P.kind)); k++) { let a = (k * 2654435761 + seed) >>> 0; P = sim.B.pickLedge(b, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)); }
    if (!P || !kinds.includes(P.kind)) return false; sim.B.startApproach(b, P, delay || 0); return true;
  };
}
function play(name, size, seed, arg) {
  const sc = SCENES[name](seed, size, arg), sim = makeSim(sc.opt);
  if (LAND_ON) landOn(sim, seed, LAND_ON);
  const tag = sc.setup(sim), t0 = sim.t, tracks = tag.map(() => []);
  const bad = { turn: 0, turnWorst: 0, popIn: 0, popOut: 0, popWorst: 0, low: 0, lowWorst: Infinity, lowPerch: Infinity, rise: 0 }, last = new Map(), wasHidden = new Map(), offPerch = new Map(), sat = new Map();
  let clicks = 0;
  let maxPop = 0, maxFlocks = 0, maxCross = 0;
  sim.run(sc.secs, () => {
    const B = sim.B, now = new Map();
    for (const b of B.BIRDS) {
      const was = last.get(b);
      if (b.st in FLY && was && was.st in FLY && !was.off && !(b.F && (b.F.far || b.F.off || b.F.spk))) {   // (and not over a step its flock took off view: a gull joining such a flock marks it in view for the next, its held headings unseen (2026-12-10, gale 390x844 seed 16). The flag 'no bird drawn in the window is stepped as unseen' (birds-motion) reads, F.off, so a bird drawn in view is never skipped)
        const rate = Math.abs(wrap(b.psi - was.psi)) / DT, may = G * Math.tan(Math.max(Math.abs(b.phi), Math.abs(was.phi))) / Math.max(Math.min(b.V, was.V), 3);
        if (rate > may * 1.05 + 0.02) { bad.turn++; bad.turnWorst = Math.max(bad.turnWorst, rate - may); }
      }
      if (!was && sim.t - t0 > DT && sim.clicks === clicks) seen(b, 'popIn');   // (a click's bird is made where it is clicked: the owner's)
      /* never under the land and 15 m (but into the sea of cloud, going down into it) */
      /* (the hub, 2026-12-03) its floor as the code's (floorUp): the land and 12 m, but for a bird coming to its perch,
         or off it until it first clears that, its perch's height less PERCH_M: a page perch rides with the eye at its own
         height and the land rises under it (natural 390x844 seeds 6 and 14: a gull 9.9 m over the land coming to a link
         0-6 m over it, one 10.5 m over it climbing off a link that had come down to 10.7) */
      const g = groundAt(b.p[0], b.p[2]), P = b.P, pa = P && P.at && P.ok ? P.at[1] : null;
      if (pa !== null && (b.st in FLY || b.st === 'perch' || b.st === 'land')) offPerch.set(b, pa);
      /* (the hub, 2026-12-11 00:43Z) and a bird climbing off a perch it sat on keeps that perch's allowance until it first
         clears the land and 12 m, though it is sent to another perch on the way: the lower of the two. Natural 390x844
         seed 14: a gull on a link riding with the eye, the land rising under it from 16.4 to 11.0 m, off it at 72.3 s
         climbing at its cap, sent to a link 33 m up at 72.8 s, 11.75 and 11.88 m over the land the next two steps */
      if (b.st === 'perch' && pa !== null) sat.set(b, pa); else if (sat.has(b) && b.p[1] >= g + 12) sat.delete(b);
      if (b.st in FLY) {
        let line = g + 12, py = pa;
        if (py === null && offPerch.has(b)) { if (b.p[1] >= g + 12) offPerch.delete(b); else py = offPerch.get(b); }
        if (sat.has(b)) py = py === null ? sat.get(b) : Math.min(py, sat.get(b));
        if (py !== null) { line = Math.min(line, py - PERCH_M); if (b.p[1] < g + 12) bad.lowPerch = Math.min(bad.lowPerch, b.p[1] - py); }   // (how far under its perch, where only the perch let it be that low)
        if (b.p[1] < line && !(seaW(b.p[0], b.p[2]) && b.F && b.F.goal && b.F.goal.k === 'sink')) { bad.low++; bad.lowWorst = Math.min(bad.lowWorst, b.p[1] - g); }
      }
      /* never first seen coming out from under the land or the cloud: hidden, then out over the top that hid it while
         within sight (the 18 m under it that counts as hidden is a margin, not the cloud's edge) */
      const hid = B.hidden(b);
      if (hid) wasHidden.set(b, true); else if (wasHidden.get(b) && b.p[1] - b.sz > B.hideTop(b.p[0], b.p[2])) { if (px(b) >= 0.5) bad.rise++; wasHidden.set(b, false); }
      now.set(b, { st: b.st, psi: b.psi, phi: b.phi, V: b.V, off: !!(b.F && b.F.off) });
    }
    for (const [b] of last) if (!now.has(b)) seen(b, 'popOut');
    last.clear(); for (const [b, v] of now) last.set(b, v);
    maxPop = Math.max(maxPop, B.BIRDS.length); maxFlocks = Math.max(maxFlocks, B.FLOCKS.filter((F) => !F.crossA).length); maxCross = Math.max(maxCross, B.FLOCKS.filter((F) => F.cross).length); clicks = sim.clicks;   // (the sky's own flocks; the crossings (PR C) apart, their own capped population: at most 24 on their way, the hub's ruling of 2026-12-02)
    tag.forEach((b, i) => { if (B.BIRDS.includes(b)) tracks[i].push(sim.rec(b)); });
    if (sc.each) sc.each(sim, tag);
  });
  /* its span on the largest window, through the air between (px) */
  function px(b) { const B = sim.B, L = B.LVC, dx = b.p[0] - L.x, dy = b.p[1] - L.y, dz = b.p[2] - L.z, d = Math.hypot(dx, dy, dz) || 1e-3; return (b.sz / B.MODEL_K) * B.FDEV_MAX / d * B.airT(dx, dy, dz); }
  /* added: only beyond sight (under half a pixel there); taken out: beyond sight, or wholly hidden in the sea of cloud */
  function seen(b, k) { const v = px(b); if (v >= 0.5 && (k === 'popIn' || !sim.B.hidden(b))) { bad[k]++; bad.popWorst = Math.max(bad.popWorst, v); } }
  return { name, size, seed, sim, tracks, bad, maxPop, maxFlocks, maxCross, t0 };
}

/* a landing's numbers from its track: when it was down; its last stretch in view before it (it must begin 25 m or more
   from the perch, or where the bird began: a bird coming into view near its perch pops in); its feet on the perch */
const inView = (q, sim) => q.z > 0.5 && q.x + q.span / 2 >= 0 && q.x - q.span / 2 <= sim.W && q.y + q.span / 2 >= 0 && q.y - q.span / 2 <= sim.H;   // (any of it on the window)
function landing(tr, sim, kind) {
  const r = { down: Infinity, seenFrom: NaN, slide: 0, slideWorst: 0, near: false, pickRng: NaN, outAfter: 0, seenAtTouch: false };
  const td = tr.findIndex((q) => q.st === 'perch' && (!kind || q.kind === kind));
  if (td >= 0) {
    r.down = tr[td].t;
    let i = td - 1; while (i >= 0 && inView(tr[i], sim)) i--;
    r.seenFrom = i < 0 ? Infinity : (tr[i + 1].rng ?? Infinity);
    const pk = tr.findIndex((q) => q.rng != null);   // (the pick: its first step with a perch)
    if (pk >= 0 && pk < td) {
      r.pickRng = tr[pk].rng; r.near = inView(tr[pk], sim) && tr[pk].rng < 25;
      for (let j = pk + 1; j <= td; j++) if (!inView(tr[j], sim)) r.outAfter += tr[j].t - tr[j - 1].t;
      r.seenAtTouch = inView(tr[td], sim) || inView(tr[td - 1], sim);
    }
  }
  for (let i = Math.max(td, 1); td >= 0 && i < tr.length; i++) {
    const q = tr[i], prev = tr[i - 1];
    if (q.st === 'perch' && !q.walking && !q.leaving && prev.st === 'perch' && !prev.walking && !prev.leaving && q.foot && prev.foot) {
      const s = Math.abs((q.x - q.foot[0]) - (prev.x - prev.foot[0]));   // (across: its body stands over its feet; the rest height may settle once)
      if (s > 0.05) { r.slide++; r.slideWorst = Math.max(r.slideWorst, s); }
    }
  }
  return r;
}

/* the 25 m rule: a landing comes into view 25 m or more from its perch. (the hub, 2026-12-11 07:47Z: BACKLOG row 29) but a gull
   already in view and within 25 m of its perch at the pick cannot be made to come in from 25 m without a long absence,
   so the 25 m rule does not measure its fault: for it, out of view no more than 3 s in all after the pick, and in view at
   the touch. (click 960x600 seed 59: picked in view 16.9 m from link 48 on main 9b7b1140, its last leg out past the left
   edge, 2.3 s out of view and back in view 20.1 m out; every ledge within about 25 m of it, it leaves by that edge
   whatever it picks; declining every ledge within 25 m sent it off for 14.6 s and back from 34.2 m) */
/* (the hub, 2026-12-11 07:53Z) the rule found faults the 25 m rule hid: three CI click scenes picked near and away long
   after, named at their measure so any growth fails (BACKLOG: their absences, two on slack perches): 960x600 seed 12 8.6 s,
   390x844 seed 12 14.6 s (and 390x844 seed 8, 3.3 s on main, in under 3 s since a ledge on the side a gull leaves by is
   not offered it: 260 edgeAway, every ledge). 960x600 seed 12 since in view from the pick to the touch, down 13.9 s: a
   slack perch's gate beside it (262 slackPerch, the hub 10:18Z). 390x844 seed 12 stays named, at its new measure (the
   hub, 10:44Z): the click's own momentum carries the gull, 5 px from the window's right edge flying out, out of that
   edge 3.25-9.65 s, before any gate matters; then its gate beside the perch (SLACK_GATE 9 m: the phone's window is
   +-9 m at the perch's 33 m), down 16.7 s against 29.2, its gate at most 41.2 m out against 83 */
/* (the hub, 2026-12-12 02:59Z, BACKLOG row 53) the click scene's bird sent as the page would send it (birds-scenes.mjs), at
   seeds 1-16 on all eight windows: its near picks out of view over 3 s, named at their measure on main 714b37c8 and run on
   the gate as CLICK_EXTRA: 1920x1080 seed 4 14.1 s (in view mid-window, nearer the eye than its perch and falling back 13
   m/s across the eye's way: behind the eye and round), 2560x1440 seed 12 11.8 (out from 14 s, mid-approach), 820x1180 seed
   12 11.4 (a slack perch, run long), 360x640 seed 8 and 414x896 seed 12 6.2 (in view, flying out of the window's edge at
   8-9 m/s), 960x600 seed 59 5.8 (sent at 3.3 s as the page would, not 3: 2.3 s at 3); 1920x1080 seed 16 an extra under 3
   by this measure. (the hub, 2026-12-12 04:50Z: row 53 (b)) kept named, each for its reason. Six are the gull's own way out at
   the pick (1920x1080 seed 4, 360x640 seed 8, 414x896, 390x844 and 820x1180 seed 12, 960x600 seed 59): picked in view within
   about a second of an edge, crossing toward it at 8-10 m/s (1920's falling back 13 m/s and out by the top), it leaves
   whatever perch it is given; no way in keeps it in view (a 10-16 m/s change of way within a second), and the page's own
   landings show none (natural, eight windows x 8 seeds x 180 s: 162 landings, 0 near picks out over 3 s). A look-ahead that
   held such a pick until the gull was out only relabelled them: 67 of 115 clicked landings changed, 137 s later in all, most
   out of view longer (2560x1440 seed 4, in view throughout, out 25.2 s). 2560x1440 seed 12 is the last leg's: let in by
   inCone's shortcut 37.6 m out with 10.7 m/s of drift across its line, it passes its perch's depth 33 m to the side and is
   carried off (its BACKLOG row: a cross-drift bound on the shortcut, traced so 390x844 seed 8 and 2560x1440 seed 4 keep it) */
/* (the hub, 2026-12-26 21:33Z: ledges on every word, picked by block, word and letter) two clicked birds given perches main
   never gave, named at their measure: 414x896 seed 12 a link 37 px above the window's foot (its own draw the credit; these
   cases send to the name and the links), in view 24.7 m from it; 360x640 seed 8 the k's arm (ledge 10, sloping 28 deg: new
   with the upright bird's reach, 260 SLOPE), carried off its last leg once and planned again. The planner is main's for a
   single bird (262: the groups' pacing, slots and gaps are theirs alone) */
const SEEN_NAMED = { 'click 414x896 12': 24.7 }, ONCE_NAMED = { 'click 360x640 8': 1 };
const NEAR_OUT = 3, NEAR_NAMED = { 'click 390x844 12': 6.4, 'click 1920x1080 4': 14.1, 'click 2560x1440 12': 11.8, 'click 820x1180 12': 11.4, 'click 360x640 8': 6.2, 'click 414x896 12': 6.2, 'click 960x600 59': 5.8 };
function seenRule(L, who, key) {
  if (!(L.down < Infinity)) return null;
  const cap = NEAR_NAMED[key] !== undefined ? NEAR_NAMED[key] + 0.3 : NEAR_OUT;
  if (L.near) return L.outAfter > cap || !L.seenAtTouch ? `${who}, picked in view ${L.pickRng.toFixed(1)} m from its perch, out of view ${L.outAfter.toFixed(1)} s after the pick (at most ${NEAR_NAMED[key] !== undefined ? 'its measure, ' + NEAR_NAMED[key] : NEAR_OUT})${L.seenAtTouch ? '' : ', unseen at the touch'}` : null;
  return L.seenFrom < (SEEN_NAMED[key] !== undefined ? SEEN_NAMED[key] - 0.3 : 25) ? `${who} came into view only ${L.seenFrom.toFixed(1)} m from its perch` : null;
}
function cases(name, check, n = N, sizes = SIZES) {
  const out = [];
  for (const size of sizes) for (let seed = 1; seed <= n; seed++) { const p = play(name, size, seed); out.push({ p, ...check(p) }); }
  return out;
}
function report(title, rows, bar) {
  const pass = rows.filter((r) => r.ok).length, rate = pass / rows.length;
  const worst = rows.filter((r) => !r.ok).slice(0, 5).map((r) => `${r.p.size} seed ${r.p.seed}: ${r.why}`);
  console.log(`# ${title}: ${pass}/${rows.length} (${(100 * rate).toFixed(0)} %)` + (worst.length ? '\n#   ' + worst.join('\n#   ') : ''));
  if (SVG) { fs.mkdirSync(SVG, { recursive: true }); const tr = rows.flatMap((r) => r.p.tracks); fs.writeFileSync(path.join(SVG, title.replace(/\W+/g, '-') + '.svg'), svgPaths(tr.slice(0, 40), title)); }
  return rate;
}
function invariants(p) {
  const b = p.bad, w = [];
  if (b.turn) w.push(`${b.turn} steps turned faster than its bank (worst by ${b.turnWorst.toFixed(2)} rad/s)`);
  if (b.popIn || b.popOut) w.push(`${b.popIn} added, ${b.popOut} taken out where seen (worst ${b.popWorst.toFixed(1)} px)`);
  if (b.low) w.push(`${b.low} bird-steps under its floor (the land and 12 m, or its perch less ${PERCH_M} m; the lowest ${b.lowWorst.toFixed(1)} m over the land)`);
  if (b.rise) w.push(`${b.rise} times a bird came out from under the land or the cloud in sight`);
  return w;
}
const fmt = (x) => (x === Infinity ? 'never' : x.toFixed(1) + ' s');

/* a scene's landings: each watched bird down by `by` s from its setup (the research's number: its share reported),
   in view, feet fixed; and the invariants. CI's guard, steady on a few scenes: every invariant, the median down by
   1.25 `by`, and 5 in 6 down by twice it */
function landCase(name, by, kind, n, o = {}) {
  LAND_ON = ['name', 'link']; try { return landCaseOn(name, by, kind, n, o); } finally { LAND_ON = null; }
}
function landCaseOn(name, by, kind, n, o) {
  const downs = [], slack = [];
  const check = (p) => {
    const w = invariants(p), hard = [];
    let more = 0;   // (a slack perch's run to its end: its invariants)
    p.tracks.forEach((tr, i) => {
      if (o.slack && perchAir(tr, p.sim) < SLACK_AIR) {   // (a slack perch: down or given up, no bar of time (below))
        const q = play(o.slack, p.size, p.seed), t = q.tracks[i], L = landing(t, q.sim, kind), down = L.down - q.t0;
        const ki = t.findIndex((r) => r.kind), gi = ki < 0 ? -1 : t.findIndex((r, j) => j > ki && !r.kind), gave = gi >= 0 && !(down < Infinity) ? t[gi].t - q.t0 : Infinity;
        slack.push(`${p.size} seed ${p.seed} (the perch ${perchAir(tr, p.sim).toFixed(2)} m/s through the air): ${down < Infinity ? 'down ' + fmt(down) : gave < Infinity ? 'gave up ' + fmt(gave) : 'still on its way at ' + (q.sim.t - q.t0 | 0) + ' s'}`);
        const iq = invariants(q); w.push(...iq); more += iq.length;
        if (!(down < Infinity) && !(gave < Infinity)) hard.push(`bird ${i}, its perch slack, still on its way at ${q.sim.t - q.t0 | 0} s`);
        { const m = seenRule(L, `bird ${i}`, `${name} ${p.size} ${p.seed}`); if (m) hard.push(m); }
        if (L.slide) hard.push(`bird ${i} feet slid ${L.slide} steps (worst ${L.slideWorst.toFixed(2)} px)`);
        return;
      }
      const L = landing(tr, p.sim, kind), down = L.down - p.t0; downs.push(down);
      if (!(down <= by)) w.push(`bird ${i} down ${fmt(down)} (by ${by} s)`);
      { const m = seenRule(L, `bird ${i}`, `${name} ${p.size} ${p.seed}`); if (m) hard.push(m); }
      if (L.slide) hard.push(`bird ${i} feet slid ${L.slide} steps (worst ${L.slideWorst.toFixed(2)} px)`);
      const go = o.once ? Math.max(0, ...tr.map((r) => r.go || 0)) : 0;
      if (go > (ONCE_NAMED[`${name} ${p.size} ${p.seed}`] || 0)) hard.push(`bird ${i} carried off its last leg and planned again ${go} times`);
    });
    return { ok: !w.length && !hard.length, hard: invariants(p).length + more + hard.length, why: w.concat(hard).join('; ') };
  };
  const rows = cases(name, check, n, o.sizes);
  for (const size of [...new Set([...(o.sizes || SIZES), ...Object.keys(o.extra || {})])]) for (const seed of (o.extra && o.extra[size]) || []) if (seed > (n ?? N) || !(o.sizes || SIZES).includes(size)) { const p = play(name, size, seed); rows.push({ p, ...check(p) }); }   // (an extra on a window CI does not otherwise run: its seed whatever it is)
  downs.sort((a, b) => a - b);
  const med = downs[downs.length >> 1], late = downs.filter((d) => !(d <= 2 * by)).length / downs.length;
  return { rows, med, late, hard: rows.filter((r) => r.hard).length, by, slack };
}
function landTest(title, name, by, kind, lateBar = 1 / 6, n, o) {
  const R = landCase(name, by, kind, n, o);
  report(title, R.rows, 1);
  console.log(`#   median ${fmt(R.med)}, not down by ${2 * by} s: ${(100 * R.late).toFixed(0)} %, scenes breaking a rule: ${R.hard}` + (o && o.slack ? `; a slack perch, down or given up: ${R.slack.length} (${R.slack.join('; ') || '-'})` : ''));
  const mk = (o && o.med) || 1.25;
  assert.ok(R.med <= mk * by, `median ${fmt(R.med)} over ${mk * by} s`);
  assert.ok(R.late <= lateBar + 1e-9, `${(100 * R.late).toFixed(0)} % not down by ${2 * by} s`);
  assert.equal(R.hard, 0, 'a scene broke a rule (in view, feet, turns, unseen births; planned again off its last leg; a slack perch: still on its way at its end)');
}
/* (the hub, 2026-12-09) a slack perch: one whose own way through the air (the perch's motion over the ground less the
   wind, its median before the touch) is within SLACK_AIR m/s of the gull's slowest (0.45 of its pace, 4.95). Clicked at
   960x600 and 390x844 seed 12 the perch runs 4.96-5.00 m/s through the air (every other seed 1-16: 9.6 m/s or more):
   to rest on it the gull must fly at its floor, matched to it, and a bird carried past it can close again only by
   its slack, so its way in is planned again and again (down at 46 s). Like the narrow view in a tail wind (above): down
   or given up, every invariant held (run to 120 s), with no bar of time and out of the median and the late share */
/* and every other clicked bird flies its last leg once: never carried off it and planned again (390x844 seed 8: handed
   over drifting 9.5 m/s across its line to a perch running from it, carried 42 m off and planned again, down at 23.8 s) */
const SLACK_AIR = 0.45 * 11 + 1, CLICK_EXTRA = { '960x600': [12, 59], '390x844': [8, 12], '360x640': [8], '820x1180': [12], '414x896': [12], '1920x1080': [4, 16], '2560x1440': [12] };   // (the gull's pace 11 m/s) (the hub, 2026-12-12 02:59Z: the near picks out of view over 3 s at seeds 1-16, eight sizes, on the gate as extras, NEAR_NAMED)
function perchAir(tr, sim) {
  const W = sim.B.WINDV, A = [];
  for (let i = 1; i < tr.length; i++) {
    const a = tr[i - 1], b = tr[i]; if (!a.pf || !b.pf || b.st === 'perch' || a.st === 'perch') continue;
    const dt = b.t - a.t; if (!(dt > 0)) continue;
    A.push(Math.hypot((b.p[0] - b.pf[0] - a.p[0] + a.pf[0]) / dt - W[0], (b.p[2] - b.pf[2] - a.p[2] + a.pf[2]) / dt - W[2]));
  }
  A.sort((x, y) => x - y); return A.length ? A[A.length >> 1] : Infinity;
}

test('a gull sent to a letter is down by 15 s', () => landTest('perch: down by 15 s', 'perch', 15));
// (a 6.5 m/s tail wind on a 12 m/s camera leaves a bird keeping pace near its slowest airspeed: some cannot)
/* (the hub, 2026-12-10 03:04Z) its median under 1.35 times 15 s, not 1.25: with the name's ledges 0, 11 and 12 gone (each
   stood a perched gull in a letter's strokes) the scenes that went to 11 or 12, down at 9.3-9.5 s, go to a link (15.9 s;
   390x844 seed 1 not down): at 16 seeds the median from 17.2 s to 19.2, 10 of 32 down by 15 s either way. A slower
   landing on a link, not a quick one in the ink */
test('a gull lands in the page\'s wind along the camera\'s way (5586a97 landed none)', () => landTest('gale: down by 15 s, 6.5 m/s head or tail', 'gale', 15, undefined, 1 / 3, undefined, { med: 1.35 }));

/* (the hub, 2026-12-26 21:33Z: ledges on every word) the link tests below were the small text's: the links and the credit's
   glyphs were one kind, 'link'; now the line, the credit and the links each its own (260 blk). The first takes every ledge
   of the small text by the edge (SMALL); the two after it keep the links: their premise is a gull outside its last leg
   of the perch, and the line's birds stand 3-4 times deeper than the links' (14 m out at 960x600 against 40-53), so a
   gull by the edge is within that leg of theirs and edgeAway rightly declines them (390x844 seed 8: 18 of the line's 77).
   They take the links and the credit, the old 'link' kind's own glyphs (the credit's birds now the line's size: run to
   90 s, down whenever, the rule being down and in view, from a gull flying the eye's way at its perch's depth) */
const SMALL = (q) => q.kind === 'link' || q.kind === 'credit' || q.kind === 'line';
/* (2026-12-10) sent to a link by a window's edge from ahead of the eye, the camera coming at it: a gull told to close
   quicker than the perch comes at it turned about at its slowest and drifted across its line, out past the edge and in
   again 5.2 m from its perch (perch 390x844 seed 8, the Email link, on main and with ledges 11 and 12 gone). Each link
   in the window's left fifth, from that scene's start: down, in view 25 m or more from it */
test('a gull sent to a link by the phone\'s left edge from ahead of the eye is down, in view from 25 m or more (perch 390x844 seed 8)', () => {
  const size = '390x844', bad = []; let n = 0;
  const L0 = (() => { const sc = SCENES.perch(8, size), sim = makeSim(sc.opt); sim.run(0.5); return sim.B.ledges(); })();
  for (let li = 0; li < L0.length; li++) {
    const q = L0[li]; if (!SMALL(q) || q.pts[q.pts.length - 1][0] > 0.2 * 390) continue;
    const sc = SCENES.perch(8, size), sim = makeSim(sc.opt);
    sim.land = (b, delay) => {   // (the scene's own gull, sent to this ledge: pick streams tried until one gives it)
      let P = null;
      for (let k = 1; k < 3000 && !(P && P.li === li); k++) { let a = (k * 2654435761) >>> 0; P = sim.B.pickLedge(b, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)); }
      if (!P || P.li !== li) return false; sim.B.startApproach(b, P, delay || 0); return true;
    };
    const tag = sc.setup(sim), b = tag[0], tr = []; if (!b.P || b.P.li !== li) continue;
    sim.run(sc.secs, () => { tr.push(sim.rec(b)); if (b.st === 'perch') return false; });
    n++; const L = landing(tr, sim);
    if (!(L.down < Infinity) || L.seenFrom < 25) bad.push(`ledge ${li}: ${L.down < Infinity ? 'in view from ' + L.seenFrom.toFixed(1) + ' m' : 'never down'}`);
  }
  console.log(`# links by the left edge: ${n}; down and in view from 25 m: ${n - bad.length}` + (bad.length ? ' (' + bad.join('; ') + ')' : ''));
  assert.ok(n >= 6, `too few links by the edge (${n})`);
  assert.equal(bad.length, 0, bad.join('; '));
});
/* (BACKLOG row 31, the hub, 2026-12-11 06:16Z) a link on the half of the window a gull is leaving by is not offered to it
   (260 edgeAway): perch 960x600 seed 15, the eye turning 2.9 deg/s, its gull drifting left off the window: on main 32 of the
   45 links, sent to, ran their gated last leg out past the left edge and came back into view in the landing, 5-25 m from
   the perch (link 18, 40 px from the edge: 7.0 m). A gate on the window's open side kept it in view only after a long
   absence (down 14 s later, out of view 12 s more); a keep-in-view looking further ahead, the eye's turn counted, changed
   none. Every link still offered: down, in view from 25 m or more; and links on the half it is leaving by are not */
test('a link on the half of the window a gull is leaving by is not offered; every link offered is down, in view from 25 m or more (perch 960x600 seed 15)', () => {
  const size = '960x600', bad = []; let n = 0, declined = 0;
  const L0 = (() => { const sc = SCENES.perch(15, size), sim = makeSim(sc.opt); sim.run(0.5); return sim.B.ledges(); })();
  for (let li = 0; li < L0.length; li++) {
    if (L0[li].kind !== 'link' && L0[li].kind !== 'credit') continue;
    const sc = SCENES.perch(15, size), sim = makeSim(sc.opt);
    sim.land = (b, delay) => {
      let P = null;
      for (let k = 1; k < 3000 && !(P && P.li === li); k++) { let a = (k * 2654435761) >>> 0; P = sim.B.pickLedge(b, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)); }
      if (!P || P.li !== li) return false; sim.B.startApproach(b, P, delay || 0); return true;
    };
    const tag = sc.setup(sim), b = tag[0], tr = []; if (!b || !b.P || b.P.li !== li) { declined++; if (L0[li].x > size.split('x')[0] / 2) bad.push(`ledge ${li} (x ${L0[li].x.toFixed(0)}): declined on the half it is not leaving by`); continue; }
    sim.run(L0[li].kind === 'credit' ? 90 : sc.secs, () => { tr.push(sim.rec(b)); if (b.st === 'perch') return false; });   // (the credit's perch 40 m out: down, not by a time)
    n++; const L = landing(tr, sim);
    if (!(L.down < Infinity) || L.seenFrom < 25) bad.push(`ledge ${li} (x ${L0[li].x.toFixed(0)}): ${L.down < Infinity ? 'in view from ' + L.seenFrom.toFixed(1) + ' m' : 'never down'}`);
  }
  console.log(`# perch 960x600 seed 15's links: ${n} offered, every one down and in view from 25 m: ${n - bad.length}; ${declined} declined (the half it is leaving by)` + (bad.length ? ' (' + bad.join('; ') + ')' : ''));
  assert.ok(n >= 5, `too few links offered (${n})`);
  assert.equal(bad.length, 0, bad.join('; '));
});
/* (row 31, the hub 2026-12-11 06:27Z: a decline mustn't starve the edge links when no gull is leaving by them) a gull already
   beyond the window's edge, and far from the links (58 m: outside its last leg), comes back in to any perch: every link is
   offered to it. Declined for its way out alone, perch 390x844 seed 8's gull (beyond the right edge) lost 10 of its 45
   links, and the natural scenes' links within a fifth of the edges half their landings (11 of 103 against main's 22 of
   102), none of them in view from under 25 m on main */
/* (the life on the words, 2026-12-27) seed 8's gull is 74 m off at its send now, and every link on its side lies deeper
   than it (the decline is for a bird beyond its perch alone): it was offered every link with the distance gone too. Seed 3's
   gull, beyond the left edge and 68 m off, is offered all 30; with the distance gone, 20 */
test('a gull already beyond the edge of the window is offered every link (perch 390x844 seeds 3 and 8)', () => {
  const size = '390x844', off = [];
  let n = 0;
  for (const seed of [3, 8]) {
    const L0 = (() => { const sc = SCENES.perch(seed, size), sim = makeSim(sc.opt); sim.run(0.5); return sim.B.ledges(); })();
    for (let li = 0; li < L0.length; li++) {
      if (L0[li].kind !== 'link' && L0[li].kind !== 'credit') continue;
      n++; const sc = SCENES.perch(seed, size), sim = makeSim(sc.opt);
      sim.land = (b, delay) => {
        let P = null;
        for (let k = 1; k < 3000 && !(P && P.li === li); k++) { let a = (k * 2654435761) >>> 0; P = sim.B.pickLedge(b, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)); }
        if (!P || P.li !== li) return false; sim.B.startApproach(b, P, delay || 0); return true;
      };
      const b = sc.setup(sim)[0]; if (!b || !b.P || b.P.li !== li) off.push(`seed ${seed} ledge ${li} (x ${L0[li].x.toFixed(0)})`);
    }
  }
  console.log(`# perch 390x844 seeds 3 and 8's links: ${n - off.length} of ${n} offered` + (off.length ? ' (not: ' + off.join('; ') + ')' : ''));
  assert.ok(n >= 30, `too few links (${n})`);
  assert.equal(off.length, 0, 'declined: ' + off.join('; '));
});
/* (2026-12-10) a gull off its perch joining a flock that stepped off view this step (a coarse step, its held headings
   unseen): the join marks the flock in view for the next step, and the turn is not measured over the coarse one (it was
   counted a turn unbanked, gale 390x844 seed 16). Kept off for its step instead, the gull that joined it was drawn in
   view while stepped as unseen (drop 960x600 seed 7, frame 1,049, 69 px) */
test('a gull taking off into a flock stepped off view this step: no turn counted past its bank (gale 390x844 seed 16)', () => {
  const p = play('gale', '390x844', 16);
  assert.equal(p.bad.turn, 0, `${p.bad.turn} steps turned faster than the bank (worst by ${p.bad.turnWorst.toFixed(2)} rad/s)`);
});
test('a flock\'s droppers are down by 20 s', () => landTest('drop: droppers down by 20 s', 'drop', 20));
// (12 seeds at least: on 4 the median sits on a coin's edge; the shared gusts add ~0.8 s, physical, the bar unchanged)
test('a gull rides the moving pointer by 10 s', () => landTest('cursor: on the moving tip by 10 s', 'cursor', 10, 'pointer', undefined, Math.max(N, 12), { sizes: ['960x600', '390x844'] }));
/* (the hub, 2026-12-11 12:14Z) on the tablet and the narrow phone, slower: at their measure on main d7f353eb, so any growth
   fails (BACKLOG: the pointer on a tablet and a narrow phone) */
const CURSOR_NEW = { sizes: ['820x1180', '360x640'], med: 1.33 };   // (median 13.2 s against 12.5; 13 % not down by 20 s; no scene breaking a rule)
test('a gull rides the moving pointer: on the tablet and the narrow phone at their measure', () => landTest('cursor (820x1180, 360x640): on the moving tip by 10 s', 'cursor', 10, 'pointer', undefined, Math.max(N, 12), CURSOR_NEW));
/* (the hub, 2026-12-03) each wind its own bar. Into a 6.5 m/s head wind a gull keeps pace with the 12 m/s eye at 18.5 m/s
   of its 22 and closes slowly: down by 16 s. With it behind, on a view at least 36 m wide at the perch: by 10 s. On a
   narrower view (a phone held tall: 24-27 m at the perch) no bar of time, by geometry: the perch's own airspeed (5.5 m/s)
   is barely over the gull's slowest (0.45 of its pace, 4.95), so it can slow to rest on the perch only coming from 65 deg
   or more off the perch's way, from beside or behind; and no point in view 25 m or more from the perch lies there. So
   'never against the perch's way', the airspeed floor and 'into view 25 m out' cannot all hold. There it wheels round into
   the wind (a bird lands into the wind) and closes, or falls behind the eye and tries again. The bar: its way to the tip
   ends, down on it or the tip given up (run to 120 s: its passes are bounded), every invariant held, with no bar of
   time; how long it heads against the perch's way in view is reported, not barred (every tail-wind landing, on any
   window, wheels round into the wind in view: 0.7-6.5 s on main). (Not 'out of view at the end': a bird trying again
   comes in and out of view, so that turns on the moment the scene stops: seed 6 out at 30 s, in at 75.) Seeds 4, 6, 10
   and 12 at 390x844 are such scenes. */
const NARROW = 36, TAILW = 3, GALE_EXTRA = { '390x844': [4, 6, 10, 12] };
function galeCursorCases() {
  const out = [];
  for (const size of SIZES) {
    const seeds = [...new Set([...Array.from({ length: N }, (_, i) => i + 1), ...(GALE_EXTRA[size] || [])])];
    for (const seed of seeds) {
      const [zw, zh] = size.split('x').map(Number), p = play(zw < zh && zw < 600 && seed % 2 === 0 ? 'galeCursorLong' : 'galeCursor', size, seed), tr = p.tracks[0], B = p.sim.B, w = invariants(p), hard = [];
      /* the perch's way (its motion over the ground) and its depth, from the records */
      let wx = 0, wz = 0; const Ds = [];
      for (let i = 1; i < tr.length; i++) if (tr[i].pf && tr[i - 1].pf) { wx += (tr[i].p[0] - tr[i].pf[0]) - (tr[i - 1].p[0] - tr[i - 1].pf[0]); wz += (tr[i].p[2] - tr[i].pf[2]) - (tr[i - 1].p[2] - tr[i - 1].pf[2]); if (tr[i].D) Ds.push(tr[i].D); }
      const wl = Math.hypot(wx, wz) || 1, fx = wx / wl, fz = wz / wl, tail = B.WINDV[0] * fx + B.WINDV[2] * fz;
      Ds.sort((a, b) => a - b); const D = Ds.length ? Ds[Ds.length >> 1] : 0, width = 2 * B.VW.tanX * D;
      const wind = tail > TAILW && width < NARROW ? 'narrow' : tail > 0 ? 'tail' : 'head';
      const L = landing(tr, p.sim, 'pointer'), down = L.down - p.t0, td = tr.findIndex((o) => o.st === 'perch');
      const back = DT * tr.filter((q, i) => (td < 0 || i < td) && q.st in FLY && inView(q, p.sim) && Math.sin(q.psi) * fx + Math.cos(q.psi) * fz < 0).length;   // (s heading more than 90 deg off the perch's way, in view)
      let gave = Infinity;
      if (wind === 'narrow') {
        const pi = tr.findIndex((q) => q.kind === 'pointer'), gi = pi < 0 ? -1 : tr.findIndex((q, i) => i > pi && q.kind !== 'pointer');   // (on its way to the tip, then not: given up)
        if (gi >= 0 && !(down < Infinity)) gave = tr[gi].t - p.t0;
        if (!(down < Infinity) && !(gave < Infinity)) hard.push(`bird 0 still on its way to the tip at ${p.sim.t - p.t0 | 0} s`);
        { const m = seenRule(L, 'bird 0'); if (m) hard.push(m); }
      } else {
        if (!(down <= (wind === 'head' ? 16 : 10))) w.push(`bird 0 down ${fmt(down)} (by ${wind === 'head' ? 16 : 10} s)`);
        { const m = seenRule(L, 'bird 0'); if (m) hard.push(m); }
      }
      if (L.slide) hard.push(`bird 0 feet slid ${L.slide} steps (worst ${L.slideWorst.toFixed(2)} px)`);
      out.push({ p, wind, down, gave, width, back, ok: !w.length && !hard.length, hard: invariants(p).length + hard.length, why: w.concat(hard).join('; ') });
    }
  }
  return out;
}
test('a gull comes to the moving pointer in the page\'s wind along the camera\'s way: head wind by 16 s, tail by 10, a narrow view in a tail wind down or given up', () => {
  const rows = galeCursorCases(), med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  report('gale cursor: on the tip, 6.5 m/s head (by 16 s) or tail (by 10 s; a view under 36 m at the perch: down, or the tip given up, no time)', rows, 1);
  for (const [k, by] of [['head', 16], ['tail', 10]]) {
    const R = rows.filter((r) => r.wind === k), late = R.filter((r) => !(r.down <= 2 * by)).length / Math.max(1, R.length);
    if (!R.length) continue;
    console.log(`#   ${k}: ${R.length} scenes, median ${fmt(med(R.map((r) => r.down)))}, not down by ${2 * by} s: ${(100 * late).toFixed(0)} %, heading against the perch's way in view: median ${med(R.map((r) => r.back)).toFixed(1)} s`);
    assert.ok(med(R.map((r) => r.down)) <= by, `${k} wind: median ${fmt(med(R.map((r) => r.down)))} over ${by} s`);
    assert.ok(late <= 1 / 3 + 1e-9, `${k} wind: ${(100 * late).toFixed(0)} % not down by ${2 * by} s`);
  }
  const nr = rows.filter((r) => r.wind === 'narrow');
  console.log(`#   narrow view, tail wind: ${nr.length} scenes (view ${nr.length ? Math.min(...nr.map((r) => r.width)).toFixed(0) + '-' + Math.max(...nr.map((r) => r.width)).toFixed(0) : '-'} m at the perch), down ${nr.filter((r) => r.down < Infinity).length} (${nr.filter((r) => r.down < Infinity).map((r) => `seed ${r.p.seed} ${fmt(r.down)}`).join(', ')}), gave up the tip ${nr.filter((r) => r.gave < Infinity).length} (${nr.filter((r) => r.gave < Infinity).map((r) => `seed ${r.p.seed} ${fmt(r.gave)}`).join(', ')}); heading against the perch's way in view ${nr.map((r) => r.back.toFixed(1)).join(', ')} s`);
  assert.equal(rows.filter((r) => r.hard).length, 0, 'a scene broke a rule (in view, feet, turns, unseen births; a narrow view: still on its way to the tip at its end)');
});
test('a flock sent down into the sea of cloud is hidden in it, then taken out', () => {
  const gone = [];
  const rows = cases('sink', (p) => {
    const w = invariants(p), out = p.tracks.every((tr) => !p.sim.B.BIRDS.some((b) => tr.length && b.id === tr[0].id));
    const t = Math.max(...p.tracks.map((tr) => (tr.length ? tr[tr.length - 1].t : 0))) - p.t0; if (out) gone.push(t);
    if (!out) w.push('still in the world at the end');
    return { ok: !w.length, why: w.join('; ') };
  });
  gone.sort((a, b) => a - b);
  report('sink: into the cloud and out of the world', rows, 1);
  console.log(`#   taken out after a median ${fmt(gone[gone.length >> 1] ?? Infinity)}`);
  assert.ok(rows.every((r) => r.ok), 'a scene broke a rule or kept its flock');
});
test('a bird sent into the cloud keeps over it: never under the land, never out again in sight', () => {
  for (const seed of [7, 12]) { const p = play('sinkLong', '960x600', seed), w = invariants(p); assert.equal(w.join('; '), '', `sink seed ${seed}`); }
});
/* (the life on the words, 2026-12-27) and a clicked gull nearer the eye than its perch is offered every link, the side it
   is sweeping out by too: declined there it goes round, out of view whatever it picks (click 960x600 seed 4 on the base,
   down 46 s after the click against 26). With ledges on every word a declined link is only another ledge near by, so the
   time no longer shows it: the links offered at its send are counted, as the edge test counts them. Click 960x600 seed 15
   (its gull beyond the left edge, 23 m deep) and 360x640 seed 9 (beyond the left, 27 m): every link offered, all 60; with
   the depth's check gone, 53 */
function clickOffered() {
  let n = 0; const off = [];
  for (const [size, seed] of [['960x600', 15], ['360x640', 9]]) {
    const sc = SCENES.click(seed, size), sim = makeSim(sc.opt);
    sim.land = (b) => {
      const B = sim.B, L = B.ledges();
      for (let li = 0; li < L.length; li++) {
        if (L[li].kind !== 'link' && L[li].kind !== 'credit') continue; n++;
        let P = null; for (let k = 1; k < 3000 && !(P && P.li === li); k++) { let a = (k * 2654435761) >>> 0; P = B.pickLedge(b, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)); }
        if (!P || P.li !== li) off.push(`${size} seed ${seed} ledge ${li} (x ${L[li].x.toFixed(0)})`);
      }
      throw new Error('sent');
    };
    try { sc.setup(sim); } catch (e) { if (e.message !== 'sent') throw e; }
  }
  console.log(`# clicked gulls nearer than their perch, off the edge: ${n - off.length} of ${n} links offered` + (off.length ? ' (not: ' + off.join('; ') + ')' : ''));
  assert.ok(n >= 60, `too few links (${n})`);
  assert.equal(off.length, 0, 'declined: ' + off.join('; '));
}
test('a clicked bird lands on a letter (a slack perch: down or given up)', () => { landTest('click: down by 23 s from its send (as the page would send it, from 3 s)', 'click', 23, undefined, undefined, undefined, { slack: 'clickLong', once: true, extra: CLICK_EXTRA }); clickOffered(); });
/* (the hub, 2026-12-09) never sent round for want of progress while it nears its perch: a clicked bird flying off behind the
   eye turned and chased a perch running from it through the wind, 3-4 m/s nearer it, but never nearer than where it began,
   and the gate's time-out (a new nearest distance, or none in 4 s) sent it round at 14 s (click 960x600 15, 390x844 4/15) */
const CHASE = { '960x600': [15], '390x844': [4, 15] };
test('a bird nearing its perch is not sent round for want of progress (the chase)', () => {
  const bad = [];
  for (const size of SIZES) for (const seed of [...new Set([...Array.from({ length: N }, (_, i) => i + 1), ...(CHASE[size] || [])])]) {
    const p = play('click', size, seed);
    for (const tr of p.tracks) for (let i = 1; i < tr.length; i++) {
      if (tr[i].st !== 'round' || tr[i - 1].st !== 'appr') continue;
      const ago = tr.find((q) => q.t >= tr[i].t - 4 && q.rng !== undefined), gain = ago && tr[i - 1].rng !== undefined ? ago.rng - tr[i - 1].rng : NaN;
      if (gain > 2) bad.push(`${size} seed ${seed}: round at ${(tr[i].t - p.t0).toFixed(1)} s, ${gain.toFixed(1)} m nearer its perch than 4 s before`);
    }
  }
  console.log(`# chase: sent round while nearing its perch: ${bad.length}` + (bad.length ? '\n#   ' + bad.join('\n#   ') : ''));
  assert.equal(bad.length, 0, bad.join('; '));
});
/* (#604's prove, 2026-12-10) a last leg is planned again at most three times, then the bird goes round: never chasing its
   perch pass after pass. Main's scenes stopped meeting it once #614's drift bound let re-planned approaches settle (the
   gale cursor's narrow view, seed 4, came down at 28.8 s with the limit lifted), so here it is met on purpose: a gull on its
   last leg (the perch scene's) carried back along its own line of sight, every half second, just past where the leg is
   planned again (1.25 of its start and 15 m); on main it goes round on the fourth, in every scene */
test('a gull carried off its last leg again and again goes round on its fourth way in, never chasing its perch on and on', () => {
  const bad = []; let n = 0;
  for (const size of SIZES) for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES.perch(seed, size), sim = makeSim(sc.opt), [b] = sc.setup(sim); let pushes = 0, most = 0, out = -1;
    for (let k = 0; k < 60 * 60 && out < 0; k++) {
      sim.step(); const P = b.P;
      if (b.st !== 'appr') { if (pushes) out = pushes; else if (!P) break; continue; }
      most = Math.max(most, P.go);
      if (P.gated && P.d0 > 0 && k % 30 === 0) {
        const C = sim.C, e = Math.hypot(b.p[0] - C.pos[0], b.p[1] - C.pos[1], b.p[2] - C.pos[2]) || 1, m = 1.25 * P.d0 + 15;
        for (let i = 0; i < 3; i++) { const v = b.p[i] + (b.p[i] - C.pos[i]) / e * m; b.pp[i] += v - b.p[i]; b.p[i] = v; }
        pushes++;
      }
    }
    if (pushes) n++;
    if (!(out >= 1 && out <= 4) || most > 3) bad.push(`${size} seed ${seed}: ${out < 0 ? 'still on its way in at ' + sim.t.toFixed(0) + ' s' : 'out after ' + out} (${pushes} carried off, ${most} plans again)`);
  }
  console.log(`# carried off its last leg: ${n} scenes, each round by its fourth way in: ${n - bad.length}` + (bad.length ? '\n#   ' + bad.join('\n#   ') : ''));
  assert.ok(n >= 6, `only ${n} scenes reached a last leg`);
  assert.equal(bad.length, 0, bad.join('; '));
});
test('B17: a bird banks away from a dragged camera\'s way', () => {
  const rows = cases('drag', (p) => {   // (seeds 1-5 at least: seed 5's drag swung the eye's way 39 deg onto the side its gull had dodged to, and it passed 10 m over the eye, 46 % of a phone's window; the eye's way now an arc while it turns, the hub's live-sim run, 2026-12-03)
    const w = invariants(p); let near = Infinity, big = 0;
    const b = p.tracks[0].length && p.sim.B.BIRDS.find((o) => o.id === p.tracks[0][0].id), m = b ? b.sz / p.sim.B.MODEL_K : 3;   // (its span, m)
    for (const q of p.tracks[0]) { near = Math.min(near, q.eye); if (q.z > 0.5 && q.x + q.span / 2 > 0 && q.x - q.span / 2 < p.sim.W && q.y + q.span / 2 > 0 && q.y - q.span / 2 < p.sim.H) big = Math.max(big, q.span / p.sim.W); }
    if (near < 3 * m) w.push(`came within ${near.toFixed(1)} m of the eye (${(near / m).toFixed(1)} spans)`);
    if (big > 0.35) w.push(`filled ${(100 * big).toFixed(0)} % of the window`);
    return { ok: !w.length, why: w.join('; ') };
  }, Math.max(N, 5));
  assert.ok(report('drag: clear of the eye', rows, 1) >= 1);
});
/* (the birds at most 256: the cost bound, by construction since #595; 120 was set before the crossings, and at full length the
   world holds 139-161, the hub's ruling of 2026-12-03 10:12Z) */
const NATURAL_TO = [['390x844', 6, 116], ['390x844', 14, 107]];
/* (the life on the words, 2026-12-27) with ledges on every word no bird comes to a page perch near the land in those two now
   (nor in seeds 1-20 to 135 s), so the eye is flown low (birds-scenes low): drop seeds 2 and 3 and perch seed 6 on the phone,
   held over the floor (2.3 m over the land at the lowest); with floorUp gone 116 and 97 bird-steps under it, to 14.4 m under
   the land; diving when low, 353, 354 and 396 */
const LOW_EYE = [['drop', 2], ['drop', 3], ['perch', 6]];   // (size, seed, s: the live sim's two near a page perch, run just past it: seed 6 at 110.7 s coming to a link 11.8 m over the land, seed 14 off a perch at 102.2 s 8.1 m over it and to another; before the standing perch (2026-12-25) moved their draws, 98 and 73 s)
test('the world left to itself: turns by bank, adds and takes out unseen, stays bounded', () => {
  const check = (p) => { const w = invariants(p); if (p.maxFlocks > 20 || p.maxCross > 24 || p.maxPop > 256) w.push(`${p.maxFlocks} flocks, ${p.maxCross} crossings on their way, ${p.maxPop} birds`); return { ok: !w.length, why: w.join('; ') }; };
  const rows = cases('natural', check).concat(NATURAL_TO.map(([size, seed, secs]) => { const p = play('naturalTo', size, seed, secs); return { p, ...check(p) }; }))
    .concat(LOW_EYE.map(([cs, seed]) => { const p = play('low', '390x844', seed, cs); return { p, ...check(p) }; }));
  const lp = Math.min(...rows.map((r) => r.p.bad.lowPerch));
  console.log(`#   under the land and 12 m only near its perch: ${rows.filter((r) => r.p.bad.lowPerch < Infinity).length} scenes, the lowest ${lp < Infinity ? lp.toFixed(1) : "-"} m over its perch (the floor allows ${-PERCH_M})`);
  assert.ok(report('natural: invariants', rows, 1) >= 1);
});
/* perched life (the research: a 10-30 deg step turn every 5-20 s, a hop-turn of 90 deg or more every 15-90 s, comfort
   acts no more than a tenth of the time), over every scene's perched minutes together; each turn a step, never a sweep.
   Any way round (the owner, 2026-11-30: "Shouldn't they be 360°"): seen from in front or behind (within 60 deg of the
   eye's line, either way) a fair share of its perched samples, 30-90 % (any way round evenly, 64 %; the life scene, 76 %; a profile always,
   as before, none). (The hub, 2026-12-26 21:33Z) awake: a roosting bird sits still, no turn and no look (the scenes' sky is
   the moon's, where most roost), so its roosting time is not counted; and on the small text a turn of 90 deg or more is
   made round on its feet, no hop (264: a hop there would lift it into the line above), counted with the hop-turns */
test('a perched bird turns, hops round and preens at the research\'s rates', () => {
  let T = 0, steps = 0, hops = 0, comfort = 0, small = 0, sweep = 0, edgeOn = 0, seen = 0;
  const rows = cases('life', (p) => {
    let prev = null;
    for (const q of p.tracks[0]) {
      if (q.st === 'perch' && !q.leaving && prev && prev.st === 'perch' && !prev.leaving && !q.ro && !prev.ro) {
        T += q.t - prev.t; if (q.act) comfort += q.t - prev.t;
        if (q.yawTo !== prev.yawTo) { if (q.hopTurn || (q.up && Math.abs(q.yawTo - prev.yaw) >= 90)) { hops++; if (Math.abs(q.yawTo - prev.yaw) < 90) small++; } else steps++; }
        if (q.yaw !== prev.yaw && q.yaw !== q.yawTo) sweep++;
        const ya = Math.abs((((q.yaw % 360) + 540) % 360) - 180); seen++; if (ya < 60 || ya > 120) edgeOn++;
      }
      prev = q;
    }
    return { ok: true, why: '' };
  });
  const st = T / Math.max(steps, 1), hp = T / Math.max(hops, 1), cf = comfort / Math.max(T, 1e-9);
  console.log(`# life: ${(T / 60).toFixed(0)} perched minutes awake over ${rows.length} scenes: a step turn every ${st.toFixed(1)} s (5-20), a hop-turn every ${hp.toFixed(1)} s (15-90; ${small} under 90 deg), comfort ${(100 * cf).toFixed(1)} % (<= 10), ${sweep} sweeps, seen end-on ${(100 * edgeOn / Math.max(seen, 1)).toFixed(0)} % (30-90)`);
  assert.ok(st >= 5 && st <= 20, 'step turns every ' + st.toFixed(1) + ' s');
  assert.ok(hp >= 15 && hp <= 90, 'hop-turns every ' + hp.toFixed(1) + ' s');
  assert.equal(small, 0, 'hop-turns under 90 deg');
  assert.ok(cf <= 0.1, 'comfort ' + (100 * cf).toFixed(1) + ' %');
  assert.equal(sweep, 0, 'a turn swept, not stepped');
  assert.ok(edgeOn >= 0.3 * seen && edgeOn <= 0.9 * seen, `seen from in front or behind ${(100 * edgeOn / Math.max(seen, 1)).toFixed(0)} % of its perched samples (30-90: any way round)`);
});
/* the step and the draw make no objects in steady state (no array, object, closure or store a frame): the world flown
   and drawn on the sim's GL stub for 300 s, then 30 s with V8's sampling heap profiler, the collected objects counted
   too. What a birth, a goal, a landing or a perched bird's act makes is the event's, not a frame's, and is left out;
   V8's boxed numbers (16 B or less each) are reported, not barred. The count is the mean of three runs (seeds 2, 3 and 4):
   the profiler samples, so one run of the same code reads 0.45-0.52 against a 0.5 bar (the hub, 2026-11-21: a single
   run that flaps across its bar is a flaky test). The 300 s are V8's to settle: after 100 s its compiler is still
   re-optimizing (code and feedback it makes, counted against whatever bird code runs then), and that churn read
   0.40-0.57, growing with the code, where the birds' own read 0.10-0.15 once it has settled (2026-11-21). And no bird's
   wing history grows without end */
const EVENT = /^(newBird|newFlock|newGoal|nextGoal|drawRec|make|startApproach|touchDown|leave|toAir|clickBird|recruit|addFar|splitOff|soloFlock|endPlace|pickLedge|perchRec|gateFor|relead|grow|drawBeats|slotsOf|perchWhat|flockWhat|placeWing|makeRoom|jab|goRound|giveUp|leavingStep|notice|noticePointer|touchGeom|gmean|nameLedges|ledges|bootRing|seed|dropBird|dropFlock|homeStep|joinStep|perchedStep)$/;
test('the step and the draw make no objects a frame; wing histories stay short', async () => {
  const { Session } = await import('node:inspector/promises');
  const s = new Session(); s.connect();
  let objs = 0, objB = 0, nums = 0, steps = 0, worstWing = 0;
  const where = new Map();
  for (const seed of [2, 3, 4]) for (const [name, size] of [['life', '960x600'], ['natural', '390x844']]) {
    const sc = SCENES[name](seed, size); sc.opt.draw = {}; const sim = makeSim(sc.opt); sc.setup(sim);
    sim.run(300);
    await s.post('HeapProfiler.startSampling', { samplingInterval: 8, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    sim.run(30); steps += Math.round(30 / DT);
    const { profile } = await s.post('HeapProfiler.stopSampling'), info = new Map();
    (function walk(node, path, ev, mine) {
      const f = node.callFrame, e = ev || EVENT.test(f.functionName), m = mine || /inkbirds|birdwing|labbird|facet|wingmodel|model\.js/.test(f.url || ''), p = path + ' > ' + f.functionName;
      info.set(node.id, { e, m, p }); for (const c of node.children) walk(c, p, e, m);
    })(profile.head, '', false, false);
    for (const q of profile.samples) {
      const n = info.get(q.nodeId); if (!n || !n.m || n.e) continue;
      if (q.size <= 16) { nums++; continue; }
      objs++; objB += q.size; const k = n.p.split(' > ').slice(-3).join(' > '); where.set(k, (where.get(k) || 0) + 1);
    }
    for (const b of sim.B.BIRDS) { const w = b.w.wing; worstWing = Math.max(worstWing, w.nk / 400, w.BO.length / 120, w.nbt / 300); }
  }
  s.disconnect();
  const per = objs / steps, top = [...where].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${v} ${k}`).join('; ');
  console.log(`# allocation: ${per.toFixed(2)} objects a step (the mean of 3 runs) (${(objB / steps).toFixed(0)} B; bar 0.5), ${(nums / steps).toFixed(0)} boxed numbers a step; the longest wing history ${(100 * worstWing).toFixed(0)} % of its bar` + (top ? `\n#   most: ${top}` : ''));
  assert.ok(per < 0.5, `${per.toFixed(2)} objects made a step: ${top}`);
  assert.ok(worstWing <= 1, 'a wing history grew past its bar');
});

/* the birds' share of a frame: the step and the draw (on the GL stub) at the page's 1/60 s, in the world left to
   itself, printed against the phone's 1 ms (a desktop core's time x 4 models the slowest phone the tools have: 0.25 ms
   here; alone 0.06-0.1 ms, 0.2 ms with the other checks on the same cores). The bar, 0.5 ms, fails a regression the
   size of the contextified sandbox's (every global read some 60 times slower: the sim now runs on a plain global, as
   the page does), never a busy runner. (The hub, 2026-12-10 16:16Z) measured on the 12,000 steps in batches of 500, the
   lowest batch's mean against the bar: other work on the same cores only ever adds time, so the quietest batch is the
   birds' own cost (the whole mean, 0.1 ms alone, read 0.718 ms once under the full check's parallel load). Measured
   at bbc0c076: the quietest batch 0.041 ms, and with the sim back in a contextified sandbox 0.138 ms (its whole mean
   0.338 ms). The gate's runners read 0.068 (3a453c49) and 0.056 ms (f46d5f06): so the bar is 0.12 ms (the hub, 2026-12-10
   19:58Z), 1.7x the runners' worst and under the sandbox's 0.138, a regression of its size failing it */
test('the birds take well under a millisecond of a slow phone\'s frame', () => {
  const F = [], BATCH = 500;
  for (const [size, seed] of [['390x844', 1], ['390x844', 2], ['390x844', 3], ['960x600', 1]]) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = {}; const sim = makeSim(sc.opt); sc.setup(sim);
    sim.run(20);
    for (let i = 0; i < 3000; i++) { const a = performance.now(); sim.step(); F.push(performance.now() - a); }
  }
  const M = []; for (let i = 0; i + BATCH <= F.length; i += BATCH) M.push(F.slice(i, i + BATCH).reduce((x, y) => x + y, 0) / BATCH);
  const low = Math.min(...M), mean = F.reduce((x, y) => x + y, 0) / F.length, p99 = [...F].sort((x, y) => x - y)[Math.floor(0.99 * (F.length - 1))];
  console.log(`# cost: ${low.toFixed(3)} ms a frame, the lowest of ${M.length} batches of ${BATCH} (bar 0.12; the phone's 1 ms is 0.25; x 4 on a slow phone: ${(4 * low).toFixed(2)} ms); the whole mean ${mean.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms`);
  assert.equal(M.length, 24, 'the batches');
  assert.ok(low < 0.12, `the birds took ${low.toFixed(3)} ms a frame at their quietest batch of ${BATCH} (bar 0.12)`);
});

/* (the owner, 2026-11-13: "there shouldnt be any limit") every click that is not a drag and not on a link lets a bird
   go: 300 at once make 300 birds. And 1,000 at once: the work a frame is barred (it does not ride on a busy runner's
   clock): at most half the drawn birds and 20 posed in full (the specks held between), under 400 stepped in full (the
   unseen and the specks stepped coarsely; main uncapped: every drawn bird posed, ~900 stepped); the clock's ms printed
   against the slow phone's 1 ms (posing on the GPU is what would bring 1,000 under it: the follow-up) */
test('every click lets a bird go: no limit on them', () => {
  const sc = SCENES.natural(1, '390x844'); sc.opt.dt = 1 / 60; sc.opt.draw = {};
  sc.opt.clicks = Array.from({ length: 300 }, (_, i) => ({ t: 20, x: 195 + (i % 7) - 3, y: 300 + (i % 5) - 2 }));
  const sim = makeSim(sc.opt); sc.setup(sim);
  while (sim.t < 19.9) sim.step();
  const n0 = sim.B.BIRDS.length; sim.run(0.5);
  console.log(`# clicks: 300 at once, ${sim.B.BIRDS.length - n0} birds more`);
  assert.equal(sim.clicks, 300);
  assert.ok(sim.B.BIRDS.length - n0 >= 300, `300 clicks let ${sim.B.BIRDS.length - n0} birds go`);
});
test('1,000 clicked birds: the work a frame stays that of the birds one can see (and its cost printed)', () => {
  const sc = SCENES.natural(1, '390x844'); sc.opt.dt = 1 / 60; sc.opt.draw = {};
  sc.opt.clicks = Array.from({ length: 1000 }, (_, i) => ({ t: 20, x: 195 + (i % 7) - 3, y: 300 + (i % 5) - 2 }));
  const sim = makeSim(sc.opt); sc.setup(sim);
  while (sim.t < 50) sim.step();
  let F = 0, n = 0, steps = 0, poses = 0, drawn = 0, k = 0;
  while (sim.t < 170) {
    const a = performance.now(); sim.step(); F += performance.now() - a; n++;
    if (++k % 10) continue;   // (the work counted every 10th frame, outside the clock)
    const B = sim.B; let df = -1;
    for (const f of B.FLOCKS) if (!f.far && !f.off && !f.spk) steps += f.m.length;
    for (const b of B.BIRDS) if (b.s && b.s.seenF > df) df = b.s.seenF;
    for (const b of B.BIRDS) if (b.s && b.s.seenF === df) { drawn++; if (!b.s.hold) poses++; }
  }
  const st = steps / (n / 10), po = poses / (n / 10), dr = drawn / (n / 10);
  console.log(`# 1,000 clicked birds, 30-150 s on: ${(F / n).toFixed(3)} ms a frame (x 4 on a slow phone: ${(4 * F / n).toFixed(2)} ms; its 1 ms is 0.25 here); a frame: ${dr.toFixed(0)} drawn, ${po.toFixed(0)} posed in full, ${st.toFixed(0)} stepped in full; ${sim.B.BIRDS.length} birds awake`);
  assert.ok(po < 0.5 * dr + 20, `${po.toFixed(0)} of ${dr.toFixed(0)} drawn birds posed in full a frame: the specks are posed every frame again`);
  assert.ok(st < 400, `${st.toFixed(0)} birds stepped in full a frame: the unseen and the specks are stepped every frame again`);
});

/* (the owner, 2026-11-13: "if you fly towards those birds ... theyll get back to normal") a flock gone beyond sight is
   kept, asleep, and wakes, the same birds, when the eye comes to it: here one 40 km ahead of a camera flying 120 m/s */
test('a flock beyond sight sleeps, and wakes the same birds when the eye comes to it', () => {
  const sc = SCENES.natural(1, '960x600'); sc.opt.dt = 1 / 60; sc.opt.speed = 120; sc.opt.yaw = 0;
  const sim = makeSim(sc.opt); sc.setup(sim); sim.run(2);
  const C = sim.C, F = sim.B.newFlock(C.pos[0] + 40000 * C.f[0], C.pos[1] + 60, C.pos[2] + 40000 * C.f[2], Math.atan2(-C.f[0], -C.f[2]), sim.B.skyCls(), ['single', 'gull', 1]);
  const b = F.lead; let slept = -1, woke = -1;
  for (let k = 0; k < 60 * 400 && woke < 0; k++) {
    sim.step(); const inn = sim.B.BIRDS.includes(b);
    if (!inn && slept < 0) slept = sim.t; if (inn && slept >= 0) woke = sim.t;
  }
  const d = Math.hypot(b.p[0] - C.pos[0], b.p[2] - C.pos[2]);
  console.log(`# sleep: asleep at ${slept.toFixed(1)} s, awake at ${woke.toFixed(1)} s, ${(d / 1000).toFixed(1)} km off`);
  assert.ok(slept >= 0, 'it never slept'); assert.ok(woke > slept, 'it never woke'); assert.ok(d > 3000, 'it woke within 3 km');
});

/* (delight-life 1) a roost on the name: crows come down at afterglow and blue hour, 1-3 at a time; from dusk to dawn
   a crow on the name never leaves of its own wish; at first light the row leaves as one, the crouch running down it
   within 0.7 s (pairs mornings and the bold one apart). Sky by state: afterglow 90 s, blue hour 90 s, night 120 s, first light */
test('a roost on the name: dusk in, night held, first light out as one', () => {
  let held = 0, onAtDawn = 0, mornings = 0, quick = 0, groupsOver = 0, back = 0, paired = 0, elig = 0, pairsQuick = 0; const fills = [];
  for (const size of SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = 'afterglow';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    const on = () => (sim.B ? sim.B.PERCHED.filter((b) => b.kind === 'crow' && b.st === 'perch' && b.P.kind !== 'pointer') : []);
    let fill = -1, wake = [], seen = new Set(), lastT = -1, grp = 0; const left = new Set();
    for (let k = 0; k < 360 * 20; k++) {
      const t = k / 20;
      if (t === 90) sc.opt.sky = 'bluehour'; if (t === 180) sc.opt.sky = 'moonlit'; if (t === 300) { sc.opt.sky = 'firstlight'; onAtDawn += on().length; }
      const pre = on(), was = new Map(pre.map((b) => [b, !!b.P.leaving]));
      sim.step();
      for (const b of sim.B ? sim.B.PERCHED : []) if (b.kind === 'crow' && b.P.kind !== 'pointer' && !seen.has(b) && t < 300) { seen.add(b); if (t - lastT < 5) grp++; else grp = 1; lastT = t; if (grp > 3) groupsOver++; }
      if (fill < 0 && t < 180 && on().length >= 3) fill = t;
      for (const b of pre) { const L = b.P && b.P.leaving; if (L && !was.get(b)) { if (t < 300 && L.why === 'wish') held++; if (t >= 300 && L.why === 'roost') wake.push(L.t0); } }
      for (const b of pre) { const L = b.P && b.P.leaving; if (L && L.why === 'roost') left.add(b); }
      for (const b of sim.B ? sim.B.PERCHED : []) if (left.has(b) && b.st !== 'perch' ? false : left.has(b) && !(b.P && b.P.leaving)) { back++; left.delete(b); }   // (one that left the roost at first light, down on the words again within a minute)
    }
    if (fill >= 0) fills.push(fill);
    if (wake.length >= 2) {
      const pr = sim.B.RO.pairs; if (sim.B.RO.elig) elig++;
      if (pr) paired++; else { mornings++; wake.sort((a, c) => a - c); const n = wake.filter((w) => w - wake[0] <= 0.7).length; if (n >= 0.8 * wake.length) quick++; }
    }
  }
  console.log(`# roost: 3 crows on the name by ${fills.map((f) => f.toFixed(0)).join(', ')} s (of 12 dusks: ${fills.length}); crows on it at first light ${onAtDawn}; own-wish leaves from dusk to dawn ${held}; back on the words within a minute of leaving at dawn ${back}; arrival groups over 3: ${groupsOver}; mornings with 2+ leaving ${mornings + paired}, ${paired} drawn as pairs (of ${elig} eligible), of the rest as one (80 % within 0.7 s) ${quick}`);
  assert.equal(held, 0, 'a crow on the name left of its own wish between dusk and dawn');
  assert.equal(groupsOver, 0, 'more than 3 crows came down in one group');
  assert.equal(back, 0, `${back} crows that left the roost at first light came down on the words again within a minute`);
  assert.ok(onAtDawn >= 20, `only ${onAtDawn} crows on the name at first light over 12 nights`);
  /* (the hub, 2026-12-11 00:10Z, the bar moved on its word) a pairs morning is the morning's own draw (264 roostWake: a
     row of more than 3, a quarter of the time, leaves in pairs over 10-30 s): every other morning leaves as one, and pairs
     mornings are at most 30 % of those eligible (bounded in test/unit/roost.mjs). The old bar, "all but one as one" over every morning, held only while few
     rows passed 3 crows; with the dusk's first arrival a crow coming in to roost, more rows are eligible, and seed 6 drew
     its pairs morning at both sizes (one draw), 8 of 10 then as one: the bar measured how many rows were eligible, not
     whether the departure was the design's. The share itself is bounded where it is drawn, over 1,000 eligible rows
     (test/unit/roost.mjs: 30 % at most; the hub, 00:15Z): a dozen nights hold too few to bound it */
  assert.ok(mornings + paired >= 6, `only ${mornings + paired} mornings with two or more leaving`);
  assert.equal(quick, mornings, `${quick} of ${mornings} mornings (not drawn as pairs) left as one`);
});

/* (the owner, 2026-11-28: "why so few birds perching ... isn't it supposed to be random") by day the name holds birds
   most of the time: the letters' turns come at random (an exponential wait, mean PNOTICE), overlap (a bird far off is
   a while coming), and the recruit sends perching flocks across the eye's way ahead of it. Day and first light, 12
   visits of 6 minutes each at 960x600, after the first 30 s: measured empty 23% and 30% (main: 45%, 48%), 2.80 and 2.68
   arrivals a minute (1.02, 1.18), at most 8 on it, 49 and 52 arrivals within 3 s of another (7, 11). (The hub, 2026-12-26
   21:33Z: ledges on every word, PMAX 14 on a laptop by day) the count was every perched bird, the name's and the links';
   now the name's letters are held to 8 still, and the page to PMAX. With a flock's share down together the counts rose:
   empty 4% and 6%, 4.65 and 4.23 arrivals a minute, 97 and 98 within 3 s of another, 14 on the page at most; the turns one at
   a time by day (the plant) 2.29 and 2.35, 28 and 44, under the old bars' 2 and 20 no longer: the bars 3.3 and 70 */
test('by day the name holds birds most of the time, arrivals at random, now and then two or three together', () => {
  const PMAX_LAPTOP = (() => { const q = makeSim({ size: '960x600' }); q.step(); return q.B.PMAX[0]; })();   // (by day on a laptop)
  for (const sky of ['day', 'firstlight']) {
    let empty = 0, all = 0, arrivals = 0, mins = 0, together = 0, most = 0, mostName = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = sky;
      const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); const seen = new Set(); let last = -1;
      for (let k = 0; k < 6 * 60 * 20; k++) {
        sim.step(); const t = sim.t; let on = 0;
        let onName = 0;
        for (const b of sim.B.BIRDS) { const P = b.P; if (!P || P.kind === 'pointer' || b.st !== 'perch') continue; on++; if (P.kind === 'name') onName++;
          if (!seen.has(P)) { seen.add(P); if (t > 20) { arrivals++; if (last >= 0 && t - last < 3) together++; last = t; } } }
        if (t > 30) { all++; if (!on) empty++; most = Math.max(most, on); mostName = Math.max(mostName, onName); }
      }
      mins += 5.5;
    }
    console.log(`# by day (${sky}): the name empty ${(100 * empty / all).toFixed(0)}% of the time, ${(arrivals / mins).toFixed(2)} arrivals a minute, ${together} within 3 s of another, at most ${mostName} on the name's letters, ${most} on the page`);
    assert.ok(empty <= 0.36 * all, `${sky}: the name empty ${(100 * empty / all).toFixed(0)}% of the time (36% at most)`);
    assert.ok(arrivals >= 3.3 * mins, `${sky}: ${(arrivals / mins).toFixed(2)} arrivals a minute (3.3 wanted)`);
    assert.ok(together >= 70, `${sky}: only ${together} arrivals within 3 s of another (70 wanted)`);
    assert.ok(mostName <= 8, `${sky}: ${mostName} birds on the name's letters at once (8 at most)`);
    assert.ok(most <= PMAX_LAPTOP, `${sky}: ${most} birds on the page at once (PMAX ${PMAX_LAPTOP})`);
  }
});

/* (the hub, 2026-12-09: "make it instant") the visit's first arrival on the name: a gull (now and then two) in from a
   window edge at the cut, so a bird of 12 px or more is moving in view by 2 s, and down on a letter by 4 s at the perched
   gull's size, on every sky, phone and laptop; entering across the edge, never appearing mid-window. (The hub, 2026-12-10
   23:13Z: in a wind toward the eye on the narrow window, the eye held, a way in that keeps the readable bars may enter from
   farther out, later: moving in view by 2 s in 95 % of runs at least, down by 4 s in every run; no readable bar waived) */
/* (the hub, 2026-12-11 14:17Z) down by 4 s up to 1920 wide; by 4.7 s on a wider window (2560x1440): the gull keeps its drawn
   size, so its letter lies deeper (58 m from the eye against 44 m at 1920x1080), and it starts farther from its perch (44.4 m
   against 37.0 m): the way in is 0.5 s longer, and in view, flying, from 0.10-0.20 s on every late seed (flying seed 1 at
   4.25 s; held seeds 1, 2, 3, 10, 12, 14 at 4.15-4.70 s), so a visitor sees a bird moving from the start */
const FA_BY = (size) => (+size.split('x')[0] > 1920 ? 4.7 : 4) + 1e-6;
/* (the hub, 2026-12-26 21:33Z: "Pick the place at random: a text block first by its share of the ledges, then a word, then
   a letter") the first arrival's letter drawn so, by word (the name's two) and then letter, where the base drew the D and the
   first e (the widest gap between its runs of ledges, at the r, made them a word of their own) half the time. On 2560x1440
   held, seed 1 (every sky) draws six ways in, every one 47.5-51.8 m long or with its wings on the eye's ray: its second e's,
   47.6 m, is down at 4.75 s; ten or sixteen draws find no other, and FA_LEN at 44 or 45 m changes nothing. Named at its
   measure: the pick against the older bar, said in the PR */
const FA_BY_NAMED = { '2560x1440 held 1': 4.75 };
/* (264 FA_LEN, its number) a way in over FA_LEN (46 m: the bird a step in, its perch's place known) only where no draw
   offers a shorter with its wings off the ray: on 2560x1440 held seed 1's pair on every sky (46.7 and 48.1 m), 14 of the
   623 first arrivals, the next longest 39.2 m. With any length allowed, seed 2 there too (46.8 m, down at 4.65 s against
   3.95: under the bar, so the times alone never saw it) */
const FA_FAR = 14, FA_LEN_M = 46;
test('the visit\'s first arrival: a gull moving in view by 2 s and down on a letter by 4 s, every sky, phone and laptop, the eye flying or held', () => {
  const SKY = ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'milkyway', 'aurora'], SEEDS = 6, o = {}, far = [];
  /* (the life on the words, 2026-12-27) and the narrow phone held, seed 35: no draw's way in keeps its wings off the ray, from
     the edge or from farther out, so its first gull flies the best of them (the fallback): down by 4 s on every sky; let go,
     never down (seed 4, the base's case, now finds a way) */
  const FA_EXTRA = { '360x640 held': [35] };
  /* each window twice: the eye flying as the world's, and held still (before the world's show, the birds over the opening's
     still: the camera fixed, the eye's speed 0) */
  for (const size of FA_SIZES) for (const held of [false, true]) {
    let moving = 0, down = 0, runs = 0, mid = 0, at = '', lo = Infinity, hi = 0; const tl = [];
    const seeds = [...Array(SEEDS).keys()].map((i) => i + 1).concat(FA_EXTRA[`${size}${held ? ' held' : ''}`] || []);
    for (const sky of SKY) for (const seed of seeds) {
      const sc = SCENES.natural(seed, size); sc.opt.sky = sky; sc.opt.draw = null; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; }
      const sim = makeSim(sc.opt); sc.setup(sim); runs++;
      let tMove = Infinity, tDown = Infinity; const first = new Set(), way = new Set();
      while (sim.t < 5 && tDown === Infinity) {
        sim.step(); const B = sim.B, f = (sim.W / 2) / B.VW.tanX;
        for (const b of B.BIRDS) {
          if (b.fa && b.P && !way.has(b) && (b.P.at[0] || b.P.at[1] || b.P.at[2])) { way.add(b); const d = Math.hypot(b.p[0] - b.P.at[0], b.p[1] - b.P.at[1], b.p[2] - b.P.at[2]); if (d > FA_LEN_M) far.push(`${size}${held ? ' held' : ''} ${sky} ${seed} ${d.toFixed(1)} m`); }
          if (b.st === 'perch' && b.P && b.P.kind === 'name' && tDown === Infinity) { tDown = sim.t; const w = B.perchSpan(b, b.P.k); lo = Math.min(lo, w); hi = Math.max(hi, w); }
          if (b.st === 'perch') continue;
          const q = B.projReal(b.p[0], b.p[1], b.p[2], sim.C, o); if (!(q.z > 0.5 && q.x > 0 && q.x < sim.W && q.y > 0 && q.y < sim.H)) continue;
          const px = b.sz / B.MODEL_K * f / q.z;
          if ((b.st === 'appr' || b.st === 'land') && !first.has(b)) { first.add(b); if (q.x > 0.1 * sim.W && q.x < 0.9 * sim.W) { mid++; at = `${sky} ${seed} t ${sim.t.toFixed(2)} x ${q.x.toFixed(0)}`; } }   // (only the first arrival comes to a perch in a visit's first 5 s: PFIRST)
          if (tMove === Infinity && px >= 12) tMove = sim.t;
        }
      }
      if (tMove <= 2) moving++; if (tDown <= (FA_BY_NAMED[`${size}${held ? ' held' : ''} ${seed}`] || FA_BY(size)) + 1e-6) down++; tl.push(tDown);
    }
    tl.sort((a, c) => a - c);
    console.log(`# ${size}${held ? ', the eye held' : ''}: a bird of 12 px or more moving in view by 2 s in ${moving}/${runs}, down on a letter by ${(FA_BY(size) - 1e-6).toFixed(1)} s in ${down}/${runs} (median ${tl[tl.length >> 1].toFixed(2)} s), its perched span ${lo.toFixed(0)}-${hi.toFixed(0)} px; first seen mid-window ${mid}${at ? ' (' + at + ')' : ''}`);
    assert.ok(moving >= 0.95 * runs, `${size}${held ? ' held' : ''}: a moving bird by 2 s in only ${moving}/${runs}`);
    assert.equal(down, runs, `${size}${held ? ' held' : ''}: down by ${(FA_BY(size) - 1e-6).toFixed(1)} s in only ${down}/${runs} (every run)`);
    assert.equal(mid, 0, `${size}${held ? ' held' : ''}: the first arrival first seen mid-window (${at})`);
  }
  console.log(`# first arrivals from over ${FA_LEN_M} m: ${far.length} (${far.slice(0, 3).join('; ')}${far.length > 3 ? '; ...' : ''})`);
  assert.ok(far.length <= FA_FAR, `${far.length} first arrivals from over ${FA_LEN_M} m (${FA_FAR} pinned): ${far.filter((x) => !/^2560x1440 held \S+ 1 /.test(x)).slice(0, 3).join('; ')}`);
});

/* (the hub, 2026-12-10 09:28Z and 09:48Z) readable gulls: the visit's first arrival, from its first drawn frame (12 px or
   more) to its landing's start, by the readable-gulls measures: (1) its way, as
   the eye sees it (less the eye's own motion), 45 deg or more off the eye's ray, never down it; (2) no drawn line over 16 px
   within 30 deg of upright (the longest line between any two of its 46 points); (3) no flatter (its height across its long
   axis under a quarter of its length) than the world's own gulls in flight, drawn and measured the same way in the same
   runs; and its landing on a flying eye (tail-on, accepted) no flatter than the world's own landings there. Phone and
   laptop, the eye flying and held, 16 seeds of 30 s */
function flatQ(D) { return flatAx(D)[0]; }
/* (2026-12-28) a landing's frame is a flat dash when it is flat as above and lies within 45 deg of level: its wings
   closing into the perched stroke stand upright, slender (under a quarter as wide as long), a stroke, not a dash (the
   first arrival's landing at 960x600, 16 seeds: its 651 frames before the fold as before the stroke, 545 flat; of the 105
   folding or folded, 60 flat by the ratio alone, 45 of them steeper than 45 deg) */
function flatDash(D) { const [q, a] = flatAx(D); return q < 0.25 && Math.abs(a) <= 45; }
function flatAx(D) {
  const n = D.length / 2; let mx = 0, my = 0; for (let j = 0; j < n; j++) { mx += D[2 * j]; my += D[2 * j + 1]; } mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0; for (let j = 0; j < n; j++) { const x = D[2 * j] - mx, y = D[2 * j + 1] - my; sxx += x * x; syy += y * y; sxy += x * y; }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a); let l0 = Infinity, l1 = -Infinity, h0 = Infinity, h1 = -Infinity;
  for (let j = 0; j < n; j++) { const x = D[2 * j] - mx, y = D[2 * j + 1] - my, u = x * ca + y * sa, v = -x * sa + y * ca; l0 = Math.min(l0, u); l1 = Math.max(l1, u); h0 = Math.min(h0, v); h1 = Math.max(h1, v); }
  return [(h1 - h0) / Math.max(l1 - l0, 1e-6), a * 180 / Math.PI];
}
function uprightPx(D, W = Infinity, H = Infinity) {   // (the hub, 2026-12-11 17:57Z: only what lies in the window, each line clipped to it: a part drawn past the edge is never seen)
  let best = 0, bx = 0; const n = D.length / 2;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const x0 = D[2 * i], y0 = D[2 * i + 1], dx = D[2 * j] - x0, dy = D[2 * j + 1] - y0; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, x0], [dx, W - x0], [-dy, y0], [dy, H - y0]]) { if (p === 0) { if (q < 0) { t0 = 1; t1 = 0; } continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
    if (t1 <= t0) continue; const l = (t1 - t0) * Math.hypot(dx, dy); if (l > best) { best = l; bx = (t1 - t0) * Math.abs(dx); }
  }
  return bx <= best * 0.5 ? best : 0;
}
/* (the hub, 2026-12-11 12:14Z) at their measure on main d7f353eb: the narrow phone's seed 5, 43 deg to the ray in its first
   frame (0.10 s); the wide window held, seed 1, drawn upright 21 px at 3.25 s */
/* (the hub, 2026-12-26 21:33Z: ledges on every word) the world's landings in a visit's 30 s are now mostly on the sentence
   and the credit, under 12 px and not counted, and the few left at the name's scale one or two landings (960x600: 106
   frames, 51.9 % flat; 360x640 53), so the world's landings are its own and gulls sent to the name and the links as the
   perch scenes send them (sent there on the base: 72-86 % flat, its natural landings 73-87 %). The first arrival's own
   landing as on the base (in brackets): 960x600 74.7 % (72.9), 390x844 77.4 (77.4), 820x1180 74.1 (73.1), 360x640 77.4
   (77.4), 2560x1440 62.2 (62.2); its letters drawn by
   word and letter now, each 73-78 % at 960x600, from about 42 landings; there the world's 69.6 %, named at its measure */
const FAL_NAMED = { '960x600': 0.747 };
/* (the hub's review of #736, 2026-12-27 05:19Z: a bigger flock sent first) the world's gulls in flight are other flocks
   now, fewer of them gulls: on 390x844 held 19.9 % of 787 frames flat against 30.7 % of 1,057 before, on 360x640 29.4 % of
   218 against 34.7 % of 447, held 17.9 % of 525 against 31.7 % of 657; the first arrival's entry the same on each (28.9 %
   of 391, 31.8 % of 440, 25.1 % of 387), named at that measure, and 360x640's world's frames at theirs */
const FAE_NAMED = { '390x844 held': 0.289, '360x640': 0.318, '360x640 held': 0.251 }, WF_NAMED = { '360x640': 218 };
const READ_NAMED = { '360x640': { ray: 1 }, '2560x1440 held': { up: 1 }, '960x600 held': { up: 2 }, '820x1180 held': { up: 2 }, '390x844 held': { up: 3 } };   // (the eye held, as the window clips it, the hub 2026-12-12 02:00Z (a): the edge's cut of a whole gull, one sim step (0.05 s) each as it crosses the edge, not a pose fault (from the next step it reads whole; flattening a wing at the edge would read worse). 960x600 seed 12 at 0.05 s, 17 px, its body's post with 12 of its 46 points in; 820x1180 seed 9 at 0.05 s, 22 px, and seed 4 at 0.10 s, 32 px, each its own raised near wing with 21 and 28 in; and (the hub, 2026-12-26 21:33Z: ledges on every word, drawn by word and letter) 960x600 seed 6 at 0.05 s, 25 px, 21 of 46 in, on its way to the first e, a letter new with the upright bird's reach; 390x844 seeds 1 and 2 at 0.05 s, 23 and 21 px, 21 and 23 in, to the first e, and seed 5 at 0.10 s, 22 px, 33 in, to the o: the base drew those seeds to other letters, none of its frames over 16 px)
test('readable gulls: the visit\'s first arrival at 45 deg or more to the eye\'s ray, no upright line over 16 px, no flatter than the world\'s gulls (its landing on a flying eye than the world\'s landings), phone and laptop, the eye flying and held', () => {
  for (const size of FA_SIZES) for (const held of [false, true]) {
    const c = { faE: [0, 0], faL: [0, 0], wF: [0, 0], wL: [0, 0] }; let ray = 0, up = 0, worstRay = 90, worstUp = 0, at = '';
    for (let seed = 1; seed <= 16; seed++) {
      const sc = SCENES.natural(seed, size); sc.opt.sky = 'fair'; sc.opt.draw = { data: null }; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; }
      const sim = makeSim(sc.opt); sc.setup(sim); let pc = null;
      while (sim.t < 30) {
        sim.step(); const B = sim.B, C = sim.C; if (!B) continue;
        const dt = B.STEP_DT(), cv = pc ? [0, 1, 2].map((i) => (C.pos[i] - pc[i]) / dt) : [0, 0, 0]; pc = C.pos.slice(); const DF = B.DF();
        for (const b of B.BIRDS) {
          const s = b.s; if (b.kind !== 'gull' || !s || s.seenF !== DF || !s.D46 || s.spanPx < 12) continue;
          const k = b.fa ? (b.st === 'appr' ? 'faE' : b.st === 'land' ? 'faL' : null) : (b.st === 'fly' ? 'wF' : b.st === 'land' ? 'wL' : null); if (!k) continue;
          c[k][0]++; if (k === 'faL' || k === 'wL' ? flatDash(s.D46) : flatQ(s.D46) < 0.25) c[k][1]++;
          if (k !== 'faE') continue;
          const v = [0, 1, 2].map((i) => b.v[i] - cv[i]), q = [0, 1, 2].map((i) => b.p[i] - C.pos[i]);
          const a = Math.acos(Math.min(1, Math.abs(v[0] * q[0] + v[1] * q[1] + v[2] * q[2]) / ((Math.hypot(...v) * Math.hypot(...q)) || 1))) * 180 / Math.PI, u = uprightPx(s.D46, sim.W, sim.H);
          if (a < worstRay) worstRay = a; if (a < 45) { ray++; at = `seed ${seed} t ${sim.t.toFixed(2)} ${a.toFixed(0)} deg`; }
          if (u > worstUp) worstUp = u; if (u > 16) { up++; at = `seed ${seed} t ${sim.t.toFixed(2)} upright ${u.toFixed(0)} px`; }
        }
      }
    }
    if (!held) for (let seed = 1; seed <= 16; seed++) {   // (and gulls sent to the name and the links, the eye flying: FAL_NAMED's reason)
      const sc = SCENES.perch(seed, size); sc.opt.sky = 'fair'; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); landOn(sim, seed, ['name', 'link']);
      const [b] = sc.setup(sim); if (!b) continue; const T = sim.t;
      while (sim.t - T < 40 && b.st !== 'perch') { sim.step(); const s = b.s; if (b.kind === 'gull' && s && s.seenF === sim.B.DF() && s.D46 && s.spanPx >= 12 && b.st === 'land') { c.wL[0]++; if (flatDash(s.D46)) c.wL[1]++; } }
    }
    const sh = (k) => c[k][1] / Math.max(c[k][0], 1), pc2 = (k) => `${(100 * sh(k)).toFixed(1)} % of ${c[k][0]}`;
    console.log(`# ${size}${held ? ', the eye held' : ''}: the first arrival's entry, ${c.faE[0]} frames: its least angle to the ray ${worstRay.toFixed(0)} deg (under 45: ${ray}), its tallest upright line ${worstUp.toFixed(0)} px (over 16: ${up}); flat ${pc2('faE')} against the world's gulls in flight ${pc2('wF')}; its landing flat ${pc2('faL')} against the world's landings ${pc2('wL')}`);
    assert.ok(c.faE[0] >= 100 && c.wF[0] >= Math.min(300, WF_NAMED[`${size}${held ? ' held' : ''}`] || 300), `${size}${held ? ' held' : ''}: too few frames (${c.faE[0]} of its entry, ${c.wF[0]} of the world's gulls)`);
    const rn = READ_NAMED[`${size}${held ? ' held' : ''}`] || {};
    assert.ok(ray <= (rn.ray || 0), `${size}${held ? ' held' : ''}: the first arrival's entry within 45 deg of the eye's ray in ${ray} frames (${at})`);
    assert.ok(up <= (rn.up || 0), `${size}${held ? ' held' : ''}: the first arrival's entry drawn upright over 16 px in ${up} frames (${at})`);
    assert.ok(sh('faE') <= Math.max(sh('wF'), (FAE_NAMED[`${size}${held ? ' held' : ''}`] || 0) + 0.0005), `${size}${held ? ' held' : ''}: the first arrival's entry flat in ${pc2('faE')}, the world's gulls in flight in ${pc2('wF')}`);
    if (!held) { assert.ok(c.wL[0] >= 100, `${size}: too few frames of the world's landings (${c.wL[0]})`); assert.ok(sh('faL') <= Math.max(sh('wL'), (FAL_NAMED[size] || 0) + 0.0005), `${size}: the first arrival's landing flat in ${pc2('faL')}, the world's landings on a flying eye in ${pc2('wL')}${FAL_NAMED[size] ? ' (its measure ' + FAL_NAMED[size] + ')' : ''}`); }
  }
});
/* (BACKLOG row 45, the hub, 2026-12-11 07:49Z-07:55Z) a landing gull drawn upright: the first arrival's flat 16 px bar is
   for a gull in flight at its entry; at a perch's range a landing gull spans 50-140 px and its flare's braking beat raises
   its wings for a few frames, 0.2-0.3 s before the touch (0.33-1.04 of its span at the peak: the flare pose, kept), so
   the bar is on the time held, scaled to the gull's drawn span: a frame counts when its upright line (uprightPx) is over
   0.6 of the span and over 16 px (the first arrival's floor: a distant gull's few pixels make no line), and a landing
   holds one no more than 0.2 s in its last 2 s, nor in the 1 s after any re-entry (main 0d7b85be, every bird's landing:
   0.133 s at most in 198, but for the five named at their measure, so any growth fails: the side-wind sweep's -6.5 seeds
   8 and 4 and +6.5 seed 6 in their last 2 s, the land phase holding its bank through the stop into the wind, so an edge-on
   wing pair stands up as a slash (-6.5 seed 8: 36 deg, 140 px for 1.6 s); +6.5 seed 5's re-entry; click 390x844 seed 1's
   sky gull back in view, 44 px on 51). The side-wind sweep (+-6.5, seeds 1-8, the eye still), the perch scenes (both sizes,
   seeds 1-16), the click scenes (both sizes, seeds 1-4, 8, 12 and 59) and the natural ones (both sizes, seeds 1-4).
   (the hub, 2026-12-11 11:20Z: both re-entries kept named, the row closed) traced on main ec9e8ef5, one cause in both: a
   landing gull back in view banked in its approach turn, its wings near the eye's ray and seen from a little below, so
   the banked pair draws near vertical. +6.5 seed 5: in at the top right at 16.48 s, banked 18-29 deg, its wings 34-47 deg
   off the ray, 21 deg above the eye: 43-61 px on a 67-79 px span, 0.25 and 0.18 s, gone as it rolls level (48 deg or more
   off the ray). Click 390x844 seed 1: in at the left edge at 21.08 s, banked 34-36 deg and climbing, its wings 13-39 deg
   off the ray, 10-15 deg above it: 27-44 px on 46-51 px, gone as it rolls out at 21.93 s. A bank cap by the ray (15 deg
   within 45 deg of it, approach and round) took seed 5's slash out but sent it the long way round (back in view at 51 s,
   not 16.5), and left seed 1's (at 15 deg, its wings 18-25 deg off the ray still drew 34-49 px on 59-82): the ray, not
   the bank, carries it. The fix is the first arrival's band (264 FA_WR, FA_RAY) on every approach: BACKLOG, parked */
/* (the hub, 2026-12-11 17:57Z) uprightPx counts only the drawing in the window. At that measure on main f2777232 five named
   landings hold no upright line past the bar and are named no more (side +6.5 seed 5's re-entry 0.43 -> 0 s; click 390x844
   seed 1's 0.67 -> 0.10; side 360x640 +6.5 seed 5's 0.47 -> 0.08; perch 360x640 seed 10's 0.60 -> 0; side 2560x1440 -6.5
   seed 8's 0.23 -> 0), and two re-entries are named at their new measure (side 820x1180 +6.5 seed 3's 1.02 -> 0.78 s, side
   360x640 +6.5 seed 3's 0.52 -> 0.20) */
const UP_SH = 0.6, UP_PX = 16, UP_T = 0.2;
const UP_NAMED = {
  /* (the hub, 2026-12-11 12:14Z) the tablet, the narrow phone and the wide window named at their measure on main d7f353eb;
     (the owner, 2026-12-25: "they should face in random directions") each run's flare turns into another facing; (the
     hub's review of #727, 2026-12-26 05:16Z) the wings fold over the flare's last 0.3 s. Then (the hub, 2026-12-26 21:33Z:
     ledges on every word) the gulls sent to the name and the links draw by word and letter (260 pickIn), so each run's
     draw falls on another ledge. Measured again with the base (b8b9ccb) sent to this branch's ledge for each run (the
     scene's sent gull; its other birds as each world does): 108 of the sweep's 128 runs (seeds 1-16) on a ledge the base
     also offers, held 15.33 s against the base's 15.87 there, 23 runs over the bar against 24; seeds 1-8, the test's,
     9.10 s and 15 against 9.75 and 14 (9.13 and 15 once the links' stand line rose, 260 UP_BELOW: 820x1180 +6.5 seed 1
     0.30 -> 0.32 s, 360x640 +6.5 seed 3's re-entry 0.35 -> 0.37, a frame each). Each run named here the base holds as long on the same ledge (within 0.25 s: the
     last 2 s / re-entry in brackets), so it is the ledge's, not this branch's: 820x1180 +6.5 seeds 1 (0.20), 2 (0.03), 3
     (1.73/0.77), 5 (1.73/0.57), 6 (0.22), 8 (0.28/0.03), -6.5 seed 6 (0.72); 360x640 +6.5 seeds 1 (0.40/0.53), 3
     (0.28/0.35), 6 (0.18), 7 (0.40, its ledge 3 px off), -6.5 seeds 3 (0.18), 5 (0.43), 6 (0.38/0), 8 (0/0.28). And a
     clicked gull's draw, click 390x844 seed 12 to the o: the base sent there 1.58 s */
  'side 820x1180 6.5 1': [0.317, 0], 'side 820x1180 6.5 2': [0.267, 0], 'side 820x1180 6.5 3': [1.65, 0.767], 'side 820x1180 6.5 5': [1.717, 0.567],
  'side 820x1180 6.5 6': [0.3, 0], 'side 820x1180 6.5 8': [0.233, 0], 'side 820x1180 -6.5 6': [0.767, 0],
  'side 360x640 6.5 1': [0.483, 0.533], 'side 360x640 6.5 3': [0.15, 0.367], 'side 360x640 6.5 6': [0.233, 0], 'side 360x640 6.5 7': [0.417, 0],
  'side 360x640 -6.5 3': [0.267, 0], 'side 360x640 -6.5 5': [0.467, 0], 'side 360x640 -6.5 6': [0.2, 0.417], 'side 360x640 -6.5 8': [0, 0.283],
  'click 390x844 12': [1.55, 0],
  /* (the hub's review of #736, 2026-12-27 05:19Z: more of a flock comes down, a bigger flock sent first) a different bird
     lands there now: the visit's first pair, up off the name, come down again together on a link (a pair now sends both),
     its flare in the -6.5 wind 42 px of its 51 for 0.25 s at 41.8 s; the scene's sent gull as before (0 s) */
  'side 360x640 -6.5 1': [0.25, 0],
  };   // (-6.5 seeds 8 and 4, +6.5 seed 6, held upright by the land phase's bank, off since 262 LAND_BANK)
test('a landing is never held upright: a line over 0.6 of its drawn span and over 16 px no more than 0.2 s in its last 2 s or the 1 s after a re-entry (side-wind sweep, perch, click and natural scenes)', () => {
  const bad = [], seen = []; let n = 0, worst = [0, ''];
  const watch = (key, sc, wind, seed) => {   // (seed: a sent bird's scene, sent to the name and the links (LAND_ON); the natural scenes' birds pick as the page does)
    sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; let WV = null;
    if (wind) { WV = [0, 0]; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = WV; }
    const sim = makeSim(sc.opt); if (WV) { WV[0] = wind * sim.C.r[0]; WV[1] = wind * sim.C.r[2]; } if (seed !== undefined) landOn(sim, seed, ['name', 'link']); if (sc.setup) sc.setup(sim);
    const S = new Map(), T = sim.t + sc.secs, fresh = () => ({ seen: false, gone: false, reT: null, re: 0, h: [] }); let last = 0, re = 0;
    while (sim.t < T) {
      sim.frame(1 / 60);
      for (const b of sim.B.BIRDS) {
        let s = S.get(b); if (!s) S.set(b, (s = fresh()));
        const d = b.s, on = d && d.seenF === sim.B.DF(), act = b.st === 'appr' || b.st === 'round' || b.st === 'land';
        if (act) {
          if (on) { if (s.gone) { s.reT = sim.t; s.gone = false; } s.seen = true; } else if (s.seen) s.gone = true;
          if (on) { const u = uprightPx(d.D46, sim.W, sim.H), up = u > UP_PX && u > UP_SH * sim.rec(b).span; s.h.push([sim.t, up]); if (up && s.reT !== null && sim.t - s.reT <= 1) s.re += 1 / 60; }
        } else {
          if (b.st === 'perch' && s.h.length) { n++; last = Math.max(last, s.h.filter((q) => q[0] > sim.t - 2 && q[1]).length / 60); re = Math.max(re, s.re); }
          S.set(b, fresh());
        }
      }
    }
    const nm = UP_NAMED[key], capL = nm ? nm[0] + 0.02 : UP_T, capR = nm ? Math.max(nm[1] + 0.02, UP_T) : UP_T;
    if (nm) seen.push(`${key} ${last.toFixed(2)}/${re.toFixed(2)} s`); else if (Math.max(last, re) > worst[0]) worst = [Math.max(last, re), key];
    if (last > Math.max(capL, UP_T)) bad.push(`${key}: held upright ${last.toFixed(2)} s in a landing's last 2 s (${nm ? 'its measure ' + nm[0] : 'at most ' + UP_T})`);
    if (re > capR) bad.push(`${key}: held upright ${re.toFixed(2)} s after a re-entry (${nm ? 'its measure ' + nm[1] : 'at most ' + UP_T})`);
  };
  for (const size of SIDE_SIZES) for (const w of [6.5, -6.5]) for (let seed = 1; seed <= 8; seed++) { const sc = SCENES.perch(seed, size); sc.secs = 60; watch(size === '960x600' ? `side ${w} ${seed}` : `side ${size} ${w} ${seed}`, sc, w, seed); }   // (the side-wind sweep on every SIDE_SIZES window: 960x600's keys as they were)
  for (const size of SIZES) for (let seed = 1; seed <= 16; seed++) { const sc = SCENES.perch(seed, size); sc.secs = 30; watch(`perch ${size} ${seed}`, sc, 0, seed); }
  for (const size of SIZES) for (const seed of [1, 2, 3, 4, 8, 12, 59]) watch(`click ${size} ${seed}`, SCENES.click(seed, size), 0, seed);
  for (const size of SIZES) for (const seed of [1, 2, 3, 4]) watch(`natural ${size} ${seed}`, SCENES.natural(seed, size));
  console.log(`# landings ${n}: held upright at most ${worst[0].toFixed(3)} s (${worst[1]}; the bar ${UP_T}); named, last 2 s / re-entry: ${seen.join(', ')}`);
  assert.ok(n >= 150, `only ${n} landings`);
  assert.equal(bad.length, 0, bad.join('; '));
});

/* (the round-6 review) a formation holds together in a side wind: a goose skein, an ibis skein and a crow flock flown
   25 s straight across a 6.5 m/s wind (the dunes' own), each member's distance from its place (its slot on its leader's
   way, the drift about it left out) in spans. A member's wanted way over the ground is its leader's track, not its
   heading through the air: along the heading each member slid upwind at V sin(crab), the goose skein's median 6.9-11.6
   spans */
test('a formation keeps its places in a side wind (median within 1.5 spans)', () => {
  const E = [], by = [];
  for (const [pat, kind, n] of [['skein', 'goose', 9], ['skein', 'ibis', 7], ['loose', 'crow', 8]]) for (let seed = 1; seed <= 3; seed++) {
    const sc = SCENES.perch(seed, '960x600'), WV = [0, 0]; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = WV;
    const sim = makeSim(sc.opt); WV[0] = 6.5 * sim.C.r[0]; WV[1] = 6.5 * sim.C.r[2];
    sim.run(0.5);
    const F = sim.flock(sim.ahead(400, 0.1, 60), pat, kind, n, sim.heading()), B = sim.B, e = [];
    const g = B.newGoal(F, 'commute', F.r, B.skyCls()); g.psi = sim.heading(); g.T = 999; g.y = F.lead.p[1];
    sim.run(25, () => {
      if (sim.t < 8 || !B.FLOCKS.includes(F)) return;   // (from 7.5 s in: formed)
      for (const b of F.m) { if (b === F.lead || !b.slot) continue; const sp = F.lead.sz; B.slotAt(F, b, b.slot[0] * sp, b.slot[1] * sp, b.slot[2] * sp);
        e.push(Math.hypot(b.p[0] - B.TP[0], b.p[1] - B.TP[1], b.p[2] - B.TP[2]) / (sp / B.MODEL_K)); }
    });
    e.sort((a, b) => a - b); const med = e[Math.floor(e.length / 2)]; E.push(...e); by.push(`${kind} ${pat} ${seed}: ${med.toFixed(2)}`);
  }
  E.sort((a, b) => a - b); const med = E[Math.floor(E.length / 2)], p90 = E[Math.floor(0.9 * E.length)];
  console.log(`# side wind 6.5 m/s: ${E.length} member samples, place error median ${med.toFixed(2)} spans, p90 ${p90.toFixed(2)} (${by.join('; ')})`);
  assert.ok(E.length > 1000, 'too few samples');
  assert.ok(med <= 1.5, `place error median ${med.toFixed(2)} spans in a side wind`);
  /* and the pull to its place is at most a tenth of its speed however the place lies (by its length: clamped by axis
     it reached 0.1 x sqrt 3, the round-6 review): a member put 50 m off its place on all three axes at once */
  const sc = SCENES.perch(1, '960x600'); sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = [0, 0];
  const sim = makeSim(sc.opt); sim.run(0.5);
  const F = sim.flock(sim.ahead(400, 0.1, 60), 'skein', 'goose', 5, sim.heading()), B = sim.B; sim.run(5);
  let worst = 0;
  for (const b of F.m) {
    if (b === F.lead) continue;
    const L = F.lead, p0 = [...b.p], sp = L.sz, h = B.slotAt(F, b, b.slot[0] * sp, b.slot[1] * sp, b.slot[2] * sp), V = Math.hypot(L.v[0], L.v[2]);
    const g = h + Math.atan2(Math.sin(Math.atan2(L.v[0], L.v[2]) - L.psi), Math.cos(Math.atan2(L.v[0], L.v[2]) - L.psi));
    b.p[0] = B.TP[0] + 50; b.p[1] = B.TP[1] - 50; b.p[2] = B.TP[2] + 50;   // (far off on every axis: the pull at its clamp)
    const v = B.placeVel(F, b); worst = Math.max(worst, Math.hypot(v[0] - V * Math.sin(g), v[1] - L.v[1], v[2] - V * Math.cos(g)) / b.K.v);
    b.p[0] = p0[0]; b.p[1] = p0[1]; b.p[2] = p0[2];
  }
  console.log(`# the pull to a place 50 m off on every axis: ${worst.toFixed(3)} of the bird's speed (a tenth, its drifting place's heading a little off the nominal one; by axis 0.176)`);
  assert.ok(worst > 0.09 && worst <= 0.11, `a member pulled to its place at ${worst.toFixed(3)} of its speed`);
});

/* (delight 2) the score's read of the birds: WORLD.birds.feed(o) fills the caller's arrays, the nearest flocks first
   and the nearest birds' wings, and changes nothing in the world: two runs, one read every step, end the same */
test('the score\'s bird feed: nearest first, finite, and read only', () => {
  const run = (read) => {
    const sc = SCENES.natural(3, '960x600'); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = 'afterglow';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    const o = { f: new Float32Array(48), w: new Float32Array(24) }; let reads = 0, flocks = 0, wings = 0;
    for (let k = 0; k < 90 / DT; k++) {
      sim.step(); if (!read || !sim.B) continue;
      sim.feed(o); reads++; flocks += o.n; wings += o.m;
      assert.ok(o.n <= 8 && o.m <= 4 && o.kinds.length > 4, 'the feed\'s counts');
      for (let i = 0; i < o.n; i++) {
        const q = 6 * i; assert.ok(o.f.slice(q, q + 6).every(Number.isFinite), 'a flock slot not finite');
        assert.ok(o.f[q] >= 0 && o.f[q] < o.kinds.length && o.f[q + 5] >= 1, 'a flock\'s kind or count');
        if (i) assert.ok(o.f[q + 1] >= o.f[q - 5] - 1e-3, 'flocks not nearest first');
      }
      for (let i = 0; i < o.m; i++) { const q = 6 * i; assert.ok(o.w.slice(q, q + 6).every(Number.isFinite) && o.w[q] >= 0 && o.w[q] <= 4 && o.w[q + 2] >= 0 && o.w[q + 2] < 1, 'a wing slot'); }
    }
    return { reads, flocks, wings, end: sim.B.BIRDS.map((b) => b.p.join(',')).join(';') };
  };
  const a = run(true), b = run(false);
  console.log(`# feed: ${a.reads} reads, ${(a.flocks / a.reads).toFixed(1)} flocks and ${(a.wings / a.reads).toFixed(1)} wings a read`);
  assert.ok(a.reads > 1000 && a.flocks > a.reads, 'too few reads or flocks');
  assert.equal(a.end, b.end, 'reading the feed changed the world');
});

/* (the audit's rank 12: physics: birds/wind, doi:10.1038/s41598-017-05319-8) SLOPE SOARING: the wind turned up a windward
   dune face lifts the air (u sin(slope), thinning with height); a gull cruising into that lift glides straight along the
   face, kept over its best lift, climbing where the air rises faster than it sinks, and beats back at the face's end. A
   glide outside lift never climbs more than its glide's own ease-in (the slope it carried from its last beat); a leeward
   face lifts nothing */
test('slope soaring: a gull in a windward face\'s lift glides along it and climbs; no glide climbs outside lift', () => {
  const W = [6.5 * Math.SQRT1_2, 6.5 * Math.SQRT1_2];
  let n = 0, soar = 0, steps = 0, worstOut = 0, lee = 0, leeN = 0, up = 0, upN = 0, gl = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.wind = W; sc.opt.speed = 0; sc.opt.yaw = 0;   // (the eye held: the gull in its view, stepped as a seen bird is)
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); sim.run(0.2); const B = sim.B, a0 = Math.atan2(sim.C.f[0], sim.C.f[2]);
    let at = null;
    for (let k = 0; k < 4000 && !at; k++) {
      const a = a0 + ((k * 0.618 + seed * 0.1) % 1 - 0.5) * 0.7, d = 300 + (k % 60) * 10, x = sim.C.pos[0] + d * Math.sin(a), z = sim.C.pos[2] + d * Math.cos(a), y = groundAt(x, z) + 25;
      const w = B.slopeW(x, y, z); if (w > 1) at = { x, y, z }; else if (w === 0 && leeN < 400) { leeN++; const g = (groundAt(x + 4.6 * 6 / 6.5, z + 4.6 * 6 / 6.5) - groundAt(x - 4.6 * 6 / 6.5, z - 4.6 * 6 / 6.5)); if (g < -1) lee++; }
    }
    if (!at) continue; n++;
    const F = B.newFlock(at.x, at.y, at.z, Math.atan2(W[0], W[1]) + Math.PI / 2, 'moon', ['single', 'gull', 1]), b = F.lead;
    F.goal = null; const g = B.newGoal(F, 'commute', F.r, 'moon'); g.y = b.p[1]; g.T = 999;
    let s = 0, k0 = 0, g0 = null, ps = b.soarT;
    for (let k = 0; k < 60 * 20; k++) {
      sim.step(); if (b.st !== 'fly') break; k0++;
      const hg = b.p[1] - groundAt(b.p[0], b.p[2]);
      const on = b.soarT !== ps; ps = b.soarT;   // (soaring this step: its soaring time moved on)
      if (on) { s++; if (b.flap === 0) gl++; if (b.lift > 0.5) { up += b.v[1]; upN++; } }
      if (b.flap === 0 && b.lift < 0.05) { if (g0 === null) g0 = b.p[1]; worstOut = Math.max(worstOut, b.p[1] - g0); } else g0 = null;
      if (hg < -1) throw new Error('a soaring gull under the land');
    }
    soar += s; steps += k0;
  }
  console.log(`# slope soaring: ${n} gulls over windward faces in view, soaring ${(100 * soar / steps).toFixed(0)}% of their minute, gliding ${(100 * gl / Math.max(soar, 1)).toFixed(0)}% of it; climbing ${(up / Math.max(upN, 1)).toFixed(2)} m/s on average in lift over 0.5 m/s; a glide outside lift climbed at most ${worstOut.toFixed(2)} m; leeward faces with lift 0: ${lee}`);
  assert.ok(n >= 7, 'too few windward faces found');
  assert.ok(soar >= 0.15 * steps, `gulls soared ${(100 * soar / steps).toFixed(0)}% of their minute over windward faces (15% wanted)`);
  assert.ok(gl >= 0.8 * soar, `soaring gulls glided ${(100 * gl / Math.max(soar, 1)).toFixed(0)}% of the time (80% wanted)`);
  assert.ok(upN > 200 && up / upN >= 0.15, `soaring gulls climbed ${(up / Math.max(upN, 1)).toFixed(2)} m/s in lift over 0.5 m/s (0.15 wanted: the lift past their sink)`);
  assert.ok(worstOut <= 1.5, `a glide outside lift climbed ${worstOut.toFixed(2)} m`);
  assert.ok(lee > 20, 'no leeward face found lifting nothing');
});
/* (delight-life 2) the night passage: a goose skein of 9-12 birds 300-600 m over the land on a straight way across the
   eye's sky, seeded as at a night opening's cut: it crosses the window (some bird of it on it; measured 17 of 20) and
   flies on, never turned to pass by the eye (240 s after its birth over 2.5 km from it; measured 17 of 20; with
   recruit() sending it on passes, 5 of 20, the skein circling near the eye for minutes). One born after the cut starts
   beyond sight (sightD) */
/* (the hub, 2026-11-25) a speck (under SPECK_W, 2.5 device px) draws no night halo, its own light alone: a skein's
   specks a few px apart summed theirs into one glowing streak (no-glitter). Over moonlit scenes with a skein seeded
   near: every drawn speck's halo e-folding is 0, and the paper shader gives no halo at 0; a bird drawn larger keeps it */
test('at night a speck draws no halo (a skein\'s specks never sum into a glow); a larger bird keeps its own', () => {
  const SPECK_W = 2.5, vs = fs.readFileSync(new URL('../src/birds/inkbirds/glsl/vs-paper-2.glsl', import.meta.url), 'utf8');
  assert.match(vs, /float halo = [^;]*aM\.x <= 0\.0 \? 0\.0 : aC\.w \* uMode\.z;/, 'the paper shader draws a halo at a 0 e-folding');
  let specks = 0, haloed = 0, skein = 0, big = 0, bigHalo = 0; const lost = {};
  for (const size of SIZES) for (let seed = 1; seed <= 3; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.sky = 'moonlit';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); sim.run(0.2);
    const B = sim.B; let q = seed * 0.61 % 1; const r = () => (q = (q * 9301 + 0.49297) % 1);
    B.passage(sim.C, 'moon', r, true);
    for (let k = 0; k < 40 * 60; k++) {
      sim.step(); if (k % 6) continue; const DF = B.DF();
      for (const b of B.BIRDS) {
        const s = b.s; if (!s || s.seenF !== DF || !(s.spanPx > 0)) continue;
        if (s.spanPx < SPECK_W) {
          specks++; if (s.haloE > 0) haloed++; if (b.F && b.F.passage) skein++;
          const d = Math.hypot(b.p[0] - sim.C.pos[0], b.p[1] - sim.C.pos[1], b.p[2] - sim.C.pos[2]), L = lost[b.kind] || (lost[b.kind] = [1e9, 0]); L[0] = Math.min(L[0], d); L[1] = Math.max(L[1], d);
        } else { big++; if (s.haloE > 0) bigHalo++; }
      }
    }
  }
  console.log(`# night specks drawn ${specks} (the skein's ${skein}), with a halo ${haloed}; larger birds ${big}, with a halo ${bigHalo}; specks by kind (no halo), from the eye: ${Object.entries(lost).map(([k, L]) => `${k} ${L[0].toFixed(0)}-${L[1].toFixed(0)} m`).join(', ')}`);
  assert.ok(skein > 100 && specks > skein, 'too few specks drawn');
  assert.equal(haloed, 0, `${haloed} specks drawn with a halo`);
  assert.ok(big > 50 && bigHalo === big, `${big - bigHalo} of ${big} larger birds drawn without their halo`);
});

test('the night passage: a high goose skein crosses the sky and flies on', () => {
  let born = 0, seen = 0, gone = 0, far = 0, farOk = 0; const ns = [], hs = [];
  for (const size of SIZES) for (let seed = 1; seed <= 10; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = 'moonlit';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); sim.run(0.2);
    const B = sim.B; let q = seed * 0.37 % 1; const r = () => (q = (q * 9301 + 0.49297) % 1);
    const F = B.passage(sim.C, 'moon', r, true); if (!F) continue;
    born++; ns.push(F.m.length); hs.push(F.lead.p[1] - groundAt(F.lead.p[0], F.lead.p[2]));
    let on = false;
    for (let k = 0; k < 240 * 20; k++) {
      sim.step(); const C = sim.C;
      if (!on) for (const b of F.m) { const ex = b.p[0] - C.pos[0], ey = b.p[1] - C.pos[1], ez = b.p[2] - C.pos[2], zc = ex * C.f[0] + ey * C.f[1] + ez * C.f[2]; if (zc > 1 && Math.abs((ex * C.r[0] + ey * C.r[1] + ez * C.r[2]) / zc) < B.VW.tanX && Math.abs((ex * C.u[0] + ey * C.u[1] + ez * C.u[2]) / zc) < B.VW.tanY) { on = true; break; } }
    }
    if (on) seen++;
    if (Math.hypot(F.lead.p[0] - sim.C.pos[0], F.lead.p[2] - sim.C.pos[2]) > 2500) gone++;
    const G = B.passage(sim.C, 'moon', r, false);   // (after the cut: born beyond sight)
    if (G) { far++; if (Math.hypot(G.lead.p[0] - B.LVC.x, G.lead.p[2] - B.LVC.z) >= B.sightD('goose', G.lead.p[1])) farOk++; }
  }
  console.log(`# night passages ${born}: crossed the window ${seen}, flown on (over 2.5 km at 240 s) ${gone}; birds ${Math.min(...ns)}-${Math.max(...ns)}, height over the land ${Math.min(...hs).toFixed(0)}-${Math.max(...hs).toFixed(0)} m; born after the cut ${far}, beyond sight ${farOk}`);
  assert.ok(born >= 16, `only ${born} passages made`);
  assert.ok(seen >= 0.75 * born, `${seen} of ${born} passages crossed the window`);
  assert.ok(gone >= 0.75 * born, `${gone} of ${born} passages flew on (the rest kept near the eye)`);
  assert.ok(Math.min(...ns) >= 9 && Math.max(...ns) <= 12, 'a passage of fewer than 9 or more than 12 geese');   // (12 at most: the by-eye review (1), never a row of specks over 12 in a band)
  assert.ok(Math.min(...hs) >= 250 && Math.max(...hs) <= 650, `a passage at ${Math.min(...hs).toFixed(0)}-${Math.max(...hs).toFixed(0)} m over the land`);
  assert.equal(farOk, far, `${far - farOk} of ${far} passages born after the cut within sight`);
});


/* (the audit's rank 12, its second half) no thermal at dusk or first light: a thermal needs a sun-heated surface (it builds
   through the morning and is gone by evening; heavy soarers wait for it: https://academic.oup.com/condor/article/105/2/208/5563225).
   In the twilight skies a wheel goal circles a place, never a drifting patch of air */
test('at dusk and first light no bird wheels in a thermal (a wheel only round a place)', () => {
  let wheels = 0, air = 0, n = 0;
  for (const sky of ['afterglow', 'bluehour', 'firstlight']) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = sky;
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); const seen = new Set();
    for (let k = 0; k < 180 * 20; k++) {
      sim.step(); if (k % 20) continue;
      for (const F of sim.B.FLOCKS) { const g = F.goal; if (!g || seen.has(g)) continue; seen.add(g); n++; if (g.k === 'wheel') { wheels++; if (!g.place) air++; } }
    }
  }
  console.log(`# twilight goals ${n}: wheels ${wheels}, round a patch of air (a thermal) ${air}`);
  assert.ok(n > 200, 'too few goals drawn');
  assert.equal(air, 0, `${air} wheels in a thermal at dusk or first light`);
});

/* (Delight 3, the hub 2026-11-25) a crow in a rim's strong lift tumbles now and then: a drawn roll right over, eased, a
   little drop. Only in the lift (a crow over a lee never tumbles); the roll never jumps a step (no pop: its end a whole
   turn taken from the step's start too); its flight's own bank stays within its kind's limit */
test('crows tumble only in a rim\'s strong lift, the roll eased, never a pop', () => {
  const W = [6.5 * Math.SQRT1_2, 6.5 * Math.SQRT1_2], DTS = 1 / 20, MAXD = 1.5 * 2 * Math.PI * DTS / 1 + 1e-9;
  let inLift = 0, tumbles = 0, outside = 0, leeT = 0, leeN = 0, jump = 0, bank = 0;
  for (let seed = 1; seed <= 8; seed++) for (const over of ['face', 'lee']) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = DTS; sc.opt.draw = null; sc.opt.wind = W; sc.opt.speed = 0; sc.opt.yaw = 0;
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); sim.run(0.2); const B = sim.B, a0 = Math.atan2(sim.C.f[0], sim.C.f[2]);
    let at = null;
    for (let k = 0; k < 4000 && !at; k++) {
      const a = a0 + ((k * 0.618 + seed * 0.1) % 1 - 0.5) * 0.7, d = 300 + (k % 60) * 10, x = sim.C.pos[0] + d * Math.sin(a), z = sim.C.pos[2] + d * Math.cos(a), y = groundAt(x, z) + 25, w = B.slopeW(x, y, z);
      if (over === 'face' ? w > 1.2 : w === 0 && B.slopeW(x, y + 200, z) === 0 && groundAt(x + 60, z + 60) < groundAt(x, z) - 3) at = { x, y, z };
    }
    if (!at) continue;
    const F = B.newFlock(at.x, at.y, at.z, Math.atan2(W[0], W[1]) + Math.PI / 2, 'moon', ['single', 'crow', 1]), b = F.lead;
    F.goal = null; const g = B.newGoal(F, 'loiter', F.r, 'blue'); g.cx = at.x; g.cz = at.z; g.R = 60; g.y = b.p[1]; g.T = 999;
    let was = -1;
    for (let k = 0; k < 90 * 20; k++) {
      sim.step(); if (b.st !== 'fly') break;
      if (over === 'face') inLift += b.lift > 0.8 || b.tumT >= 0 ? 1 : 0; else leeN++;
      if (b.tumT >= 0 && was < 0) { if (over === 'lee') leeT++; else { tumbles++; if (!(B.slopeW(b.p[0], b.p[1], b.p[2]) > 0.6 || b.lift < 0)) outside++; } }
      was = b.tumT;
      jump = Math.max(jump, Math.abs(b.tum - b.tum0)); bank = Math.max(bank, Math.abs(b.phi));
    }
  }
  console.log(`# crow tumbles: ${tumbles} over windward faces in ${(inLift / 20).toFixed(0)} s in strong lift, ${outside} begun outside it; over lee ground ${leeT} in ${(leeN / 20).toFixed(0)} s; the roll at most ${jump.toFixed(3)} rad a step (bound ${MAXD.toFixed(3)}); its flight's bank at most ${(bank * 180 / Math.PI).toFixed(0)} deg`);
  assert.ok(inLift > 20 * 60 && tumbles >= 4, `${tumbles} tumbles in ${(inLift / 20).toFixed(0)} s of strong lift`);
  assert.equal(outside, 0, `${outside} tumbles begun outside a rim's lift`);
  assert.ok(leeN > 20 * 60, 'too little lee flight');
  assert.equal(leeT, 0, `${leeT} tumbles over lee ground`);
  assert.ok(jump <= MAXD, `the drawn roll jumped ${jump.toFixed(3)} rad in a step`);
  assert.ok(bank <= 40 * Math.PI / 180 + 1e-6, `a crow's flight banked ${(bank * 180 / Math.PI).toFixed(0)} deg`);
});

/* (physics #29, the hub 2026-11-25) one wind: a flying bird is carried by the air's own wind where it is, at its height over
   the ground (the log law, as the host's wind at that height) and in the one gust field (as the host's gust at its place),
   never a wind of the birds' own nor a per-bird jitter: two birds a few metres apart feel nearly the same gust, two far apart
   don't. A landing bird keeps the step's one wind (its approach is planned in it) */
test('one wind: a bird is carried by the air at its own height and place, gusts shared by near birds', () => {
  const W = [5 * Math.SQRT1_2, 5 * Math.SQRT1_2];
  let n = 0, worst = 0, landing = 0, landOff = 0; const near = [], far = [], NEAR = gustFine(Math.hypot(W[0], W[1]));   // (near: under the gust field's finest scale, where one air must agree; past it the field itself varies (the hub, 2026-12-02: crossing skeins put pairs 6-8 m apart, over the 4 m it varies across))
  for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.wind = W;
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); const H = sim.host, ref = [0, 0, 0];
    for (let k = 0; k < 60 * 20; k++) {
      sim.step(); if (k % 10) continue;
      const B = sim.B.BIRDS; let tNow = -1; for (const b of B) tNow = Math.max(tNow, b.stT);
      for (const b of B) {
        if (b.st !== 'fly' || b.stT !== tNow || b.cs) continue;   // (stepped this step, finely: a coarse flock's wind is read at its own steps)
        if (b.P) { landing++; if (Math.hypot(b.wx - W[0], b.wz - W[1]) > 1e-9) landOff++; continue; }
        const q = b.pp, hg = Math.max(2, q[1] - groundAt(q[0], q[2])); H.wind(ref, hg); const U = Math.hypot(ref[0], ref[2]), Uw = Math.hypot(W[0], W[1]), g = H.gust(q[0] + W[0] * (1 / 20), q[2] + W[1] * (1 / 20), hg), k2 = U > 0 ? 1 + g / U : 1;
        worst = Math.max(worst, Math.hypot(b.wx - ref[0] * k2, b.wz - ref[2] * k2)); n++;
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], c = B[j]; if (a.st !== 'fly' || c.st !== 'fly' || a.P || c.P || a.stT !== tNow || c.stT !== tNow || a.cs || c.cs) continue;   // (both stepped this step, finely, as the check above reads them: a coarse flock's held birds keep the wind of their last step, and crossings far off are such flocks, PR C)
        const d = Math.hypot(a.p[0] - c.p[0], a.p[2] - c.p[2]), dg = Math.hypot(a.wx - c.wx, a.wz - c.wz);
        if (Math.abs(a.p[1] - c.p[1]) > 5) continue;
        const hm = 0.5 * (a.p[1] - groundAt(a.p[0], a.p[2]) + c.p[1] - groundAt(c.p[0], c.p[2])), gs = Math.exp(-1.5 * Math.max(hm, 0) / 1500);   // (the gust field's strength at their height over the ground (sim.mjs: 0.26 U, falling over the 1.5 km layer): pairs compared at matched height, each in units of its own air's gusts, as the air 120 m up, where the crossings fly, is half again as gusty as 500 m up, the hub's ruling of 2026-12-02)
        if (d < NEAR) near.push([dg, gs]); else if (d > 300) far.push([dg, gs]);
      }
    }
  }
  const med = (v) => { v.sort((x, y) => x - y); return v[v.length >> 1]; };
  /* near against far at matched height: each pair's difference in units of its own air's gust strength */
  const nearAll = near.map((q) => q[0]), farAll = far.map((q) => q[0]), nNear = near.length, nFar = far.length;
  const ratio = med(near.map((q) => q[0] / q[1])) / med(far.map((q) => q[0] / q[1]));
  console.log(`# one wind: ${n} flying birds checked, off the air's own wind at their height and place by at most ${worst.toExponential(1)} m/s; ${landing} landing, ${landOff} off the step's wind; birds under ${NEAR.toFixed(1)} m apart differ by a median ${med(nearAll).toFixed(3)} m/s (${nearAll.length} pairs), over 300 m apart ${med(farAll).toFixed(3)} m/s (${farAll.length})` + `; at matched height (each in its own air's gusts): ${ratio.toFixed(3)} of the far pairs' (${nNear} near, ${nFar} far)`);
  assert.ok(n > 2000, 'too few flying birds');
  assert.ok(worst < 1e-6, `a bird carried off the air's own wind by ${worst.toExponential(1)} m/s`);   // (read where its step began and, the sim's clock being a step on, U dt downwind in the carried field)
  assert.equal(landOff, 0, `${landOff} landing birds off the step's one wind`);
  assert.ok(nNear >= 200 && nFar > 60, `too few pairs: ${nNear} near (under ${NEAR.toFixed(1)} m), ${nFar} far`);
  assert.ok(ratio < 0.3, `near birds' winds differ by ${ratio.toFixed(3)} of far ones' at matched height: a per-bird jitter, not one gust field`);
});
/* (comfort moves) once a landing a rouse, soon after it; once it has stayed 20 s one wing-stretch, never sooner
   nor by a roosting crow, nor on the name (the hub, 2026-12-10 09:44Z and 13:08Z: comfort moves stay on the links; raised
   or shaken out on the name its wings stand in the strokes); never two of either in one stay. Natural scenes in four skies.
   Standing up (the owner, 2026-12-25), it stretches facing any way: every long stay off the name and the roost stretches
   (seated, it waited while it faced within 35 deg of end-on, where its stretched wings stood as an upright Y, #652).
   (The hub, 2026-12-26 21:33Z: ledges on every word, birds roosting) none on the sentence or the credit either, as on the
   name: a wing raised there stands into the line above (264); and a stay in which it roosted is a roost's, no stretch in
   it (264: no act while roosting) */
test('comfort moves: one rouse each landing, one stretch on a long stay, never more', () => {
  let stays = 0, rouses = 0, noRouse = 0, twice = 0, shortW = 0, roostW = 0, longStays = 0, stretched = 0, nameW = 0, nameR = 0, longStretched = 0;
  /* the natural visits in four skies, and gulls sent to the links by day (the links now 10 ledges of the page's 134: the
     visits alone land on them a few times, 10 stays in the twelve) */
  const runs = [];
  for (const sky of ['afterglow', 'bluehour', 'day', 'moonlit']) for (let seed = 1; seed <= 3; seed++) runs.push(['natural', sky, seed, '960x600', 6 * 60]);
  for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 16; seed++) runs.push(['perch', 'day', seed, size, 60]);
  for (const [name, sky, seed, size, secs] of runs) {
    const sc = SCENES[name](seed, size); sc.opt.sky = sky; sc.opt.dt = 1 / 20; sc.opt.draw = null;
    const sim = makeSim(sc.opt); if (name === 'perch') landOn(sim, seed, ['link']); sc.setup(sim); const per = new Map();
    for (let k = 0; k < secs * 20; k++) {
      sim.step(); const t = sim.t;
      for (const b of sim.B.BIRDS) {
        const P = b.P; if (b.st !== 'perch' || !P) continue;
        let c = per.get(P); if (!c) per.set(P, c = { r: new Set(), w: new Set(), tt: P.tt, last: t, early: 0, name: P.kind === 'name' || P.kind === 'line' || P.kind === 'credit', roost: b.kind === 'crow' && P.kind !== 'pointer' && ['moon', 'glow', 'blue'].includes(sim.B.skyCls()) });
        c.last = t; if (P.roOn) c.roost = true; const A = P.act; if (A) (A.k === 'rouse' ? c.r : c.w).add(A); if (A && A.k === 'wings' && A.t0 - P.tt < 20) c.early++;
        if (A && A.k === 'wings' && ((sim.B.skyCls && b.kind === 'crow' && ['moon', 'glow', 'blue'].includes(sim.B.skyCls()) && P.kind !== 'pointer') || P.roOn)) roostW++;
      }
    }
    for (const c of per.values()) {
      if (c.last - c.tt < 3.2) continue;   // (a stay over 3.2 s: its rouse is due 1-2.5 s down and lasts 0.8 s, unless a startle or a leave came first)
      if (c.name) { if (c.w.size) nameW++; if (c.r.size) nameR++; continue; }
      stays++; rouses += c.r.size; if (!c.r.size) noRouse++; if (c.r.size > 1 || c.w.size > 1) twice++;
      if (c.early) shortW++; if (c.last - c.tt > 21.6 && !c.roost) { longStays++; if (c.w.size) longStretched++; } if (c.w.size) stretched++;
    }
  }
  console.log(`# comfort moves: ${stays} stays over 3.2 s, ${rouses} rouses (${noRouse} stays without one); ${stretched} stretches over ${longStays} stays over 21.6 s (roosts, the name and the small text but the links aside); twice in a stay ${twice}, a stretch before 20 s down ${shortW}, by a roosting crow ${roostW}; on the name and the small text but the links (not counted above) ${nameW} stretches, ${nameR} rouses`);
  assert.ok(stays > 40, 'too few stays');
  assert.ok(noRouse <= 0.1 * stays, `${noRouse} of ${stays} stays had no rouse`);
  assert.equal(twice, 0, 'a stay with two rouses or two stretches');
  assert.equal(shortW, 0, 'a stretch before 20 s on the perch');
  assert.ok(longStays > 0 && longStretched >= 0.95 * longStays, `only ${longStretched} stretches over ${longStays} stays over 21.6 s (roosts and the name aside)`);
  assert.equal(roostW, 0, 'a roosting crow stretched');
  assert.equal(nameW, 0, 'a bird on the name, the sentence or the credit stretched');
  assert.equal(nameR, 0, 'a bird on the name, the sentence or the credit roused');
});

/* (the hub, 2026-12-09) a flock going down into the sea of cloud is not a passing flock: no perched bird leaves to join
   one (click 12's gull left its letter for a sinking pair 197 m off and 30 m inside the cloud; on main, 2 of 7 joins from
   a perch in the life, click, perch and natural scenes went into a sinking flock, life seed 5 at both sizes) */
test('a perched bird never leaves to join a flock going down into the cloud', () => {
  let joins = 0, sink = 0, at = '';
  for (const size of SIZES) for (const seed of [...new Set([...Array.from({ length: N }, (_, i) => i + 1), 5])]) {
    const sc = SCENES.life(seed, size), sim = makeSim(sc.opt), tags = sc.setup(sim) || [], st = new Map();
    sim.run(sc.secs, () => {
      if (sc.each) sc.each(sim, tags);
      for (const b of sim.B.BIRDS) { const s0 = st.get(b); st.set(b, b.st);
        if (s0 === 'perch' && b.st !== 'perch' && b.F && b.F.m.length > 1) { joins++; if (b.F.goal && b.F.goal.k === 'sink') { sink++; at = `${size} seed ${seed} t ${sim.t.toFixed(1)}`; } } }
    });
  }
  console.log(`# joins from a perch: ${joins}; into a flock going down into the cloud: ${sink}${at ? ' (' + at + ')' : ''}`);
  assert.equal(sink, 0, `a perched bird joined a sinking flock (${at})`);
});
/* (the hub, 2026-12-09) and the net: a bird of a sinking flock is taken out once it is hidden in the cloud, however its
   flock straggles; here each sink scene's second gull is held 30 m over the cloud's top, so the flock is never wholly
   hidden (as click 12's straggler kept its pair flying inside the cloud to the patch's edge, out in clear air at once) */
test('a bird of a sinking flock is taken out once hidden in the cloud, however its flock straggles', () => {
  let hiddenSteps = 0, taken = 0, at = '';
  for (const size of SIZES) for (let seed = 1; seed <= Math.max(N, 3); seed++) {
    const sc = SCENES.sink(seed, size), sim = makeSim(sc.opt), [a, s] = sc.setup(sim), B = sim.B; let seen = 0;
    sim.run(90, () => {
      if (B.BIRDS.includes(s)) s.p[1] = Math.max(s.p[1], B.hideTop(s.p[0], s.p[2]) + 30);   // (the straggler, held over the cloud)
      if (B.BIRDS.includes(a) && B.hidden(a)) { if (++seen > 1) { hiddenSteps++; at = `${size} seed ${seed} t ${sim.t.toFixed(1)}`; } }
    });
    if (seen && !B.BIRDS.includes(a)) taken++;
  }
  console.log(`# sinking pairs, the second held over the cloud: the first taken out once hidden ${taken} times; steps it flew on hidden after its first ${hiddenSteps}`);
  assert.ok(taken >= 2, `only ${taken} hidden birds taken out`);
  assert.equal(hiddenSteps, 0, `a sinking bird flew on hidden in the cloud (${at})`);
});
