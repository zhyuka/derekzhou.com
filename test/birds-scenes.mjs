// birds-scenes.mjs: the scenes test/birds.mjs runs on the headless sim (tools/birds/sim.mjs), each made from a seed:
// where the bird starts (range, side, height, heading), the wind, the camera's speed and turn, the pointer's path.
// A scene is { opt (makeSim's), setup(sim) -> the birds it watches, secs, at (when its clock starts) }.
import { GROUND } from '../tools/birds/sim.mjs';   // (the recorded ground; null under BIRDS_GROUND=stub)
const D2R = Math.PI / 180, LONG = !!process.env.BIRDS_LONG;   // (BIRDS_LONG: the world's and the perch's long scenes at full length)
function rand(seed) { let a = (seed * 0x9e3779b9) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; }
const mix = (r, a, b) => a + (b - a) * r();
/* the world round it: a wind up to 7 m/s from anywhere, the camera at 9-14 m/s turning up to 3 deg/s */
function air(r, size) {
  const w = mix(r, 0, 7), wa = mix(r, 0, 2 * Math.PI);
  return { size, seed: 1 + Math.floor(r() * 1e6), speed: mix(r, 9, 14), wind: [w * Math.sin(wa), w * Math.cos(wa)], yaw: mix(r, -3, 3) };
}
const side = (r) => (r() < 0.5 ? -1 : 1);

/* the windows CI flies its scenes in (the hub, 2026-12-11 12:14Z): the laptop and the phone, and a tablet and a narrow
   phone (820x1180, 360x640: their faults the first two could not see); the first arrival and the side-wind sweep on a wide
   window too (2560x1440). sim.mjs's SIZES holds each one's page */
export const CI_SIZES = ['960x600', '390x844', '820x1180', '360x640'];
export const FA_SIZES = [...CI_SIZES, '2560x1440'];
export const SIDE_SIZES = ['960x600', '820x1180', '360x640', '2560x1440'];
export const SCENES = {
  /* one gull beside the camera's way, sent to a letter: down by 15 s */
  perch: (seed, size) => {
    const r = rand(seed), opt = air(r, size);
    const d = mix(r, 30, 90), xs = side(r) * mix(r, 0.5, 1.4), up = mix(r, 2, 14), dh = mix(r, -25, 25) * D2R;
    return { opt, secs: 30, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, up), 'single', 'gull', 1, sim.heading() + dh); sim.land(F.lead, 0); return [F.lead]; } };
  },
  /* a loose flock of 5 beside the camera's way, flying its way; 1-3 drop out to the letters: each down by 20 s */
  drop: (seed, size) => {
    const r = rand(seed), opt = air(r, size);
    const d = mix(r, 40, 90), xs = side(r) * mix(r, 0.7, 1.4), up = mix(r, 4, 16), n = 1 + Math.floor(r() * 3), gaps = [0.5, mix(r, 1, 2.5), mix(r, 2.5, 4)];
    return { opt, secs: 30, setup: (sim) => {
      sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, up), 'loose', 'gull', 5);
      const g = sim.B.newGoal(F, 'commute', F.r, sim.B.skyCls()); g.psi = sim.heading(); g.T = 999;
      return F.m.slice(1, 1 + n).filter((b, i) => sim.land(b, gaps[i]));   // (one given no free ledge is not sent, as in the page)
    } };
  },
  /* the page's wind (6.5 m/s) straight along the camera's way, head or tail, at 12 m/s: what kept 5586a97 from landing */
  gale: (seed, size) => {
    const sc = SCENES.perch(seed, size), w = seed % 2 ? 6.5 : -6.5;
    sc.opt.speed = 12; sc.opt.yaw = 0; sc.opt.wind = [0, w];
    return sc;
  },
  /* the moving pointer in the page's wind along the camera's way (a head wind kept every bird from the tip once) */
  galeCursor: (seed, size) => {
    const sc = SCENES.cursor(seed, size);
    sc.opt.speed = 12; sc.opt.yaw = 0; sc.opt.wind = [0, seed % 2 ? -6.5 : 6.5];
    return sc;
  },
  /* the same on a phone held tall with the wind behind, 120 s: no bar of time there, so each scene gets its ending (down
     on the tip, or the tip given up: three passes and a go round at most, 88-92 s on main) */
  galeCursorLong: (seed, size) => { const sc = SCENES.galeCursor(seed, size); sc.secs = Math.max(sc.secs, 120); return sc; },
  /* a pair sent down into the sea of cloud below (the eye over a patch of it): hidden in it, then taken out */
  sink: (seed, size) => {
    const r = rand(seed), opt = air(r, size); opt.pos = GROUND ? [0, 40, -1300] : [1800, 40, 0]; opt.yaw = 0;   // (over the sea, inside the recording: +-1500 m about the landing)
    const d = mix(r, 100, 180), xs = side(r) * mix(r, 0.1, 0.5);
    return { opt, secs: LONG ? 180 : 120, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, -5), 'pair', 'gull', 2);
      for (const b of F.m) b.tag = 'sink'; const g = sim.B.newGoal(F, 'sink', F.r, sim.B.skyCls()); sim.B.PW.nextT = 1e9; sim.B.PW.ptrNext = 1e9; return F.m.slice(); } };
  },
  /* the sink scene at its full 3 minutes: the world's own birds sent into the cloud near its edge (seeds 7 and 12 once
     went under the land there) */
  sinkLong: (seed, size) => { const sc = SCENES.sink(seed, size); sc.secs = 180; return sc; },
  /* a gull down on a letter, kept there (its own wish to leave put off), its life watched for 4 minutes (CI: 2) */
  life: (seed, size) => {
    const sc = SCENES.perch(seed, size);
    return { opt: sc.opt, secs: LONG ? 240 : 120, setup: sc.setup, each: (sim, [b]) => { if (b.st === 'perch' && b.P && !b.P.kept) { b.P.stay = Infinity; b.P.kept = true; } } };
  },
  /* the pointer resting, then moving at 28 px/s: a gull comes to its tip and rides it, by 10 s */
  cursor: (seed, size) => {
    const r = rand(seed), opt = air(r, size), Z = size.split('x').map(Number);   // (the window's own: a pointer and a click on the tablet, the narrow phone and the wide window lay out on them, not on 960x600's)
    const x0 = mix(r, 0.3, 0.8) * Z[0], y0 = mix(r, 0.15, 0.4) * Z[1], a = mix(r, 0, 2 * Math.PI), go = mix(r, 1, 3);
    opt.pointer = (t) => { const k = Math.max(0, t - go) * 28; return { x: Math.min(Z[0] - 40, Math.max(40, x0 + k * Math.cos(a))), y: Math.min(Z[1] - 40, Math.max(40, y0 + k * Math.sin(a))) }; };
    const d = mix(r, 35, 80), xs = side(r) * mix(r, 0.5, 1.2), up = mix(r, 4, 14);
    return { opt, secs: 20, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, xs, up), 'single', 'gull', 1); sim.B.PW.ptrNext = 0; return [F.lead]; } };
  },
  /* a click on the sky: its bird, sent to a letter as the page would send it: at the first step from 3 s that the page's own
     turns would take it (260 notice: reachT, sky by sky; the sim's pageTakes), by 23.5 s, else not sent (no bird: the scene
     has none to land). (the hub, 2026-12-12 02:59Z, BACKLOG row 53) Sent at 3 s whatever its state, it was sent as the page
     never sends a bird: out of view and nearer the eye than every perch, flying across the eye's way (click seed 4: out of
     view 19-22 s at 1440x900, 960x600, 390x844, 414x896 and 360x640, its reachT declining it at 6 of 8 sizes). A clicked bird
     is an ordinary bird from its first frame (docs/birds.md); so sent, 115 of 128 (seeds 1-16, eight sizes) on main 714b37c8,
     every CI scene of seeds 1-3 at 3 s but 960x600 and 360x640 seed 3 (8.8 and 7.9 s), seed 4 at 960x600, 390x844 and 360x640
     not at all. Its down measured from its send */
  click: (seed, size) => {
    const r = rand(seed), opt = air(r, size), Z = size.split('x').map(Number);   // (the window's own: a pointer and a click on the tablet, the narrow phone and the wide window lay out on them, not on 960x600's)
    opt.clicks = [{ t: 0.3, x: mix(r, 0.15, 0.85) * Z[0], y: mix(r, 0.1, 0.4) * Z[1] }];
    return { opt, secs: 26, setup: (sim) => {
      sim.run(0.5); const b = sim.B.BIRDS[sim.B.BIRDS.length - 1]; sim.run(2.5);
      for (;;) { if (sim.B.BIRDS.includes(b) && b.st === 'fly' && !b.P && sim.B.pageTakes(b, sim.C) && sim.land(b, 0)) return [b]; if (sim.t > 23.5) return []; sim.step(); }
    } };
  },
  clickLong: (seed, size) => { const sc = SCENES.click(seed, size); sc.secs = 120; return sc; },   // (a slack perch's: run to its end, test/birds.mjs)
  /* B17: a gull 60-120 m ahead, near the camera's line, flying at it, while a drag swings the view onto it */
  drag: (seed, size) => {
    const r = rand(seed), opt = air(r, size), off = side(r) * mix(r, 0.04, 0.2);
    opt.wind = [0, 0]; opt.yaw = 0; opt.drag = { t0: 1, t1: mix(r, 2, 4), rate: -Math.sign(off) * mix(r, 3, 25) };
    const d = mix(r, 60, 120), up = mix(r, -2, 6);
    return { opt, secs: 14, setup: (sim) => { sim.run(0.5); const F = sim.flock(sim.ahead(d, off, up), 'single', 'gull', 1, sim.heading() + Math.PI);
      const g = sim.B.newGoal(F, 'commute', F.r, sim.B.skyCls()); g.psi = sim.heading() + Math.PI; g.T = 999; return [F.lead]; } };
  },
  /* the world left to itself: what it adds and takes out, how its birds turn */
  natural: (seed, size) => {
    const r = rand(seed), opt = air(r, size);
    return { opt, secs: LONG ? 180 : 90, setup: () => [] };
  },
  /* the world left to itself to a given second: the live sim's seeds that flew under the land and 12 m near a page
     perch (390x844 seed 6 at 110.7 s, coming to a link 11.8 m over the land; seed 14 at 102.2 s, off one at 8.1 m, and
     to another; before the standing perch moved their draws, 2026-12-25: 98 and 73 s), run just past it in CI */
  naturalTo: (seed, size, secs) => { const sc = SCENES.natural(seed, size); sc.secs = secs; return sc; },
  /* (the life on the words, 2026-12-27) the eye flown low: 5 m up where it flies 40 (the land 9-29 m under the start's 0), so
     the page's perches, riding with it, come within 12 m of the land as the live sim's late scenes once did (natural 390x844
     seeds 6 and 14), and a bird coming to one is held over its floor */
  low: (seed, size, cs) => { const sc = SCENES[cs || 'drop'](seed, size); sc.opt.pos = [0, 5, 0]; return sc; },
};
