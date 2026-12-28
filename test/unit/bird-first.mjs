// plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "for (var o = 0; o < 2 && bw < 0; o++) {   //", "with": "for (var o = 0; o < 2 && bw < 0; o++) for (var gg = 0; gg <= 30 && bw < 0; gg += 5) {   //", "why": "the first arrival's depth scan made again for every angle it tries (7 times over: faSolve 8-24 ms of the frame after the cut, not 1-3)"}
// plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "for (var q = 0; q < nz; q++) {", "with": "for (var q = 0; q < nz; q += 2) {", "why": "the angles searched over every other depth of the scan: a coarser way in, the first gull placed elsewhere"}
// plant: {"file": "src/birds/model/wingmodel.js", "find": "var A = R.A[j], B = R.B[j], y = 0, c = c1, s = s1, t;", "with": "var A = R.A[j], B = R.B[j], y = 0, c = Math.cos(TAU * p), s = Math.sin(TAU * p), t;", "why": "the wingbeat's cosine and sine taken again for every angle of the rig (22 a beat's pose, not 1: the kinds' beat means 4.5 ms of the frame after the cut)"}
// plant: {"file": "src/birds/model/wingmodel.js", "find": "p = warp(ph, o && o.D, ks.D), c1 = Math.cos(TAU * p)", "with": "p = warp(ph, o && o.D, ks.D), c1 = Math.cos(TAU * ph)", "why": "the plain kinds' channels at the unwarped phase: the crow's, the swallow's and the finch's beats moved"}
// plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "if (pass) SEEDQ.push(['p']); SEEDQ.push(['c']); }", "with": "SEEDQ.push(['c']); if (pass) SEEDQ.push(['p']); }", "why": "the night's passage made after the crossings: the crossings' draws taken before the passage's, the crossings placed elsewhere"}
// plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "if ((X.left -= SEED_WU.c + SEED_WB * F.m.length) <= 0) return 1;", "with": "if ((X.left -= SEED_WU.c + SEED_WB * F.m.length) <= 0) { holdPlace(F, F.m[0]); return 1; }", "why": "a crossing's lead moved again as the step's budget ends: the crossing no longer as the seed made it"}
// plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "    SEEDS.t = t; SEEDS.vs = visitSeed; SEEDS.cls = cls; SEEDX.r = null; if (HOST.hold) HOST.hold(1), HOST.hold(0);", "with": "    SEEDS.t = t; SEEDS.vs = visitSeed; SEEDS.cls = cls; SEEDX.r = null;", "why": "the wind not held at the seed's place and time: the later flocks drawn in the wind of their own step"}
// plant: {"file": "src/birds/inkbirds/250-sky-clock.js", "find": "    if (SEEDI < SEEDQ.length && skyCls() !== POP.cls) while (SEEDI < SEEDQ.length) seedMore();\n", "with": "", "why": "a sky turned while the seed is spread: the turn's draws (the night's passage, the roost's) taken between the spread's own, its later flocks made otherwise"}
// plant: {"file": "src/birds/inkbirds/010-constants.js", "find": "  function skyCls() { if (SEEDS.on) return SEEDS.cls;", "with": "  function skyCls() {", "why": "the later flocks drawn on the sky of their own step, not the seed's"}
// plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "      if (u[0] === 'f') { var k0 = POP.k; POP.k = u[1] - 1;", "with": "      if (u[0] === 'f') { var k0 = POP.k; POP.k = u[1];", "why": "a later flock's key one on: its birds draw from another stream"}
// plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "} while (SEEDI < SEEDQ.length && (w < SEED_W || HOST.reduced()));", "with": "} while (SEEDI < SEEDQ.length && (w < 0.25 * SEED_W || HOST.reduced()));", "why": "a quarter of the step's budget: the visit's last flocks come in past the tenth step"}
// plant: {"file": "src/birds/model/wingmodel.js", "find": "        S.i = e; if (e < n) return null;", "with": "        S.i = e + (e < n ? 1 : 0); if (e < n) return null;", "why": "a pose skipped at each slice's end: the beat mean made in slices other than the whole"}
// plant: {"file": "src/birds/inkbirds/250-sky-clock.js", "find": "      if (u === 'm') { if (LB.W.mean(AHU[AHI], AHM, AHM_N)) AHI++; }", "with": "      if (u === 'm') { LB.W.mean(AHU[AHI], AHM, AHM_N); AHI++; }", "why": "a kind's beat mean left after its first slice: the means not made ahead, the first draw makes them"}
// plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "      if (n-- <= 0) { NLS.c = c; return false; }", "with": "      if (n-- <= 0) { NLS.c = c + 2; return false; }", "why": "a column of the name skipped at each slice's end: the name's ledges in slices not the whole's"}
// plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "seededAt(b0); seedPut(BIRDS, SEEDMB, b0); seedPut(FLOCKS, SEEDMF, f0);", "with": "seededAt(b0);", "why": "the later flocks pushed after the first arrival and whatever came after the seed: the lists in another order than the seed's, and a click's bird no longer the last"}
import { test, assert, fs, path, crypto, ROOT, TMP } from '../unit-lib.mjs';
import vm from 'vm';
import { makeSim } from '../../tools/birds/sim.mjs';
import { SCENES, FA_SIZES, CI_SIZES } from '../birds-scenes.mjs';

const FA_PLAIN = [
  "    for (var si = 0; si < 2 && bw < 0; si++) for (var o = 0; o < 2 && bw < 0; o++) for (var g = 0; g <= 30 && bw < 0; g += 5) {   // (from its downwind edge; from the other only where no way from it keeps its wings off the ray)",
  "      ex0 = si ? W - ex1 : ex1;",
  "      var eg = 9, dg = 0, yg = ey0;",
  "      for (var dz = o ? -0.45 * D0 : 0; dz <= (o ? 0 : 60); dz += 0.25) { var yy = o ? edgeY(C, ex0, D0 + dz, yA) - 0.04 * H * i : ey0; rayAt(C, ex0, yy, D0 + dz, Q); if (len3(Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]) < PLAND_D + FA_BL) continue; /* (begun far enough out to fly its way in before its landing: on a phone the edge lies within PLAND_D of a letter at its own depth) */ var B = spiralB(Q, A, C), e = Math.abs((o ? Math.PI - B : B) - FA_ANG - g * DEG); if (e < eg) { eg = e; dg = dz; yg = yy; } }",
  "      if (eg > 5 * DEG) continue;",
  "      var wg = faWing(b, P, C, ex0, yg, D0 + dg, A, vx, vz) - (o ? FA_OUTP : 0);   // (out from nearer only to keep its wings off the ray: in from deeper is the shorter way, and lands sooner)",
  "      if (wg > bw + 1e-9) { bw = wg; D = D0 + dg; ey = yg; exB = ex0; up = FAHI > FA_WR[1] + FA_UPA ? FA_UPW : 0; }",
  "    }"
].join('\n') + '\n';
const FA_AT = "    for (var si = 0; si < 2 && bw < 0; si++) for (var o = 0; o < 2 && bw < 0; o++)", FA_END = '    FS2B[0] = D;';

const once = (s, a, b) => { assert.equal(s.split(a).length, 2, 'not found once in inkbirds.js: ' + JSON.stringify(a.slice(0, 90))); return s.replace(a, b); };
const inst = (s) => {
  s = once(s, '  function birdsStep(C, dt) {\n', '  function birdsStep(C, dt) {\n    if (!self.__N) self.__N = { fa: 0, sb: 0, o1: 0 };\n    if (!self.__SIM) self.__SIM = { BIRDS: BIRDS, FLOCKS: FLOCKS, PERCHED: PERCHED, POP: POP, PW: PW, N: self.__N };\n');
  s = once(s, '\n  weather();\n', '\n  weather();\n  HOST.__after = afterCut;\n');
  s = once(s, '  function faSolve(b, P, C, i, sd, vx, vz, ox) {\n', '  function faSolve(b, P, C, i, sd, vx, vz, ox) {\n    self.__N.fa++;\n');
  s = once(s, '  function spiralB(Q, A, C) {\n', '  function spiralB(Q, A, C) {\n    self.__N.sb++;\n');
  return once(s, '  function edgeY(C, x, D, y) {', '  function edgeY(C, x, D, y) { self.__N.o1++;');
};
const stateOf = (B) => {
  const seen = new WeakSet();
  const rep = (k, v) => {
    if (v && typeof v === 'object') {
      if (seen.has(v)) return '#' + (v.id !== undefined ? v.id : '');
      seen.add(v);
      if (ArrayBuffer.isView(v)) { let x = v.length; for (let i = 0; i < v.length; i++) x = x * 1.0000001 + v[i] * (i + 1); return 'T' + x; }
    }
    if (typeof v === 'function') return 'fn';
    if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
    return v;
  };
  return JSON.stringify([B.BIRDS, B.FLOCKS.map((F) => F.id), B.PERCHED.map((b) => b.id), B.POP, B.PW], rep);
};
function play(script, sc, n, cut) {
  const h = crypto.createHash('sha1'), steps = [];
  sc.opt.script = script; sc.opt.draw = { data: (a) => h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)) };
  const sim = makeSim(sc.opt); sc.setup(sim);
  for (let k = 0; k < n; k++) { if (k === cut) sim.host.__after(0x5eed1 + 7919 * cut); sim.step(); h.update(stateOf(sim.B)); steps.push(h.copy().digest('hex')); }
  return { steps, N: Object.assign({}, sim.B.N) };
}

test('bird-first: the first arrival\'s solve, its depth scan made once a side and way in, is the plain solve\'s, step for step, at a seventh of its samples', () => {
  const SRC = fs.readFileSync(path.join(TMP, 'src', 'inkbirds.js'), 'utf8');
  const i = SRC.indexOf(FA_AT), j = SRC.indexOf(FA_END, i);
  assert.ok(i > 0 && j > i, 'faSolve\'s loop found');
  const HEAD = inst(SRC), PLAIN = inst(SRC.slice(0, i) + FA_PLAIN + SRC.slice(j));
  const SKY = ['fair', 'afterglow', 'firstlight', 'bluehour', 'moonlit'], WIND = [null, [6, 0], [0, -6]], CUT = [0, 3, -1];
  const tot = [{ fa: 0, sb: 0, o1: 0 }, { fa: 0, sb: 0, o1: 0 }];
  let n = 0;
  for (const size of FA_SIZES) for (const held of [false, true]) for (const wind of WIND) {
    const sky = SKY[n % SKY.length], seed = 1 + (n * 7) % 12, cut = CUT[n % CUT.length]; n++;
    const r = [HEAD, PLAIN].map((script) => {
      const sc = SCENES.natural(seed, size); sc.opt.sky = sky; if (wind) sc.opt.wind = wind; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; }
      return play(script, sc, 20, cut);
    });
    const at = `${size}${held ? ' held' : ''} wind ${wind} ${sky} seed ${seed} cut ${cut}`;
    assert.equal(r[0].N.fa, r[1].N.fa, at + ': as many solves');
    const k = r[0].steps.findIndex((s, q) => s !== r[1].steps[q]);
    assert.equal(k, -1, at + ': the birds differ from step ' + k);
    for (const q of [0, 1]) for (const f in tot[q]) tot[q][f] += r[q].N[f];
  }
  console.log(`# ${n} scenes, ${tot[0].fa} solves: the depth scan's samples ${tot[0].sb} (plain ${tot[1].sb}), the way out from nearer ${tot[0].o1} (${tot[1].o1})`);
  assert.ok(tot[0].fa >= 100 && tot[0].o1 > 0, 'the scenes reach the solve, and its way out from nearer');
  assert.ok(tot[0].sb * 5 <= tot[1].sb, `the depth scan made once a side and way in: ${tot[0].sb} samples against the plain ${tot[1].sb}`);
});

const FLAP_NEW = [
  ["    function ev(ks, i, c1, s1, k) {\n      var A = ks.A[i], B = ks.B[i], n = A.length, y = 0, c = c1, s = s1, t;\n",
   "    function ev(ks, i, ph, k) {\n      var A = ks.A[i], B = ks.B[i], n = A.length, y = 0, c1 = Math.cos(TAU * ph), s1 = Math.sin(TAU * ph), c = c1, s = s1, t;\n"],
  ["      var ks = K[kind], k = o && o.k !== undefined ? o.k : 1, p = warp(ph, o && o.D, ks.D), c1 = Math.cos(TAU * p), s1 = Math.sin(TAU * p);\n      for (var i = 0; i < NA; i++) out[i] = ev(ks, i, c1, s1, k);\n",
   "      var ks = K[kind], k = o && o.k !== undefined ? o.k : 1, p = warp(ph, o && o.D, ks.D);\n      for (var i = 0; i < NA; i++) out[i] = ev(ks, i, p, k);\n"],
  ["        var p = warp(ph, o && o.D, ks.D), R = ks.rig, c1 = Math.cos(TAU * p), s1 = Math.sin(TAU * p);\n        for (var j = 0; j < 11; j++) {\n          var A = R.A[j], B = R.B[j], y = 0, c = c1, s = s1, t;\n",
   "        var p = warp(ph, o && o.D, ks.D), R = ks.rig;\n        for (var sd2 = 0; sd2 < 2; sd2++) for (var j = 0; j < 11; j++) {\n          var A = R.A[j], B = R.B[j], y = 0, c1 = Math.cos(TAU * p), s1 = Math.sin(TAU * p), c = c1, s = s1, t;\n"],
  ["          pose[j] = pose[P.NP + j] = R.a0[j] + k * y;\n", "          pose[sd2 * P.NP + j] = R.a0[j] + k * y;\n"],
  ["        if (body) { body[0] = ev(ks, IX.surge, c1, s1, k); body[1] = 0; body[2] = ev(ks, IX.heave, c1, s1, k); }\n",
   "        if (body) { body[0] = ev(ks, IX.surge, p, k); body[1] = 0; body[2] = ev(ks, IX.heave, p, k); }\n"]
];

test('bird-first: the wingbeat\'s pose, its cosine and sine taken once a pose, is the plain lines\' bit for bit, and every kind\'s beat mean with it', () => {
  const MD = path.join(ROOT, 'src/birds/model'), src = fs.readFileSync(path.join(MD, 'wingmodel.js'), 'utf8');
  let plain = src; for (const [a, b] of FLAP_NEW) { assert.equal(plain.split(a).length, 2, 'not found once in wingmodel.js: ' + JSON.stringify(a.slice(0, 90))); plain = plain.replace(a, b); }
  const load = (text) => {
    const N = { cos: 0, sin: 0 }, M = Object.create(Math); M.cos = (x) => { N.cos++; return Math.cos(x); }; M.sin = (x) => { N.sin++; return Math.sin(x); };
    const ctx = { Math: M, Float64Array, Int32Array, Float32Array }; ctx.self = ctx; vm.createContext(ctx);
    for (const f of ['model.js', 'facetform.js', 'facetpose.js']) vm.runInContext(fs.readFileSync(path.join(MD, f), 'utf8'), ctx, { filename: f });
    vm.runInContext(text, ctx, { filename: 'wingmodel.js' });
    const P = ctx.FACETPOSE(ctx.FACETFORM); return { P, W: ctx.WINGMODEL(ctx.WINGMODEL_DATA, P), N };
  };
  const H = load(src), L = load(plain), kinds = Object.keys(H.W.kinds).filter((k) => H.P.kinds[k]);
  assert.ok(kinds.some((k) => H.W.kinds[k].rig) && kinds.some((k) => !H.W.kinds[k].rig), 'kinds of both paths: ' + kinds);
  const OS = [null, { k: 0.4 }, { k: 1.3 }, { D: 0.5 }, { D: 0.62, k: 0.7 }, { curl: 12, twt: 5 }, { plain: true }, { plain: true, k: 0.5, D: 0.55 }, { k: 0 }];
  const bytes = (a) => Buffer.from(a.buffer);
  let n = 0; const c0 = [H.N.cos + H.N.sin, L.N.cos + L.N.sin];
  for (const kind of kinds) for (const o of OS) for (let i = -20; i < 640; i++) {
    const ph = i / 251 + (i % 7) * 1e-9;
    const r = [H, L].map((X) => { const pose = new Float64Array(2 * X.P.NP).fill(NaN), body = new Float64Array(3).fill(NaN); X.W.flap(kind, ph, o, pose, body); return Buffer.concat([bytes(pose), bytes(body)]); });
    assert.ok(r[0].equals(r[1]), `${kind} ${JSON.stringify(o)} phase ${ph}: the pose differs from the plain lines'`); n++;
  }
  const trig = [H.N.cos + H.N.sin - c0[0], L.N.cos + L.N.sin - c0[1]];
  for (const kind of kinds) assert.ok(bytes(H.W.mean(kind, new Float64Array(2 * H.P.NP))).equals(bytes(L.W.mean(kind, new Float64Array(2 * L.P.NP)))), kind + ': the beat mean differs');
  for (const st of [45, 7, 360]) {
    const S = load(src); let calls = 0;
    for (const kind of kinds) { const o = new Float64Array(2 * S.P.NP); let r = null; while (!r) { r = S.W.mean(kind, o, st); calls++; } assert.ok(bytes(r).equals(bytes(H.W.mean(kind, new Float64Array(2 * H.P.NP)))), `${kind}: the beat mean made ${st} poses a call differs from the whole`); }
    assert.equal(calls, kinds.length * Math.ceil(360 / st), `the beat means in calls of ${st} poses`);
  }
  console.log(`# ${n} poses over ${kinds.length} kinds, the same bits: cosines and sines ${trig[0]} (plain ${trig[1]})`);
  assert.ok(trig[0] <= 4 * n, `the wingbeat's cosine and sine taken once a pose: ${trig[0]} for ${n} poses (plain ${trig[1]})`);
});

const SEED_LAG = 'lag = !FORCED && !HOST.reduced();';
const born = (s) => once(once(once(s, '\n  weather();\n', '\n  weather();\n  HOST.__after = afterCut;\n  HOST.__ahead = ahead;\n'), '    popStep(C);\n', '    popStep(C);\n    if (HOST.__born) HOST.__born(BIRDS);\n'),
  '  function birdsStep(C, dt) {\n', '  function birdsStep(C, dt) {\n    if (!self.__SIM) self.__SIM = { BIRDS: BIRDS, FLOCKS: FLOCKS, PERCHED: PERCHED, POP: POP, PW: PW };\n');
const birdOf = (b) => {
  const seen = new WeakSet();
  return JSON.stringify(b, function (k, v) {
    if (v && typeof v === 'object') {
      if (v !== b && v.K && v.S && v.id !== undefined) return '#b' + v.id;
      if (v !== b.F && v.m && v.pat !== undefined) return '#F' + v.id;
      if (seen.has(v)) return '#' + (v.id !== undefined ? v.id : '');
      seen.add(v);
      if (ArrayBuffer.isView(v)) { let x = v.length; for (let i = 0; i < v.length; i++) x = x * 1.0000001 + v[i] * (i + 1); return 'T' + x; }
    }
    if (typeof v === 'function') return 'fn';
    if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
    return v;
  });
};
function births(script, sc, n, cut, turn) {
  sc.opt.script = script; const sim = makeSim(sc.opt); sc.setup(sim);
  if (sc.opt.wind) { const w0 = sim.host.wind, h0 = sim.host.hold, E = sim.C.pos, hq = [NaN, NaN, NaN]; let on = false; sim.host.hold = (q) => { if (q === 1) { hq[0] = sim.t; hq[1] = E[0]; hq[2] = E[2]; } on = q > 0; return h0(q); }; sim.host.wind = (v, y) => { w0(v, y); const s = 1 + 0.3 * Math.sin(2 * (on ? hq[0] : sim.t) + 0.05 * (on ? hq[1] : E[0]) + 0.03 * (on ? hq[2] : E[2])); v[0] *= s; v[2] *= s; return v; }; }
  const B = new Map(); let k = 0;
  sim.host.__born = (BIRDS) => { for (const b of BIRDS) if (!B.has(b.id)) B.set(b.id, { at: k, s: birdOf(b), F: b.F ? b.F.id : -1, fa: !!b.fa }); };
  for (k = 0; k < n; k++) { if (k === cut) sim.host.__after(0x5eed1 + 7919 * cut); if (turn && k === turn.k) sc.opt.sky = turn.sky; sim.step(); }
  B.ord = sim.B.BIRDS.map((b) => b.id).join(); B.ordF = sim.B.FLOCKS.map((F) => F.id).join();
  return B;
}

test('bird-first: the visit\'s seed spread over its first steps after the cut: every bird made as the seed made it all at once, bit for bit, each flock whole, the near flocks and the first arrival in the seed\'s own step, every list in the seed\'s order, all in by the tenth step', () => {
  const SRC = born(fs.readFileSync(path.join(TMP, 'src', 'inkbirds.js'), 'utf8'));
  assert.equal(SRC.split(SEED_LAG).length, 2, 'the seed\'s lag found once');
  const PLAIN = SRC.replace(SEED_LAG, 'lag = false;');
  const SKY = ['fair', 'afterglow', 'firstlight', 'bluehour', 'moonlit'], WIND = [null, [6, 0], [0, -6]], CUT = [0, 1, 3, -1];
  let n = 0, birds = 0, late = 0, maxAt = 0, fa = 0;
  for (const size of FA_SIZES) for (const held of [false, true]) for (const wind of WIND) for (const s2 of [0, 1]) {
    const sky = SKY[n % SKY.length], seed = 1 + (n * 5 + s2 * 3) % 12, cut = CUT[(n + s2) % CUT.length], turn = s2 ? { k: 2 + n % 3, sky: SKY[(n + 1) % SKY.length] } : null; n++;
    const [P, H] = [PLAIN, SRC].map((script) => { const sc = SCENES.natural(seed, size); sc.opt.sky = sky; if (wind) sc.opt.wind = wind; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; } return births(script, sc, 16, cut, turn); });
    const at = `${size}${held ? ' held' : ''} wind ${wind} ${sky}${turn ? ' turned to ' + turn.sky + ' at step ' + turn.k : ''} seed ${seed} cut ${cut}`;
    const p0 = Math.min(...[...P.values()].map((o) => o.at)), seedF = new Set();
    for (const [id, o] of P) {
      if (o.at !== p0) continue;
      const w = H.get(id); assert.ok(w, `${at}: bird ${id} never made`);
      assert.equal(w.s, o.s, `${at}: bird ${id} made otherwise than the seed made it (step ${w.at})`);
      birds++; maxAt = Math.max(maxAt, w.at - p0); if (w.at > p0) late++; else if (!w.fa) seedF.add(w.F);
      if (w.fa) { fa++; assert.equal(w.at, p0, `${at}: the first arrival made ${w.at - p0} steps after the seed's`); }
    }
    for (const [id, w] of H) if (w.at - p0 <= 10 && !P.has(id)) assert.fail(`${at}: bird ${id} made that the seed did not make`);
    const fl = new Map(); for (const w of H.values()) { if (fl.has(w.F) && fl.get(w.F) !== w.at) assert.fail(`${at}: flock ${w.F} came in over two steps`); fl.set(w.F, w.at); }
    assert.ok(seedF.size <= 2, `${at}: ${seedF.size} flocks made at the seed's own step (the near two at most)`);
    assert.equal(H.ord, P.ord, `${at}: the birds in another order than the seed's`); assert.equal(H.ordF, P.ordF, `${at}: the flocks in another order than the seed's`);
  }
  console.log(`# ${n} scenes: ${birds} birds made as the seed made them, ${late} of them after its step, the last ${maxAt} steps on; ${fa} first arrivals`);
  assert.ok(late * 2 > birds && fa >= n / 2, 'the seed spread, and the first arrival reached');
  assert.ok(maxAt <= 10, `every flock in by the tenth step after the seed's (the last at ${maxAt})`);
});

test('bird-first: the ahead work (the beat means and the name\'s ledges, made in the boot\'s slices) changes no step of any bird, and the first steps make no name ledges after it', () => {
  const SRC = born(once(once(fs.readFileSync(path.join(TMP, 'src', 'inkbirds.js'), 'utf8'), '    if (NAME_LEDGES) return true;\n', '    if (NAME_LEDGES) return true;\n    if (n === Infinity) HOST.__NL = (HOST.__NL || 0) + 1;\n'),
    '  function ahead() {\n', '  HOST.__done = function () { return !!AHU && AHI >= AHU.length && !!NAME_LEDGES && AHU.every(function (k) { return !!LB.W.kinds[k].mean; }); };\n  function ahead() {\n'));
  let n = 0, made = 0, calls = 0;
  for (const size of CI_SIZES) for (const held of [false, true]) for (const cut of [0, -1]) {
    const sky = ['fair', 'afterglow', 'firstlight', 'bluehour'][n % 4], seed = 2 + n % 9; n++;
    const run = (ah) => {
      const h = crypto.createHash('sha1'), steps = []; const sc = SCENES.natural(seed, size); sc.opt.sky = sky; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; }
      sc.opt.script = SRC; const sim = makeSim(sc.opt); sc.setup(sim); let q = 0;
      if (ah) { let left = 8; sim.host.budget = () => (left -= 0.75); for (; q < 200 && !sim.host.__done(); q++) { left = 8; sim.host.__ahead(); } assert.ok(sim.host.__done(), 'the ahead work done in 200 boot frames'); }
      sim.host.__NL = 0;
      for (let k = 0; k < 30; k++) { if (k === cut) sim.host.__after(0x5eed1 + 7919 * cut); sim.step(); h.update(stateOf(sim.B)); steps.push(h.copy().digest('hex')); }
      return { steps, NL: sim.host.__NL, q, led: JSON.stringify([sim.B.PW.ledges, sim.B.PW.glyphs, sim.B.PW.nameG]) };
    };
    const a = run(true), b = run(false), at = `${size}${held ? ' held' : ''} ${sky} seed ${seed} cut ${cut}`;
    const k = a.steps.findIndex((s, q) => s !== b.steps[q]);
    assert.equal(k, -1, at + ': the birds differ from step ' + k + ' with the ahead work');
    assert.ok(a.led === b.led, at + ': the ledges made on the name\'s ledges from the ahead differ from those made at the step');
    assert.equal(a.NL, 0, at + ': the name\'s ledges made whole in the first steps after the ahead'); made += b.NL; calls += a.q;
  }
  console.log(`# ${n} scenes: the same steps with and without the ahead (${(calls / n).toFixed(0)} boot frames' slices a scene); the name's ledges made whole in the first steps ${made} times without it, never with it`);
  assert.ok(made >= n / 4, 'the scenes reach the ledges in their first steps');
});
