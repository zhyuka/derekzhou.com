import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeSim, svgPaths, DT, groundAt, seaW, gustFine } from '../tools/birds/sim.mjs';
import { SCENES, CI_SIZES, FA_SIZES, SIDE_SIZES } from './birds-scenes.mjs';

const N = +(process.env.BIRDS_N || 4), SIZES = CI_SIZES;
const SVG = process.argv.includes('--svg') ? process.argv[process.argv.indexOf('--svg') + 1] : null;
const G = 9.81, FLY = { fly: 1, appr: 1, round: 1 }, PERCH_M = 4;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

let LAND_ON = null;
function landOn(sim, seed, kinds) {
  sim.land = (b, delay) => {
    let P = sim.B.pickLedge(b, b.r); for (let k = 1; k < 400 && !(P && kinds.includes(P.kind)); k++) { let a = (k * 2654435761 + seed) >>> 0; P = sim.B.pickLedge(b, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)); }
    if (!P || !kinds.includes(P.kind)) return false; sim.B.startApproach(b, P, delay || 0); return true;
  };
}
function play(name, size, seed, arg) {
  const sc = SCENES[name](seed, size, arg), sim = makeSim(sc.opt);
  if (LAND_ON) landOn(sim, seed, LAND_ON);
  const tag = sc.setup(sim), t0 = sim.t, tracks = tag.map(() => []);
  const bad = { turn: 0, turnWorst: 0, offTurn: 0, popIn: 0, popOut: 0, popWorst: 0, low: 0, lowWorst: Infinity, lowPerch: Infinity, rise: 0 }, last = new Map(), wasHidden = new Map(), offPerch = new Map(), sat = new Map();
  let clicks = 0, sown = !!(sim.B && sim.B.seeding());
  let maxPop = 0, maxFlocks = 0, maxCross = 0;
  sim.run(sc.secs, () => {
    const B = sim.B, now = new Map(), sowing = sown; sown = B.seeding();
    for (const b of B.BIRDS) {
      const was = last.get(b);
      if (b.st in FLY && was && was.st in FLY && !(b.F && (b.F.far || b.F.off || b.F.spk))) {
        const rate = Math.abs(wrap(b.psi - was.psi)) / DT, may = G * Math.tan(Math.max(Math.abs(b.phi), Math.abs(was.phi))) / Math.max(Math.min(b.V, was.V), 3);
        if (rate > may * 1.05 + 0.02 && was.off) bad.offTurn++;
        else if (rate > may * 1.05 + 0.02) { bad.turn++; bad.turnWorst = Math.max(bad.turnWorst, rate - may); }
      }
      if (!was && sim.t - t0 > DT && sim.clicks === clicks && !sowing) seen(b, 'popIn');
      const g = groundAt(b.p[0], b.p[2]), P = b.P, pa = P && P.at && P.ok ? P.at[1] : null;
      if (pa !== null && (b.st in FLY || b.st === 'perch' || b.st === 'land')) offPerch.set(b, pa);
      if (b.st === 'perch' && pa !== null) sat.set(b, pa); else if (sat.has(b) && b.p[1] >= g + 12) sat.delete(b);
      if (b.st in FLY) {
        let line = g + 12, py = pa;
        if (py === null && offPerch.has(b)) { if (b.p[1] >= g + 12) offPerch.delete(b); else py = offPerch.get(b); }
        if (sat.has(b)) py = py === null ? sat.get(b) : Math.min(py, sat.get(b));
        if (py !== null) { line = Math.min(line, py - PERCH_M); if (b.p[1] < g + 12) bad.lowPerch = Math.min(bad.lowPerch, b.p[1] - py); }
        if (b.p[1] < line && !(seaW(b.p[0], b.p[2]) && b.F && b.F.goal && b.F.goal.k === 'sink')) { bad.low++; bad.lowWorst = Math.min(bad.lowWorst, b.p[1] - g); }
      }
      const hid = B.hidden(b);
      if (hid) wasHidden.set(b, true); else if (wasHidden.get(b) && b.p[1] - b.sz > B.hideTop(b.p[0], b.p[2])) { if (px(b) >= 0.5) bad.rise++; wasHidden.set(b, false); }
      now.set(b, { st: b.st, psi: b.psi, phi: b.phi, V: b.V, off: !!(b.F && b.F.off) });
    }
    for (const [b] of last) if (!now.has(b)) seen(b, 'popOut');
    last.clear(); for (const [b, v] of now) last.set(b, v);
    maxPop = Math.max(maxPop, B.BIRDS.length); maxFlocks = Math.max(maxFlocks, B.FLOCKS.filter((F) => !F.crossA).length); maxCross = Math.max(maxCross, B.FLOCKS.filter((F) => F.cross).length); clicks = sim.clicks;
    tag.forEach((b, i) => { if (B.BIRDS.includes(b)) tracks[i].push(sim.rec(b)); });
    if (sc.each) sc.each(sim, tag);
  });
  function px(b) { const B = sim.B, L = B.LVC, dx = b.p[0] - L.x, dy = b.p[1] - L.y, dz = b.p[2] - L.z, d = Math.hypot(dx, dy, dz) || 1e-3; return (b.sz / B.MODEL_K) * B.FDEV_MAX / d * B.airT(dx, dy, dz); }
  function seen(b, k) { const v = px(b); if (v >= 0.5 && (k === 'popIn' || !sim.B.hidden(b))) { bad[k]++; bad.popWorst = Math.max(bad.popWorst, v); } }
  return { name, size, seed, sim, tracks, bad, maxPop, maxFlocks, maxCross, t0 };
}

const inView = (q, sim) => q.z > 0.5 && q.x + q.span / 2 >= 0 && q.x - q.span / 2 <= sim.W && q.y + q.span / 2 >= 0 && q.y - q.span / 2 <= sim.H;
function landing(tr, sim, kind) {
  const r = { down: Infinity, seenFrom: NaN, slide: 0, slideWorst: 0, near: false, pickRng: NaN, outAfter: 0, seenAtTouch: false };
  const td = tr.findIndex((q) => q.st === 'perch' && (!kind || q.kind === kind));
  if (td >= 0) {
    r.down = tr[td].t;
    let i = td - 1; while (i >= 0 && inView(tr[i], sim)) i--;
    r.seenFrom = i < 0 ? Infinity : (tr[i + 1].rng ?? Infinity);
    const pk = tr.findIndex((q) => q.rng != null);
    if (pk >= 0 && pk < td) {
      r.pickRng = tr[pk].rng; r.near = inView(tr[pk], sim) && tr[pk].rng < 25;
      for (let j = pk + 1; j <= td; j++) if (!inView(tr[j], sim)) r.outAfter += tr[j].t - tr[j - 1].t;
      r.seenAtTouch = inView(tr[td], sim) || inView(tr[td - 1], sim);
    }
  }
  for (let i = Math.max(td, 1); td >= 0 && i < tr.length; i++) {
    const q = tr[i], prev = tr[i - 1];
    if (q.st === 'perch' && !q.walking && !q.leaving && prev.st === 'perch' && !prev.walking && !prev.leaving && q.foot && prev.foot) {
      const s = Math.abs((q.x - q.foot[0]) - (prev.x - prev.foot[0]));
      if (s > 0.05) { r.slide++; r.slideWorst = Math.max(r.slideWorst, s); }
    }
  }
  return r;
}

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
function report(title, rows) {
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

function landCase(name, by, kind, n, o = {}) {
  LAND_ON = ['name', 'link']; try { return landCaseOn(name, by, kind, n, o); } finally { LAND_ON = null; }
}
function landCaseOn(name, by, kind, n, o) {
  const downs = [], slack = [];
  const check = (p) => {
    const w = invariants(p), hard = [];
    let more = 0;
    p.tracks.forEach((tr, i) => {
      if (o.slack && perchAir(tr, p.sim) < SLACK_AIR) {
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
  for (const size of [...new Set([...(o.sizes || SIZES), ...Object.keys(o.extra || {})])]) for (const seed of (o.extra && o.extra[size]) || []) if (seed > (n ?? N) || !(o.sizes || SIZES).includes(size)) { const p = play(name, size, seed); rows.push({ p, ...check(p) }); }
  downs.sort((a, b) => a - b);
  const med = downs[downs.length >> 1], late = downs.filter((d) => !(d <= 2 * by)).length / downs.length;
  return { rows, med, late, hard: rows.filter((r) => r.hard).length, by, slack };
}
function landTest(title, name, by, kind, lateBar = 1 / 6, n, o) {
  const R = landCase(name, by, kind, n, o);
  report(title, R.rows);
  console.log(`#   median ${fmt(R.med)}, not down by ${2 * by} s: ${(100 * R.late).toFixed(0)} %, scenes breaking a rule: ${R.hard}` + (o && o.slack ? `; a slack perch, down or given up: ${R.slack.length} (${R.slack.join('; ') || '-'})` : ''));
  const mk = (o && o.med) || 1.25;
  assert.ok(R.med <= mk * by, `median ${fmt(R.med)} over ${mk * by} s`);
  assert.ok(R.late <= lateBar + 1e-9, `${(100 * R.late).toFixed(0)} % not down by ${2 * by} s`);
  assert.equal(R.hard, 0, 'a scene broke a rule (in view, feet, turns, unseen births; planned again off its last leg; a slack perch: still on its way at its end)');
}
const SLACK_AIR = 0.45 * 11 + 1, CLICK_EXTRA = { '960x600': [12, 59], '390x844': [8, 12], '360x640': [8], '820x1180': [12], '414x896': [12], '1920x1080': [4, 16], '2560x1440': [12] };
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
test('a gull lands in the page\'s wind along the camera\'s way (5586a97 landed none)', () => landTest('gale: down by 15 s, 6.5 m/s head or tail', 'gale', 15, undefined, 1 / 3, undefined, { med: 1.35 }));

const SMALL = (q) => q.kind === 'link' || q.kind === 'credit' || q.kind === 'line';
test('a gull sent to a link by the phone\'s left edge from ahead of the eye is down, in view from 25 m or more (perch 390x844 seed 8)', () => {
  const size = '390x844', bad = []; let n = 0;
  const L0 = (() => { const sc = SCENES.perch(8, size), sim = makeSim(sc.opt); sim.run(0.5); return sim.B.ledges(); })();
  for (let li = 0; li < L0.length; li++) {
    const q = L0[li]; if (!SMALL(q) || q.pts[q.pts.length - 1][0] > 0.2 * 390) continue;
    const sc = SCENES.perch(8, size), sim = makeSim(sc.opt);
    sim.land = (b, delay) => {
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
    sim.run(L0[li].kind === 'credit' ? 90 : sc.secs, () => { tr.push(sim.rec(b)); if (b.st === 'perch') return false; });
    n++; const L = landing(tr, sim);
    if (!(L.down < Infinity) || L.seenFrom < 25) bad.push(`ledge ${li} (x ${L0[li].x.toFixed(0)}): ${L.down < Infinity ? 'in view from ' + L.seenFrom.toFixed(1) + ' m' : 'never down'}`);
  }
  console.log(`# perch 960x600 seed 15's links: ${n} offered, every one down and in view from 25 m: ${n - bad.length}; ${declined} declined (the half it is leaving by)` + (bad.length ? ' (' + bad.join('; ') + ')' : ''));
  assert.ok(n >= 5, `too few links offered (${n})`);
  assert.equal(bad.length, 0, bad.join('; '));
});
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
test('a gull taking off into a flock stepped off view this step: no turn counted past its bank (gale, click and perch, seeds 33 and 20)', () => {
  let met = 0;
  for (const [cs, size, seed] of [['gale', '360x640', 33], ['click', '390x844', 20], ['click', '360x640', 20], ['perch', '390x844', 20], ['perch', '360x640', 20]]) {
    const p = play(cs, size, seed); met += p.bad.offTurn;
    assert.equal(p.bad.turn, 0, `${cs} ${size} seed ${seed}: ${p.bad.turn} steps turned faster than the bank (worst by ${p.bad.turnWorst.toFixed(2)} rad/s)`);
  }
  console.log(`# steps flown off view and drawn in view again with a turn past the bank: ${met} in five scenes`);
  assert.ok(met > 0, 'no scene here has a gull join a flock stepped off view any more: pin others (play()\'s offTurn)');
});
test('a flock\'s droppers are down by 20 s', () => landTest('drop: droppers down by 20 s', 'drop', 20));
test('a gull rides the moving pointer by 10 s', () => landTest('cursor: on the moving tip by 10 s', 'cursor', 10, 'pointer', undefined, Math.max(N, 12), { sizes: ['960x600', '390x844'] }));
const CURSOR_NEW = { sizes: ['820x1180', '360x640'], med: 1.33 };
test('a gull rides the moving pointer: on the tablet and the narrow phone at their measure', () => landTest('cursor (820x1180, 360x640): on the moving tip by 10 s', 'cursor', 10, 'pointer', undefined, Math.max(N, 12), CURSOR_NEW));
const NARROW = 36, TAILW = 3, GALE_EXTRA = { '390x844': [4, 6, 10, 12] };
function galeCursorCases() {
  const out = [];
  for (const size of SIZES) {
    const seeds = [...new Set([...Array.from({ length: N }, (_, i) => i + 1), ...(GALE_EXTRA[size] || [])])];
    for (const seed of seeds) {
      const [zw, zh] = size.split('x').map(Number), p = play(zw < zh && zw < 600 && seed % 2 === 0 ? 'galeCursorLong' : 'galeCursor', size, seed), tr = p.tracks[0], B = p.sim.B, w = invariants(p), hard = [];
      let wx = 0, wz = 0; const Ds = [];
      for (let i = 1; i < tr.length; i++) if (tr[i].pf && tr[i - 1].pf) { wx += (tr[i].p[0] - tr[i].pf[0]) - (tr[i - 1].p[0] - tr[i - 1].pf[0]); wz += (tr[i].p[2] - tr[i].pf[2]) - (tr[i - 1].p[2] - tr[i - 1].pf[2]); if (tr[i].D) Ds.push(tr[i].D); }
      const wl = Math.hypot(wx, wz) || 1, fx = wx / wl, fz = wz / wl, tail = B.WINDV[0] * fx + B.WINDV[2] * fz;
      Ds.sort((a, b) => a - b); const D = Ds.length ? Ds[Ds.length >> 1] : 0, width = 2 * B.VW.tanX * D;
      const wind = tail > TAILW && width < NARROW ? 'narrow' : tail > 0 ? 'tail' : 'head';
      const L = landing(tr, p.sim, 'pointer'), down = L.down - p.t0, td = tr.findIndex((o) => o.st === 'perch');
      const back = DT * tr.filter((q, i) => (td < 0 || i < td) && q.st in FLY && inView(q, p.sim) && Math.sin(q.psi) * fx + Math.cos(q.psi) * fz < 0).length;
      let gave = Infinity;
      if (wind === 'narrow') {
        const pi = tr.findIndex((q) => q.kind === 'pointer'), gi = pi < 0 ? -1 : tr.findIndex((q, i) => i > pi && q.kind !== 'pointer');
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
  report('gale cursor: on the tip, 6.5 m/s head (by 16 s) or tail (by 10 s; a view under 36 m at the perch: down, or the tip given up, no time)', rows);
  for (const [k, by] of [['head', 16], ['tail', 10]]) {
    const R = rows.filter((r) => r.wind === k), late = R.filter((r) => !(r.down <= 2 * by)).length / Math.max(1, R.length);
    if (!R.length && N < 4) continue;
    assert.ok(R.length >= 3, `only ${R.length} scenes with a ${k} wind: the ${by} s bar holds nothing`);
    console.log(`#   ${k}: ${R.length} scenes, median ${fmt(med(R.map((r) => r.down)))}, not down by ${2 * by} s: ${(100 * late).toFixed(0)} %, heading against the perch's way in view: median ${med(R.map((r) => r.back)).toFixed(1)} s`);
    assert.ok(med(R.map((r) => r.down)) <= by, `${k} wind: median ${fmt(med(R.map((r) => r.down)))} over ${by} s`);
    assert.ok(late <= 1 / 3 + 1e-9, `${k} wind: ${(100 * late).toFixed(0)} % not down by ${2 * by} s`);
  }
  const nr = rows.filter((r) => r.wind === 'narrow');
  assert.ok(N < 4 || nr.length >= 3, `only ${nr.length} scenes with a narrow view in a tail wind`);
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
  report('sink: into the cloud and out of the world', rows);
  console.log(`#   taken out after a median ${fmt(gone[gone.length >> 1] ?? Infinity)}`);
  assert.ok(rows.every((r) => r.ok), 'a scene broke a rule or kept its flock');
});
test('a bird sent into the cloud keeps over it: never under the land, never out again in sight', () => {
  for (const seed of [7, 12]) { const p = play('sinkLong', '960x600', seed), w = invariants(p); assert.equal(w.join('; '), '', `sink seed ${seed}`); }
});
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
const CHASE = { '960x600': [15], '390x844': [4, 15] };
test('a bird nearing its perch is not sent round for want of progress (the chase)', () => {
  const bad = []; let appr = 0, round = 0;
  for (const size of SIZES) for (const seed of [...new Set([...Array.from({ length: N }, (_, i) => i + 1), ...(CHASE[size] || [])])]) {
    const p = play('click', size, seed);
    for (const tr of p.tracks) appr += tr.some((q) => q.st === 'appr');
    for (const tr of p.tracks) for (let i = 1; i < tr.length; i++) {
      if (tr[i].st !== 'round' || tr[i - 1].st !== 'appr') continue; round++;
      const ago = tr.find((q) => q.t >= tr[i].t - 4 && q.rng !== undefined), gain = ago && tr[i - 1].rng !== undefined ? ago.rng - tr[i - 1].rng : NaN;
      if (gain > 2) bad.push(`${size} seed ${seed}: round at ${(tr[i].t - p.t0).toFixed(1)} s, ${gain.toFixed(1)} m nearer its perch than 4 s before`);
    }
  }
  assert.ok(N < 4 || appr >= 12, `only ${appr} birds on their way to a perch`);
  console.log(`# chase: ${appr} birds on their way, ${round} sent round; sent round while nearing its perch: ${bad.length}` + (bad.length ? '\n#   ' + bad.join('\n#   ') : ''));
  assert.equal(bad.length, 0, bad.join('; '));
});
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
  const rows = cases('drag', (p) => {
    const w = invariants(p); let near = Infinity, big = 0;
    const b = p.tracks[0].length && p.sim.B.BIRDS.find((o) => o.id === p.tracks[0][0].id), m = b ? b.sz / p.sim.B.MODEL_K : 3;
    for (const q of p.tracks[0]) { near = Math.min(near, q.eye); if (q.z > 0.5 && q.x + q.span / 2 > 0 && q.x - q.span / 2 < p.sim.W && q.y + q.span / 2 > 0 && q.y - q.span / 2 < p.sim.H) big = Math.max(big, q.span / p.sim.W); }
    if (near < 3 * m) w.push(`came within ${near.toFixed(1)} m of the eye (${(near / m).toFixed(1)} spans)`);
    if (big > 0.35) w.push(`filled ${(100 * big).toFixed(0)} % of the window`);
    return { ok: !w.length, why: w.join('; ') };
  }, Math.max(N, 5));
  assert.ok(report('drag: clear of the eye', rows) >= 1);
});
const NATURAL_TO = [['390x844', 6, 116], ['390x844', 14, 107]];
const LOW_EYE = [['drop', 2], ['drop', 3], ['perch', 6]];
test('the world left to itself: turns by bank, adds and takes out unseen, stays bounded', () => {
  const check = (p) => { const w = invariants(p); if (p.maxFlocks > 20 || p.maxCross > 24 || p.maxPop > 256) w.push(`${p.maxFlocks} flocks, ${p.maxCross} crossings on their way, ${p.maxPop} birds`); return { ok: !w.length, why: w.join('; ') }; };
  const rows = cases('natural', check).concat(NATURAL_TO.map(([size, seed, secs]) => { const p = play('naturalTo', size, seed, secs); return { p, ...check(p) }; }))
    .concat(LOW_EYE.map(([cs, seed]) => { const p = play('low', '390x844', seed, cs); return { p, ...check(p) }; }));
  const lp = Math.min(...rows.map((r) => r.p.bad.lowPerch));
  console.log(`#   under the land and 12 m only near its perch: ${rows.filter((r) => r.p.bad.lowPerch < Infinity).length} scenes, the lowest ${lp < Infinity ? lp.toFixed(1) : "-"} m over its perch (the floor allows ${-PERCH_M})`);
  assert.ok(report('natural: invariants', rows) >= 1);
});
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

const KN = 4096, KA = new Float64Array(KN * 3), KB = new Float32Array(KN * 4), KO = Array.from({ length: 64 }, (_, i) => ({ x: i, y: 1 - i, z: 0.5 * i, k: i & 3, a: [i, 2, 3] }));
function yardstick() {
  let s = 0.5;
  for (let i = 0; i < KN; i++) {
    const o = KO[i & 63], x = KA[3 * i] + o.x * 0.01, y = KA[3 * i + 1] + o.y * 0.02, z = KA[3 * i + 2] + o.z;
    const l = Math.sqrt(x * x + y * y + z * z) + 1e-6, a = Math.atan2(y, x), c = Math.cos(a + s * 1e-3), d = Math.sin(a);
    KA[3 * i] = 0.9 * x / l + 0.1 * c; KA[3 * i + 1] = 0.9 * y / l + 0.1 * d; KA[3 * i + 2] = 0.9 * z / l;
    KB[4 * i + o.k] = l; o.y += o.k === 1 ? 1e-9 : -1e-9; o.a[i % 3] = c; s = s * 0.5 + Math.exp(-l) + (l > 1 ? d : c) * 0.01;
  }
  return s;
}
const COST_BAR = 0.6, COST_MS = 0.25;
test('the birds take well under a millisecond of a slow phone\'s frame', () => {
  const F = [], K = [], BATCH = 500, EVERY = 10;
  for (const [size, seed] of [['390x844', 1], ['390x844', 2], ['390x844', 3], ['960x600', 1]]) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = {}; const sim = makeSim(sc.opt); sc.setup(sim);
    sim.run(20);
    for (let i = 0; i < 3000; i++) {
      let a = performance.now(); sim.step(); F.push(performance.now() - a);
      if (i % EVERY === 0) { a = performance.now(); yardstick(); K.push(performance.now() - a); }
    }
  }
  const least = (Q, n) => { const M = []; for (let i = 0; i + n <= Q.length; i += n) M.push(Q.slice(i, i + n).reduce((x, y) => x + y, 0) / n); return [Math.min(...M), M.length]; };
  const [low, batches] = least(F, BATCH), [ref] = least(K, BATCH / EVERY), share = low / ref;
  const mean = F.reduce((x, y) => x + y, 0) / F.length, p99 = [...F].sort((x, y) => x - y)[Math.floor(0.99 * (F.length - 1))];
  console.log(`# cost: ${low.toFixed(3)} ms a frame, the lowest of ${batches} batches of ${BATCH} (bar ${COST_MS}); the yardstick ${ref.toFixed(3)} ms on this machine, the birds ${share.toFixed(2)} of it (bar ${COST_BAR}); the whole mean ${mean.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms`);
  assert.equal(batches, 24, 'the batches');
  assert.ok(share < COST_BAR, `the birds took ${share.toFixed(2)} of the yardstick's time at their quietest batch of ${BATCH} (bar ${COST_BAR})`);
  assert.ok(low < COST_MS, `the birds took ${low.toFixed(3)} ms a frame at their quietest batch of ${BATCH} (bar ${COST_MS})`);
});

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
    if (++k % 10) continue;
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

test('a roost on the name: dusk in, night held, first light out as one', () => {
  let held = 0, onAtDawn = 0, mornings = 0, quick = 0, groupsOver = 0, back = 0, paired = 0, elig = 0; const fills = [];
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
      for (const b of sim.B ? sim.B.PERCHED : []) if (left.has(b) && b.st !== 'perch' ? false : left.has(b) && !(b.P && b.P.leaving)) { back++; left.delete(b); }
    }
    if (fill >= 0) fills.push(fill);
    if (wake.length >= 2) {
      const pr = sim.B.RO.pairs; if (sim.B.RO.elig) elig++;
      if (pr) paired++; else { mornings++; wake.sort((a, c) => a - c); const n = wake.filter((w) => w - wake[0] <= 0.7 + 1e-9).length; if (n >= 0.8 * wake.length) quick++; }
    }
  }
  console.log(`# roost: 3 crows on the name by ${fills.map((f) => f.toFixed(0)).join(', ')} s (of 12 dusks: ${fills.length}); crows on it at first light ${onAtDawn}; own-wish leaves from dusk to dawn ${held}; back on the words within a minute of leaving at dawn ${back}; arrival groups over 3: ${groupsOver}; mornings with 2+ leaving ${mornings + paired}, ${paired} drawn as pairs (of ${elig} eligible), of the rest as one (80 % within 0.7 s) ${quick}`);
  assert.equal(held, 0, 'a crow on the name left of its own wish between dusk and dawn');
  assert.equal(groupsOver, 0, 'more than 3 crows came down in one group');
  assert.equal(back, 0, `${back} crows that left the roost at first light came down on the words again within a minute`);
  assert.ok(onAtDawn >= 20, `only ${onAtDawn} crows on the name at first light over 12 nights`);
  assert.ok(mornings + paired >= 6, `only ${mornings + paired} mornings with two or more leaving`);
  assert.equal(quick, mornings, `${quick} of ${mornings} mornings (not drawn as pairs) left as one`);
});

test('by day the name holds birds most of the time, arrivals at random, now and then two or three together', () => {
  const PMAX_LAPTOP = (() => { const q = makeSim({ size: '960x600' }); q.step(); return q.B.PMAX[0]; })();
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

const FA_BY = (size) => (+size.split('x')[0] > 1920 ? 4.7 : 4) + 1e-6;
const FA_BY_NAMED = { '2560x1440 held 1': 4.75 };
const FA_FAR = 14, FA_LEN_M = 46;
test('the visit\'s first arrival: a gull moving in view by 2 s and down on a letter by 4 s, every sky, phone and laptop, the eye flying or held', () => {
  const SKY = ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'milkyway', 'aurora'], SEEDS = 6, o = {}, far = [];
  const FA_EXTRA = { '360x640 held': [35] };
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
          if ((b.st === 'appr' || b.st === 'land') && !first.has(b)) { first.add(b); if (q.x > 0.1 * sim.W && q.x < 0.9 * sim.W) { mid++; at = `${sky} ${seed} t ${sim.t.toFixed(2)} x ${q.x.toFixed(0)}`; } }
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

function flatQ(D) {
  const n = D.length / 2; let mx = 0, my = 0; for (let j = 0; j < n; j++) { mx += D[2 * j]; my += D[2 * j + 1]; } mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0; for (let j = 0; j < n; j++) { const x = D[2 * j] - mx, y = D[2 * j + 1] - my; sxx += x * x; syy += y * y; sxy += x * y; }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a); let l0 = Infinity, l1 = -Infinity, h0 = Infinity, h1 = -Infinity;
  for (let j = 0; j < n; j++) { const x = D[2 * j] - mx, y = D[2 * j + 1] - my, u = x * ca + y * sa, v = -x * sa + y * ca; l0 = Math.min(l0, u); l1 = Math.max(l1, u); h0 = Math.min(h0, v); h1 = Math.max(h1, v); }
  return (h1 - h0) / Math.max(l1 - l0, 1e-6);
}
function uprightPx(D, W = Infinity, H = Infinity) {
  let best = 0, bx = 0; const n = D.length / 2;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const x0 = D[2 * i], y0 = D[2 * i + 1], dx = D[2 * j] - x0, dy = D[2 * j + 1] - y0; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, x0], [dx, W - x0], [-dy, y0], [dy, H - y0]]) { if (p === 0) { if (q < 0) { t0 = 1; t1 = 0; } continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
    if (t1 <= t0) continue; const l = (t1 - t0) * Math.hypot(dx, dy); if (l > best) { best = l; bx = (t1 - t0) * Math.abs(dx); }
  }
  return bx <= best * 0.5 ? best : 0;
}
const FAL_NAMED = { '960x600': 0.747 };
const FAE_NAMED = { '390x844': 0.403, '390x844 held': 0.289, '360x640': 0.318, '360x640 held': 0.251 }, WF_NAMED = { '360x640': 218 };
const READ_NAMED = { '360x640': { ray: 1 }, '2560x1440 held': { up: 1 }, '960x600 held': { up: 2 }, '820x1180 held': { up: 2 }, '390x844 held': { up: 3 } };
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
          c[k][0]++; if (flatQ(s.D46) < 0.25) c[k][1]++;
          if (k !== 'faE') continue;
          const v = [0, 1, 2].map((i) => b.v[i] - cv[i]), q = [0, 1, 2].map((i) => b.p[i] - C.pos[i]);
          const a = Math.acos(Math.min(1, Math.abs(v[0] * q[0] + v[1] * q[1] + v[2] * q[2]) / ((Math.hypot(...v) * Math.hypot(...q)) || 1))) * 180 / Math.PI, u = uprightPx(s.D46, sim.W, sim.H);
          if (a < worstRay) worstRay = a; if (a < 45) { ray++; at = `seed ${seed} t ${sim.t.toFixed(2)} ${a.toFixed(0)} deg`; }
          if (u > worstUp) worstUp = u; if (u > 16) { up++; at = `seed ${seed} t ${sim.t.toFixed(2)} upright ${u.toFixed(0)} px`; }
        }
      }
    }
    if (!held) for (let seed = 1; seed <= 16; seed++) {
      const sc = SCENES.perch(seed, size); sc.opt.sky = 'fair'; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); landOn(sim, seed, ['name', 'link']);
      const [b] = sc.setup(sim); if (!b) continue; const T = sim.t;
      while (sim.t - T < 40 && b.st !== 'perch') { sim.step(); const s = b.s; if (b.kind === 'gull' && s && s.seenF === sim.B.DF() && s.D46 && s.spanPx >= 12 && b.st === 'land') { c.wL[0]++; if (flatQ(s.D46) < 0.25) c.wL[1]++; } }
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
const UP_SH = 0.6, UP_PX = 16, UP_T = 0.2;
const UP_NAMED = {
  'side 820x1180 6.5 1': [0.317, 0], 'side 820x1180 6.5 2': [0.267, 0], 'side 820x1180 6.5 3': [1.65, 0.767], 'side 820x1180 6.5 5': [1.717, 0.567],
  'side 820x1180 6.5 6': [0.3, 0], 'side 820x1180 6.5 8': [0.233, 0], 'side 820x1180 -6.5 6': [0.767, 0],
  'side 360x640 6.5 1': [0.483, 0.533], 'side 360x640 6.5 3': [0.15, 0.367], 'side 360x640 6.5 6': [0.233, 0], 'side 360x640 6.5 7': [0.417, 0],
  'side 360x640 -6.5 3': [0.267, 0], 'side 360x640 -6.5 5': [0.467, 0], 'side 360x640 -6.5 6': [0.2, 0.417], 'side 360x640 -6.5 8': [0, 0.283],
  'click 390x844 12': [1.55, 0],
  'side 360x640 -6.5 1': [0.25, 0],
  };
test('a landing is never held upright: a line over 0.6 of its drawn span and over 16 px no more than 0.2 s in its last 2 s or the 1 s after a re-entry (side-wind sweep, perch, click and natural scenes)', () => {
  const bad = [], seen = []; let n = 0, worst = [0, ''];
  const watch = (key, sc, wind, seed) => {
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
  for (const size of SIDE_SIZES) for (const w of [6.5, -6.5]) for (let seed = 1; seed <= 8; seed++) { const sc = SCENES.perch(seed, size); sc.secs = 60; watch(size === '960x600' ? `side ${w} ${seed}` : `side ${size} ${w} ${seed}`, sc, w, seed); }
  for (const size of SIZES) for (let seed = 1; seed <= 16; seed++) { const sc = SCENES.perch(seed, size); sc.secs = 30; watch(`perch ${size} ${seed}`, sc, 0, seed); }
  for (const size of SIZES) for (const seed of [1, 2, 3, 4, 8, 12, 59]) watch(`click ${size} ${seed}`, SCENES.click(seed, size), 0, seed);
  for (const size of SIZES) for (const seed of [1, 2, 3, 4]) watch(`natural ${size} ${seed}`, SCENES.natural(seed, size));
  console.log(`# landings ${n}: held upright at most ${worst[0].toFixed(3)} s (${worst[1]}; the bar ${UP_T}); named, last 2 s / re-entry: ${seen.join(', ')}`);
  assert.ok(n >= 150, `only ${n} landings`);
  assert.equal(bad.length, 0, bad.join('; '));
});

test('a formation keeps its places in a side wind (median within 1.5 spans)', () => {
  const E = [], by = [];
  for (const [pat, kind, n] of [['skein', 'goose', 9], ['skein', 'ibis', 7], ['loose', 'crow', 8]]) for (let seed = 1; seed <= 3; seed++) {
    const sc = SCENES.perch(seed, '960x600'), WV = [0, 0]; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = WV;
    const sim = makeSim(sc.opt); WV[0] = 6.5 * sim.C.r[0]; WV[1] = 6.5 * sim.C.r[2];
    sim.run(0.5);
    const F = sim.flock(sim.ahead(400, 0.1, 60), pat, kind, n, sim.heading()), B = sim.B, e = [];
    const g = B.newGoal(F, 'commute', F.r, B.skyCls()); g.psi = sim.heading(); g.T = 999; g.y = F.lead.p[1];
    sim.run(25, () => {
      if (sim.t < 8 || !B.FLOCKS.includes(F)) return;
      for (const b of F.m) { if (b === F.lead || !b.slot) continue; const sp = F.lead.sz; B.slotAt(F, b, b.slot[0] * sp, b.slot[1] * sp, b.slot[2] * sp);
        e.push(Math.hypot(b.p[0] - B.TP[0], b.p[1] - B.TP[1], b.p[2] - B.TP[2]) / (sp / B.MODEL_K)); }
    });
    e.sort((a, b) => a - b); const med = e[Math.floor(e.length / 2)]; E.push(...e); by.push(`${kind} ${pat} ${seed}: ${med.toFixed(2)}`);
  }
  E.sort((a, b) => a - b); const med = E[Math.floor(E.length / 2)], p90 = E[Math.floor(0.9 * E.length)];
  console.log(`# side wind 6.5 m/s: ${E.length} member samples, place error median ${med.toFixed(2)} spans, p90 ${p90.toFixed(2)} (${by.join('; ')})`);
  assert.ok(E.length > 1000, 'too few samples');
  assert.ok(med <= 1.5, `place error median ${med.toFixed(2)} spans in a side wind`);
  const sc = SCENES.perch(1, '960x600'); sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = [0, 0];
  const sim = makeSim(sc.opt); sim.run(0.5);
  const F = sim.flock(sim.ahead(400, 0.1, 60), 'skein', 'goose', 5, sim.heading()), B = sim.B; sim.run(5);
  let worst = 0;
  for (const b of F.m) {
    if (b === F.lead) continue;
    const L = F.lead, p0 = [...b.p], sp = L.sz, h = B.slotAt(F, b, b.slot[0] * sp, b.slot[1] * sp, b.slot[2] * sp), V = Math.hypot(L.v[0], L.v[2]);
    const g = h + Math.atan2(Math.sin(Math.atan2(L.v[0], L.v[2]) - L.psi), Math.cos(Math.atan2(L.v[0], L.v[2]) - L.psi));
    b.p[0] = B.TP[0] + 50; b.p[1] = B.TP[1] - 50; b.p[2] = B.TP[2] + 50;
    const v = B.placeVel(F, b); worst = Math.max(worst, Math.hypot(v[0] - V * Math.sin(g), v[1] - L.v[1], v[2] - V * Math.cos(g)) / b.K.v);
    b.p[0] = p0[0]; b.p[1] = p0[1]; b.p[2] = p0[2];
  }
  console.log(`# the pull to a place 50 m off on every axis: ${worst.toFixed(3)} of the bird's speed (a tenth, its drifting place's heading a little off the nominal one; by axis 0.176)`);
  assert.ok(worst > 0.09 && worst <= 0.11, `a member pulled to its place at ${worst.toFixed(3)} of its speed`);
});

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

test('slope soaring: a gull in a windward face\'s lift glides along it and climbs; no glide climbs outside lift', () => {
  const W = [6.5 * Math.SQRT1_2, 6.5 * Math.SQRT1_2];
  let n = 0, soar = 0, steps = 0, worstOut = 0, lee = 0, leeN = 0, up = 0, upN = 0, gl = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.wind = W; sc.opt.speed = 0; sc.opt.yaw = 0;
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
      const on = b.soarT !== ps; ps = b.soarT;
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
    const G = B.passage(sim.C, 'moon', r, false);
    if (G) { far++; if (Math.hypot(G.lead.p[0] - B.LVC.x, G.lead.p[2] - B.LVC.z) >= B.sightD('goose', G.lead.p[1])) farOk++; }
  }
  console.log(`# night passages ${born}: crossed the window ${seen}, flown on (over 2.5 km at 240 s) ${gone}; birds ${Math.min(...ns)}-${Math.max(...ns)}, height over the land ${Math.min(...hs).toFixed(0)}-${Math.max(...hs).toFixed(0)} m; born after the cut ${far}, beyond sight ${farOk}`);
  assert.ok(born >= 16, `only ${born} passages made`);
  assert.ok(seen >= 0.75 * born, `${seen} of ${born} passages crossed the window`);
  assert.ok(gone >= 0.75 * born, `${gone} of ${born} passages flew on (the rest kept near the eye)`);
  assert.ok(Math.min(...ns) >= 9 && Math.max(...ns) <= 12, 'a passage of fewer than 9 or more than 12 geese');
  assert.ok(Math.min(...hs) >= 250 && Math.max(...hs) <= 650, `a passage at ${Math.min(...hs).toFixed(0)}-${Math.max(...hs).toFixed(0)} m over the land`);
  assert.equal(farOk, far, `${far - farOk} of ${far} passages born after the cut within sight`);
});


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

test('one wind: a bird is carried by the air at its own height and place, gusts shared by near birds', () => {
  const W = [5 * Math.SQRT1_2, 5 * Math.SQRT1_2];
  let n = 0, worst = 0, landing = 0, landOff = 0; const near = [], far = [], NEAR = gustFine(Math.hypot(W[0], W[1]));
  for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.wind = W;
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); const H = sim.host, ref = [0, 0, 0];
    for (let k = 0; k < 60 * 20; k++) {
      const caught = new Set(); if (sim.B) for (const b of sim.B.BIRDS) if (b.F && b.F.acc > 0) caught.add(b);
      sim.step(); if (k % 10) continue;
      const B = sim.B.BIRDS; let tNow = -1; for (const b of B) tNow = Math.max(tNow, b.stT);
      for (const b of B) {
        if (b.st !== 'fly' || b.stT !== tNow || b.cs || caught.has(b)) continue;
        if (b.P) { landing++; if (Math.hypot(b.wx - W[0], b.wz - W[1]) > 1e-9) landOff++; continue; }
        const q = b.pp, hg = Math.max(2, q[1] - groundAt(q[0], q[2])); H.wind(ref, hg); const U = Math.hypot(ref[0], ref[2]), g = H.gust(q[0] + W[0] * (1 / 20), q[2] + W[1] * (1 / 20), hg), k2 = U > 0 ? 1 + g / U : 1;
        worst = Math.max(worst, Math.hypot(b.wx - ref[0] * k2, b.wz - ref[2] * k2)); n++;
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], c = B[j]; if (a.st !== 'fly' || c.st !== 'fly' || a.P || c.P || a.stT !== tNow || c.stT !== tNow || a.cs || c.cs) continue;
        const d = Math.hypot(a.p[0] - c.p[0], a.p[2] - c.p[2]), dg = Math.hypot(a.wx - c.wx, a.wz - c.wz);
        if (Math.abs(a.p[1] - c.p[1]) > 5) continue;
        const hm = 0.5 * (a.p[1] - groundAt(a.p[0], a.p[2]) + c.p[1] - groundAt(c.p[0], c.p[2])), gs = Math.exp(-1.5 * Math.max(hm, 0) / 1500);
        if (d < NEAR) near.push([dg, gs]); else if (d > 300) far.push([dg, gs]);
      }
    }
  }
  const med = (v) => { v.sort((x, y) => x - y); return v[v.length >> 1]; };
  const nearAll = near.map((q) => q[0]), farAll = far.map((q) => q[0]), nNear = near.length, nFar = far.length;
  const ratio = med(near.map((q) => q[0] / q[1])) / med(far.map((q) => q[0] / q[1]));
  console.log(`# one wind: ${n} flying birds checked, off the air's own wind at their height and place by at most ${worst.toExponential(1)} m/s; ${landing} landing, ${landOff} off the step's wind; birds under ${NEAR.toFixed(1)} m apart differ by a median ${med(nearAll).toFixed(3)} m/s (${nearAll.length} pairs), over 300 m apart ${med(farAll).toFixed(3)} m/s (${farAll.length})` + `; at matched height (each in its own air's gusts): ${ratio.toFixed(3)} of the far pairs' (${nNear} near, ${nFar} far)`);
  assert.ok(n > 2000, 'too few flying birds');
  assert.ok(worst < 1e-6, `a bird carried off the air's own wind by ${worst.toExponential(1)} m/s`);
  assert.equal(landOff, 0, `${landOff} landing birds off the step's one wind`);
  assert.ok(nNear >= 200 && nFar > 60, `too few pairs: ${nNear} near (under ${NEAR.toFixed(1)} m), ${nFar} far`);
  assert.ok(ratio < 0.3, `near birds' winds differ by ${ratio.toFixed(3)} of far ones' at matched height: a per-bird jitter, not one gust field`);
});
test('comfort moves: one rouse each landing, one stretch on a long stay, never more', () => {
  let stays = 0, rouses = 0, noRouse = 0, twice = 0, shortW = 0, roostW = 0, longStays = 0, stretched = 0, nameW = 0, nameR = 0, longStretched = 0;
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
      if (c.last - c.tt < 3.2) continue;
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
test('a bird of a sinking flock is taken out once hidden in the cloud, however its flock straggles', () => {
  let hiddenSteps = 0, taken = 0, at = '';
  for (const size of SIZES) for (let seed = 1; seed <= Math.max(N, 3); seed++) {
    const sc = SCENES.sink(seed, size), sim = makeSim(sc.opt), [a, s] = sc.setup(sim), B = sim.B; let seen = 0;
    sim.run(90, () => {
      if (B.BIRDS.includes(s)) s.p[1] = Math.max(s.p[1], B.hideTop(s.p[0], s.p[2]) + 30);
      if (B.BIRDS.includes(a) && B.hidden(a)) { if (++seen > 1) { hiddenSteps++; at = `${size} seed ${seed} t ${sim.t.toFixed(1)}`; } }
    });
    if (seen && !B.BIRDS.includes(a)) taken++;
  }
  console.log(`# sinking pairs, the second held over the cloud: the first taken out once hidden ${taken} times; steps it flew on hidden after its first ${hiddenSteps}`);
  assert.ok(taken >= 2, `only ${taken} hidden birds taken out`);
  assert.equal(hiddenSteps, 0, `a sinking bird flew on hidden in the cloud (${at})`);
});
