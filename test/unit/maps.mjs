// test/unit/maps.mjs: the maps and the director, the plan's stamp, and the plan's worker against the page's own plan
// (split from test/unit.mjs, 2026-11-07: one file an area, found by glob, so two PRs that add tests never share a file)
// plant: {"file": "src/world/135-director.js", "find": "          if (ie > i && (ie + 0.5 * (j & 1)) * g < phi_) i = ie;", "with": "", "why": "the director's new-slot scan walks the old disc's inside a column at a time again (thousands a tick)"}
// plant: {"file": "src/world/135-director.js", "find": "          if (ie > i && (ie + 0.5 * (j & 1)) * g < phi_) i = ie;", "with": "          if (ie + 2 > i) i = ie + 2;", "why": "the scan jumps past the old disc's far side: the first new slots beyond it never committed"}
// plant: {"file": "src/world/166-far-field-sampling.js", "find": "if (!sync && KFD.ix === KF.ix && KFD.ci === ci", "with": "if (false && KFD.ix === KF.ix && KFD.ci === ci", "why": "the far field derived again every frame though nothing it reads has moved (0.57 ms a frame at 4x, not 0.15)"}
// plant: {"file": "src/world/166-far-field-sampling.js", "find": "if (!sync && KFD.ix === KF.ix && KFD.ci === ci", "with": "if (!sync && KFD.ci === ci", "why": "the far field's derive skipped when the plan's arrays are replaced under the same window: the old derived field kept"}
// plant: {"file": "src/world/160-weights-grids.js", "find": "KF_FRAME = 48, KW_NEW = 32;", "with": "KF_FRAME = 48, KW_NEW = 1e9;", "why": "the near grid's new row baked whole in one slice again (15-28 ms at 4x every 64 m)"}
// plant: {"file": "src/world/160-weights-grids.js", "find": "KF_FRAME = 48, KW_NEW = 32;", "with": "KF_FRAME = 48, KW_NEW = 2;", "why": "the near grid's new texels too few a slice: a read meets one before it is made"}
import { test, assert, fs, os, path, vm, crypto, execFileSync, ROOT, TMP, WORLD, cut, golden, md5, upd, digest, STREAMS, VEC, fileURLToPath } from '../unit-lib.mjs';

// ------------------------------------------------------------------ the maps, the director, the weights' grids
// (the spans the plan's worker copies, the director's step after them; the page's globals they read stubbed)
const A1 = '  var CW = (function () {\n', A2 = '  var MAPS = {', A3 = '  var KN = 256, KSTEP = 64,';
const E1 = '\n  })();\n', E2 = '    return w.kit(MAPS.mc, MAPS.pc, MAPS.kw);\n  }\n', E3 = '  var KFROWS = FN * FN / KN;';
const DS = '  var DIR_DT = 0.5, DIR_SEE = 5,', DE = '  /* ---------------------------------------------------------------- the weights\' grids';
const PLANCODE = cut(WORLD, A1, E1, true) + cut(WORLD, A2, E2, true) + cut(WORLD, A3, E3) + cut(WORLD, DS, DE);
const PRE = '  var PI = Math.PI, DEG = Math.PI / 180, FRT = { tanX: Math.tan(36 * DEG), tanY: 1 }; function bootMark() {}\n' +
  '  function angDiff(a, b) { var d = a - b; d -= Math.floor((d + Math.PI) / (2 * Math.PI)) * 2 * Math.PI; return d; }\n';
const EXPOSE = '\n  G.kwFirst = typeof kwFirst === \'function\' ? kwFirst : null; G.HALF = typeof KW_MARGIN === \'number\' ? Math.atan(FRT.tanX) + KW_MARGIN : 0;' +
  '\n  G.MAPS = MAPS; G.KW = KW; G.KG = KG; G.KF = KF; G.mapsInit = mapsInit; G.kwFollow = kwFollow; G.kitAt = kitAt; G.directorStep = directorStep;' +
  '\n  G.kwAdoptFirst = kwAdoptFirst; G.kwAdoptRest = kwAdoptRest; G.kfFollow = kfFollow;\n';
const pageFn = vm.runInThisContext('(function (G, CS) {\n  \'use strict\';\n' + PRE + PLANCODE + EXPOSE + '})');
function page() { const G = {}, CS = { x: 0, z: 0 }; pageFn(G, CS); G.CS = CS; return G; }
function snap(G) {   // the plan's state, hashed: the anchors, the director, the grids, and 400 kit and field samples about the camera
  const D = G.MAPS.D, KW = G.KW, KF = G.KF, KG = G.KG, out = {};
  let h = md5(); ['B', 'S', 'N'].forEach((n) => { const f = D.fam[n]; h.update(n); upd(h, [f.n, f.nActive]); for (const [k, r] of f.tab) { upd(h, k); upd(h, r); } }); out.anchors = h.digest('hex').slice(0, 12);
  out.dir = digest([D.cam, D.t, D.log, D.seen, D.nMean, D.land0, D.landScore, D.scale, G.MAPS.w.aC, G.MAPS.w.aH, G.MAPS.ox, G.MAPS.oz]);
  out.kw = digest([KW.data, KW.ix, KW.dx, KG.v, KG.ix, KW.baked, KW.derived, KW.i0, KW.j0, KW.qi, KW.di, KW.ok, KW.cx, KW.cz]);
  out.kf = digest([KF.data, KF.ix, KF.dx, KF.baked, KF.derived, KF.i0, KF.j0, KF.ok, KF.cx, KF.cz]);
  h = md5(); const o = new Float64Array(8);
  for (let k = 0; k < 400; k++) { const a = k * 2.399963, r = 40 * Math.sqrt(k), x = G.CS.x + r * Math.cos(a), z = G.CS.z + r * Math.sin(a); const w = G.kitAt(x, z); upd(h, [w.wD, w.wC]); D.fieldP(x + G.MAPS.ox, z + G.MAPS.oz, o); upd(h, o); }
  out.samples = h.digest('hex').slice(0, 12);
  return out;
}
function fly(G, seconds) {   // a slow turn at 30 m/s: the director's step and the grids' follow every 1/60 s
  const dt = 1 / 60; let t = G.t || 0, psi = 0.7;
  for (let k = 0; k < seconds * 60; k++) { t += dt; psi += 0.0004 * Math.sin(t / 40); G.CS.x += 30 * dt * Math.sin(psi); G.CS.z += 30 * dt * Math.cos(psi); G.directorStep(t); G.kwFollow(G.CS.x, G.CS.z, false); }
  G.t = t;
}
test('maps: kit weights in [0, 1], finite', () => {
  const G = page(); G.mapsInit(11); G.kwFollow(0, 0, true);
  for (let k = 0; k < 3000; k++) {
    const a = k * 2.399963, r = 60 * Math.sqrt(k), w = G.kitAt(r * Math.cos(a), r * Math.sin(a));
    assert.ok(Number.isFinite(w.wD) && Number.isFinite(w.wC) && w.wD >= 0 && w.wD <= 1 && w.wC >= 0 && w.wC <= 1, `kitAt sample ${k}: ${JSON.stringify(w)}`);
  }
});
test('maps: the same seed, the same plan and flight (golden)', () => {
  const run = (seed) => { const G = page(); G.mapsInit(seed); G.kwFollow(0, 0, true); const a = snap(G); fly(G, 15); return { plan: a, flight: snap(G) }; };
  const a = run(11), b = run(11), c = run(3);
  assert.deepEqual(a, b, 'the same seed, the same plan and flight');
  assert.notDeepEqual(a.plan, c.plan, 'another seed, another plan');
  golden('maps.seed11', a); golden('maps.seed3', c);
});

// ------------------------------------------------------------------ the plan's stamp reads code, not comments
test('plan: the stamp is blind to comments and spacing', async () => {
  const { spans, stamp } = await import(new URL('../../tools/plan.mjs', import.meta.url));
  const acorn = (await import('acorn'));
  const sp = spans(WORLD), cut = sp.map((s) => {   // each span with every comment and blank run cut (its lines kept)
    const cs = []; acorn.parse('(function () {\n' + s + '\n})', { ecmaVersion: 'latest', onComment: (b, t, a, e) => cs.push([a - 15, e - 15]) });
    let out = '', at = 0; for (const [a, e] of cs) { out += s.slice(at, a); at = e; } return (out + s.slice(at)).replace(/[ \t]+\n/g, '\n');
  });
  assert.ok(cut.join('').length < sp.join('').length, 'the spans hold comments to cut');
  assert.equal(stamp(cut), stamp(sp), 'PW_V is the same with every comment out of the spans');
  assert.notEqual(stamp(sp.map((s, i) => (i === 3 ? s.replace('KSTEP = 64', 'KSTEP = 65') : s))), stamp(sp), 'and moves with the code');
});

// ------------------------------------------------------------------ the plan's worker against the page's own plan
test('plan: the worker\'s plan, adopted, is the page\'s', async () => {
  const name = (WORLD.match(/new Worker\((['"])\/(plan[^'"]*\.js)\1\)/) || [])[2];
  assert.ok(name, 'the world starts no plan worker');
  // the worker as the build ships it (tools/plan.mjs buildPlan: minified; from the same dev build), or site/'s while it is still committed
  const planSrc = fs.existsSync(path.join(ROOT, 'tools', 'plan.mjs'))
    ? await (async (m) => (m.buildPlan ? (await m.buildPlan(WORLD, name)).text : m.makePlan(WORLD, name).text))(await import(new URL('../../tools/plan.mjs', import.meta.url)))
    : fs.readFileSync(path.join(ROOT, 'site', name), 'utf8');
  const v = (planSrc.match(/var PLANV = '([0-9a-f]+)'/) || planSrc.match(/'([0-9a-f]{12})'/) || [])[1];   // (minified: PLANV renamed, its value the first 12-hex string)
  assert.equal((WORLD.match(/var PW_V = '([0-9a-f]*)';/) || [])[1], v, 'the world\'s PW_V is the worker\'s stamp');
  for (const seed of [11, 3]) {
    // (world-perf lane) two answers: the first frame's (planFirst's: kwFirst about the landing), then the window's rest
    let listener = null; const msgs = [];
    vm.runInThisContext('(function (addEventListener, postMessage, close) {\n' + planSrc + '\n})')((k, f) => { if (k === 'message') listener = f; }, (m, tr) => { msgs.push(structuredClone(m, { transfer: tr || [] })); }, () => {});
    listener({ data: { v, seed, yaw: 0.7, half: Math.atan(Math.tan(36 * Math.PI / 180)) + 5 * Math.PI / 180 } });
    const msg = msgs[0];
    assert.ok(msg && msg.seed === seed && msg.v === v && msg.part === 1, 'the worker answered');
    assert.ok(msgs.length === (msg.first.part ? 2 : 1) && (!msg.first.part || msgs[1].part === 2), 'and then with the rest');
    const adopt = () => {   // planAdopt's lines (planVisit's kfFollow after it)
      const W = page(); W.mapsInit(seed, msg.inj);
      Object.assign(W.KW, { data: msg.kw.data.slice(), ix: msg.kw.ix.slice(), dx: msg.kw.dx.slice(), baked: msg.kw.baked, derived: msg.kw.derived, dirty: msg.kw.dirty.slice() });
      Object.assign(W.KG, { v: msg.kg.v.slice(), ix: msg.kg.ix.slice() });
      Object.assign(W.KF, { data: msg.kf.data.slice(), ix: msg.kf.ix.slice(), dx: msg.kf.dx.slice(), baked: msg.kf.baked, derived: msg.kf.derived, dirty: msg.kf.dirty });
      W.kwAdoptFirst(msg.first, msg.kwr ? msg.kwr.slice() : null); W.kfFollow(0, 0, true);
      return W;
    };
    const W = adopt(); if (msgs[1]) W.kwAdoptRest(msgs[1]);   // both answers
    const W1 = adopt();   // the first alone (the rest never came: the page bakes it, as before)
    W.kwFollow(0, 0, true); W1.kwFollow(0, 0, true);
    const P = page(); P.mapsInit(seed); P.kwFollow(0, 0, true);   // the page's own, whole
    assert.deepEqual(snap(W), snap(P), `seed ${seed}: the adopted plan is the page's`);
    assert.deepEqual(snap(W1), snap(P), `seed ${seed}: the first answer alone, the rest made here, is the page's too`);
    fly(W, 10); fly(P, 10);
    assert.deepEqual(snap(W), snap(P), `seed ${seed}: and so is the flight after it`);
  }
});

// ------------------------------------------------------------------ the far field's follow: the plain scan's texels, at a fraction of its work
// (flight lane, 2026-12-28) kfFollow tested every cell of each ring's square (about 36,000 a call for 3,721 cells) and ran
// its derived pass (3,025 cells) every frame. It now visits each ring's cells only, in the same order, and runs the
// derived pass again only once what it reads has changed. KF_PLAIN is the function as it was: flown side by side with
// it, every frame, the grids are the same bytes; a steady call (nothing to bake) does no square's tests and no derived pass.
const KF_PLAIN = [
  "  function kfFollow(x, z, sync) {",
  "    var ci = Math.floor(x / FSTEP), cj = Math.floor(z / FSTEP), i, j, budget = sync ? 1e9 : KF_FRAME;",
  "    KF.i0 = ci; KF.j0 = cj;",
  "    for (var r = 0; r <= FH && budget > 0; r++) for (j = cj - r; j <= cj + r && budget > 0; j++) for (i = ci - r; i <= ci + r; i++) {   // (rings, the nearest first)",
  "      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;",
  "      var q = kmod(j, FN) * FN + kmod(i, FN), key = kkey(i, j);",
  "      if (KF.ix[q] === key) continue;",
  "      var tx = (i + 0.5) * FSTEP, tz = (j + 0.5) * FSTEP;",
  "      if ((tx - x) * (tx - x) + (tz - z) * (tz - z) > KF_RAW * KF_RAW) continue;",
  "      var k = kitAt(tx, tz);",
  "      KF.data[q * 4] = k.wD; KF.data[q * 4 + 1] = k.wC; KF.data[q * 4 + 2] = SEA_LO; KF.data[q * 4 + 3] = SINK;",
  "      KF.ix[q] = key; KF.dx[q] = BADK; KF.baked++; KF.dirty = true;",
  "      if (--budget <= 0) break;",
  "    }",
  "    for (j = cj - FDH; j <= cj + FDH; j++) for (i = ci - FDH; i <= ci + FDH; i++) {",
  "      var q2 = kmod(j, FN) * FN + kmod(i, FN), key2 = kkey(i, j);",
  "      if (KF.dx[q2] === key2 || KF.ix[q2] !== key2) continue;",
  "      var lv = 1e9, sk = -1e9, ok = true;",
  "      for (var b = -FAR_R; b <= FAR_R && ok; b++) for (var a = -FAR_R; a <= FAR_R; a++) {",
  "        var qa = kmod(j + b, FN) * FN + kmod(i + a, FN);",
  "        if (KF.ix[qa] !== kkey(i + a, j + b)) { ok = false; break; }",
  "        var w = KF.data[qa * 4 + 1], d = KLIP * FSTEP * (Math.abs(a) + Math.abs(b));",
  "        lv = Math.min(lv, SEA_LO + RISE * w + d); sk = Math.max(sk, SINK * w - d);",
  "      }",
  "      if (!ok) continue;",
  "      KF.data[q2 * 4 + 2] = lv; KF.data[q2 * 4 + 3] = sk; KF.dx[q2] = key2; KF.derived++; KF.dirty = true;",
  "    }",
  "    KF.ok = true;",
  "    KF.cx = (KF.i0 + 0.5) * FSTEP; KF.cz = (KF.j0 + 0.5) * FSTEP;",
  "  }"
].join('\n') + '\n';
const KF_AT = '  function kfFollow(x, z, sync) {';
function kfPage(plain) {   // the plan's spans, kfFollow the shipped one or the plain one; Math and kmod counted
  const i = PLANCODE.indexOf(KF_AT), e = PLANCODE.indexOf('\n  }\n', i) + 5;
  assert.ok(i > 0 && e > i, 'kfFollow not found in the plan\'s spans');
  const code = plain ? PLANCODE.slice(0, i) + KF_PLAIN + PLANCODE.slice(e) : PLANCODE;
  const C = { math: 0, kmod: 0, on: false }, M = Object.create(Math);   // (counted only while C.on: the flight runs at speed)
  C.count = (on) => { C.on = on; C.math = 0; C.kmod = 0; for (const k of ['max', 'min', 'abs']) M[k] = on ? function () { C.math++; return Math[k].apply(Math, arguments); } : Math[k]; };
  C.count(false);
  const f = vm.runInThisContext('(function (G, CS, Math, C) {\n  \'use strict\';\n' + PRE + code +
    '\n  function kmod(i, n) { if (C.on) C.kmod++; return ((i % n) + n) % n; }\n' + EXPOSE + '  G.BADK = BADK; G.FH = FH;\n})');
  const G = {}, CS = { x: 0, z: 0 }; f(G, CS, M, C); G.CS = CS; G.C = C; return G;
}
test('maps: the far field\'s follow is the plain scan\'s, byte for byte, every frame', () => {
  for (const seed of [11]) {   // (one seed: the scan's order and budget are the same on every seed; a second added 3 s)
    const P = kfPage(true), N = kfPage(false), both = [P, N];
    for (const G of both) { G.mapsInit(seed); G.kwFollow(0, 0, true); }
    const same = (k, why) => {
      for (const n of ['data', 'ix', 'dx']) assert.ok(Buffer.from(P.KF[n].buffer).equals(Buffer.from(N.KF[n].buffer)), `seed ${seed}, frame ${k}: KF.${n} (${why})`);
      for (const n of ['baked', 'derived', 'i0', 'j0', 'ok', 'cx', 'cz', 'dirty']) assert.equal(N.KF[n], P.KF[n], `seed ${seed}, frame ${k}: KF.${n} (${why})`);
    };
    same(0, 'the plan');
    // a flight that turns, runs fast and jumps (the slice's budget spent), and turns back over what it baked
    const dt = 1 / 60; let t = 0, psi = 0.7, x = 0, z = 0, spent = 0;
    for (let k = 1; k <= 3000; k++) {
      t += dt; const v = k < 900 ? 30 : k < 1500 ? 400 : 60; psi += k % 900 < 150 ? 0.01 : 0.0004 * Math.sin(t / 40);
      x += v * dt * Math.sin(psi); z += v * dt * Math.cos(psi);
      if (v === 400 && k % 150 === 0) { x += 4000 * Math.sin(psi); z += 4000 * Math.cos(psi); }   // (a jump of 4 km: more texels in reach than one slice's budget)
      if (k === 2600) for (const G of both) Object.assign(G.KF, { ix: G.KF.ix.slice(), dx: new Int32Array(G.KF.dx.length).fill(G.BADK) });   // (new arrays, as planAdopt's: the derived pass runs again)
      const b0 = N.KF.baked;
      for (const G of both) {   // (the director's step, then kwFollow's first line and its last: KW's own work reads nothing of KF's)
        G.CS.x = x; G.CS.z = z; G.KF.dirty = false; G.directorStep(t);
        if (G.MAPS.D && G.MAPS.D.rest) G.MAPS.D.tickRest(Infinity);
        G.kfFollow(x, z, false);
      }
      if (N.KF.baked - b0 === 48) spent++;
      same(k, k < 900 ? 'cruise' : k < 1500 ? 'fast' : k < 2600 ? 'back' : 'the arrays replaced');
    }
    assert.ok(N.KF.baked > 3000 && N.KF.derived > 3000 && spent > 5, `seed ${seed}: the flight baked, derived and spent the slice's budget (${N.KF.baked}, ${N.KF.derived}, ${spent} frames)`);
    // a steady call (the camera where it was: nothing to bake): each ring cell visited once, no square's tests, no derived pass
    for (const G of both) { G.C.count(true); G.kfFollow(x, z, false); G.C.on = false; }
    const cells = (2 * N.FH + 1) ** 2;
    assert.equal(N.C.kmod, 2 * cells, `seed ${seed}: a steady call visits the ${cells} ring cells once each and derives nothing`);
    assert.equal(N.C.math, 0, `seed ${seed}: and tests no square's cells (the plain scan: ${P.C.math} Math calls)`);
    assert.ok(P.C.kmod > 3 * cells, 'the plain scan, counted, is the slower one');
  }
});

// ------------------------------------------------------------------ the near grid's new texels, KW_NEW a slice, none read before it is made
// (flight lane, 2026-12-28) a step onto the next 64 m texel brings 252 new raw texels (kitAt each) and as many derived,
// which came in one slice (15-28 ms at 4x, every 64 m). They now come KW_NEW a slice. Flown beside a grid that bakes
// them whole (KW_NEW unbounded): every frame, every texel a read can reach (the sampled window KSH and the spline's 2:
// bsGrid's clamp, the GPU's within KN1) is baked, derived and the same bytes; once settled, the whole window is.
function kwPage(whole) {
  const code = whole ? PLANCODE.replace(/KW_NEW = [0-9.e]+/, 'KW_NEW = 1e9') : PLANCODE;
  assert.ok(/KW_NEW = [0-9.e]+/.test(PLANCODE), 'KW_NEW not found in the plan\'s spans');
  const f = vm.runInThisContext('(function (G, CS) {\n  \'use strict\';\n' + PRE + code + EXPOSE +
    '  G.K = { KSH: KSH, KDH: KDH, KH: KH, KN: KN, KW_NEW: KW_NEW, kkey: kkey, kmod: kmod };\n})');
  const G = {}, CS = { x: 0, z: 0 }; f(G, CS); G.CS = CS; return G;
}
test('maps: the near grid\'s new texels come KW_NEW a slice, and every texel a read can reach is made, the same', () => {
  const P = kwPage(true), N = kwPage(false), K = N.K, reach = K.KSH + 2;
  for (const G of [P, N]) { G.mapsInit(11); G.kwFollow(0, 0, true); }
  const texel = (G, i, j) => K.kmod(j, K.KN) * K.KN + K.kmod(i, K.KN);
  const made = (k, i, j) => {   // (i, j) baked and derived in N, its bytes P's
    const q = texel(N, i, j), key = K.kkey(i, j);
    if (N.KW.ix[q] !== key || N.KW.dx[q] !== key) assert.fail(`frame ${k}: the texel ${i - N.KW.i0}, ${j - N.KW.j0} from the camera's is read before it is made`);
    for (let c = 0; c < 4; c++) if (!Object.is(N.KW.data[q * 4 + c], P.KW.data[q * 4 + c])) assert.fail(`frame ${k}: the texel ${i - N.KW.i0}, ${j - N.KW.j0}: channel ${c} ${N.KW.data[q * 4 + c]} against ${P.KW.data[q * 4 + c]}`);
  };
  const dt = 1 / 60; let t = 0, psi = 0.7, x = 0, z = 0, most = 0, capped = 0;
  for (let k = 1; k <= 1800; k++) {   // (30 m/s, then 120 (ten times the realms' 12), then 12, turning)
    t += dt; const v = k < 900 ? 30 : k < 1500 ? 120 : 12; psi += k % 600 < 100 ? 0.01 : 0.0004 * Math.sin(t / 40);
    x += v * dt * Math.sin(psi); z += v * dt * Math.cos(psi);
    for (const G of [P, N]) { G.CS.x = x; G.CS.z = z; G.directorStep(t); }
    const b0 = N.KW.baked; P.kwFollow(x, z, false); N.kwFollow(x, z, false);
    const nb = N.KW.baked - b0; most = Math.max(most, nb); if (nb === K.KW_NEW) capped++;
    const i0 = N.KW.i0, j0 = N.KW.j0, r = k % 10 ? reach - 2 : -reach;   // (the outer band every frame, the whole reach every tenth)
    for (let j = j0 - reach; j <= j0 + reach; j++) for (let i = i0 - reach; i <= i0 + reach; i++) {
      if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) < r) continue;
      made(k, i, j);
    }
  }
  assert.ok(most <= K.KW_NEW && capped > 20, `no slice bakes more than KW_NEW new texels (most ${most}), and the cap was met (${capped} slices)`);
  for (let s = 0; s < 400 && (N.KW.qi < 2 * K.KH || N.KW.di < 2 * K.KDH + 1); s++) N.kwFollow(x, z, false);   // (settled where it is)
  assert.ok(N.KW.qi >= 2 * K.KH && N.KW.di >= 2 * K.KDH + 1, 'the queues done');
  for (let j = N.KW.j0 - K.KDH; j <= N.KW.j0 + K.KDH; j++) for (let i = N.KW.i0 - K.KDH; i <= N.KW.i0 + K.KDH; i++) made('settled', i, j);
  for (let j = N.KW.j0 - K.KH; j < N.KW.j0 + K.KH; j++) for (let i = N.KW.i0 - K.KH; i < N.KW.i0 + K.KH; i++) {
    const q = texel(N, i, j); assert.equal(N.KW.ix[q], K.kkey(i, j), 'settled: the raw window whole');
    for (let c = 0; c < 2; c++) assert.ok(Object.is(N.KW.data[q * 4 + c], P.KW.data[q * 4 + c]), 'settled: the raw window\'s bytes');
  }
});

// the director's new-slot scan as it was: every column of a row, the old disc's inside skipped one by one (135, until
// the flight lane's jump across it)
const EACHNEW_PLAIN = [
  "  Lattice.prototype.eachNew = function (x, z, px, pz, r, fn) {",
  "    var g = this.g, dz = this.dz, p = [0, 0], m = 0.35 * g;",
  "    var j0 = Math.floor((z - r) / dz) - 1, j1 = Math.ceil((z + r) / dz) + 1;",
  "    for (var j = j0; j <= j1; j++) {",
  "      var zr = j * dz, jz = 0.2 * g + 1e-6;",
  "      var dzc = Math.max(0, Math.abs(zr - z) - jz), hw = r * r - dzc * dzc;",
  "      var cw = hw > 0 ? Math.sqrt(hw) : 0;",
  "      var lo = x - cw - m - g, hi = x + cw + m + g;",
  "      var dzp = Math.abs(zr - pz) + jz, hp = r * r - dzp * dzp, pw = hp > 0 ? Math.sqrt(hp) : -1;",
  "      var plo = px - pw + m + g, phi_ = px + pw - m - g;",
  "      var i0 = Math.floor(lo / g), i1 = Math.ceil(hi / g);",
  "      for (var i = i0; i <= i1; i++) {",
  "        var xi = (i + 0.5 * (j & 1)) * g;",
  "        if (pw > 0 && xi > plo && xi < phi_) continue;",
  "        this.pos(i, j, p);",
  "        var d = Math.hypot(p[0] - x, p[1] - z);",
  "        if (d <= r && Math.hypot(p[0] - px, p[1] - pz) > r) fn(i, j, p[0], p[1], d);",
  "      }",
  "    }",
  "  };"
].join('\n');
test('maps: the director\'s new-slot scan finds the plain scan\'s slots in its order, and jumps the old disc\'s inside', () => {
  const JUMP = "          if (ie > i && (ie + 0.5 * (j & 1)) * g < phi_) i = ie;";
  assert.ok(PLANCODE.includes(JUMP), 'the scan\'s jump is not where the test looks');
  const C = { skips: 0, rows: 0 };
  const code = PLANCODE.replace(JUMP, '          C.skips++;\n' + JUMP).replace('    for (var j = j0; j <= j1; j++) {\n      var zr = j * dz, jz = 0.2 * g + 1e-6;', '    for (var j = j0; j <= j1; j++) { C.rows++;\n      var zr = j * dz, jz = 0.2 * g + 1e-6;');
  assert.notEqual(code.split('C.rows++').length, 1, 'the scan\'s rows not counted');
  const G = {}; vm.runInThisContext('(function (G, CS, C) {\n  \'use strict\';\n' + PRE + code + EXPOSE + '})')(G, { x: 0, z: 0 }, C);
  const LOLD = { prototype: {} }; vm.runInThisContext('(function (Lattice) {\n' + EACHNEW_PLAIN + '\n})')(LOLD);
  const plain = LOLD.prototype.eachNew;
  G.mapsInit(11);
  let calls = 0, found = 0, s = 99;
  const r01 = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
  for (const n of ['B', 'S', 'N']) {
    const lat = G.MAPS.D.fam[n].lat, R = G.MAPS.D.fam[n].Rc;
    let x = (r01() - 0.5) * 2e5, z = (r01() - 0.5) * 2e5;
    for (let k = 0; k < 400; k++) {
      const step = k % 50 === 49 ? 20000 * r01() : k % 10 === 9 ? 400 * r01() : 6, a = r01() * 2 * Math.PI;   // (a tick's 6 m at 12 m/s; now and then far)
      const px = x, pz = z; x += step * Math.sin(a); z += step * Math.cos(a);
      for (const r of [R, R * 0.37 + 50]) {
        const A = [], B = [];
        plain.call(lat, x, z, px, pz, r, (...q) => A.push(q));
        C.skips = 0; C.rows = 0;
        lat.eachNew(x, z, px, pz, r, (...q) => B.push(q));
        assert.equal(B.length, A.length, `family ${n}, tick ${k}, r ${r}: ${B.length} new slots, the plain scan ${A.length}`);
        for (let q = 0; q < A.length; q++) for (let e = 0; e < 5; e++) assert.ok(Object.is(A[q][e], B[q][e]), `family ${n}, tick ${k}: slot ${q} differs`);
        assert.ok(C.skips <= 2 * C.rows, `family ${n}, tick ${k}: the old disc's inside entered ${C.skips} times over ${C.rows} rows`);
        calls++; found += A.length;
      }
    }
  }
  assert.ok(found > 500, `only ${found} new slots found (the test proves little)`);
  console.log(`# maps: the director's scan: ${calls} scans, ${found} slots, the same`);
});
