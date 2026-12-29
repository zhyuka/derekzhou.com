import { GROUND, makeSim } from '../tools/birds/sim.mjs';
const D2R = Math.PI / 180, LONG = !!process.env.BIRDS_LONG;
function rand(seed) { let a = (seed * 0x9e3779b9) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; }
const mix = (r, a, b) => a + (b - a) * r();
function air(r, size) {
  const w = mix(r, 0, 7), wa = mix(r, 0, 2 * Math.PI);
  return { size, seed: 1 + Math.floor(r() * 1e6), speed: mix(r, 9, 14), wind: [w * Math.sin(wa), w * Math.cos(wa)], yaw: mix(r, -3, 3) };
}
const side = (r) => (r() < 0.5 ? -1 : 1);

export const CI_SIZES = ['960x600', '390x844', '820x1180', '360x640'];
export const FA_SIZES = [...CI_SIZES, '2560x1440'];
export const SIDE_SIZES = ['960x600', '820x1180', '360x640', '2560x1440'];
export const SCENES = {
  perch: (seed, size) => {
    const r = rand(seed), opt = air(r, size);
    const d = mix(r, 30, 90), xs = side(r) * mix(r, 0.5, 1.4), up = mix(r, 2, 14), dh = mix(r, -25, 25) * D2R;
    return { opt, secs: 30, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, up), 'single', 'gull', 1, sim.heading() + dh); sim.land(F.lead, 0); return [F.lead]; } };
  },
  drop: (seed, size) => {
    const r = rand(seed), opt = air(r, size);
    const d = mix(r, 40, 90), xs = side(r) * mix(r, 0.7, 1.4), up = mix(r, 4, 16), n = 1 + Math.floor(r() * 3), gaps = [0.5, mix(r, 1, 2.5), mix(r, 2.5, 4)];
    return { opt, secs: 30, setup: (sim) => {
      sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, up), 'loose', 'gull', 5);
      const g = sim.B.newGoal(F, 'commute', F.r, sim.B.skyCls()); g.psi = sim.heading(); g.T = 999;
      return F.m.slice(1, 1 + n).filter((b, i) => sim.land(b, gaps[i]));
    } };
  },
  gale: (seed, size) => {
    const sc = SCENES.perch(seed, size), w = seed % 2 ? 6.5 : -6.5;
    sc.opt.speed = 12; sc.opt.yaw = 0; sc.opt.wind = [0, w];
    return sc;
  },
  galeCursor: (seed, size) => {
    const sc = SCENES.cursor(seed, size);
    sc.opt.speed = 12; sc.opt.yaw = 0; sc.opt.wind = [0, seed % 2 ? -6.5 : 6.5];
    return sc;
  },
  galeCursorLong: (seed, size) => { const sc = SCENES.galeCursor(seed, size); sc.secs = Math.max(sc.secs, 120); return sc; },
  sink: (seed, size) => {
    const r = rand(seed), opt = air(r, size); opt.pos = GROUND ? [0, 40, -1300] : [1800, 40, 0]; opt.yaw = 0;
    const d = mix(r, 100, 180), xs = side(r) * mix(r, 0.1, 0.5);
    return { opt, secs: LONG ? 180 : 120, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, -5), 'pair', 'gull', 2);
      for (const b of F.m) b.tag = 'sink'; const g = sim.B.newGoal(F, 'sink', F.r, sim.B.skyCls()); sim.B.PW.nextT = 1e9; sim.B.PW.ptrNext = 1e9; return F.m.slice(); } };
  },
  sinkLong: (seed, size) => { const sc = SCENES.sink(seed, size); sc.secs = 180; return sc; },
  life: (seed, size) => {
    const sc = SCENES.perch(seed, size);
    return { opt: sc.opt, secs: LONG ? 240 : 120, setup: sc.setup, each: (sim, [b]) => { if (b.st === 'perch' && b.P && !b.P.kept) { b.P.stay = Infinity; b.P.kept = true; } } };
  },
  cursor: (seed, size) => {
    const r = rand(seed), opt = air(r, size), Z = size.split('x').map(Number);
    const x0 = mix(r, 0.3, 0.8) * Z[0], y0 = mix(r, 0.15, 0.4) * Z[1], a = mix(r, 0, 2 * Math.PI), go = mix(r, 1, 3);
    opt.pointer = (t) => { const k = Math.max(0, t - go) * 28; return { x: Math.min(Z[0] - 40, Math.max(40, x0 + k * Math.cos(a))), y: Math.min(Z[1] - 40, Math.max(40, y0 + k * Math.sin(a))) }; };
    const d = mix(r, 35, 80), xs = side(r) * mix(r, 0.5, 1.2), up = mix(r, 4, 14);
    return { opt, secs: 20, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, up), 'single', 'gull', 1); sim.B.PW.ptrNext = 0; return [F.lead]; } };
  },
  click: (seed, size) => {
    const r = rand(seed), opt = air(r, size), Z = size.split('x').map(Number);
    opt.clicks = [{ t: 0.3, x: mix(r, 0.15, 0.85) * Z[0], y: mix(r, 0.1, 0.4) * Z[1] }];
    return { opt, secs: 26, setup: (sim) => {
      sim.run(0.5); const b = sim.B.BIRDS[sim.B.BIRDS.length - 1]; sim.run(2.5);
      for (;;) { if (sim.B.BIRDS.includes(b) && b.st === 'fly' && !b.P && sim.B.pageTakes(b, sim.C) && sim.land(b, 0)) return [b]; if (sim.t > 23.5) return []; sim.step(); }
    } };
  },
  clickLong: (seed, size) => { const sc = SCENES.click(seed, size); sc.secs = 120; return sc; },
  drag: (seed, size) => {
    const r = rand(seed), opt = air(r, size), off = side(r) * mix(r, 0.04, 0.2);
    opt.wind = [0, 0]; opt.yaw = 0; opt.drag = { t0: 1, t1: mix(r, 2, 4), rate: -Math.sign(off) * mix(r, 3, 25) };
    const d = mix(r, 60, 120), up = mix(r, -2, 6);
    return { opt, secs: 14, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, off, up), 'single', 'gull', 1, sim.heading() + Math.PI);
      const g = sim.B.newGoal(F, 'commute', F.r, sim.B.skyCls()); g.psi = sim.heading() + Math.PI; g.T = 999; return [F.lead]; } };
  },
  natural: (seed, size) => {
    const r = rand(seed), opt = air(r, size);
    return { opt, secs: LONG ? 180 : 90, setup: () => [] };
  },
  naturalTo: (seed, size, secs) => { const sc = SCENES.natural(seed, size); sc.secs = secs; return sc; },
  low: (seed, size, cs) => { const sc = SCENES[cs || 'drop'](seed, size); sc.opt.pos = [0, 5, 0]; return sc; },
};
export function skiesApart(skies) {
  const by = new Map();
  for (const sky of skies) { const sc = SCENES.natural(1, '960x600'); sc.opt.sky = sky; sc.opt.draw = null; const sim = makeSim(sc.opt); sim.step(); const cls = sim.B.skyCls(); by.set(cls, (by.get(cls) || []).concat(sky)); }
  for (const [cls, s] of by) if (s.length > 1) console.log(`# ${s.slice(1).join(', ')}: ${s[0]}'s own birds (the class ${cls}), not run again`);
  return [...by.values()].map((s) => s[0]);
}
