import { test, assert, fs, path, vm, ROOT, WORLD, cut, golden, digest, STREAMS, VEC } from '../unit-lib.mjs';

const SKYDEF = cut(WORLD, '  var WSKY = {', '  function skyRaw(S, K, sunDir) {');
const SKYR = /var SKY_RATE = ([\d.]+);/.exec(WORLD)[1], MOON_AFTER = +/SKY_MOON_AFTER = ([\d.]+)/.exec(WORLD)[1];
const SKYORD = cut(WORLD, '  function skyInit(V) {', '  function skyAt(t) {');
const HEAD0 = cut(WORLD, '  function airHeading0()', '\n', true)
  + cut(WORLD, '  var AIR_LAT = ', '\n', true) + cut(WORLD, '  function airEq(', '\n', true);
function skyWorld(seed, hour, at) {
  return vm.runInThisContext('(function (SEED, HOURV, AT) {\n  \'use strict\';\n' +
    '  var HOUR = HOURV, J = { seed: SEED };\n' +
    '  function attr(n) { return n === \'data-sky-at\' ? String(AT) : null; }\n' +
    '  function lin2lab(c) { return [0, 0, 0]; } function lab2linA() { return [0, 0, 0]; } function lin2lab3() { return [0, 0, 0]; }\n' +
    '  var PI = Math.PI, DEG = Math.PI / 180;\n' + STREAMS + VEC +
    '  function lch() { return [0, 0, 0]; }\n' + SKYDEF + HEAD0 + SKYORD +
    '  skyInit({ paramsBase: new Float32Array(128) });\n' +
    '  return { SKY: SKY, WSKY: WSKY, skyNext: skyNext, skyReseed: skyReseed, SKY_RECENT: SKY_RECENT, SKY_FAR: SKY_FAR };\n})')(seed, hour, at);
}
test('sky: after the cut the order is the visit\'s own read\'s, the opening kept', () => {
  const after = (read, inMove) => {
    const K = skyWorld(11, 'sunset', 0.5); K.skyNext(); K.SKY.i = 0; K.SKY.k = inMove ? 0.3 : 0;
    const open = JSON.stringify(K.SKY.seq.slice(0, inMove ? 2 : 1));
    K.skyReseed(read); for (let n = 0; n < 30; n++) K.skyNext();
    const ids = K.SKY.seq.map((x) => x.id), back = Math.min(K.SKY_RECENT, K.SKY.ids.length - 2);
    for (let i = 1; i < ids.length; i++) assert.ok(!ids.slice(Math.max(0, i - back), i).includes(ids[i]), `read ${read}: sky ${i} (${ids[i]}) is one of the last ${back}`);
    for (const id of new Set(ids)) assert.equal(K.SKY.visits[id], ids.filter((x) => x === id).length, `read ${read}: ${id}'s visits count the order`);
    return { open, head: JSON.stringify(K.SKY.seq.slice(0, inMove ? 2 : 1).map((x) => [x.id, x.at, x.hold, x.move])), rest: K.SKY.seq.slice(inMove ? 2 : 1).map((x) => x.id + ':' + x.hold.toFixed(4)).join(' ') };
  };
  for (const inMove of [false, true]) {
    const a = after(5, inMove), b = after(5 + 16, inMove), c = after(5, inMove);
    assert.equal(a.head, b.head, 'the skies on show are kept, whatever the read');
    assert.notEqual(a.rest, b.rest, 'two reads of one opening go on differently');
    assert.equal(a.rest, c.rest, 'one read, one order');
  }
});
test('sky: the order\'s rules', () => {
  const hours = ['dawn', 'day', 'rain', 'sunset', 'dusk', 'night'];
  let far = 0, steps = 0; const K0 = skyWorld(1, 'day', 0.5);
  for (let seed = 1; seed <= 120; seed++) {
    const hour = hours[seed % hours.length], K = skyWorld(seed * 2654435761 >>> 0, hour, (seed % 10) / 10), { SKY, WSKY } = K;
    const land = SKY.land[hour] || SKY.land.day;
    assert.ok(land.includes(SKY.seq[0].id), `seed ${seed}: the landing sky ${SKY.seq[0].id} is not one ${hour} lists (${land})`);
    assert.equal(SKY.landing.sky, SKY.seq[0].id);
    for (let n = 0; n < 40; n++) K.skyNext();
    const seen = new Set(SKY.seq.map((x) => x.id));
    assert.equal(seen.size, SKY.ids.length, `seed ${seed}: every sky seen in 40 changes (${[...seen]})`);
    const back = Math.min(K.SKY_RECENT, SKY.ids.length - 2);
    for (let i = 1; i < SKY.seq.length; i++) {
      const id = SKY.seq[i].id, prev = SKY.seq[i - 1];
      assert.ok(SKY.ids.includes(id));
      assert.ok(!SKY.seq.slice(Math.max(0, i - back), i).some((x) => x.id === id), `seed ${seed}: sky ${i} (${id}) is one of the last ${back}`);
      if (!prev.far) assert.ok(WSKY[prev.id].near.includes(id), `seed ${seed}: ${prev.id} -> ${id} is not near, but not marked far`);
      else far++;
      steps++;
      assert.ok(SKY.seq[i].at > prev.at && SKY.seq[i].hold > 0 && SKY.seq[i].move >= 55 && SKY.seq[i].move < 60);
    }
  }
  assert.ok(far > 0 && far / steps < K0.SKY_FAR, `far changes ${(far / steps).toFixed(3)} of ${steps} (some, and fewer than SKY_FAR's draws: a far draw may still land on a near sky)`);
});
test('sky: the same seed, the same order (golden)', () => {
  const order = (seed) => { const K = skyWorld(seed, 'night', 0.5); for (let n = 0; n < 30; n++) K.skyNext(); return K.SKY.seq.map((x) => x.id + ':' + x.hold.toFixed(6) + ':' + x.move.toFixed(6)); };
  assert.deepEqual(order(424242), order(424242));
  assert.notDeepEqual(order(424242), order(424243));
  golden('sky.order', { 424242: digest(order(424242)), 7: digest(order(7)) });
});

test('sky timing: holds 0.9-1.15 of their sky\'s, changes 55-60 s, each sky as the last change ends', () => {
  let moon = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const K = skyWorld(seed * 40503 >>> 0, ['dawn', 'day', 'rain', 'sunset', 'dusk', 'night'][seed % 6], 0.3); const { SKY, WSKY } = K;
    for (let n = 0; n < 30; n++) K.skyNext();
    SKY.seq.forEach((s, i) => {
      const own = WSKY[s.id].hold;
      if (i === 0 && s.id === 'moonlit') assert.ok(Math.abs(s.at + s.hold - MOON_AFTER) < 1e-9, `seed ${seed}: a moonlit opening holds ${MOON_AFTER} s past the cut (${s.at + s.hold})`);
      else assert.ok(s.hold >= 0.9 * own - 1e-9 && s.hold < 1.15 * own + 1e-9, `seed ${seed}, sky ${i} (${s.id}): hold ${s.hold} against its ${own}`);
      assert.ok(s.move >= 55 && s.move < 60, `seed ${seed}, sky ${i}: change ${s.move} s`);
      if (i) { const p = SKY.seq[i - 1]; assert.equal(s.at, p.at + p.hold + p.move, `seed ${seed}, sky ${i} starts as the last change ends`); }
      if (s.id === 'moonlit') { moon++; assert.ok(s.hold >= 171, `the moonlit sea's hold ${s.hold} (190 x 0.9 at the least)`); }
    });
  }
  assert.ok(moon > 0, 'the moonlit sea came in 60 visits');
});
test('sky timing: the visit opens as far through its first hold as data-sky-at says', () => {
  for (const at of [0, 0.25, 0.5, 0.999, 1]) {
    const { SKY } = skyWorld(7, 'night', at), s = SKY.seq[0], a = s.id === 'moonlit' ? Math.min(at, 0.6) : at;
    if (s.id === 'moonlit') assert.ok(Math.abs(s.at + s.hold - MOON_AFTER) < 1e-9 && s.at <= 0, `at ${at}: a moonlit opening holds ${MOON_AFTER} s past the cut`);
    else assert.ok(Math.abs(s.at + s.hold * a * 0.9) < 1e-9, `at ${at}: the first sky (${s.id}) starts ${s.at} (hold ${s.hold})`);
    assert.equal(SKY.landing.at, a);
  }
  for (const bad of ['x', -1, 2]) { const { SKY } = skyWorld(7, 'night', bad); assert.equal(SKY.landing.at, 0.5, `data-sky-at ${bad}: opens halfway`); }  let ml = 0; for (let sd = 1; sd < 400 && ml < 3; sd++) { const { SKY } = skyWorld(sd * 2654435761 >>> 0, 'night', 0.999); if (SKY.seq[0].id === 'moonlit') { ml++; assert.equal(SKY.landing.at, 0.6, 'a moonlit opening never past 0.6 of its hold'); } }
  assert.equal(ml, 3, 'three moonlit openings found');
});

const MARG = {};
const RATE = +/var SKY_RATE = ([\d.]+);/.exec(WORLD)[1] * 360 / +/AIR_SIDEREAL = ([\d.]+)/.exec(WORLD)[1], AFTER = +/SKY_MOON_AFTER = ([\d.]+)/.exec(WORLD)[1], FRAME0 = JSON.parse(/frame: (\[[\d., ]+\])/.exec(WORLD)[1]);
const OPEN_T = { t0: -143, t1: -85.5, t2: AFTER, t3: AFTER + 57, land: 0, rate: RATE };
test('night: an opening\'s moon stands in frame at the cut, clear of the words, on every baked window shape', () => {
  const R = cut(WORLD, '  var MRK = { R:', '  var MOON_LAND =');
  const M = vm.runInThisContext('(function () {' + R + ' return { moonPlan, moonAt, mrCam, mrProj, mrPix, mrRay, mrAng, MRK }; })')();
  const WIN = [
    ['lo-1080x1080', 393, 393, 3, 0.727, 4.2, [[25, 65, 368, 146], [24, 162, 369, 241], [24, 257, 369, 277], [24, 356, 58, 377], [82, 356, 117, 377], [141, 356, 195, 377]]],
    ['lo-1350x1080', 491, 393, 3, 0.582, 12.3, [[45, 58, 446, 152], [44, 169, 426, 249], [44, 264, 448, 284], [24, 356, 58, 377], [82, 356, 117, 377], [141, 356, 195, 377]]],
    ['lo-1920x1080', 699, 393, 3, 0.408, 11.3, [[149, 58, 550, 152], [148, 169, 530, 249], [148, 264, 552, 284], [28, 356, 62, 377], [86, 356, 121, 377], [145, 356, 199, 377]]],
  ];
  for (const [name, w, h, d, tanY, p, boxes] of WIN) for (const sigma of [1, -1]) {
    const W = w * d, H = h * d, I = { psi: 37, pN: p, pL: p, tanX: 0.727, tanY, W, H, boxes: boxes.map((b) => b.map((v) => v * d)), keepPx: 12 * d, coarse: true, noRoom: false, keyAz: 37 + 160, side: 1, sigma, lift: 0, ...OPEN_T };
    const P = M.moonPlan(I), C = M.mrCam(I.psi, p), o = { d: [0, 0, 0] };
    assert.ok(P.caseA && P.Hc === I.psi, `${name}: ahead`);
    M.moonAt(P, 0, o);
    const q = M.mrProj(C, I, o.d), x = (q[0] + 1) / 2, y = (1 - q[1]) / 2;
    assert.ok(q[2] > 0 && x > 0 && x < 1 && y > 0 && y < 1, `${name} sigma ${sigma}: in frame at the cut (${x.toFixed(3)}, ${y.toFixed(3)})`);
    const top = M.mrRay(C, I, Math.max(-1, Math.min(1, q[0])), 1);
    assert.ok(M.mrAng(o.d, top) >= M.MRK.R, `${name}: its whole disc under the top edge (${M.mrAng(o.d, top).toFixed(2)} deg from it; keep x${P.landKeep}, margin ${P.landMg}${P.landSide ? ', beside the words' : ''})`); MARG[name + sigma] = [+(M.mrAng(o.d, top) - M.MRK.R).toFixed(2), P.landKeep, P.landMg, !!P.landSide, +x.toFixed(3)];
    let foot = 180; for (const B of I.boxes) for (let i = 0; i <= 40; i++) for (const [px, py] of [[B[0] + (B[2] - B[0]) * i / 40, B[1]], [B[0] + (B[2] - B[0]) * i / 40, B[3]], [B[0], B[1] + (B[3] - B[1]) * i / 40], [B[2], B[1] + (B[3] - B[1]) * i / 40]]) foot = Math.min(foot, M.mrAng(o.d, M.mrPix(C, I, px, py)));
    assert.ok(foot >= M.MRK.FOOT, `${name} sigma ${sigma}: the footprint ${foot.toFixed(2)} deg from a word box (4.5)`);
    for (const B of I.boxes) assert.ok(!(x * W >= B[0] && x * W <= B[2] && y * H >= B[1] && y * H <= B[3]), `${name}: the moon's centre inside a word box`);
    let px0 = q[0];
    for (let t = 1; t < OPEN_T.t3; t += 1) { M.moonAt(P, t, o); const qq = M.mrProj(C, I, o.d); if (qq[2] > 0 && Math.abs(qq[0]) < 1.5 && o.el > 0) { assert.ok((qq[0] - px0) * Math.sign(q[0] || 1) >= -1e-9, `${name}: it only moves on, out (t ${t})`); px0 = qq[0]; } }
    M.moonAt(P, OPEN_T.t3 - 0.1, o); assert.ok(o.el < -M.MRK.R, `${name}: set before the stay ends (${o.el.toFixed(1)} deg)`);
    let gone = -1; for (let t = 0; t < OPEN_T.t3; t += 0.5) { M.moonAt(P, t, o); const qq = M.mrProj(C, I, o.d); if (!(qq[2] > 0 && Math.abs(qq[0]) < 1 && Math.abs(qq[1]) < 1)) { gone = t; break; } assert.ok(Math.abs(o.v - RATE) < 1e-9, `${name}: at the sky's own rate while in the window (t ${t}: ${o.v} deg/s)`); }
    assert.ok(gone > 0 && gone < OPEN_T.t3 - 30, `${name}: out of the window before its stay ends (at ${gone} s)`);
  }  console.log('# opening moon [top margin past the disc, keep share, margin, beside, x]: ' + JSON.stringify(MARG));
});

function boxRays(M, C, I, boxes) {
  const r = new Float64Array(boxes.length * 41 * 4 * 3); let k = 0;
  for (const B of boxes) for (let i = 0; i <= 40; i++) for (const [px, py] of [[B[0] + (B[2] - B[0]) * i / 40, B[1]], [B[0] + (B[2] - B[0]) * i / 40, B[3]], [B[0], B[1] + (B[3] - B[1]) * i / 40], [B[2], B[1] + (B[3] - B[1]) * i / 40]]) { const v = M.mrPix(C, I, px, py), l = Math.hypot(v[0], v[1], v[2]); r[k++] = v[0] / l; r[k++] = v[1] / l; r[k++] = v[2] / l; }
  return r;
}
function footOff(rays, d) { let m = -1; const x = d[0], y = d[1], z = d[2]; for (let i = 0; i < rays.length; i += 3) { const c = x * rays[i] + y * rays[i + 1] + z * rays[i + 2]; if (c > m) m = c; } return Math.acos(Math.min(1, m)) * 180 / Math.PI; }

test('night: every place the opening moon may take is whole and clear of the words on each band\'s smallest window', () => {
  const R = cut(WORLD, '  var MRK = { R:', '  var MOON_LAND =');
  const M = vm.runInThisContext('(function () { var PI = Math.PI, DEG = PI / 180, MOON = {}; function clockNow() { return 0; }\n' + R + cut(WORLD, '  var MOON_VEIL = 5,', '  function moonShown(t, out) {') +
    ' return { moonPlan, moonAt, mrCam, mrProj, mrPix, mrRay, mrAng, MRK, moonBandDir, moonPlaceS, MOON_XS, MOON_UPS }; })')();
  const SF = vm.runInThisContext('(function () { var DEG = Math.PI / 180, CAMUP = ' + /var CAMUP = ([\d.]+);/.exec(WORLD)[1] + ', FOV_LONG = ' + /var FOV_LONG = ([\d.]+);/.exec(WORLD)[1] + ', MOON_KEEP = ' + /MOON_KEEP = ([\d.]+)/.exec(WORLD)[1] +
    '; function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); } function lerp(a, b, t) { return a + (b - a) * t; }\n' +
    cut(WORLD, '  function frustumFor(', '  function setFrustum(') + cut(WORLD, '  var STILL_MIN = ', '  function stillInputs(') + ' return { stillFrame, stillView }; })')();
  const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'golden', 'still-words.json'), 'utf8'));
  let bars = 0;
  const whole = (C, I, d) => { const q = M.mrProj(C, I, d); if (!(q[2] > 0 && Math.abs(q[0]) < 1 && Math.abs(q[1]) < 1)) return -1; return Math.min(M.mrAng(d, M.mrRay(C, I, q[0], 1)), M.mrAng(d, M.mrRay(C, I, q[0], -1)), M.mrAng(d, M.mrRay(C, I, 1, q[1])), M.mrAng(d, M.mrRay(C, I, -1, q[1]))) - M.MRK.R; };
  let n = 0, least = 180, edge = 180;
  for (const key of Object.keys(G)) {
    const [tier, sh] = key.split('-'), [w0, h0] = sh.split('x').map(Number), F = SF.stillFrame(tier, w0, h0, FRAME0), [sw, shh] = G[key].min;
    assert.ok(F, key + ': in the tables');
    const vS = SF.stillView(F.bw, F.bh, FRAME0, {});
    const views = (W, H, sets) => { const aw = W / H, ty = aw >= F.bw / F.bh ? vS.tanX / aw : vS.tanY, vL = SF.stillView(W, H, FRAME0, {});
      return [['at the cut', { W, H, tanX: ty * aw, tanY: ty }, vS.pN, sets, {}], ['in its own view', { W, H, tanX: vL.tanX, tanY: vL.tanY }, vL.pN, sets, {}]]; };
    const wins = [[`${sw}x${shh}`, views(sw, shh, [G[key].small])]];
    for (const [W, Hs, Hl, shown, hidden] of G[key].bars || []) { wins.push([`${W}x${Hs}/${Hl} (the bar in and out)`, views(W, Hl, [shown, hidden])]); bars++; }
    for (const sigma of [1, -1]) for (const psi of [37, 151]) for (const up of M.MOON_UPS) {
      const I = { psi, pN: F.pN, pL: F.pN, tanX: F.tanX, tanY: F.tanY, W: F.W, H: F.H, boxes: F.boxes, keepPx: F.keepPx, coarse: F.coarse, noRoom: false, keyAz: psi + 160, side: 1, sigma, lift: 0, ...OPEN_T, landX: M.MRK.LANDX, landUp: up };
      const P = M.moonPlan(I);
      if (!(P.room || P.landRoom)) continue;
      for (const x of P.landSide ? [P.landX] : M.MOON_XS) {
        const sk = M.moonPlaceS(P, I, x);
        if (sk > P.thetaE - 2 * M.MRK.R - 1) continue;
        const d = M.moonBandDir(P, sk, [0, 0, 0]);
        for (const [wn, vs] of wins) for (const [view, V, pN, sets, RC] of vs) {
          if (!RC[psi]) { const C = M.mrCam(psi, pN); RC[psi] = { C, rays: sets.map((bx) => boxRays(M, C, V, bx)) }; }
          const e = whole(RC[psi].C, V, d); n++; edge = Math.min(edge, e);
          assert.ok(e >= -1e-6, `${key} at ${wn} ${view} (sigma ${sigma}, heading ${psi}, height ${up}, x ${x.toFixed(3)}): the disc not whole in the window (${e.toFixed(2)} deg)`);
          for (const rays of RC[psi].rays) { const f = footOff(rays, d); least = Math.min(least, f);
            assert.ok(f >= M.MRK.FOOT - 1e-9, `${key} at ${wn} ${view} (sigma ${sigma}, heading ${psi}, height ${up}, x ${x.toFixed(3)}): the footprint ${f.toFixed(2)} deg from a word box (4.5)`); }
        }
      }
    }
  }
  assert.ok(bars >= 10, `${bars} phone windows with a bar walked`);
  assert.ok(n >= 1000, `${n} places walked (the test is not empty)`);
  console.log(`# opening moon on the bands' smallest windows: ${n} places, the nearest box ${least.toFixed(2)} deg, the disc ${edge.toFixed(2)} deg inside the edge at least`);
});

test('night: the opening moon keeps clear of the words along its whole stay, on every iPhone window, the bar in and out', () => {
  const R = cut(WORLD, '  var MRK = { R:', '  var MOON_LAND =');
  const M = vm.runInThisContext('(function () { var PI = Math.PI, DEG = PI / 180, MOON = {}; function clockNow() { return 0; }\n' + R + cut(WORLD, '  var MOON_VEIL = 5,', '  function moonShown(t, out) {') +
    ' return { moonPlan, moonAt, mrCam, mrProj, mrPix, mrRay, mrAng, MRK, moonBandDir, moonPlaceS, MOON_XS, MOON_UPS }; })')();
  const SF = vm.runInThisContext('(function () { var DEG = Math.PI / 180, CAMUP = ' + /var CAMUP = ([\d.]+);/.exec(WORLD)[1] + ', FOV_LONG = ' + /var FOV_LONG = ([\d.]+);/.exec(WORLD)[1] + ', MOON_KEEP = ' + /MOON_KEEP = ([\d.]+)/.exec(WORLD)[1] +
    '; function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); } function lerp(a, b, t) { return a + (b - a) * t; }\n' +
    cut(WORLD, '  function frustumFor(', '  function setFrustum(') + cut(WORLD, '  var STILL_MIN = ', '  function stillInputs(') + ' return { stillFrame, stillView }; })')();
  const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'golden', 'still-words.json'), 'utf8'));
  const W8 = new Set(), KEEP = +/MOON_FOOT = ([\d.]+)/.exec(WORLD)[1];
  let n = 0, wins = 0, least = 180, out = { d: [0, 0, 0] };
  for (const key of Object.keys(G)) {
    if (!(G[key].bars || []).length) continue;
    const [tier, sh] = key.split('-'), [w0, h0] = sh.split('x').map(Number), F = SF.stillFrame(tier, w0, h0, FRAME0);
    const vS = SF.stillView(F.bw, F.bh, FRAME0, {});
    const views = [];
    for (const [W, , Hl, shown, hidden] of G[key].bars) {
      W8.add(W); wins++;
      const aw = W / Hl, ty = aw >= F.bw / F.bh ? vS.tanX / aw : vS.tanY, vL = SF.stillView(W, Hl, FRAME0, {});
      views.push([`${W}x${Hl}`, { W, H: Hl, tanX: ty * aw, tanY: ty }, vS.pN, [shown, hidden], {}], [`${W}x${Hl} in its own view`, { W, H: Hl, tanX: vL.tanX, tanY: vL.tanY }, vL.pN, [shown, hidden], {}]);
    }
    for (const sigma of [1, -1]) for (const psi of [37, 151]) for (const up of M.MOON_UPS) {
      const I = { psi, pN: F.pN, pL: F.pN, tanX: F.tanX, tanY: F.tanY, W: F.W, H: F.H, boxes: F.boxes, keepPx: F.keepPx, coarse: F.coarse, noRoom: false, keyAz: psi + 160, side: 1, sigma, lift: 0, ...OPEN_T, landX: M.MRK.LANDX, landUp: up };
      const P = M.moonPlan(I);
      if (!(P.room || P.landRoom)) continue;
      for (const x of P.landSide ? [P.landX] : M.MOON_XS) {
        const sk = M.moonPlaceS(P, I, x);
        if (sk > P.thetaE - 2 * M.MRK.R - 1) continue;
        const P2 = M.moonPlan({ ...I, landX: x }), d0 = M.moonBandDir(P, sk, [0, 0, 0]);
        M.moonAt(P2, 1e-6, out);
        assert.ok(M.mrAng(out.d, d0) < 0.05, `${key} (sigma ${sigma}, heading ${psi}, height ${up}, x ${x}): the stay starts ${M.mrAng(out.d, d0).toFixed(3)} deg from its place`);
        for (let t = 0; t <= AFTER; t += 10) {
          M.moonAt(P2, t + 1e-6, out); if (!(out.w > 0)) continue;
          for (const [wn, V, pN, sets, RC] of views) {
            const C = RC[psi] ? RC[psi].C : M.mrCam(psi, pN), q = M.mrProj(C, V, out.d), mx = 1 + 2 * Math.tan(M.MRK.R * Math.PI / 180) / Math.min(V.tanX, V.tanY);
            if (!RC[psi]) RC[psi] = { C, rays: sets.map((bx) => boxRays(M, C, V, bx)) };
            if (!(q[2] > 0 && Math.abs(q[0]) < mx && Math.abs(q[1]) < mx)) continue;
            for (const rays of RC[psi].rays) { const f = footOff(rays, out.d); n++; least = Math.min(least, f);
              assert.ok(f >= KEEP - 1e-9, `${key} at ${wn} (sigma ${sigma}, heading ${psi}, height ${up}, x ${x}) at ${t} s: the footprint ${f.toFixed(2)} deg from a word box (${KEEP})`); }
          }
        }
      }
    }
  }
  assert.ok(wins >= 14 && [...W8].sort((a, b) => a - b).join() === '360,375,390,393,402,412,414,428,430,440', `the iPhone windows walked: ${wins}, widths ${[...W8].sort((a, b) => a - b)}`);
  assert.ok(n >= 5000, `${n} moments walked (the test is not empty)`);
  console.log(`# opening moon's whole stay on ${wins} iPhone windows: ${n} moments, the nearest box ${least.toFixed(2)} deg`);
});

test('night: laying out the opening\'s cloud lobes leaves the late programs\' flags as they were', () => {
  const F = cut(WORLD, '  function moonLobes(', '  function moonVeil(');
  for (const before of [[0], [1]]) {
    const K = vm.runInThisContext('(function (B) { var DEG = Math.PI / 180, KITAPI = {}, LATEK = { creature: B[0] }, MOON_VEIL_AZ = 60, laid = 0;\n' +
      'function angd(a, b) { var d = ((a - b) % 360 + 540) % 360 - 180; return d; } function RNG() { return {}; }\n' +
      'function Cell(V, sc, ix, iz) { this.cx = ix * 100; this.cz = iz * 100; this.clouds = []; }\n' +
      'function cellApi(C) { return { hash: 1, flock: function () { LATEK.creature = 1; } }; }\n' + F +
      ' var V = { def: { layout: { scales: [{ radius: 200, size: 100 }] }, cell: function (api) { laid++; api.flock({}); } } };\n' +
      ' var out = moonLobes(V, 0, 0, 0); return { L: [LATEK.creature], laid: laid, out: out }; })')(before);
    assert.ok(K.laid > 0, 'the stub laid out some cells');
    assert.deepEqual(K.L, before, `the late programs' flags after the layout (${K.L}; before ${before})`);
  }
});

test('night: the opening moon\'s place is kept off a cloud body, from the lobes alone, in at most 4 plans', () => {
  const R = cut(WORLD, '  var MRK = { R:', '  var MOON_LAND =') + cut(WORLD, '  var CBS = new Float64Array(7)', '  var BIRDF = null;') + cut(WORLD, '  var MOON_VEIL = 5,', '  function moonShown(t, out) {');
  const M = vm.runInThisContext('(function () { var PI = Math.PI, DEG = PI / 180, MOON = {}; function clockNow() { return 0; }\n' + R + ' return { moonPlan, moonAt, moonClear, moonVeil, moonBandDir, mrCam, mrProj, mrPix, mrAng, MRK, MOON }; })')();
  const boxes = [[758, 340, 1160, 435], [758, 468, 1090, 545], [758, 578, 1062, 597], [48, 1018, 82, 1040], [106, 1018, 141, 1040], [165, 1018, 219, 1040]];
  const mk = () => ({ psi: 0, pN: 6, pL: 6, tanX: 0.7265, tanY: 0.4087, W: 1920, H: 1080, boxes, keepPx: 12, coarse: false, noRoom: false, keyAz: 160, side: 1, sigma: 1, lift: 0, ...OPEN_T });
  const eye = [0, 20, 0], E0 = {}, P0 = M.moonClear(E0, mk(), { lob: [], bnd: [] }, eye);
  assert.equal(E0.landX, 1 / 3); assert.equal(E0.landUp, null); assert.ok(M.MOON.landPlans <= 2, `no cloud: ${M.MOON.landPlans} plans`);
  const o = { d: [0, 0, 0] }; M.moonAt(P0, 0, o);
  const at = [eye[0] + o.d[0] * 2500, eye[1] + o.d[1] * 2500, eye[2] + o.d[2] * 2500], cloud = { lob: [at[0], at[1], at[2], 110], bnd: [at[0], at[1], at[2], 110, 0, 4] };
  assert.ok(M.moonVeil(cloud, o.d, M.MRK.R, ...eye) > 100, 'the cloud stands over the plain place');
  const E1 = {}, P1 = M.moonClear(E1, mk(), cloud, eye);
  assert.ok(M.MOON.landPlans <= 4, `${M.MOON.landPlans} plans`);
  M.moonAt(P1, 0, o);
  assert.ok(M.MOON.veil < 5 && M.moonVeil(cloud, o.d, M.MRK.R, ...eye) < 5, `the disc clear of the cloud (${M.MOON.veil})`);
  const C = M.mrCam(0, 6), q = M.mrProj(C, mk(), o.d), x = (q[0] + 1) / 2 * 1920, y = (1 - q[1]) / 2 * 1080;
  assert.ok(q[2] > 0 && x > 0 && x < 1920 && y > 0 && y < 1080, 'in frame');
  for (const B of boxes) { assert.ok(!(x >= B[0] && x <= B[2] && y >= B[1] && y <= B[3]), 'not in a word box'); for (let i = 0; i <= 20; i++) for (const [px, py] of [[B[0] + (B[2] - B[0]) * i / 20, B[1]], [B[0] + (B[2] - B[0]) * i / 20, B[3]]]) assert.ok(M.mrAng(o.d, M.mrPix(C, mk(), px, py)) >= M.MRK.FOOT, 'its footprint clear'); }
  const E2 = {}; M.moonClear(E2, mk(), cloud, eye); assert.deepEqual([E2.landX, E2.landUp], [E1.landX, E1.landUp], 'the same lobes, the same place');
});

const FXSTEP = cut(WORLD, '    for (j = 0; j < 8; j++) SKY.fx[j] = X.fx[j]', '    skySun(V, w, L);');
const FXPLACE = cut(WORLD, '  function skyFxPlace(', '  function abLong(a1, b1, a2, b2) {');
const FXOF = cut(WORLD, '    var fx = S.fx || {};', '\n', true) + cut(WORLD, '    O.fx = [fx.belt', '\n', true);
test('sky: across every change the galaxy\'s and the aurora\'s amounts are 0 or 1, never between (no fades)', () => {
  const step = new Function('SKY', 'X', 'Y', 'q', 'L', 'V', 'w', 'var j; function skySun() {}\n' + FXPLACE + FXSTEP);
  const fxOf = new Function('S', 'var O = {};\n' + FXOF + 'return O.fx;');
  const way = (a, b) => a.map((x, j) => (x + b[j]) / 2 * 0.25);
  let changes = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const K = skyWorld(seed * 2246822519 >>> 0, ['dawn', 'day', 'rain', 'sunset', 'dusk', 'night'][seed % 6], 0.5);
    for (let n = 0; n < 30; n++) K.skyNext();
    const seq = K.SKY.seq;
    for (let i = 1; i < seq.length; i++) {
      const A = { fx: fxOf(K.WSKY[seq[i - 1].id]), motes: 0 }, B = { fx: fxOf(K.WSKY[seq[i].id]), motes: 0 };
      const halves = seq[i].far || seq[i - 1].far ? [[A, { fx: way(A.fx, B.fx), motes: 0 }], [{ fx: way(A.fx, B.fx), motes: 0 }, B]] : [[A, B]];
      let last = null;
      for (const [X, Y] of halves) for (let k = 0; k <= 40; k++) {
        const S = { fx: new Float32Array(8), rise: new Float32Array(2) }, q = k / 40;
        step(S, X, Y, q, {}, null, 0);
        for (const j of [2, 3]) {
          assert.ok(S.fx[j] === 0 || S.fx[j] === 1, `seed ${seed}: ${seq[i - 1].id} -> ${seq[i].id} at q ${q}: fx ${j} is ${S.fx[j]} (only 0 or 1)`);
          assert.ok(S.rise[j - 2] >= 0 && S.rise[j - 2] <= 1, `rise ${j - 2} out of [0, 1]`);
          if (S.fx[j] && X.fx[j] > 0 && Y.fx[j] > 0) assert.equal(S.rise[j - 2], 1, 'whole while both ends have it');
        }
        if (last) for (const j of [0, 1]) assert.ok(Math.abs(S.rise[j] - last[j]) <= 1 / 40 + 1e-6, `seed ${seed}: the rise jumps (${last[j]} -> ${S.rise[j]})`);
        last = [S.rise[0], S.rise[1]];
      }
      changes++;
    }
  }
  assert.ok(changes > 500, `${changes} changes`);
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const js = (t) => t.replace(/\bfloat\s+/g, 'let ').replace(/(\d)\.(?!\d)/g, '$1.0');
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const EB = g.match(/^\s*float eb = radians\((mix\(-?[\d.]+, mix\(-?[\d.]+, -?[\d.]+, uAurB\.x\), uAur\.x\))\);/m), DL = g.match(/^\s*float D = (6371\.0 \* \(acos\(cos\(eb\) \/ \(1\.0 \+ [\d.]+ \/ 6371\.0\)\) - eb\));/m);
  assert.ok(EB && DL, 'auroraAt\'s sheet (float eb = radians(mix(...)); float D = ...) not found');
  const mixf = (a, b, t) => a + (b - a) * t;
  const ebAt = (rise) => new Function('uAur', 'uAurB', 'mix', 'return ' + js(EB[1]) + ';')({ x: rise }, { x: 0 }, mixf);
  const DAt = (rise) => { const eb = ebAt(rise) * Math.PI / 180; return new Function('eb', 'cos', 'acos', 'return ' + js(DL[1]) + ';')(eb, Math.cos, Math.acos); };
  assert.ok(g.includes('float h = 6371.0 * (cos(el) / cos(ee) - 1.0)'), 'auroraAt\'s altitude is not the one this test models');
  for (let r = 0; r < 1; r += 0.05) assert.ok(DAt(r + 0.05) < DAt(r), `the aurora's sheet does not come nearer with its rise (${r})`);
  assert.ok(Math.abs(DAt(1) - 650) < 5, `the sheet, come in, is ${DAt(1).toFixed(0)} km away (650)`);
  {
    const D0 = DAt(0.001);
    for (let ed = 0.5; ed <= 3; ed += 0.1) {
      const e = ed * Math.PI / 180, h = 6371 * (Math.cos(e) / Math.cos(e + D0 / 6371) - 1), k = 0.2 * Math.exp(-Math.max(h - 230, 0) / 60) * ss(0.5, 2.5, ed);
      assert.ok(h > 300 && k <= 0.02, `as the aurora begins to come in, ${ed.toFixed(1)} deg up meets its sheet at ${h.toFixed(0)} km, ${(100 * k).toFixed(1)}% of the green's peak (it would show at once: over 300 km, at most 2%)`);
    }
  }
  assert.ok(g.includes('vec3 auroraAt(vec3 rd, float e) {\n  if (uAur.x <= 0.0) return vec3(0.0);'), 'the galaxy and the aurora are read before they begin to come in');
  assert.ok(/gl\.uniform4f\(u\.uAur, SKY\.aur\.rise,/.test(WORLD), 'the aurora\'s rise is not passed to the sky (uAur.x, its own: skyAur)');
});

test('physics: night/sky-turn: the stars and the galaxy turn together on the air\'s frame (no edge of the galaxy\'s own)', () => {
  assert.ok(WORLD.includes('SKY.gal = { pole: airEq(AIR_GAL.pole[0], AIR_GAL.pole[1]), core: airEq(AIR_GAL.centre[0], AIR_GAL.centre[1]), lie: best };'), 'the galaxy is not placed by the galactic pole and centre in the air\'s frame');
  const GAL = WORLD.match(/AIR_GAL = \{ pole: \[([\d.]+), ([\d.]+)\], centre: \[([\d.]+), (-?[\d.]+)\] \}/).slice(1).map(Number), D = Math.PI / 180;
  const eq = (ra, dec) => [Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)], P = eq(GAL[0], GAL[1]), C = eq(GAL[2], GAL[3]);
  assert.ok(Math.abs(P[0] * C[0] + P[1] * C[1] + P[2] * C[2]) < 1e-3, 'the galactic centre does not lie on the galactic equator (its pole and centre 90 deg apart)');
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  assert.ok(g.includes('gL = galaxyAt(uSkyF * rd, eS) * hzT;') && g.includes('vec3 rs = uSkyF * rd;') && g.includes('float v = starAt(rs, el, az, pa, head / max(sk, 1e-5), ml, dj, di, tc);'), 'the galaxy and the stars are not both read through the sky\'s frame (uSkyF): one would slide against the other');
  assert.ok(!/galEdge/.test(g), 'the galaxy keeps an edge of its own (it comes and goes by the sky\'s turn)');
  assert.ok(g.includes('if (abs(elc) > 1.56) return 0.0;'), 'the stars fill only one of the frame\'s hemispheres: a turn would bring up a starless sky');
  assert.ok(/gl\.uniformMatrix3fv\(u\.uSkyF, false, skyFrame\(SIM\.t - \(1 - SIM\.alpha\) \* SIM_DT \+ SKY\.dt, V\)\)/.test(WORLD), '226 does not pass the sky\'s frame at the sky clock\'s time');
  const RATE = +WORLD.match(/var SKY_RATE = ([\d.]+);/)[1], degS = RATE * 15 / 3600;
  assert.ok(degS / 60 / 0.0376 <= 0.25, `the stars move ${(degS / 60 / 0.0376).toFixed(3)} px a frame (at most 0.25)`);
});

test('physics: weather/far-anvil: the far storm hides the sky in the air\'s colour, its top lit above the Earth\'s shadow, its lightning a soft, slow flicker', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const K = +g.match(/const float ANV_K = ([\d.]+);/)[1], FK = 0.02 / 0.8966;
  assert.ok(g.includes('const float ANV_FK = 0.02 / 0.8966;'), 'the flicker\'s peak is not Y +0.02 (ANV_FK)');
  const FC = [0.85, 0.9, 1.0], Y = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  assert.ok(Math.abs(Y(FC) - 0.8966) < 1e-4, `the flicker colour's luminance ${Y(FC).toFixed(4)} (ANV_FK's 0.8966)`);
  const NZ = cut(WORLD, '  var NOISE = { t: null', '  function noiseInit() {');
  const VOL = new Function(STREAMS + VEC + NZ + '\n NOISE.data = noiseData(); NOISE.d64 = new Float64Array(NOISE.data); NOISE.vol = new Uint8Array(NOISE_N * NOISE_N * NOISE_N * 4); for (var z = 0; z < NOISE_N; z++) noiseLayer(z); return NOISE.vol;')();
  const w3 = (i) => ((i % 32) + 32) % 32, na = (x, y, z) => { const X = x * 32 - 0.5, Y2 = y * 32 - 0.5, Z = z * 32 - 0.5, x0 = Math.floor(X), y0 = Math.floor(Y2), z0 = Math.floor(Z), fx = X - x0, fy = Y2 - y0, fz = Z - z0; let v = 0; for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) v += (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz) * VOL[((w3(z0 + dz) * 32 + w3(y0 + dy)) * 32 + w3(x0 + dx)) * 4 + 3]; return v / 255; };
  const a = g.indexOf('vec3 anvilAt('), b = g.indexOf('\n}\n', a);
  let body = g.slice(g.indexOf('{', a) + 1, b).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/flash|ray/i.test(body), 'the storm throws rays or flashes (its lightning is the flicker\'s soft glow)');
  body = body.replace(/\bfloat\s+/g, 'let ').replace(/textureLod\(uN3, vec3\(([^;]*?)\), 0\.0\)\.a/g, (m, x) => 'NA(' + x + ')').replace(/\bvec3\(/g, 'V3(');
  const AN = new Function('rd', 'uAnv', 'uAnvF', 'CH', 'NA', 'const V3 = (p, q, r) => (q === undefined ? p : [p, q, r][CH]), { abs, sqrt, exp, sin, cos, tan, max, min, pow } = Math, clamp = (x, a, b) => Math.min(Math.max(x, a), b), atan = (y, x) => Math.atan2(y, x), radians = (x) => x * Math.PI / 180, smoothstep = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };' + body);
  const D2R = Math.PI / 180, A = 0.9, OFF = 95, sunAz = A - OFF * D2R, D = 120;
  const anv = (phi, e, sunEl, F) => { const rd = { x: Math.sin(A + phi) * Math.cos(e), y: Math.sin(e), z: Math.cos(A + phi) * Math.cos(e) }, U = { x: A, y: D, z: sunEl, w: sunAz }, UF = F || { x: 0, y: 0, z: 0, w: 1 }; return [0, 1, 2].map((ch) => AN(rd, U, UF, ch, na)); };
  const dc = 3 * D2R - D / 6371 * Math.cos(OFF * D2R), hs = 6371 * (1 / Math.cos(dc) - 1), F1 = { x: 1, y: 3, z: 9, w: 6 };
  let lowLit = 99, cov = 0, fpk = 0;
  for (let phi = -0.6; phi <= 0.6; phi += 0.005) for (let e = -0.004; e <= 0.12; e += 0.0005) {
    const c = anv(phi, e, -3, F1);
    assert.ok(c[0] >= 0 && c[0] <= 1 + 1e-9 && c[1] >= 0 && c[1] <= c[0] + 1e-9 && c[2] >= 0 && c[2] <= c[0] + 1e-9, 'the storm\'s lit part or flicker outside its cover');
    cov = Math.max(cov, c[0]); fpk = Math.max(fpk, c[2]);
    if (c[1] > 1e-5) lowLit = Math.min(lowLit, D * Math.tan(e) + D * D / 14866);
  }
  assert.ok(cov > 0.99 && fpk > 0.5, 'the storm has no whole cover, or its flicker no light');
  assert.ok(Math.abs(lowLit - hs) < 0.8, `its lit part begins ${lowLit.toFixed(2)} km up (the Earth's shadow there: ${hs.toFixed(2)} km)`);
  for (const se of [-7, -24]) for (let phi = -0.6; phi <= 0.6; phi += 0.02) for (let e = 0; e <= 0.12; e += 0.002) assert.ok(anv(phi, e, se)[1] === 0, `the storm is lit with the sun ${se} deg down`);
  for (let phi = -0.6; phi <= 0.6; phi += 0.02) for (let e = 0; e <= 0.12; e += 0.002) assert.ok(anv(phi, e, -24)[2] === 0, 'the storm flickers with no flash on');
  assert.ok(g.includes('c = mix(c, atmos(uClShade, rd, 1000.0 * uAnv.y / max(length(rd.xz), 1e-3)), aM.x);'), 'the storm\'s body is not the air at its range (atmos: the far land\'s distance haze)');
  for (const f of ['realm-dunes.js', 'realm-above.js']) { const m = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').match(/fog: \[([\d.e-]+), [^,]+, [^,]+, ([\d.e-]+)\]/); assert.ok(m && +m[2] * 1e5 >= 5, `${f}: the air at 100 km is not whole (its depth ${m && (+m[2] * 1e5).toFixed(1)})`); }
  const { WSKY } = skyWorld(1, 'night', 0.5);
  const o2l = (L, aa, bb) => { let l = L + 0.3963377774 * aa + 0.2158037573 * bb, m = L - 0.1055613458 * aa - 0.0638541728 * bb, s = L - 0.0894841775 * aa - 1.2914855480 * bb; l **= 3; m **= 3; s **= 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map((x) => Math.max(x, 0)); };
  const lc = (s) => o2l(s[0], s[1] * Math.cos(s[2] * D2R), s[1] * Math.sin(s[2] * D2R));
  const Lof = (c) => 0.2104542553 * Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]) + 0.7936177850 * Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]) - 0.0040720468 * Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  assert.ok(g.includes('float yA = dot(aA, LUMA), room = max(0.1175 - dot(c, LUMA), 0.0);') && g.includes('c += aA * (yA > 1e-6 ? room * (1.0 - exp(-yA / max(room, 1e-6))) / yA : 1.0);'), 'the storm\'s light is not held by the room under its cap (the lines this test models)');
  assert.ok(g.includes('vec3 aA = (vec3(1.0, 0.6, 0.46) * aM.y * ANV_K + vec3(0.85, 0.9, 1.0) * aM.z * ANV_FK) * (1.0 - hazeSky(rd));'), 'the storm\'s light is not its lit top and its flicker through the haze (the line this test models)');
  const capAdd = (c0, ad) => { const yA = Y(ad), room = Math.max(0.1175 - Y(c0), 0); return ad.map((v) => v * (yA > 1e-6 ? room * (1 - Math.exp(-yA / Math.max(room, 1e-6))) / yA : 1)); };
  const E = [0, 3, 10, 26, 58];
  const skyAt = (S, e) => { const st = S.sky.map(lc); let c = st[4]; for (let i = 0; i < 4; i++) if (e <= E[i + 1]) { const t = (e - E[i]) / (E[i + 1] - E[i]); c = st[i].map((v, j) => v + (st[i + 1][j] - v) * t); break; } return c.map((v) => v * (1 - S.skyK[2] * Math.exp(-e / S.skyK[1]))); };
  const scene = (S, e, hz) => { const h = 1 - Math.exp(-1e-3 * hz * Math.exp(-24 / 30) * 30 / Math.sin(e * D2R)), ep = Math.asin(Math.sin(e * D2R) * 0.45 + 0.02) / D2R, hc = skyAt(S, ep), haze = (c) => c.map((v, i) => v + (hc[i] - v) * h); return { h, sky: haze(skyAt(S, e)), body: haze(skyAt(S, ep)) }; };
  let showMin = 9, showMax = -9;
  for (const id of ['afterglow', 'firstlight']) for (const hz of [0.45, 0.85]) for (const e of [4, 5.5, 7]) {
    const S = WSKY[id], sc = scene(S, e, hz), ad = capAdd(sc.body, [1, 0.6, 0.46].map((v) => v * K * (1 - sc.h))), c1 = sc.body.map((v, i) => v + ad[i]);
    assert.ok(Lof(c1) <= Math.max(0.50, Lof(sc.sky), Lof(sc.body)) + 1e-9, `${id}: the storm's lit top at ${e} deg reaches L ${Lof(c1).toFixed(5)} (sky ${Lof(sc.sky).toFixed(5)}, body ${Lof(sc.body).toFixed(5)}) (at most 0.50, or what already stands there: the sky, or the storm's body, the air's colour at its range)`);
    assert.ok((0.82 + 0.05) / (Y(c1) + 0.05) >= 4.5, `${id}: the credit over the storm's lit top reads ${((0.82 + 0.05) / (Y(c1) + 0.05)).toFixed(2)}:1`);
    showMin = Math.min(showMin, Lof(c1) - Lof(sc.sky)); showMax = Math.max(showMax, Lof(c1) - Lof(sc.sky));
  }
  assert.ok(showMax - showMin < 0.1, `the storm over the twilight's sky: L ${showMin.toFixed(3)} to ${showMax.toFixed(3)} (the air at its range is the horizon's own colour)`);
  for (const id of ['bluehour', 'moonlit', 'milkyway', 'aurora']) for (const hz of [0.45, 0.85]) for (const e of [3, 6]) {
    const S = WSKY[id]; if (!S) continue;
    const sc = scene(S, e, hz), ad = capAdd(sc.body, FC.map((v) => v * FK * (1 - sc.h))), c1 = sc.body.map((v, i) => v + ad[i]);
    assert.ok(Y(ad) <= 0.02 + 1e-9, `${id}: the flicker adds Y ${Y(ad).toFixed(4)} (at most 0.02: far under a flash's 10%)`);
    assert.ok(Lof(c1) <= Math.max(0.50, Lof(sc.body)) + 1e-9 && (0.82 + 0.05) / (Y(c1) + 0.05) >= 4.5, `${id}: the flicker at ${e} deg passes L 0.50 or the credit's 4.5:1`);
  }
  const FL = new Function(STREAMS + cut(WORLD, '  var FL_GAP = ', '  function anvFlashAt(') + '\nreturn { RNG, subseed, anvGroup, anvEnv, FL_GAP, FL_SUN };')();
  assert.ok(FL.FL_SUN <= -5, `the flicker plays with the sun ${FL.FL_SUN} deg down (the storm unlit: 5 or more)`);
  assert.ok(WORLD.includes('if (!SKY.anv || !AFTER || reduced()) return out;') && WORLD.includes('F.r = RNG(subseed(SEEDR, 86));') && WORLD.includes('F.g.on = anvSunEl() <= FL_SUN && anvInHold(F.g);') && WORLD.includes('return !!e && !(SKY.k > 0) && f.s + f.d <= e.at + e.hold;'), 'the flicker is not held to the storm, the read after the cut, motion, a hold and the storm unlit');
  assert.ok(WORLD.includes('var ea = anvElOf(SKY.A), eb = anvElOf(SKY.B);') && WORLD.includes('return ea + (eb - ea) * ss01(SKY.k || 0);'), 'the storm reads the sun\'s depth from the waypoint (its top goes dark and comes back between afterglow and first light)');
  { const iS = g.indexOf('vec3 aM = anvilAt(rd);'), iV = g.indexOf('if (uHi.x > 0.0 && rd.y > 0.01)'), iB = g.indexOf('vec3 cBA = c;'), iG = g.indexOf('#ifdef SKY_PH2\n  float hzS = 1.0 - hazeSky(rd);'), iT = g.indexOf('c += vec3(0.92, 0.94, 1.0) / 0.94 * min(s * sk, head);'), iR = g.indexOf('if (anvCov > 0.0) c = mix(c, cBA, anvCov);');
    assert.ok(iS > 0 && iS < iV, 'the storm is drawn after the 3 km veil (it wipes out the veil in front of it)');
    assert.ok(iB > iV && iB < iG && iB < g.indexOf('if (uNight.y > 0.0 && eS > 0.5') && iR > iT, 'the wisps, the galaxy, the aurora, the moon or the stars print over the storm\'s body'); }
  assert.ok(g.includes('D * D / 14866.0;'), 'the storm\'s place without standard refraction (R 7/6)');
  assert.ok(WORLD.includes('if (u.uAnvF) gl.uniform4fv(u.uAnvF, anvFlashAt(SIM.t - (1 - SIM.alpha) * SIM_DT + SKY.dt));'), 'the flicker is not uploaded at the drawn time');
  let nfl = 0, minRise = 9, maxIn1 = 0, minGap = 99, maxGap = 0, peaks = [];
  for (let k = 0; k < 32; k++) {
    const r = FL.RNG(FL.subseed((k * 2654435761 + 7) >>> 0, 86)); let t = r.r(10, 40), lastEnd = -1e9; peaks = [];
    while (t < 3600) {
      const G = FL.anvGroup(r, t), f = G.fl;
      if (lastEnd > -1e9) { minGap = Math.min(minGap, f[0].s - lastEnd); maxGap = Math.max(maxGap, f[0].s - lastEnd); }
      for (let i = 0; i < f.length; i++) {
        nfl++;
        let pk = 0, tp = f[i].s; for (let u = 0; u <= 1; u += 0.001) { const v = FL.anvEnv(f[i], f[i].s + u * f[i].d); if (v > pk) { pk = v; tp = f[i].s + u * f[i].d; } }
        assert.ok(pk <= 1 && FL.anvEnv(f[i], f[i].s) < 1e-9 && FL.anvEnv(f[i], f[i].s + f[i].d) < 1e-9, 'a flash past its peak, or not from nothing to nothing');
        minRise = Math.min(minRise, tp - f[i].s, f[i].s + f[i].d - tp); peaks.push(tp);
        if (i > 0) assert.ok(f[i].s >= f[i - 1].s + f[i - 1].d, 'two flashes at once');
        if (i > 0) assert.ok(f[i].s - f[i - 1].s >= 0.6, `two flashes ${(f[i].s - f[i - 1].s).toFixed(3)} s apart (0.6 s at least)`);
      }
      lastEnd = f[f.length - 1].s + f[f.length - 1].d; t = G.next;
    }
    for (let i = 0, j = 0; i < peaks.length; i++) { while (peaks[i] - peaks[j] >= 1) j++; maxIn1 = Math.max(maxIn1, i - j + 1); }
  }
  assert.ok(minRise >= 0.13, `a flash rises or falls in ${(1000 * minRise).toFixed(0)} ms (at least 130)`);
  assert.ok(maxIn1 <= 2, `${maxIn1} flash peaks inside one second (the owner's "under 3": at most 2)`);
  assert.ok(minGap >= 10 && maxGap <= 41, `the flicker's groups ${minGap.toFixed(1)}-${maxGap.toFixed(1)} s apart (10-40)`);
  assert.ok(nfl > 32 * 3600 / 50, `only ${nfl} flashes in 32 hours`);
  const { RNG, subseed } = new Function(STREAMS + '\nreturn { RNG, subseed };')();
  let n = 0;
  for (let k = 0; k < 16; k++) { const r = RNG(subseed((11 + k * 0x9e3779b9) >>> 0, 83)); if (r.f() < 3 / 16) n++; r.sign(); const off = r.r(80, 110), d = r.r(100, 150); assert.ok(off >= 80 && off <= 110 && d >= 100 && d <= 150, 'the storm stands outside 80-110 deg off the sun, or 100-150 km'); }
  assert.ok(n >= 2 && n <= 4, `the far storm stands in ${n} of the 16 openings (about 3)`);
  assert.ok(/var rA = RNG\(subseed\(J\.seed, 83\)\), anv = rA\.f\(\) < 3 \/ 16, side = rA\.sign\(\), off = rA\.r\(80, 110\), dist = rA\.r\(100, 150\);/.test(WORLD), 'the storm\'s draw is not the one this test models');
  const code = (x) => { x = Math.min(Math.max(x, 0), 1); return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055); };
  const px = 0.0578 * D2R, Ff = { x: 1, y: 3, z: 9, w: 4 };
  let worst = 0;
  for (const [id, se, F, pick] of [['afterglow', -3, null, (c) => [1, 0.6, 0.46].map((v) => v * K * c[1])], ['moonlit', -24, Ff, (c) => FC.map((v) => v * FK * c[2])]]) {
    const bg = scene(WSKY[id], 5, 0.45).body;
    for (let phi = -0.5; phi <= 0.5; phi += 0.0029) for (let e = 0; e <= 0.11; e += 0.0013) {
      const one = capAdd(bg, pick(anv(phi, e, se, F))), ref = [0, 0, 0];
      for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) capAdd(bg, pick(anv(phi + ox * px / 4, e + oy * px / 4, se, F))).forEach((v, i) => { ref[i] += v / 4; });
      worst = Math.max(worst, ...[0, 1, 2].map((i) => Math.abs(code(bg[i] + one[i]) - code(bg[i] + ref[i]))));
    }
  }
  assert.ok(worst <= 3, `the storm at 1x is ${worst.toFixed(1)} codes from 2x2 (at most 3)`);
});

test('the moon: no drawn ring about it, only its glow falling away (the owner, 2026-12-28: "this big circle of light around")', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  for (const w of ['haloAt', 'uHalo', 'HALO_N', 'hiCv', 'exp(-zr * zr)', 'exp(-z9 * z9)']) assert.ok(!g.includes(w), `sky-body.glsl still draws a ring: ${w}`);
  for (const w of ['HALO_K', 'veil: mix32', 'SKY.vS', 'corona:']) assert.ok(!WORLD.includes(w), `the world still keeps the halo's or the corona's ${w}`);
  const mb = g.slice(g.indexOf('if (uMoon.w > 0.0) {'), g.indexOf('if (uMetH.w > 0.0)'));
  const gk = /float gk = clamp\(exp\(-out1 \/ ([\d.]+)\) \* ([\d.]+) \+ exp\(-out1 \/ ([\d.]+)\) \* ([\d.]+) \+ ([\d.]+) \* exp\(-ma0 \/ ([\d.]+)\) \* uMoon\.w, 0\.0, 1\.0\)/.exec(mb);
  assert.ok(gk, 'the moon\'s glow is not the one known line');
  const [a, b, a2, b2, c, d] = gk.slice(1).map(Number), R = 1.8;
  let last = Infinity;
  for (let ma = R; ma <= 60; ma += 0.05) { const o = Math.max(ma - R, 0), v = Math.min(Math.max(Math.exp(-o / a) * b + Math.exp(-o / a2) * b2 + c * Math.exp(-ma / d), 0), 1); assert.ok(v <= last + 1e-12, `the glow rises again ${ma.toFixed(2)} deg out (a ring)`); last = v; }
  let r10 = R; for (let ma = R; ma <= 60; ma += 0.05) { const o = ma - R; if (Math.exp(-o / a) * b + Math.exp(-o / a2) * b2 >= 0.1) r10 = ma; }
  assert.ok(r10 <= 3 * R, `the glow close about the disc: a tenth of its light ${r10.toFixed(1)} deg out (at most three of the disc's radii, ${3 * R})`);
  assert.equal((mb.match(/c \+= /g) || []).length, 1, 'the moon block adds light other than its glow');
});

test('the moon: its disc round on the window and the same size wherever it stands (the owner, 2026-12-28: a full moon, never a coin)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  for (const L of ['vec2 mp = vec2(dot(uMoon.xyz, uCamR), dot(uMoon.xyz, uCamU)) / max(mf, 1e-3), mq = ndc * uProj.xy - mp;',
    'float ma0 = degrees(acos(clamp(dot(rd, uMoon.xyz), -1.0, 1.0))), ma = mf > 0.1 ? degrees(atan(length(mq))) : ma0;',
    'vec2 mo = (mf > 0.1 ? vec2(dot(mq, ms1), dot(mq, ms2)) : vec2(dot(rd, mt1), dot(rd, mt2))) / mtn;'])
    assert.ok(g.includes(L), `sky-body.glsl no longer holds, as run here: ${L}`);
  const W = 1440, H = 900, tY = 0.4087, tX = tY * W / H, R = 1.8, norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const F = [0, 0, 1], Rt = [1, 0, 0], U = [0, 1, 0], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ext = (nx, ny) => {
    const m = norm([nx * tX, ny * tY, 1]), mf = dot(m, F), mp = [dot(m, Rt) / mf, dot(m, U) / mf];
    const ma = (px, py) => { const q = [((px + 0.5) / W * 2 - 1) * tX - mp[0], ((py + 0.5) / H * 2 - 1) * tY - mp[1]]; return Math.atan(Math.hypot(q[0], q[1])) * 180 / Math.PI; };
    const cx = (nx + 1) / 2 * W, cy = (ny + 1) / 2 * H; let w = 0, h = 0;
    for (let x = Math.floor(cx - 80); x < cx + 80; x++) if (ma(x, Math.floor(cy)) < R) w++;
    for (let y = Math.floor(cy - 80); y < cy + 80; y++) if (ma(Math.floor(cx), y) < R) h++;
    return [w, h];
  };
  const [w0, h0] = ext(0, 0);
  for (const [nx, ny] of [[0.74, 0.84], [-0.74, 0.84], [0.5, -0.6], [0.9, 0.9]]) { const [w, h] = ext(nx, ny);
    assert.ok(Math.abs(w - h) <= 1 && Math.abs(w - w0) <= 1 && Math.abs(h - h0) <= 1, `the disc at (${nx}, ${ny}) ${w} x ${h} px, at the centre ${w0} x ${h0}: not round, or not its size`); }
});

test('sky: the light ceiling keeps every pixel under it and passes highlights to within 0.06 of it', () => {
  const comp = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'fs-comp.glsl'), 'utf8');
  assert.ok(comp.includes('if (Lk > Kc) c *= pow((Kc + uCeil.y * (1.0 - exp(-(Lk - Kc) / uCeil.y))) / Lk, 3.0);'), 'fs-comp\'s light ceiling is not the line this test models');
  const knee = +WORLD.match(/var CEIL_KNEE = ([\d.]+),/)[1], ceil = 0.525, Kc = ceil - knee;
  const out = (L) => (L > Kc ? Kc + knee * (1 - Math.exp(-(L - Kc) / knee)) : L);
  let prev = 0;
  for (let L = 0; L <= 1.5; L += 0.0005) {
    const o = out(L);
    assert.ok(o <= ceil + 1e-12, `L ${L.toFixed(4)} leaves the ceiling at ${o} (W8: at most ${ceil})`);
    assert.ok(o >= prev - 1e-12 && o <= L + 1e-12, `the ceiling's curve at L ${L.toFixed(4)} goes back or brightens`);
    prev = o;
  }
  assert.ok(Math.abs(out(ceil - 0.06) - (ceil - 0.06)) < 1e-12, `a highlight 0.06 under the ceiling is changed (the knee ${knee}: at most 0.06)`);
});

test('sky: a star\'s light on the screen is the same wherever it stands between pixels (no glitter)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const fn = (name) => { const m = g.match(new RegExp('^float ' + name + '\\(([^)]*)\\) \\{(.*)\\}\\s*$', 'm')); assert.ok(m, name + ' not found as a one-line function in sky-body.glsl'); return m; };
  const js = (src) => src.replace(/\bfloat\s+/g, 'let ').replace(/\b(sign|sqrt|exp)\(/g, 'Math.$1(').replace(/(\d)\.(?!\d)/g, '$1.0');
  const E = fn('starErf'), B = fn('starBox');
  const starErf = new Function(E[1].replace(/float /g, ''), js(E[2]));
  const starBox = new Function('starErf', B[1].replace(/float /g, ''), js(B[2])).bind(null, starErf);
  const STF = +g.match(/const float STF = ([\d.]+);/)[1];
  assert.ok(g.includes('return F * starBox(d.x, sg) * starBox(d.y, sg);'), 'starAt does not integrate its bell over the pixel (starBox on both axes)');
  const PX = g.match(/^\s*vec2 d = gl_FragCoord\.xy - (.*);\s*$/m);
  assert.ok(PX, 'starAt does not measure the star from the pixel in screen pixels (vec2 d = gl_FragCoord.xy - ...)');
  assert.ok(g.includes('sg = clamp(sqrt(F / cp), 0.5, 0.7);') && g.includes('F = min(F, cp * sg * sg);'), 'starAt does not cap the star (at most 0.7 px wide, its flux cut to fit)');
  assert.ok(!/head \* \(1\.0 - exp\(-s/.test(g), 'the stars still go through the pixel\'s saturating cap');
  const shown = (b, head, ox, oy) => {
    const cp = 2 * Math.PI * Math.max(head, 1e-5), sg = Math.min(Math.max(Math.sqrt(b * STF / cp), 0.5), 0.7), F = Math.min(b * STF, cp * sg * sg);
    let sum = 0, peak = 0, half = 0;
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const v = Math.min(F * starBox(x - ox, sg) * starBox(y - oy, sg), head); sum += v; peak = Math.max(peak, v); }
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (Math.min(F * starBox(x - ox, sg) * starBox(y - oy, sg), head) >= peak / 2) half++;
    return { sum, peak, half };
  };
  {
    const V = (a, b, c) => [a, b, c], dotv = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
    const uRes = [393, 852], ty = Math.tan(Math.PI / 6), uProj = [ty * 393 / 852, ty], uCamR = V(1, 0, 0), uCamU = V(0, 1, 0), uCamF = V(0, 0, 1);
    const expr = PX[1].replace(/vec2\(([^,]+), ([^)]*\))\) \* 0\.5 \+ 0\.5\) \* uRes/, '[($1) * 0.5 + 0.5, ($2) * 0.5 + 0.5]');
    const proj = (sd) => { const zf = Math.max(dotv(sd, uCamF), 1e-4); return [((dotv(sd, uCamR) / (zf * uProj[0])) * 0.5 + 0.5) * uRes[0], ((dotv(sd, uCamU) / (zf * uProj[1])) * 0.5 + 0.5) * uRes[1]]; };
    assert.ok(/zf \* uProj\.x/.test(PX[1]) && /zf \* uProj\.y/.test(PX[1]) && /\* uRes$/.test(PX[1].trim()), 'the star\'s screen place is not main\'s projection inverted (dot(sd, uCamR) / (zf * uProj.x) ... * uRes): ' + expr);
    const rdAt = (x, y) => nrm([uCamF[0] + uCamR[0] * (x / uRes[0] * 2 - 1) * uProj[0], uCamF[1] + uCamU[1] * (y / uRes[1] * 2 - 1) * uProj[1], 1]);
    for (const [x, y] of [[196.5, 426.5], [10.5, 840.5], [380.5, 20.5]]) {
      const a = proj(rdAt(x, y)), b = proj(rdAt(x + 1, y)), c = proj(rdAt(x, y + 1));
      assert.ok(Math.abs(a[0] - x) < 1e-6 && Math.abs(a[1] - y) < 1e-6, `the pixel (${x}, ${y})'s own direction projects to (${a})`);
      assert.ok(Math.abs(b[0] - a[0] - 1) < 0.01 && Math.abs(c[1] - a[1] - 1) < 0.01, `at (${x}, ${y}) a pixel's step is ${(b[0] - a[0]).toFixed(3)}, ${(c[1] - a[1]).toFixed(3)} pixels (1)`);
    }
  }
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  for (const b of [0.07, 0.3, 1.02]) for (const head of [0.02, 0.05, 0.09]) {
    let lo = Infinity, hi = 0;
    for (let k = 0; k < 64; k++) { const r = shown(b, head, rnd() - 0.5, rnd() - 0.5); lo = Math.min(lo, r.sum); hi = Math.max(hi, r.sum); assert.ok(r.peak <= head + 1e-9, `b ${b}, head ${head}: a pixel at ${r.peak} passes the head`);
      assert.ok(r.half <= 6, `b ${b}, head ${head}: ${r.half} pixels at half its peak (a point: at most 6)`); }
    assert.ok((hi - lo) / hi < 0.02, `b ${b}, head ${head}: the star's light swings ${(100 * (hi - lo) / hi).toFixed(1)}% as it slides (at most 2%)`);
  }
});

const NIGHT = cut(WORLD, '  function airSunEl(id)', '\n', true) + cut(WORLD, "  var AIR_LAT = 64", '  var AIR_MOOND = ') + cut(WORLD, '  var STAR_LIM =', '  function venusFails(');
function nightWorld(seed, keyAz, seq) {
  return vm.runInThisContext('(function (SEED, KEYAZ, SEQ) {\n  \'use strict\';\n  var PI = Math.PI, DEG = Math.PI / 180, J = { seed: SEED }, AIR_SUN_NIGHT = -24, AIR_SUN_EL = { afterglow: -3, bluehour: -7, firstlight: -3 }, SUNU = { on: false }, SKY = { seq: SEQ, dt: 0 }, SKY_RATE = ' + SKYR + ';\n' +
    '  var SIM = { t: 0, V: { seed: SEED, light: { sunAz: KEYAZ } } };\n  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function airSkySun(V, el) { return dirAzEl(V.light.sunAz, el); }\n' + STREAMS + VEC + NIGHT +
    '  return { skySphere: skySphere, starLim: starLim, venusDir: venusDir, venusFrame: venusFrame, venusEcl: venusEcl, V: SIM.V, VEN_EL: VEN_EL, VEN_TOP_Y: VEN_TOP_Y };\n})')(seed, keyAz, seq);
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const angD = (a, b) => Math.atan2(Math.hypot(...cross3(a, b)), dot3(a, b)) * 180 / Math.PI;
test('night: the evening star stands by the drawn sun (its elongation, on the ecliptic through it, east in the evening, west in the morning) and sets with it', () => {
  for (let s = 1; s <= 60; s++) for (const [morning, D0] of [[false, 3], [false, 7], [true, 3], [false, 24]]) {
    const keyAz = (s * 71) % 360, K = nightWorld(s * 2654435761 >>> 0, keyAz, []), F = K.venusFrame(K.V, morning, D0), side = morning ? -1 : 1, eps = K.VEN_EL[0] + (K.VEN_EL[1] - K.VEN_EL[0]) * ((s * 0.618) % 1);
    assert.ok(K.VEN_EL[1] <= 47 && K.VEN_EL[0] > 0, 'within 47 deg of the sun');
    const sun = (D) => [Math.sin(keyAz * Math.PI / 180) * Math.cos(-D * Math.PI / 180), Math.sin(-D * Math.PI / 180), Math.cos(keyAz * Math.PI / 180) * Math.cos(-D * Math.PI / 180)];
    assert.ok(Math.abs(Math.asin(F.P[1]) * 180 / Math.PI - 64) < 1e-9, 'the pole at AIR\'s latitude');
    const N = [F.P[0], 0, F.P[2]], E = cross3(N, [0, 1, 0]), S0 = sun(D0);
    assert.ok(side * dot3(S0, E) < 0, `seed ${s}: the drawn sun in the ${morning ? 'east' : 'west'}`);
    let prev = null;
    for (let D = Math.min(D0, 3); D <= 24; D += 0.5) {
      const v = K.venusDir(F, eps, side, D, D0, [0, 0, 0]), S = sun(D);
      assert.ok(Math.abs(angD(v, S) - eps) < 1e-6, `elongation ${angD(v, S)} (${eps})`);
      if (D === D0) {
        assert.ok(Math.abs(dot3(v, K.venusEcl(F, S0, [0, 0, 0]))) < 1e-9, 'on the ecliptic through the drawn sun at the opening\'s depth');
        assert.ok(side * dot3(v, cross3(F.P, S0)) > 0, `seed ${s}: ${morning ? 'west' : 'east'} of the sun on the sky`);
      }
      if (D0 <= 7 && D <= 7) assert.ok(v[1] > S[1], `seed ${s}: above the sun in its own twilight`);
      if (prev && v[1] > -0.3 && D > D0) { assert.ok(v[1] < prev[1] + 1e-12, `seed ${s}: it sinks as the sun does (D ${D})`); assert.ok(angD(v, prev) < 0.5 + 1e-9, `seed ${s}: no jump`); }
      prev = v;
    }
  }
});
const SUNWALK = cut(WORLD, '  function skyArc(', '\n  }\n', true) + cut(WORLD, '  var SUN_BAND = ', '  function skyEndCol(') + cut(WORLD, '  function skySun(V, w, L) {', '\n  }\n', true);
test('night: Venus keeps its elongation from the drawn sun through every hold and change (by the glow)', () => {
  const src = '(function (SEED, KEYAZ) {\n  \'use strict\';\n  var PI = Math.PI, DEG = Math.PI / 180, J = { seed: SEED }, AIR_SUN_NIGHT = -24, AIR_SUN_EL = { afterglow: -3, bluehour: -7, firstlight: -3 }, SKY_RATE = ' + SKYR + ';\n' +
    '  var SKY = { seq: [], dt: 0, skyS: new Float32Array(3), fx: new Float32Array(8), far: false, half: 0, q: 0, A: null, B: null, k: 0 };\n' +
    '  var SIM = { t: 0, V: { seed: SEED, light: { sunAz: KEYAZ } } }, KEY = [0.3, 0.8, 0.52];\n  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function ss01(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }\n' +
    '  function keyAt() { return KEY; }\n  function skyEndCol(O, k, w, out) { return out; }\n  function skyEndNum(O, k, w, out) { return out; }\n  function airSkySun(V, el) { return el === null ? KEY.slice() : dirAzEl(V.light.sunAz, el); }\n' +
    STREAMS + VEC + NIGHT + SUNWALK +
    '  function sky(el) { return { skyEl: el, dir: airSkySun(SIM.V, el), fx: [0, 0] }; }\n' +
    '  function at(A, B, k) { SKY.A = A; SKY.B = B; SKY.k = k; var L = {}; if (B) skyArc(A.dir, B.dir, k, SKY.skyS); else for (var i = 0; i < 3; i++) SKY.skyS[i] = A.dir[i]; skySun(SIM.V, 0, L); return skyDepth(); }\n' +
    '  return { at: at, sky: sky, SKY: SKY, SUNU: SUNU, venusDir: venusDir, venusFrame: venusFrame, V: SIM.V, VEN_EL: VEN_EL };\n})';
  const orders = [[-3, -7, null, null], [-7, null, null], [-3, null], [null, null, -7]];
  let n = 0;
  for (let s = 1; s <= 24; s++) for (const ord of orders) {
    const keyAz = (s * 53) % 360, K = vm.runInThisContext(src)(s * 2654435761 >>> 0, keyAz), skies = ord.map((e) => K.sky(e));
    const D0 = ord[0] === null ? 24 : -ord[0], F = K.venusFrame(K.V, false, D0), eps = K.VEN_EL[0] + (K.VEN_EL[1] - K.VEN_EL[0]) * ((s * 0.618) % 1);
    const drawn = (D) => (K.SKY.A.skyEl === null && (!K.SKY.B || K.SKY.B.skyEl === null)) ? [Math.sin(keyAz * Math.PI / 180) * Math.cos(-D * Math.PI / 180), Math.sin(-D * Math.PI / 180), Math.cos(keyAz * Math.PI / 180) * Math.cos(-D * Math.PI / 180)] : Array.from(K.SKY.skyS);
    let prev = null;
    const step = (A, B, k) => {
      const D = K.at(A, B, k), v = K.venusDir(F, eps, 1, D, D0, [0, 0, 0]), S = drawn(D);
      assert.ok(Math.abs(angD(v, S) - eps) < 0.1, `seed ${s}, order ${ord}, k ${k}: ${angD(v, S).toFixed(3)} deg from the drawn sun (its elongation ${eps.toFixed(3)})`);
      if (prev) assert.ok(angD(v, prev) < 0.6, `seed ${s}, order ${ord}, k ${k}: Venus jumps ${angD(v, prev).toFixed(2)} deg`);
      prev = v; n++;
    };
    for (let i = 0; i < skies.length; i++) {
      for (let h = 0; h < 4; h++) step(skies[i], null, 0);
      if (i + 1 < skies.length) for (let k = 0.005; k < 1; k += 0.005) step(skies[i], skies[i + 1], k);
    }
  }
  assert.ok(n > 5000, `${n} steps`);
});
test('night: the stars come out by the sun\'s depth, brightest first; their colours never move their light; Venus under L 0.50', () => {
  const K = nightWorld(1, 0, []), g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  for (let D = 0; D < 30; D += 0.25) assert.ok(K.starLim(D + 0.25) >= K.starLim(D), 'the limit only deepens with the sun');
  assert.ok(K.starLim(3) < 1.5 && K.starLim(6) >= 0.9 && K.starLim(6) <= 1.5 && Math.abs(K.starLim(12) - 4.5) < 1e-9 && K.starLim(18) >= 6, 'civil, nautical, astronomical');
  assert.ok(g.includes('float starMag(float b) { return 6.2 - 4.0 * log(b / 0.07) / log(10.0); }'), 'starMag');
  const mag = (b) => 6.2 - 4.0 * Math.log10(b / 0.07);
  assert.ok(mag(1.02) < mag(0.3) && mag(0.3) < mag(0.07), 'brightest first');
  assert.ok(g.includes('float bk = nightShow(starMag(b) + sx, ml);') && g.includes('float nightShow(float m, float ml) { return clamp((ml - m) / 0.5, 0.0, 1.0); }') && g.includes('float ml = nightLim(c - gL) + moonLim(rd);') && g.includes('b *= bk;'), 'each star by its own margin under the limit (the shared nightLim and nightShow)');
  assert.ok(!/uSunD\.z \* \(/.test(g) && /, sk = uSunD\.z \* smoothstep/.test(g), 'the amount is only the stars\' on/off');
  const stars = [...WORLD.matchAll(/post:\{[^}]*stars:([\d.]+)/g)].map((m) => +m[1]);
  assert.equal(stars.length, 6); assert.ok(stars.every((x) => x === 1), `every sky's stars' amount is 1 (no blend between skies): ${stars}`);
  const lab = (c) => { const l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]), m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]), s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]); return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]; };
  const Y = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], W = [0.92 / 0.94, 1, 1 / 0.94];
  const T = g.match(/^vec3 starTint[\s\S]*?^}/m)[0], cols = [...T.matchAll(/vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)/g)].map((m) => [+m[1], +m[2], +m[3]]).filter((c) => c[0] !== 0.92);
  assert.equal(cols.length, 4);
  for (const c of cols) { const L = lab(c); assert.ok(Math.abs(Y(c) - Y(W)) < 2e-3, `tint ${c}: Y ${Y(c)}`); assert.ok(Math.abs(L[0] - lab(W)[0]) < 5e-3, `tint ${c}: L ${L[0]}`); assert.ok(Math.hypot(L[1], L[2]) <= 0.0505, `tint ${c}: pastel (C ${Math.hypot(L[1], L[2]).toFixed(4)}, at most 0.05: delight-night §4)`); }
  assert.ok(g.includes('  return extTint(col, airmass(sd.y)) * min(v, hv) * (1.0 - hazeSky(rd));'), 'a planet\'s light capped at its head, a little redder low down (extTint), never dimmed under its head');
  const am = (y) => { const h = Math.max(Math.asin(Math.min(Math.max(y, 0), 1)) * 180 / Math.PI, 0); return 1 / (Math.sin(h * Math.PI / 180) + 0.50572 * Math.pow(h + 6.07995, -1.6364)); };
  const EXT = +/const float EXT_V = ([\d.]+);/.exec(g)[1], lost = (deg) => EXT * Math.max(am(Math.sin(deg * Math.PI / 180)) - 1, 0);
  for (let deg = 2; deg <= 90; deg += 1) {
    assert.ok(-4.4 + lost(deg) < -1.46, `Venus at ${deg} deg: ${(-4.4 + lost(deg)).toFixed(2)} mag through the air, not over the brightest star overhead`);
    assert.ok(-2.4 + lost(deg) < -1.46 + lost(deg), 'the outer planet over the brightest star at its own height');
  }
  const STOP = +/STAR_TOP_Y = ([\d.]+)/.exec(WORLD)[1];
  assert.ok(K.VEN_TOP_Y > STOP && +WORLD.match(/JUP_TOP_Y = ([\d.]+);/)[1] > STOP, 'a planet\'s top under the stars\'');
  const vc = g.match(/planetAt\(rd, c, uVen\.xyz, uStarM\.z, -4\.4, vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)\)/); assert.ok(vc, 'Venus\'s colour and top');
  const V = [+vc[1], +vc[2], +vc[3]]; assert.ok(Math.abs(Y(V) - 1) < 2e-3, 'Venus\'s colour at Y 1');
  for (const bg of [[0, 0, 0], [0.01, 0.012, 0.03], [0.05, 0.06, 0.1]]) { const hv = Math.max(K.VEN_TOP_Y - Y(bg), 0), top = bg.map((x, i) => x + V[i] * hv); assert.ok(lab(top)[0] <= 0.5, `Venus over ${bg}: L ${lab(top)[0]}`); }
  const jc = g.match(/planetAt\(rd, c, uJup\.xyz, uJup\.w, -2\.4, vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)\)/); assert.ok(jc, 'the outer planet\'s colour, its top uJup.w');
  const JC = [+jc[1], +jc[2], +jc[3]], JT = +WORLD.match(/JUP_TOP_Y = ([\d.]+);/)[1], jl = lab(JC);
  assert.ok(Math.abs(Y(JC) - 1) < 2e-3 && Math.hypot(jl[1], jl[2]) <= 0.05, `the outer planet's colour at Y 1 (${Y(JC).toFixed(4)}), pastel (C ${Math.hypot(jl[1], jl[2]).toFixed(4)})`);
  assert.ok(JT < K.VEN_TOP_Y, 'the outer planet under Venus');
  for (const bg of [[0, 0, 0], [0.01, 0.012, 0.03], [0.05, 0.06, 0.1]]) { const hv = Math.max(JT - Y(bg), 0), top = bg.map((x, i) => x + JC[i] * hv); assert.ok(lab(top)[0] <= 0.475, `the outer planet over ${bg}: L ${lab(top)[0]}`); }
});
test('night: the evening star never glitters as it slides between pixels (its light the same within 2%)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const fn = (name) => g.match(new RegExp('^float ' + name + '\\(([^)]*)\\) \\{(.*)\\}\\s*$', 'm'));
  const js = (src) => src.replace(/\bfloat\s+/g, 'let ').replace(/\b(sign|sqrt|exp)\(/g, 'Math.$1(').replace(/(\d)\.(?!\d)/g, '$1.0');
  const E = fn('starErf'), B = fn('starBox'), starErf = new Function(E[1].replace(/float /g, ''), js(E[2])), starBox = new Function('starErf', B[1].replace(/float /g, ''), js(B[2])).bind(null, starErf);
  const V = g.match(/^vec3 planetAt[\s\S]*?^}/m)[0];
  assert.ok(V.includes('sg = clamp(sqrt(E / max(1.1 * SKYTAU * hv, 1e-6)), 0.85, 1.4), F = min(E, 1.1 * SKYTAU * hv * sg * sg);') && V.includes('float v = F * starBox(d.x, sg) * starBox(d.y, sg) + 0.13 * hv * exp(-length(d) / 3.6);') && V.includes('min(v, hv)') && !/uT\b/.test(V), 'venusAt: its core, glow and cap as measured here, and no clock (steady)');
  let seed = 3; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  for (const sg of [0.85, 1.4]) for (const hv of [0.02, 0.05, 0.1]) {
    let lo = Infinity, hi = 0;
    for (let k = 0; k < 64; k++) {
      const ox = rnd() - 0.5, oy = rnd() - 0.5, F = 1.1 * 2 * Math.PI * hv * sg * sg; let sum = 0, peak = 0;
      for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) { const dx = x - ox, dy = y - oy; if (dx * dx + dy * dy > 400) continue; const v = Math.min(F * starBox(dx, sg) * starBox(dy, sg) + 0.13 * hv * Math.exp(-Math.hypot(dx, dy) / 3.6), hv); sum += v; peak = Math.max(peak, v); }
      lo = Math.min(lo, sum); hi = Math.max(hi, sum); assert.ok(peak <= hv + 1e-12);
    }
    assert.ok((hi - lo) / hi < 0.02, `sigma ${sg}, head ${hv}: its light swings ${(100 * (hi - lo) / hi).toFixed(2)}% as it slides`);
  }
});

test('night: the stars come out brightest first (rank correlation >= 0.9) and never change more than 2% a frame', () => {
  const K = nightWorld(1, 0, []), g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const NL = g.match(/^float nightLim\(vec3 c\) \{ float y = max\(dot\(c, LUMA\), 1e-4\); return (.*); \}$/m);
  assert.ok(NL, 'nightLim as measured here');
  const nightLim = (y, zx, zy, w) => Math.min(zx - w * 2.5 * Math.log10(Math.max(y / Math.max(zy, 1e-4), 1)), 7.9 - w * 2.5 * Math.log10(Math.max(y / 0.016, 1)));
  assert.ok(NL[1] === 'min(uStarM.x - uStarM.w * 2.5 * log(max(y / max(uStarM.y, 1e-4), 1.0)) / log(10.0), 7.9 - uStarM.w * 2.5 * log(max(y / 0.016, 1.0)) / log(10.0))', 'nightLim\'s own line: ' + NL[1]);
  const N0 = fs.readFileSync(path.join(ROOT, 'src', 'world', '227-night-bodies.js'), 'utf8');
  assert.ok(N0.includes('NIGHTB.m[3] = 1 - smooth(15, 18, D);'), 'the sky light\'s weight: 1 in a twilight, 0 from 18 deg down');
  const wD = (D) => { const t = Math.min(Math.max((D - 15) / 3, 0), 1); return 1 - t * t * (3 - 2 * t); };
  const mag = (b) => 6.2 - 4.0 * Math.log10(b / 0.07), show = (m, ml) => Math.min(Math.max((ml - m) / 0.5, 0), 1);
  let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const stars = []; for (let i = 0; i < 400; i++) { const b = Math.pow(rnd(), 6) * 0.95 + 0.07, glow = rnd(); stars.push({ b, glow, first: Infinity }); }
  const ss = (x) => x * x * (3 - 2 * x), zy = 0.02; let worst = 0;
  const prev = stars.map(() => 0);
  for (let f = 0; f <= 58 * 60; f++) {
    const D = 7 + 17 * ss(f / (58 * 60)), zx = K.starLim(D);
    stars.forEach((st, i) => { const v = show(mag(st.b), nightLim(zy * (1 + 2 * st.glow), zx, zy, wD(D))); if (v > 0 && st.first === Infinity) st.first = f; worst = Math.max(worst, Math.abs(v - prev[i])); prev[i] = v; });
  }
  const out = stars.filter((st) => st.first < Infinity);
  assert.equal(out.length, stars.length, `${out.length} of ${stars.length} stars out by the night`);
  assert.ok(g.includes('{ gL = galaxyAt(uSkyF * rd, eS) * hzT; c += gL; }') && g.includes('vec3 gL = vec3(0.0);'), 'the galaxy\'s light held apart from nightLim\'s sky');
  for (const zy0 of [0.002, 0.008, 0.02, 0.05]) for (const k of [1, 1.5, 2, 3]) for (const b of [0.07, 0.1, 0.3, 1]) {
    const v = show(mag(b), nightLim(zy0 * k, K.starLim(24), zy0, wD(24)));
    assert.equal(v, 1, `at D 24, a mag ${mag(b).toFixed(2)} star on a sky ${k}x a zenith of Y ${zy0}: shown ${v.toFixed(2)}, not whole`);
  }
  assert.ok(wD(12) === 1 && wD(15) === 1 && wD(18) === 0 && wD(24) === 0, 'the weight: whole in a twilight, gone at night');
  const rank = (a) => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k) => { r[i] = k; }); return r; };
  const ra = rank(out.map((st) => st.first)), rb = rank(out.map((st) => -st.b)), n = out.length;
  let d2 = 0; for (let i = 0; i < n; i++) d2 += (ra[i] - rb[i]) ** 2;
  const rho = 1 - 6 * d2 / (n * (n * n - 1));
  assert.ok(rho >= 0.9, `the rank correlation ${rho.toFixed(3)} (at least 0.9)`);
  assert.ok(worst <= 0.02, `a star's share changes ${(100 * worst).toFixed(2)}% in a frame (at most 2%)`);
  const N = fs.readFileSync(path.join(ROOT, 'src', 'world', '227-night-bodies.js'), 'utf8');
  assert.ok(N.includes('NIGHTB.none = NIGHTB.eps < 0;') && N.includes('if (venusFails(I, F, e, side, D0) || (I2 && venusFails(I2, F, e, side, D0))) continue;') && N.includes('JUPB.eps = bodyPick(RJ, JUP_EL, JUPB.side, F, D0, I, I2)[0];') && N.includes('JUPB.seed === J.seed && JUPB.eps >= 0') && N.includes('NIGHTB.seed === J.seed && !NIGHTB.none'), 'no clear path down: no Venus');
  console.log(`# stars out in order: rank correlation ${rho.toFixed(3)}, the fastest change ${(100 * worst).toFixed(2)}% a frame`);
});
const VPLAN = cut(WORLD, '  var MRD = Math.PI', '  function mrSamples(') + cut(WORLD, '  var STAR_LIM =', "  function venusStep");
let VENUS_FACTORY = null;
function venusWorld(seed, keyAz, landing) {
  if (!VENUS_FACTORY) VENUS_FACTORY = vm.runInThisContext('(function (SEED, KEYAZ, LANDING) {\n  \'use strict\';\n  var PI = Math.PI, DEG = Math.PI / 180, J = { seed: SEED }, AIR_SUN_NIGHT = -24, AIR_SUN_EL = { afterglow: -3, bluehour: -7, firstlight: -3 }, SUNU = { on: false }, SKY = { seq: [], dt: 0, landing: LANDING }, SKY_RATE = ' + SKYR + ', MOON_KEEP = 12;\n' +
    '  var SIM = { t: 0, V: { seed: SEED, light: { sunAz: KEYAZ } } };\n  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function airSkySun(V, el) { return dirAzEl(V.light.sunAz, el); }\n  function airSunEl(id) { var e = AIR_SUN_EL[id]; return e === undefined ? null : e; }\n' + STREAMS + VEC + cut(WORLD, '  function airSunEl(id)', '\n', true).replace(/function airSunEl\(id\)/, 'function airSunEl0(id)') + cut(WORLD, "  var AIR_LAT = 64", '  var AIR_MOOND = ') + VPLAN +
    '  return { venusPlan: venusPlan, venusDir: venusDir, venusFrame: venusFrame, mrCam: mrCam, mrProj: mrProj, NIGHTB: NIGHTB, JUPB: JUPB, V: SIM.V, VEN_GLOW: VEN_GLOW, COMB: COMB, cometDir: cometDir, cometTail: cometTail, cometOn: cometOn, COM_L: COM_L, airSkySun: airSkySun };\n})');
  return VENUS_FACTORY(seed, keyAz, landing);
}
test('night: the evening star\'s plan on the lo still\'s window keeps its whole path down off the words; a window all words has none', () => {
  const SW = JSON.parse(/var STILL_WORDS = (\{.*?\});/.exec(WORLD)[1]), boxes = SW['lo-393x861'];
  assert.ok(boxes && boxes.length === 6, 'the lo phone still\'s boxes');
  const tanY = Math.tan(32 * Math.PI / 180), win = (bx) => ({ W: 393, H: 861, tanY, tanX: tanY * 393 / 861, pN: 8, pL: 8, keepPx: 12, boxes: bx });
  let planned = 0, onWords = 0;
  for (let s = 1; s <= 80; s++) for (const sky of ['afterglow', 'bluehour', 'firstlight']) {
    const keyAz = (s * 53) % 360, K = venusWorld(s * 2654435761 >>> 0, keyAz, { sky });
    const I = Object.assign(win(boxes), { psi: keyAz + (sky === 'firstlight' ? 1 : -1) * (10 + (s * 7) % 40) });
    assert.ok(K.venusPlan(K.V, I));
    if (K.NIGHTB.none) continue;
    planned++;
    const N = K.NIGHTB, F = K.venusFrame(K.V, N.morning, N.D0), C = K.mrCam(I.psi, I.pN), grow = 12 + K.VEN_GLOW;
    for (let D = N.D0; D <= 24 + 1e-9; D += 0.5) {
      const d = K.venusDir(F, N.eps, N.side, D, N.D0, [0, 0, 0]); if (d[1] <= 0) break;
      const q = K.mrProj(C, I, d); if (q[2] <= 0 || Math.abs(q[0]) > 1.05 || Math.abs(q[1]) > 1.05) continue;
      const x = (q[0] + 1) / 2 * I.W, y = (1 - q[1]) / 2 * I.H;
      if (boxes.some((B) => x > B[0] - grow && x < B[2] + grow && y > B[1] - grow && y < B[3] + grow)) { onWords++; break; }
    }
    const A = venusWorld(s * 2654435761 >>> 0, keyAz, { sky });
    const T80 = Math.tan(80 * Math.PI / 180);
    assert.ok(A.venusPlan(A.V, Object.assign(win([[-1000, -1000, 2000, 2000]]), { psi: keyAz, pN: 0, tanX: T80, tanY: T80 })) && A.NIGHTB.none, `seed ${s} ${sky}: a window all words still has an evening star`);
  }
  assert.ok(planned > 60, `${planned} of 240 visits with an evening star (the test is not empty)`);
  assert.equal(onWords, 0, `${onWords} planned paths cross the words`);
});
test('night: the evening star, the outer planet and their glow keep off the words on each band\'s smallest window', () => {
  const SF = vm.runInThisContext('(function () { var DEG = Math.PI / 180, CAMUP = ' + /var CAMUP = ([\d.]+);/.exec(WORLD)[1] + ', FOV_LONG = ' + /var FOV_LONG = ([\d.]+);/.exec(WORLD)[1] + ', MOON_KEEP = ' + /MOON_KEEP = ([\d.]+)/.exec(WORLD)[1] +
    '; function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); } function lerp(a, b, t) { return a + (b - a) * t; }\n' +
    cut(WORLD, '  function frustumFor(', '  function setFrustum(') + cut(WORLD, '  var STILL_MIN = ', '  function stillInputs(') + ' return { stillFrame, stillView }; })')();
  const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'golden', 'still-words.json'), 'utf8'));
  let planned = 0, plannedJ = 0, onWords = 0, nearest = Infinity; const where = [];
  for (const key of Object.keys(G)) {
    const [tier, sh] = key.split('-'), [w0, h0] = sh.split('x').map(Number), Fr = SF.stillFrame(tier, w0, h0, [0.4, 0.6]), [sw, shh] = G[key].min, small = G[key].small;
    const c = Math.max(sw / Fr.bw, shh / Fr.bh), vS = SF.stillView(Fr.bw, Fr.bh, [0.4, 0.6], {}), vL = SF.stillView(sw, shh, [0.4, 0.6], {});
    const views = [['at the cut', { W: sw, H: shh, tanX: vS.tanX * (sw / c) / Fr.bw, tanY: vS.tanY * (shh / c) / Fr.bh }, Fr.pN], ['in its own view', { W: sw, H: shh, tanX: vL.tanX, tanY: vL.tanY }, vL.pN]];
    for (let s = 1; s <= 6; s++) for (const sky of ['afterglow', 'bluehour', 'firstlight', 'night']) for (const off of [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 100, 150, 180]) {
      const keyAz = (s * 53) % 360, K = venusWorld(s * 2654435761 >>> 0, keyAz, { sky }), psi = keyAz + (sky === 'firstlight' ? 1 : -1) * 30 + off, grow = 12 + K.VEN_GLOW;
      const I = { W: Fr.W, H: Fr.H, tanX: Fr.tanX, tanY: Fr.tanY, pN: Fr.pN, pL: Fr.pN, keepPx: Fr.keepPx, boxes: Fr.boxes.map((b) => b.slice()), psi };
      const I2 = { W: sw, H: shh, tanX: vL.tanX, tanY: vL.tanY, pN: vL.pN, pL: vL.pN, keepPx: 12, boxes: small.map((b) => b.slice()), psi };
      assert.ok(K.venusPlan(K.V, I, I2));
      const N = K.NIGHTB, F = K.venusFrame(K.V, N.morning, N.D0), bodies = [];
      if (!N.none) { bodies.push([N.eps, N.side, 'Venus']); planned++; }
      if (K.JUPB.eps >= 0) { bodies.push([K.JUPB.eps, K.JUPB.side, 'the outer planet']); plannedJ++; }
      for (const [eps, side, who] of bodies) for (const [view, Lw, pN] of views) {
        const C = K.mrCam(psi, pN);
        for (let D = N.D0; D <= 24 + 1e-9; D += 0.5) {
          const d = K.venusDir(F, eps, side, D, N.D0, [0, 0, 0]); if (d[1] <= 0) break;
          const q = K.mrProj(C, Lw, d); if (q[2] <= 0 || Math.abs(q[0]) > 1 || Math.abs(q[1]) > 1) continue;
          const x = (q[0] + 1) / 2 * sw, y = (1 - q[1]) / 2 * shh;
          for (const B of small) nearest = Math.min(nearest, Math.hypot(Math.max(B[0] - x, 0, x - B[2]), Math.max(B[1] - y, 0, y - B[3])));
          if (small.some((B) => x > B[0] - grow && x < B[2] + grow && y > B[1] - grow && y < B[3] + grow)) { onWords++; where.push(`${who}: ${key} at ${sw}x${shh} ${view}, seed ${s} ${sky} heading ${psi}, D ${D}`); break; }
        }
      }
    }
  }
  assert.ok(planned > 150 && plannedJ > 300, `${planned} evening stars and ${plannedJ} outer planets planned (the test is not empty)`);
  assert.equal(onWords, 0, `paths within the keep and glow of the words in the smallest windows: ${where.slice(0, 6).join('; ')}`);
  console.log(`# evening star and outer planet on the bands' smallest windows: ${planned} and ${plannedJ} planned, none within 12 + glow px of a word (the nearest ${nearest.toFixed(1)} px)`);
});
test('sky: the galaxy and the aurora are seen through the haze (1 - hazeSky), never over it', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const m = g.match(/float (\w+) = 1\.0 - hazeSky\(rd\);\s*vec3 (\w+) = \1 \*/);
  assert.ok(m, 'the haze\'s transmittance (1.0 - hazeSky(rd)) and its tint are not worked out before the galaxy and the aurora');
  for (const f of ['galaxyAt', 'auroraAt']) {
    const uses = g.split('\n').filter((l) => l.includes('c += ' + f + '(') || l.includes('= ' + f + '(rd') || l.includes('= ' + f + '(uSkyF * rd'));
    assert.ok(uses.length >= 1, f + ' is not added to the sky');
    for (const l of uses) assert.ok(l.includes(f + '(rd, eS) * ' + m[2]) || l.includes(f + '(uSkyF * rd, eS) * ' + m[2]), f + ' is added without the haze over it: ' + l.trim());
  }
});

test('physics: night/sky-turn: the stars stand where the sky\'s frame puts them (projected by their world direction)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  assert.ok(g.includes('vec3 sw = sd * uSkyF;') && g.includes('float zf = max(dot(sw, uCamF), 1e-4);') && g.includes('vec2(dot(sw, uCamR) / (zf * uProj.x), dot(sw, uCamU) / (zf * uProj.y))'), 'the star is projected by its frame direction, not its world one');
  const rot = (ax, a) => { const [x, y, z] = ax, c = Math.cos(a), s = Math.sin(a), C = 1 - c; return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C]; };
  const n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const M = rot(n([0.3, 0.8, -0.5]), 1.9);
  const mul = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  const rowMul = (v, A) => [v[0] * A[0] + v[1] * A[3] + v[2] * A[6], v[0] * A[1] + v[1] * A[4] + v[2] * A[7], v[0] * A[2] + v[1] * A[5] + v[2] * A[8]];
  const F = [0, 0, 1], P = [Math.tan(0.6), Math.tan(0.4)], W = [1440, 900];
  const px = (w) => { const z = w[0] * F[0] + w[1] * F[1] + w[2] * F[2]; return [((w[0] / (z * P[0])) * 0.5 + 0.5) * W[0], ((w[1] / (z * P[1])) * 0.5 + 0.5) * W[1]]; };
  for (const w of [n([0.1, 0.3, 1]), n([-0.4, 0.2, 1]), n([0.2, -0.1, 1])]) {
    const sd = mul(M, w), sw = rowMul(sd, M), a = px(w), b = px(sw), bad = px(sd);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `a star at the pixel's own sky direction lands ${Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(3)} px off`);
    assert.ok(Math.hypot(a[0] - bad[0], a[1] - bad[1]) > 50 || sd[2] <= 0, 'the test frame is too near the identity to tell the two apart');
  }
});

test('physics: night/sky-turn: the galaxy comes and goes by place, at most 0.3 deg/s, nothing while its rise is 0 (no fades)', () => {
  const fn = cut(WORLD, '  var GAL_IN = ', '\n  }\n', true), clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8'), E = +g.match(/const float GAL_E = ([\d.]+);/)[1];
  const WS = { moonlit: { fx: {} }, milkyway: { fx: { galaxy: 1 } }, aurora: { fx: { aurora: 1 } } };
  for (const [hold, move] of [[85.5, 55], [115, 60]]) {
    const seq = [{ id: 'moonlit', at: 0, hold: 190, move: 57 }, { id: 'milkyway', at: 247, hold, move }, { id: 'aurora', at: 247 + hold + move, hold: 100, move: 55 }, { id: 'moonlit', at: 1e4, hold: 190, move: 57 }];
    const SKY = { seq, i: 0, galRise: 0 };
    const skyGal = new Function('SKY', 'WSKY', 'clamp', fn + '\nreturn skyGal;')(SKY, WS, clamp);
    const t0 = 190, t1 = 247 + hold + move; let last = null, top = 0;
    for (let t = 150; t <= t1 + 40; t += 0.25) {
      SKY.i = t < 247 ? 0 : t < t1 ? 1 : 2; skyGal(t);
      const r = SKY.galRise, e = -1.5 + (E + 1.5) * r;
      assert.ok(r >= 0 && r <= 1, `t ${t}: rise ${r}`);
      if (t <= t0 || t >= t1) assert.equal(r, 0, `t ${t}: the galaxy stands (rise ${r}) outside its stay`);
      if (last !== null && r > 0 && last.r > 0) assert.ok(Math.abs(e - last.e) / 0.25 <= 0.3 + 1e-9, `hold ${hold}: at t ${t} the galaxy's edge moves ${(Math.abs(e - last.e) / 0.25).toFixed(3)} deg/s (at most 0.3)`);
      top = Math.max(top, r); last = { r, e };
    }
    assert.equal(top, 1, `hold ${hold}: the galaxy never comes in whole (its rise peaks at ${top})`);
  }
  { const e0 = -1.5 + (E + 1.5) * 0; assert.ok(e0 + 1.5 <= 0, `the galaxy is drawn out to |b| ${(e0 + 1.5).toFixed(2)} at rise 0 (a pop as the rise leaves 0)`); }
  assert.ok(21.6 + 0.75 <= E - 1.5 && 22 <= E - 1.5, `at rise 1 the galaxy is not whole: M31 or the crowding beyond the edge (E ${E})`);
  assert.ok(g.includes('float lat = abs(degrees(asin(clamp(dot(d, uGal.xyz), -1.0, 1.0)))), e = mix(-1.5, GAL_E, uGalC.w);') && g.includes('return 1.0 - smoothstep(e - 1.5, e + 1.5, lat);'), 'the galaxy\'s edge does not open from its midline (|b|, from -1.5 to GAL_E)');
  { const SKY = { seq: [{ id: 'moonlit', at: 0, hold: 190, move: 57 }, { id: 'moonlit', at: 247, hold: 190, move: 57 }], i: 0, galRise: 1 };
    new Function('SKY', 'WSKY', 'clamp', fn + '\nreturn skyGal;')(SKY, WS, clamp)(100); assert.equal(SKY.galRise, 0, 'a stay with no galaxy keeps a rise'); }
  assert.ok(g.includes('if (uGalC.w <= 0.0) return 0.0;'), 'galVis is not 0 at rise 0');
  assert.ok(g.includes('if (uGal.w > 0.0 && uGalC.w > 0.0 && eS > 0.0) { gL = galaxyAt(uSkyF * rd, eS) * hzT; c += gL; }') && g.includes('* smoothstep(1.0, 12.0, e) * galVis(rd);'), 'the galaxy is drawn without its edge, or at rise 0');
  assert.ok(g.includes('uGal.w > 0.0 && uGalC.w > 0.0 ? 1.5 * uGal.w * galVis(sd0(jb, ib, n))'), 'the stars crowd into the band before the galaxy comes in (a pop)');
  assert.ok(WORLD.includes('gl.uniform4f(u.uGalC, G.core[0], G.core[1], G.core[2], SKY.galRise || 0);') && WORLD.includes('skyAur(t); skyGal(t);'), 'the galaxy\'s rise is not its own clock\'s');
});

test('physics: twilight (B6, B7, B9): the Earth\'s shadow blue-grey at the sky\'s lightness, no belt in the blue hour, the stars steady (no twinkle)', () => {
  const { WSKY } = skyWorld(1, 'night', 0.5);
  const o2l = (L, a, b) => { let l = L + 0.3963377774 * a + 0.2158037573 * b, m = L - 0.1055613458 * a - 0.0638541728 * b, s = L - 0.0894841775 * a - 1.2914855480 * b; l **= 3; m **= 3; s **= 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]; };
  const l2o = (c) => { const l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]), m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]), s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]); const o = [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]; return [o[0], Math.hypot(o[1], o[2]), (Math.atan2(o[2], o[1]) * 180 / Math.PI + 360) % 360]; };
  const lch = (L, C, h) => o2l(L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)).map((x) => Math.max(x, 0));
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const SH = g.match(/c = mix\(c, dot\(c, LUMA\) \* vec3\(([\d.]+), ([\d.]+), ([\d.]+)\), sh \* sideS \* min\(uNight\.x \/ ([\d.]+), 1\.0\)\);/);
  assert.ok(SH, 'the Earth\'s shadow line (c = mix(c, dot(c, LUMA) * vec3(...), sh * sideS * min(uNight.x / a, 1.0))) not found');
  assert.ok(!/c \* vec3\(0\.72, 0\.78, 0\.95\)/.test(g), 'the Earth\'s shadow still multiplies the sky (a pink darkening)');
  const T = SH.slice(1, 4).map(Number), full = +SH[4];
  let belted = 0;
  for (const id of Object.keys(WSKY)) {
    const S = WSKY[id], belt = (S.fx && S.fx.belt) || 0;
    if (!belt) continue;
    belted++;
    assert.ok(belt >= full, `${id}'s belt ${belt} is under ${full}: its shadow's core would be a partial mix (mauve)`);
    for (const st of S.sky.slice(0, 4)) {
      const c = lch(...st), y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], d = T.map((t) => y * t), [L0] = l2o(c), [L1, C1, h1] = l2o(d);
      assert.ok(h1 >= 260 && h1 <= 280 && C1 >= 0.015, `${id}: the shadow over [${st}] is h ${h1.toFixed(0)}, C ${C1.toFixed(3)} (blue-grey: 260-280)`);
      assert.ok(Math.abs(L1 - L0) <= 0.005, `${id}: the shadow over [${st}] moves L ${(L1 - L0).toFixed(4)} (equal: within 0.005)`);
    }
  }
  assert.ok(belted >= 2, 'no sky draws the belt');
  assert.equal((WSKY.bluehour.fx || {}).belt || 0, 0, 'the blue hour draws the belt');
  assert.ok(WORLD.includes('SKYN.night[2] = 0;'), 'uNight.z is not held at 0');
  const sa = g.match(/^float starAt[\s\S]*?^}/m); assert.ok(sa, 'starAt');
  assert.ok(!/uT\b|uNight\.z/.test(sa[0]), 'a star\'s light still moves with the clock (a twinkle)');
});

test('physics: sky/purple-light: the purple light above the hidden sun, by its depth, under the ceiling', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const K = +g.match(/const float PURP_K = ([\d.]+);/)[1];
  const P = new Function('DEG', 'clamp', cut(WORLD, '  var PURP = new Float32Array(4);', '  function skyThemeWarm(') + '\nreturn purpleAt;')(Math.PI / 180, (x, a, b) => Math.min(Math.max(x, a), b));
  const at = (d) => Array.from(P(d, 0.7));
  for (const d of [5, 0, -1.5, -6, -7, -8, -24]) assert.ok(at(d)[3] === 0, `the purple light shows with the sun ${d} deg (only 1.5-6 deg down)`);
  for (const d of [-3, -4]) assert.ok(Math.abs(at(d)[3] - 1) < 1e-9, `the purple light not whole with the sun ${d} deg down`);
  let prevE = 99;
  for (let d = -1.6; d >= -6.9; d -= 0.1) { const e = Math.asin(at(d)[1]) * 180 / Math.PI; assert.ok(e <= prevE + 1e-9, `its centre climbs as the sun sinks (${d.toFixed(1)}: ${e.toFixed(1)} deg)`); prevE = e; }
  assert.ok(Math.abs(Math.asin(at(-3)[1]) * 180 / Math.PI - 28) < 1e-6 && Math.abs(Math.asin(at(-6)[1]) * 180 / Math.PI - 16) < 1e-6, 'its centre not 28 deg up at 3 down and 16 at 6');
  assert.ok(g.includes('vec3 pA = vec3(1.0, 0.56, 0.92) * PURP_K * uPurp.w * exp(-pa * pa / 392.0) * (1.0 - hazeSky(rd));') && g.includes('pA *= yP > 1e-6 ? roomP * (1.0 - exp(-yP / max(roomP, 1e-6))) / yP : 1.0;') && g.includes('for (int i = 0; i < 10; i++) { float m = 0.5 * (lo + hi); if (purpL(c + pA * m) > PURP_KC) hi = m; else lo = m; }') && g.includes('c += pA;'), 'the purple light is not the lines this test models');
  const { WSKY } = skyWorld(1, 'night', 0.5), D2R = Math.PI / 180, Y = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const o2l = (L, aa, bb) => { let l = L + 0.3963377774 * aa + 0.2158037573 * bb, m = L - 0.1055613458 * aa - 0.0638541728 * bb, s = L - 0.0894841775 * aa - 1.2914855480 * bb; l **= 3; m **= 3; s **= 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map((x) => Math.max(x, 0)); };
  const lc = (s) => o2l(s[0], s[1] * Math.cos(s[2] * D2R), s[1] * Math.sin(s[2] * D2R));
  const Lof = (c) => 0.2104542553 * Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]) + 0.7936177850 * Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]) - 0.0040720468 * Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  const E = [0, 3, 10, 26, 58], skyAt = (S, e) => { const st = S.sky.map(lc); for (let i = 0; i < 4; i++) if (e <= E[i + 1]) { const t = (e - E[i]) / (E[i + 1] - E[i]); return st[i].map((v, j) => v + (st[i + 1][j] - v) * t); } return st[4]; };
  const cap = (c0, ad) => { const y = Y(ad), room = Math.max(0.118 - Y(c0), 0); return ad.map((v) => v * (y > 1e-6 ? room * (1 - Math.exp(-y / Math.max(room, 1e-6))) / y : 1)); };
  let shown = 9;
  for (const id of ['afterglow', 'firstlight']) for (const hz of [0.45, 0.85]) for (const [e, off] of [[28, 0], [28, 10], [20, 0], [36, 0]]) {
    const h = 1 - Math.exp(-1e-3 * hz * Math.exp(-24 / 30) * 30 / Math.sin(e * D2R)), c0 = skyAt(WSKY[id], e);
    const ad = cap(c0, [1.0, 0.56, 0.92].map((v) => v * K * Math.exp(-(off * off + (e - 28) ** 2) / 392) * (1 - h))), c1 = c0.map((v, i) => v + ad[i]);
    assert.ok(ad.every((v) => v >= 0), 'the purple light takes light away');
    assert.ok(Lof(c1) <= Math.max(0.50, Lof(c0)) + 1e-9, `${id}: the purple light at ${e} deg reaches L ${Lof(c1).toFixed(3)} (at most 0.50)`);
    assert.ok((0.82 + 0.05) / (Y(c1) + 0.05) >= 4.5, `${id}: the credit over the purple light reads ${((0.82 + 0.05) / (Y(c1) + 0.05)).toFixed(2)}:1`);
    if (e === 28 && off === 0) shown = Math.min(shown, Lof(c1) - Lof(c0));
  }
  for (const id of ['afterglow', 'firstlight', 'bluehour']) assert.equal(WSKY[id].ceil, 0.525, `${id}'s light ceiling is not the one this test models`);
  const KC = +g.match(/const float PURP_KC = ([\d.]+);/)[1], CEIL = 0.525, KNEE = +WORLD.match(/CEIL_KNEE = ([\d.]+)/)[1];
  const kneeCap = (c0, ad) => { if (Lof(c0.map((v, i) => v + ad[i])) <= KC) return ad; let lo = 0, hi = Lof(c0) >= KC ? 0 : 1; for (let i = 0; i < 10; i++) { const m = 0.5 * (lo + hi); if (Lof(c0.map((v, j) => v + ad[j] * m)) > KC) hi = m; else lo = m; } return ad.map((v) => v * lo); };
  const frame = (c, sat, up) => { c = c.map((v) => v * up); const y0 = Y(c); c = c.map((v) => Math.max(y0 + (v - y0) * sat, 0)); const Lk = Lof(c), Kc = CEIL - KNEE; return Lk > Kc ? c.map((v) => v * ((Kc + KNEE * (1 - Math.exp(-(Lk - Kc) / KNEE))) / Lk) ** 3) : c; };
  let worst = 0;
  for (const id of ['afterglow', 'firstlight']) for (let d = -1; d >= -7; d -= 0.5) for (const hz of [0.45, 0.85]) for (let e = 1; e <= 60; e += 1) for (const off of [0, 12, 25]) for (const [wc, f] of [['skyW', 0], ['skyW', 0.3], ['skyW', 0.6], ['skyW', 1], ['glowC', 0.5], ['glowC', 1]]) {
    const w = at(d)[3], ce = Math.asin(at(d)[1]) / D2R; if (!(w > 0)) continue;
    const h = 1 - Math.exp(-1e-3 * hz * Math.exp(-24 / 30) * 30 / Math.sin(e * D2R)), cw = lc(WSKY[id][wc]), c0 = skyAt(WSKY[id], e).map((v, i) => v + (cw[i] - v) * f), sat = WSKY[id].post.sat;
    const ad = kneeCap(c0, cap(c0, [1.0, 0.56, 0.92].map((v) => v * K * w * Math.exp(-(off * off + (e - ce) ** 2) / 392) * (1 - h))));
    const up = ((Lof(c0) + 0.035) / Lof(c0)) ** 3, f0 = frame(c0, sat, up), f1 = frame(c0.map((v, i) => v + ad[i]), sat, up);
    for (let i = 0; i < 3; i++) worst = Math.min(worst, f1[i] - f0[i]);
  }
  assert.ok(worst >= -1e-9, `the purple light takes ${(-worst * 255).toFixed(3)} of a level from a channel of the frame (it only adds light, channel by channel)`);
  assert.ok(shown >= 0.01, `the purple light adds only L ${shown.toFixed(4)} at its centre over the twilight's sky (it would not show: at least 0.01)`);
  assert.ok(WORLD.includes('if (SUNU.on) return -SUNU.es;') && !WORLD.includes('function sunDepthNow('), 'the purple light does not read the sky\'s one sun depth (227\'s skyDepth), one way through a change');
  assert.ok(WORLD.includes('if (u.uPurp) gl.uniform4fv(u.uPurp, purpleAt(-skyDepth(),'), 'the purple light is not uploaded from the sun\'s true depth');
  assert.ok(g.indexOf('if (uPurp.w > 0.0') < g.indexOf('if (uHi.x > 0.0 && rd.y > 0.01)'), 'the purple light is drawn over the 3 km veil (it stands behind it, at 20 km)');
});

test('night: the moon\'s disc alone passes the light ceiling, to its own (the owner, 2026-12-28: "Yes"); all else stays under 0.53', () => {
  const { WSKY } = skyWorld(1, 'night', 0.5), mc = +/MOON_CEIL = ([\d.]+)/.exec(WORLD)[1], mr = +/MOON_R = ([\d.]+)/.exec(WORLD)[1];
  const LW = JSON.parse(fs.readFileSync(path.join(ROOT, 'RULES.json'), 'utf8')).rules.find((r) => r.id === 'light-words-only');
  assert.ok(mc >= 0.8 && mc <= 0.9, `MOON_CEIL ${mc}: about L 0.85`);
  assert.ok(LW.rule.includes(`the moon's disc alone may pass it, to OKLab L ${mc} (MOON_CEIL)`), 'light-words-only names the disc\'s own ceiling, the value 225 holds');
  assert.ok(LW.source.some((s) => s.quote === 'Yes' && s.date === '2026-12-28'), 'the owner\'s word for it in the rule\'s sources');
  assert.ok(LW.rule.includes('by itself the moon never stands behind the words: a visitor\'s own drag can put it there, and it stays there until they drag again or the sky changes'), 'the condition he was told, as it is');
  for (const id of Object.keys(WSKY)) assert.ok(WSKY[id].ceil <= 0.53, `${id}'s light ceiling ${WSKY[id].ceil}: everything but the disc under 0.53`);
  const MF = WSKY.moonlit.fx.moon, sky = WSKY.moonlit.ceil;
  assert.ok(MF.glow[0] <= sky - 0.1, `the glow drawn at L ${MF.glow[0]}: under the sky's ceiling ${sky}, so the disc's lift never reaches it`);
  assert.ok(WORLD.includes('mk = MOON_CEIL / WSKY.moonlit.ceil; SKYN.moonC.set(lchA([MF.L[0] * mk, MF.L[1] * mk, MF.L[2]]));'), 'the disc drawn by its own ceiling');
  assert.ok(WORLD.includes('gl.uniform4f(P.u.uCeil, L.ceil === undefined ? 2 : L.ceil, CEIL_KNEE, Math.max(0, MOON_CEIL - WSKY.moonlit.ceil), MOON_R);') && WORLD.includes('if (P.u.uMoon) gl.uniform4fv(P.u.uMoon, SKYN.moon);'), 'the composite given the disc\'s lift over the sky\'s ceiling and the moon the sky draws');
  const f = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'fs-comp.glsl'), 'utf8'), b = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  assert.ok(f.includes('if (uCeil.z > 0.0 && uMoon.w > 0.0 && mf > 0.1) {') && f.includes('cz += uCeil.z * (1.0 - smoothstep(uCeil.w - e, uCeil.w + e, degrees(atan(length(mq))))) * (1.0 - cl.a) * step(5.9e4, zl);') && f.includes('Kc = cz - uCeil.y;'), 'the lift: the disc alone, no cloud or land before it');
  assert.equal((f.match(/\bcz\b/g) || []).length, 3, 'the lifted ceiling read once, by the ceiling itself');
  assert.ok(b.includes('mr = ' + mr.toFixed(1) + ',') && b.includes('ma = mf > 0.1 ? degrees(atan(length(mq))) : ma0;'), 'the composite\'s disc the sky\'s own: the same radius, measured on the image plane');
  assert.ok(!/\b(uMask\w*|uWords|uKeep\w*)\b/.test(f), 'no words input');
});

test('night: the moon\'s disc stands at the ceiling, by hue apart from the moonlit clouds, low in chroma; its glow never olive', () => {
  const m = /moonlit: \{[^\n]*?clLit:\[([\d.]+),([\d.]+),([\d.]+)\][^\n]*?fx:\{moon:\{r:[\d.]+,L:\[([\d.]+),([\d.]+),([\d.]+)\],glow:\[([\d.]+),([\d.]+),([\d.]+)\][^\n]*?ceil:([\d.]+)/.exec(WORLD);
  assert.ok(m, 'the moonlit sky\'s clLit, fx.moon and ceil');
  const [cl, disc, glow, ceil] = [m.slice(1, 4), m.slice(4, 7), m.slice(7, 10), [m[10]]].map((a) => a.map(Number)), k = +/var CEIL_KNEE = ([\d.]+)/.exec(WORLD)[1];
  const shown = (L) => { const Kc = ceil[0] - k; return L > Kc ? Kc + k * (1 - Math.exp(-(L - Kc) / k)) : L; };
  assert.ok(Math.abs(shown(disc[0]) - ceil[0]) <= 0.01, `the disc shown at L ${shown(disc[0]).toFixed(3)}, the ceiling ${ceil[0]}`);
  const dh = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  assert.ok(dh(disc[2], cl[2]) >= 60, `the disc's hue ${disc[2]} within 60 deg of the clouds' ${cl[2]}`);
  assert.ok(disc[1] <= 0.015 && glow[1] <= 0.015, `the disc's chroma ${disc[1]}, its glow's ${glow[1]} (at most 0.015)`);
  assert.ok(dh(glow[2], cl[2]) >= 60, 'the glow\'s hue apart from the clouds\' too');
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  assert.ok(g.includes('c += uMoonG / max(gy, 1e-5) * max(gy - dot(c, LUMA), 0.0) * gk;') && !g.includes('max(c, uMoonG)'), 'the glow adds its own light up to its luminance, never a per-channel max');
  assert.ok(g.includes('smoothstep(mr - max(mpx * 0.8, 0.04), mr + max(mpx * 0.8, 0.04), ma)'), 'the disc\'s edge crisp: about a pixel either side');
  assert.ok(glow[0] <= shown(disc[0]) - 0.08, `the glow at its limb L ${glow[0]}, the disc shown at ${shown(disc[0]).toFixed(3)}: not clearly under it`);
});

const METEORS = cut(WORLD, '  var METEOR = {', '  function meteorStep(');
const metWorld = () => vm.runInThisContext('(function () { var PI = Math.PI, DEG = PI / 180;\n' + STREAMS + VEC + METEORS + ' return { meteorList, meteorPlan, meteorShape, meteorAt3, meteorFrom, METEOR }; })')();
test('night: meteors, long grazers crossing the view and short soft ones, on the night skies only', () => {
  const K = metWorld(), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
  const tanX = Math.tan(36 * Math.PI / 180), tanY = tanX / 1.6, pxDeg = 900 / (2 * Math.atan(tanY) * 180 / Math.PI);
  const inView = (d, psi, pitch) => { const a = psi * Math.PI / 180, b = pitch * Math.PI / 180, f = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], r = [Math.cos(a), 0, -Math.sin(a)], u = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)], z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (z <= 0) return false; return Math.abs((d[0] * r[0] + d[2] * r[2]) / z / tanX) < 1 && Math.abs((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z / tanY) < 1; };
  for (const id of ['afterglow', 'bluehour', 'firstlight']) assert.equal(K.meteorList({ id, n: 3, at: 0, hold: 100 }, 7, 4, 100).length, 0, id + ': no meteor in a twilight');
  const N = 10000, cnt = { milkyway: [0, 0], aurora: [0, 0], moonlit: [0, 0] };
  for (const id of Object.keys(cnt)) for (let s = 1; s <= N; s++) {
    const L = K.meteorList({ id, n: s % 9, at: 0, hold: id === 'moonlit' ? 190 : 100 }, s * 2654435761 >>> 0, 4, id === 'moonlit' ? 190 : 100);
    let t = -Infinity;
    for (const M of L) {
      cnt[id][M.long ? 0 : 1]++;
      assert.ok(M.at >= 4 && M.at + M.dur <= (id === 'moonlit' ? 190 : 100) + 1e-9 && M.at >= t, `${id}: in its stay, in turn, apart`); t = M.at + M.dur + K.METEOR.GAP - 1e-9;
      if (id === 'moonlit') assert.ok(M.y >= K.METEOR.BRIGHT, 'the moonlit sky: bright ones only');
      if (!M.long) assert.ok(M.dur >= 0.3 && M.dur <= 1 && M.w >= 3 && M.w <= 25, 'a short one: 0.3-1 s at 3-25 deg/s');
    }
  }
  const mean = (id, k) => cnt[id][k] / N;
  assert.ok(mean('milkyway', 0) > 0.85 && mean('milkyway', 0) < 1.15, `about one long one a stay (${mean('milkyway', 0).toFixed(2)})`);
  assert.ok(mean('aurora', 1) > 1.5 && mean('aurora', 1) <= 3, `1-3 short ones a stay (${mean('aurora', 1).toFixed(2)})`);
  assert.ok(mean('moonlit', 0) < 0.6 && mean('moonlit', 1) <= 0.6, `the moonlit sky's fewer (${mean('moonlit', 0).toFixed(2)}, ${mean('moonlit', 1).toFixed(2)})`);
  let worst = 0; const spans = [];
  for (let s = 1; s <= 400; s++) for (const long of [true, false]) {
    const R = ((x) => () => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32))(s), w = long ? 3 + 2 * R() : 3 + 22 * R(), M = { long, w, dur: long ? 0 : 0.3 + 0.7 * R(), y: 0.08, u: [R(), R(), R(), R()], at: 0, plan: null };
    if (long) { const P0 = K.meteorPlan(M, 0, 0, 1, 1); M.dur = (P0.th1 - P0.th0) / w; spans.push(P0.th1 - P0.th0); }
    const psi = 360 * R(), pitch = 6; M.plan = K.meteorPlan(M, psi, pitch, tanX, tanY);
    const a = K.meteorShape(M, 0, 1 / 60), b = K.meteorShape(M, M.dur - 1e-6, 1 / 60);
    if (long) {
      assert.ok(a.head[1] <= Math.sin(2.05 * Math.PI / 180) || !inView(a.head, psi, pitch), `seed ${s}: a long one starts under 2 deg up or out of the view`);
      assert.ok(b.head[1] <= Math.sin(2.05 * Math.PI / 180), `seed ${s}: and ends under 2 deg up again (${(Math.asin(b.head[1]) * 180 / Math.PI).toFixed(2)}), so no drag shows it ending in the open sky`);
      for (let t = 1; t < M.dur - 1; t += 0.7) { const p = K.meteorShape(M, t, 1 / 60), q = K.meteorShape(M, t + 1 / 60, 1 / 60); assert.ok(Math.abs(ang(p.head, p.tail) - K.METEOR.WAKE) < 1e-6 && p.y === M.y, 'rigid, its light constant'); worst = Math.max(worst, ang(p.head, q.head) * pxDeg); }
    } else {
      assert.ok(a.y < 1e-4 && b.y < 1e-3, 'a short one rises from nothing and falls to nothing');
      const m = K.meteorShape(M, M.dur / 2, 1 / 60); assert.ok(Math.abs(m.y - M.y) < 1e-9, 'its light at its height mid-way');
      const p = K.meteorShape(M, 0.2, 1 / 60), q = K.meteorShape(M, 0.2 + 1 / 60, 1 / 60); if (p && q) assert.ok(ang(q.head, q.tail) >= ang(p.head, q.head) - 1e-9, 'its stroke covers the frame\'s own path');
      const el0 = Math.asin(a.head[1]) * 180 / Math.PI; assert.ok(el0 >= 20 - 1e-6 && el0 <= 55 + 1e-6, `a short one starts mid-sky (${el0.toFixed(1)} deg up)`);
    }
  }
  assert.ok(worst <= 2.7, `a long one moves ${worst.toFixed(2)} px a frame at 60 Hz (1440x900; at most 2.7)`);
  const S = fs.readFileSync(path.join(ROOT, 'src', 'world', '219-meteors.js'), 'utf8');
  assert.ok(S.includes('var E = SKY.seq[SKY.i]; if (!E || reduced() || !SIM.V) return;') && S.includes("if (E && E.met && !reduced())"), 'none under reduced motion');
  for (const [at, t] of [[0, 0], [0, 3.5], [-20, 1], [5, 2]]) { assert.ok(K.meteorFrom({ at }, t, true) >= t + 8, `the opening stay's none before 8 s after its first step (${at}, ${t})`); assert.ok(K.meteorFrom({ at }, t, false) >= at + 4, 'another stay\'s none in its first 4 s'); }
  assert.ok(S.includes('E.met = meteorList(E, AFTER && !first ? SEEDR : J.seed, meteorFrom(E, t, first), E.at + E.hold);'), 'the opening stay\'s from its seed, every later one from the visit\'s own read (as the halo\'s veils)');
  const RJ = JSON.parse(fs.readFileSync(path.join(ROOT, 'RULES.json'), 'utf8')), NF = (RJ.rules || RJ).find((r) => r.id === 'no-fades');
  assert.ok(NF.rule.includes('short shooting stars') && NF.source.some((q) => q.quote === 'Allow short ones too' && q.date === '2026-11-15'), 'no-fades names the short meteors\' exception, quoting the owner');
  console.log(`# meteors a stay: milky way ${mean('milkyway', 0).toFixed(2)} long + ${mean('milkyway', 1).toFixed(2)} short, moonlit ${mean('moonlit', 0).toFixed(2)} + ${mean('moonlit', 1).toFixed(2)}; a long one ${worst.toFixed(2)} px a frame, its path ${Math.min(...spans).toFixed(0)}-${Math.max(...spans).toFixed(0)} deg`);
});
test('night: a meteor\'s stroke keeps its light as it slides between pixels (no glitter)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const fn = (name) => g.match(new RegExp('^float ' + name + '\\(([^)]*)\\) \\{(.*)\\}\\s*$', 'm'));
  const js = (src) => src.replace(/\bfloat\s+/g, 'let ').replace(/\b(sign|sqrt|exp)\(/g, 'Math.$1(').replace(/(\d)\.(?!\d)/g, '$1.0');
  const E = fn('starErf'), B = fn('starBox'), starErf = new Function(E[1].replace(/float /g, ''), js(E[2])), starBox = new Function('starErf', B[1].replace(/float /g, ''), js(B[2])).bind(null, starErf);
  assert.ok(g.includes('float v = uMetH.w * (starBox(d, sg) * along * tap + SKYTAU * sg * sg * starBox(dh.x, sg) * starBox(dh.y, sg));'), 'meteorAt\'s light as measured here');
  const shown = (Ax, Ay, Bx, By, sg) => { const L = Math.hypot(Bx - Ax, By - Ay), ax = (Bx - Ax) / L, ay = (By - Ay) / L, k = 0.70710678 / sg; let sum = 0;
    for (let y = -40; y <= 40; y++) for (let x = -60; x <= 60; x++) { const fx = x - Ax, fy = y - Ay, s = fx * ax + fy * ay, d = Math.abs(fx * ay - fy * ax), along = 0.5 * (starErf(s * k) - starErf((s - L) * k)), tap = 0.2 + 0.8 * Math.min(Math.max(s / L, 0), 1);
      sum += starBox(d, sg) * along * tap + 2 * Math.PI * sg * sg * starBox(x - Bx, sg) * starBox(y - By, sg); } return sum; };
  let lo = Infinity, hi = 0, seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  for (let k = 0; k < 48; k++) { const ox = rnd() - 0.5, oy = rnd() - 0.5, v = shown(-20 + ox, -6 + oy, 20 + ox, 6 + oy, 0.75); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  assert.ok((hi - lo) / hi < 0.02, `its light swings ${(100 * (hi - lo) / hi).toFixed(2)}% as it slides (at most 2%)`);
});

test('physics: night/moon-phase: a near-full moon, lit by its hidden sun opposite (lit fraction over 0.97), its dark sliver the sky', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const PH = +g.match(/const float MOON_PHASE = ([\d.]+);/)[1];
  assert.ok(g.includes('vec3 mn = mo.x * mt1 + mo.y * mt2 - mz * uMoon.xyz;') && g.includes('float mlit = smoothstep(-0.06, 0.06, dot(mn, msun));') && g.includes('vec3 msun = normalize(vec3(-uMoon.x, 0.0, -uMoon.z) + vec3(1e-5, 0.0, 0.0)) * cos(mse) + vec3(0.0, sin(mse), 0.0);'), 'the moon\'s phase lines are not the ones this test models');
  assert.ok(g.includes('c = mix(c, mix(c, mC * (ma < mr + 0.1 ? moonFace(mn, uMoon.xyz) : 1.0), mlit), 1.0 - smoothstep('), 'the moon\'s unlit part is not the sky behind it (it would be painted darker)');
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const e of [0, 5, 15, 30, 60]) for (const az of [0, 2.1]) {
    const m = [Math.sin(az) * Math.cos(e * Math.PI / 180), Math.sin(e * Math.PI / 180), Math.cos(az) * Math.cos(e * Math.PI / 180)];
    const t1 = norm(cross([0, 1, 0], m).map((x, i) => x + (i === 0 ? 1e-5 : 0))), t2 = cross(m, t1);
    const se = -Math.asin(m[1]) - PH * Math.PI / 180, h = norm([-m[0] + 1e-5, 0, -m[2]]), sun = [h[0] * Math.cos(se), Math.sin(se), h[2] * Math.cos(se)];
    const sunAz = Math.atan2(sun[0], sun[2]), moonAz = Math.atan2(m[0], m[2]), dAz = Math.abs(((sunAz - moonAz) * 180 / Math.PI + 540) % 360 - 180);
    assert.ok(Math.abs(dAz - 180) < 0.01 && sun[1] < 0, `moon at ${e} deg: its sun stands at ${dAz.toFixed(2)} deg of azimuth from it, ${(Math.asin(sun[1]) * 180 / Math.PI).toFixed(1)} up (opposite, under the horizon)`);
    let lit = 0, n = 0, top = 0, nt = 0;
    for (let y = -1; y <= 1; y += 0.02) for (let x = -1; x <= 1; x += 0.02) {
      if (x * x + y * y > 1) continue;
      const z = Math.sqrt(Math.max(1 - x * x - y * y, 0)), nrm = [0, 1, 2].map((i) => x * t1[i] + y * t2[i] - z * m[i]), l = ss(-0.06, 0.06, dot(nrm, sun));
      lit += l; n++; if (y > 0.9) { top += l; nt++; }
    }
    const f = lit / n;
    assert.ok(f > 0.97 && f < 0.995, `moon at ${e} deg: lit ${(100 * f).toFixed(1)}% of its disc (a near-full moon: over 97%, not a flat coin)`);
    assert.ok(top / nt < f, `moon at ${e} deg: its dark sliver is not on the limb away from its sun (the top)`);
  }
});

test('night: the Milky Way\'s structure, the rift, the bulge\'s lane, the fall to the anticentre, the Coalsack, the Clouds and M31 at their places', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const names = ['galAlong', 'galBand', 'galCore', 'galRift', 'galCoal', 'galLMC', 'galSMC', 'galM31'];
  const src = names.map((nm) => { const m = g.match(new RegExp('^float ' + nm + '\\(([^)]*)\\) \\{(.*)\\}\\s*$', 'm')); assert.ok(m, nm + ' is one line in sky-body.glsl'); return 'function ' + nm + '(' + m[1].replace(/float /g, '') + ') {' + m[2].replace(/\bfloat\s+/g, 'let ') + '}'; }).join('\n');
  const K = new Function('const { exp, cos, sin, pow, sqrt, abs, max, min } = Math, radians = (d) => d * Math.PI / 180, smoothstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };\n' + src + '\nreturn { ' + names.join(', ') + ' };')();
  assert.ok(g.includes('float dark = (1.0 - 0.8 * galRift(ld, bd - bo) * brk) * (1.0 - 0.85 * galCoal(ld, bd))') && !g.includes('float lanes ='), 'the rift and the Coalsack darken the band; the old noise lanes are gone');
  for (let ld = -180; ld <= 180; ld += 1) for (let bd = -10; bd <= 10; bd += 0.25) {
    const r = K.galRift(ld, bd); if (ld < -55 || ld > 85) assert.ok(r < 1e-9, `no rift at ld ${ld}`);
  }
  for (let ld = -45; ld <= 75; ld += 5) { let mx = 0; for (let bd = -4; bd <= 4; bd += 0.05) mx = Math.max(mx, K.galRift(ld, bd)); assert.ok(mx > 0.95, `the rift whole at ld ${ld} (${mx.toFixed(2)})`); }
  const peak = (f, ld) => { let mx = 0; for (let bd = -15; bd <= 15; bd += 0.05) mx = Math.max(mx, f(ld, bd)); return mx; };
  const whole = (ld, bd) => K.galBand(ld, bd) * 0.525 + 1.3 * K.galCore(ld, bd);
  const core = peak(whole, 0), anti = peak(whole, 180);
  assert.ok(core >= 3 * anti, `the core ${core.toFixed(3)} at least 3x the anticentre ${anti.toFixed(3)}`);
  const fall = K.galAlong(180) / K.galAlong(0); assert.ok(fall <= 0.35, `the band at the anticentre ${fall.toFixed(2)} of its brightness at the core (about 0.3)`);
  let amax = 0; for (let ld = -180; ld <= 180; ld += 0.5) amax = Math.max(amax, K.galAlong(ld)); assert.ok(amax <= 1.05, `the band's peak ${amax.toFixed(3)} within 5% of the old band's (1)`);
  let bright = -999, bv = 0; for (let ld = -180; ld <= 180; ld += 1) { const v = peak(K.galBand, ld); if (v > bv) { bv = v; bright = ld; } } assert.ok(bright >= -80 && bright <= 0, `the brightest band at ld ${bright} (the star clouds, -80..0)`);
  assert.ok(K.galCore(0, 0) < 0.3 * K.galCore(0, 4), 'the bulge cut by its mid-plane lane');
  const at = (f, l0, b0) => { let best = 0, L = 0, B = 0; for (let ld = l0 - 8; ld <= l0 + 8; ld += 0.05) for (let bd = b0 - 6; bd <= b0 + 6; bd += 0.05) { const v = f(ld, bd); if (v > best) { best = v; L = ld; B = bd; } } return [L, B, best]; };
  for (const [nm, f, l0, b0] of [['Coalsack', K.galCoal, 302.8 - 360, 0.4], ['LMC', K.galLMC, 280.5 - 360, -32.9], ['SMC', K.galSMC, 302.8 - 360, -44.3], ['M31', K.galM31, 121.2, -21.6]]) {
    const [L, B, v] = at(f, l0, b0);
    assert.ok(Math.hypot((L - l0) * Math.cos(b0 * Math.PI / 180), B - b0) <= 0.5 && v > 0, `${nm} peaks at (${L.toFixed(2)}, ${B.toFixed(2)}), its place (${l0.toFixed(1)}, ${b0})`);
  }
  const lmcW = (() => { let w = 0; for (let x = 0; x < 15; x += 0.05) if (K.galLMC(-79.5 + x / Math.cos(32.9 * Math.PI / 180), -32.9) > 0.5 * K.galLMC(-79.5, -32.9)) w = x; return 2 * w; })();
  assert.ok(lmcW > 4 && lmcW < 12, `the LMC ${lmcW.toFixed(1)} deg across at half its peak (10.75 x 9.2 deg in all)`);
  console.log(`# milky way: core ${core.toFixed(3)} / anticentre ${anti.toFixed(3)} = ${(core / anti).toFixed(1)}x, brightest band at ld ${bright}, its peak ${amax.toFixed(3)}`);
});

test('night: the airglow, a faint steady green band low over the horizon, only once the sun is 15-18 deg down', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const A = +g.match(/const float AIRGLOW_Y = ([\d.]+);/)[1];
  const L = g.match(/^  if \(uSunD\.z > 0\.0 && eS > 0\.0\) \{ vec3 aG = vec3\(([\d.]+), ([\d.]+), ([\d.]+)\) \* \(AIRGLOW_Y \* \(1\.0 - uStarM\.w\) \* smoothstep\(0\.0, 6\.0, eS\) \* exp\(-eS \/ 14\.0\)\) \* hzT; gL \+= aG; c \+= aG; \}/m);
  assert.ok(L, 'the airglow\'s line: by the stars\' weight (none in a twilight), rising over 6 deg, falling over 14, behind the haze (hzT), its light held apart from nightLim\'s sky (gL)');
  const ph2 = g.slice(g.lastIndexOf('#ifdef SKY_PH2', L.index), L.index);
  assert.ok(!ph2.includes('#endif'), 'drawn in the night sky\'s program (SKY_PH2), with the galaxy and the aurora');
  const C = [+L[1], +L[2], +L[3]], Y = 0.2126 * C[0] + 0.7152 * C[1] + 0.0722 * C[2];
  const l = Math.cbrt(0.4122214708 * C[0] + 0.5363325363 * C[1] + 0.0514459929 * C[2]), m = Math.cbrt(0.2119034982 * C[0] + 0.6806995451 * C[1] + 0.1073969566 * C[2]), q = Math.cbrt(0.0883024619 * C[0] + 0.2817188376 * C[1] + 0.6299787005 * C[2]);
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * q, b = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * q;
  assert.ok(Math.abs(Y - 1) < 2e-3, `its colour at luminance 1 (${Y.toFixed(4)})`);
  assert.ok(Math.hypot(a, b) <= 0.08 && a < 0, `pale green (a ${a.toFixed(3)}, C ${Math.hypot(a, b).toFixed(3)}, at most 0.08)`);
  const ss = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };
  let peak = 0, at = 0; for (let e = 0; e <= 90; e += 0.1) { const v = A * ss(0, 6, e) * Math.exp(-e / 14); if (v > peak) { peak = v; at = e; } }
  assert.ok(peak * Math.max(...C) <= 0.0045, `its brightest channel at most Y 0.0045 (${(peak * Math.max(...C)).toFixed(5)})`);
  assert.ok(at >= 4 && at <= 10, `brightest ${at.toFixed(1)} deg up (low over the horizon)`);
  assert.ok(A * ss(0, 6, 90) * Math.exp(-90 / 14) < 0.01 * peak, 'all but gone overhead');
  console.log(`# airglow: peak Y ${peak.toFixed(5)} at ${at.toFixed(1)} deg, colour C ${Math.hypot(a, b).toFixed(3)}`);
});

test('night: the moon crosses no faster than the sky\'s declared rate (SKY_RATE x sidereal), within 1%', () => {
  const ROUTE = vm.runInThisContext('(function () {\n' + cut(WORLD, '  var MRK = { R:', '  var MOON_LAND =') + '\n  return { moonPlan: moonPlan, moonAt: moonAt };\n})')();
  const SR = +WORLD.match(/var SKY_RATE = (\d+);/)[1], SID = +WORLD.match(/AIR_SIDEREAL = ([\d.]+)/)[1], rate = SR * 360 / SID;
  let s = 0x5eed; const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tan = Math.tan(36 * Math.PI / 180), boxes = [[600, 380, 1000, 440], [650, 450, 950, 480], [700, 490, 900, 510], [650, 800, 950, 830], [1500, 20, 1580, 60]], speeds = [];
  for (let i = 0; i < 400; i++) {
    const psi = R() * 360 - 180, keyAz = R() * 360 - 180, side = R() < 0.5 ? -1 : 1, sigma = R() < 0.5 ? -1 : 1, p = -6 + 4 * R();
    const hold0 = 40 + 60 * R(), move0 = 55 + 5 * R(), hold = 150 + 60 * R(), move = 55 + 5 * R(), t0 = -20 + hold0, t1 = t0 + move0, t2 = t1 + hold, t3 = t2 + move;
    const P = ROUTE.moonPlan({ psi, pN: p, pL: p, tanX: tan, tanY: tan * 9 / 16, W: 1600, H: 900, boxes, keepPx: 12, coarse: false, noRoom: false, keyAz, side, sigma, lift: 0, t0, t1, t2, t3, rate });
    if (!P || P.fail) continue;
    let prev = null, worst = 0;
    for (let t = t1; t <= t2; t += 0.5) {
      const o = { d: [0, 0, 0] }; ROUTE.moonAt(P, t, o);
      if (prev) { const c = Math.max(-1, Math.min(1, o.d[0] * prev[0] + o.d[1] * prev[1] + o.d[2] * prev[2])); worst = Math.max(worst, Math.acos(c) * 180 / Math.PI / 0.5); }
      prev = o.d.slice();
    }
    speeds.push(worst);
  }
  assert.ok(speeds.length > 350, `${speeds.length} of 400 stays planned (the test is not empty)`);
  const fastest = Math.max(...speeds);
  assert.ok(fastest <= rate * 1.01, `the moon crossed at ${fastest.toFixed(4)} deg/s in its hold, past SKY_RATE x sidereal (${rate.toFixed(4)} deg/s) by over 1%`);
  const med = [...speeds].sort((a, b) => a - b)[speeds.length >> 1];
  console.log(`# the moon's pace: median ${med.toFixed(3)} deg/s (${(100 * med / rate * SR / 100).toFixed(0)}x real), fastest ${fastest.toFixed(3)} (${(SR * fastest / rate).toFixed(0)}x), SKY_RATE ${SR}x`);
});

test('sky: the cirrus stands 7 km up on the air\'s wind there, and a change brings its cover by place, from upwind', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const H = +/const float HI_H = ([\d.]+), HIF_W = ([\d.]+);/.exec(g)[1], W = +/const float HI_H = [\d.]+, HIF_W = ([\d.]+);/.exec(g)[1];
  assert.ok(H >= 6000 && H <= 8000, `the cirrus at ${H} m (real cirrus at 64 N: 6-8 km, inside both the temperate and the polar ranges)`);
  assert.equal((g.match(/vec2 P = uCam\.xz \+ rd\.xz \/ rd\.y \* \(HI_H - uCam\.y\);/g) || []).length, 2, 'both veil blocks at HI_H');
  assert.equal(+/var AIR_H = \{[^}]*deck: (\d+)/.exec(WORLD)[1], H, 'the air\'s declared deck height (its wind, the streaks\' lie and drift) is not the cirrus\'s');
  assert.equal((g.match(/float hx = hiCov\(P, dD\);/g) || []).length, 2, 'both veil blocks read the cover by place');
  assert.ok(!/smoothstep\(0\.55 - uHi\.x|veilMean\(uHi\.x\)|smoothstep\(0\.0, 0\.05, uHi\.x\)/.test(g), 'a veil block still reads the one cover over the whole sky');
  const cov = g.match(/float hiCov\(vec2 P, vec2 dD\) \{ return (uHiP\.w > 0\.0 \? mix\(uHiP\.x, uHiP\.y, clamp\(\(uHiP\.z - dot\(P - uCam\.xz, dD\)\) \/ HIF_W \+ 0\.5, 0\.0, 1\.0\)\) : uHi\.x); \}/);
  assert.ok(cov, 'hiCov is not the front along the deck\'s wind');
  const hiCov = (a, P4, hx) => P4[3] > 0 ? P4[0] + (P4[1] - P4[0]) * Math.min(1, Math.max(0, (P4[2] - a) / W + 0.5)) : hx;
  const js = /var xa = \(1 - w\) \* X\.d\.hi\[0\] \+ w \* X\.a\.hi\[0\], xb = \(1 - w\) \* Y\.d\.hi\[0\] \+ w \* Y\.a\.hi\[0\];\n\s*HIP\[0\] = xa; HIP\[1\] = xb; HIP\[2\] = HIF_R \* \(2 \* q - 1\); HIP\[3\] = q > 0 && q < 1 && xa !== xb \? 1 : 0;/.exec(WORLD);
  assert.ok(js, '224 does not set the front from the two skies\' covers and the change\'s q');
  const R = +/var HIP = new Float32Array\(4\), HIF_R = (\d+);/.exec(WORLD)[1];
  assert.ok(R >= (H - 1500) / 0.06, `the front starts ${R} m upwind: inside the visible deck (${Math.round((H - 1500) / 0.06)} m at the streaks' fade, from 1.5 km up)`);
  const hip = (xa, xb, q) => [xa, xb, R * (2 * q - 1), q > 0 && q < 1 && xa !== xb ? 1 : 0];
  for (const [xa, xb] of [[0, 0.15], [0.15, 0], [0.1, 0.15]]) {
    let prev = null;
    for (let q = 0; q <= 1.0001; q += 0.01) {
      const P4 = hip(xa, xb, q), blend = xa + (xb - xa) * q;
      if (q === 0) assert.equal(P4[3], 0, 'a hold draws as before');
      const row = [-R * 1.2, -60000, -6000, 0, 6000, 60000, R * 1.2].map((a) => hiCov(a, P4, blend));
      for (let i = 1; i < row.length; i++) assert.ok(Math.abs(row[i] - xb) >= Math.abs(row[i - 1] - xb) - 1e-12, `q ${q.toFixed(2)}: the new cover not reached first upwind (${row})`);
      for (const v of row) assert.ok(Math.min(xa, xb) - 1e-12 <= v && v <= Math.max(xa, xb) + 1e-12, 'a cover between the two skies\'');
      if (q > 0.02 && q < 0.98) { assert.ok(Math.abs(row[0] - xb) < 1e-12 && Math.abs(row[6] - xa) < 1e-12, `q ${q.toFixed(2)}: far upwind the new sky's cover, far downwind the old`); }
      if (prev) for (let i = 0; i < row.length; i++) assert.ok(Math.abs(row[i] - xb) <= Math.abs(prev[i] - xb) + 1e-12, 'a place never goes back to the old cover');
      prev = row;
    }
  }
});

test('physics: Looks: the gas\'s path is the slant integral of air thinning with its 8 km scale height (gasPath)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src/world/glsl/lib-air.glsl'), 'utf8');
  const m = g.match(/float gasPath\(vec3 rd, float t\) \{([^\n]*)\}\n/);
  assert.ok(m, 'lib-air.glsl has no gasPath');
  const js = m[1].replace(/\bfloat\b/g, 'let').replace(/\bexp\(/g, 'Math.exp(').replace(/\babs\(/g, 'Math.abs(');
  const gasPath = vm.runInThisContext('(function (rd, t, uCam) {' + js + '})');
  for (const [y0, ry, t] of [[0, 0, 30000], [40, 0.1, 30000], [200, 0.23, 30000], [20, -0.01, 5000], [500, 0.5, 14000]]) {
    let n = 0; const N = 20000; for (let i = 0; i < N; i++) { const s = (i + 0.5) * t / N; n += Math.exp(-(y0 + ry * s) / 8000) * t / N; }
    const v = gasPath({ y: ry }, t, { y: y0 });
    assert.ok(Math.abs(v - n) / n < 1e-4, 'gasPath at eye ' + y0 + ' m, rd.y ' + ry + ', ' + t + ' m: ' + v.toFixed(1) + ' against the integral ' + n.toFixed(1));
  }
  assert.ok(/float gp = gasPath\(rd, t\)/.test(g) && /vec3 T = exp\(-\(m \* pow\(vec3\(680\.0, 550\.0, 440\.0\) \/ 550\.0, vec3\(-uAer\.w\)\) \+ BR \* gp\)\), T0 = exp\(-\(m \+ BR \* gp\)\)/.test(g), 'atmos does not take the gas along its path (and the aerosol by wavelength)');
  assert.ok(g.includes('c = max(c * T + fq * (1.0 - T), c * T0 + fq * (1.0 - T0))'), 'atmos lets the physical aerosol darken a channel below the grey air it replaced (nothing is darkened)');
  assert.ok(g.includes('return 1.0 - exp(-fogOD(rd, t) - BR.g * gasPath(rd, t));'), 'fogAmt does not take the gas along its path');
});

test('night: the moon\'s face, the near side\'s albedo read bilinear, the maria where they stand, no glitter', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const MD = +g.match(/const float MOON_DARK = ([\d.]+), MOON_EW = (-?[\d.]+);/)[1], EW = +g.match(/MOON_EW = (-?[\d.]+);/)[1];
  const W = [...g.match(/const uint MOONA\[128\] = uint\[128\]\(([\s\S]*?)\);/)[1].matchAll(/0x([0-9a-f]{8})u/g)].map((m) => parseInt(m[1], 16));
  assert.equal(W.length, 128, 'the map: 128 words of 8 cells');
  assert.ok(g.includes('vec2 g = vec2(dot(n, E) * 16.0 + 15.5, 15.5 - dot(n, N) * 16.0), f = fract(g); ivec2 c = ivec2(floor(g));') && g.includes('return mix(MOON_DARK, 1.0, a);') && g.includes('mix(mix(moonCell(c.x, c.y), moonCell(c.x + 1, c.y), f.x), mix(moonCell(c.x, c.y + 1), moonCell(c.x + 1, c.y + 1), f.x), f.y)'), 'moonFace\'s bilinear read and light, as run here');
  const cell = (i, j) => { const k = Math.min(Math.max(j, 0), 31) * 32 + Math.min(Math.max(i, 0), 31); return ((W[k >> 3] >>> ((k & 7) * 4)) & 15) / 15; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const face = (n, m, pole) => {
    const N = norm(pole.map((p, i) => p - dot(pole, m) * m[i] + (i === 1 ? 1e-5 : 0))), E = cross(m, N).map((x) => x * EW);
    const gx = dot(n, E) * 16 + 15.5, gy = 15.5 - dot(n, N) * 16, fx = gx - Math.floor(gx), fy = gy - Math.floor(gy), cx = Math.floor(gx), cy = Math.floor(gy);
    const a = (cell(cx, cy) * (1 - fx) + cell(cx + 1, cy) * fx) * (1 - fy) + (cell(cx, cy + 1) * (1 - fx) + cell(cx + 1, cy + 1) * fx) * fy;
    return MD + (1 - MD) * a;
  };
  const m = norm([0.3, 0.25, 1]), pole = norm([0, 0.9, -0.44]);
  const N = norm(pole.map((p, i) => p - dot(pole, m) * m[i])), E = cross(m, N).map((x) => x * EW);
  const at = (la, lo) => { const L = la * Math.PI / 180, O = lo * Math.PI / 180; return [0, 1, 2].map((i) => -m[i] * Math.cos(L) * Math.cos(O) + E[i] * Math.cos(L) * Math.sin(O) + N[i] * Math.sin(L)); };
  const high = face(at(-45, 5), m, pole);
  for (const [nm, la, lo] of [['Imbrium', 34.7, -14.9], ['Serenitatis', 27.3, 18.4], ['Tranquillitatis', 8.4, 30.8], ['Crisium', 16.2, 59.1], ['Procellarum', 20, -50]]) {
    const v = face(at(la, lo), m, pole); assert.ok(v < high - 0.2 * (1 - MD), `Mare ${nm} (${v.toFixed(3)}) not darker than the southern highlands (${high.toFixed(3)})`);
  }
  assert.ok(high > 0.85, `the southern highlands near the disc's own colour (${high.toFixed(3)})`);
  const R = 18, means = [], img = {};
  for (const ox of [0, 0.25, 0.5, 0.75]) for (const oy of [0, 0.25, 0.5]) {
    let s = 0, n = 0; const px1 = img[ox + ',' + oy] = new Map();
    for (let py = -R - 1; py <= R + 1; py++) for (let px = -R - 1; px <= R + 1; px++) {
      const x = (px + 0.5 - ox) / R, y = (py + 0.5 - oy) / R, d = Math.hypot(x, y); if (d >= 1) continue;
      const z = Math.sqrt(1 - d * d), t1 = norm(cross([0, 1, 0], m)), t2 = cross(m, t1), nn = [0, 1, 2].map((i) => x * t1[i] + y * t2[i] - z * m[i]);
      const v = face(nn, m, pole); s += v; n++; px1.set(px + ',' + py, v);
    }
    means.push(s / n);
  }
  let jump = 0; for (const [k, v] of img['0,0']) { const w = img['0.25,0'].get(k); if (w !== undefined) jump = Math.max(jump, Math.abs(v - w)); }
  assert.ok(jump <= 0.5 * (1 - MD), `a pixel's light jumps ${jump.toFixed(3)} as the disc slides a quarter pixel (at most half the face's contrast, ${(0.5 * (1 - MD)).toFixed(3)}): it would glitter`);
  const lo = Math.min(...means), hi = Math.max(...means);
  assert.ok((hi - lo) / hi < 0.02, `the disc's mean light swings ${(100 * (hi - lo) / hi).toFixed(2)}% as it slides (at most 2%)`);
  console.log(`# moon face: mean light ${lo.toFixed(3)}-${hi.toFixed(3)} of the disc's colour, the darkest at ${MD}, a pixel's largest jump a quarter pixel on ${jump.toFixed(3)}`);
});

test('night: the stars (and the moon) dimmed by airmass, the faint ones gone first low down', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  for (const L of ['const float EXT_V = 0.15; const vec3 EXT_K = EXT_V * vec3(0.07, 0.11, 0.20) / 0.11;',
    'float airmass(float y) { float h = max(degrees(asin(clamp(y, 0.0, 1.0))), 0.0); return 1.0 / (sin(radians(h)) + 0.50572 * pow(h + 6.07995, -1.6364)); }',
    'float sX = airmass(sw.y), sx = EXT_V * max(sX - 1.0, 0.0);', 'float bk = nightShow(starMag(b) + sx, ml);', 'b *= exp2(-0.4 * 3.3219281 * sx);',
    'float mX = airmass(uMoon.y); vec3 mC = uMoonC * exp2(-0.4 * 3.3219281 * EXT_V * max(mX - 1.0, 0.0));',
    'float starMag(float b) { return 6.2 - 4.0 * log(b / 0.07) / log(10.0); }', 'float nightShow(float m, float ml) { return clamp((ml - m) / 0.5, 0.0, 1.0); }'])
    assert.ok(g.includes(L), `sky-body.glsl no longer holds, as run here: ${L}`);
  const k = 0.15, X = (h) => 1 / (Math.sin(h * Math.PI / 180) + 0.50572 * Math.pow(h + 6.07995, -1.6364));
  for (const h of [30, 45, 60, 90]) assert.ok(Math.abs(X(h) * Math.sin(h * Math.PI / 180) - 1) < 0.005, `X(${h}) ${X(h)} against sec z`);
  assert.ok(X(0) > 35 && X(0) < 40 && X(90) > 0.999 && X(90) <= 1, `X(0) ${X(0)}, X(90) ${X(90)}`);
  const mag = (b) => 6.2 - 4 * Math.log10(b / 0.07), show = (m, ml) => Math.max(0, Math.min(1, (ml - m) / 0.5));
  const flux = (b, h, ml) => { const sx = k * Math.max(X(h) - 1, 0); return b * show(mag(b) + sx, ml) * Math.pow(2, -0.4 * 3.3219281 * sx); };
  let worst = 0;
  for (let h = 3; h <= 90; h += 1) { const r = flux(1, h, 7) / flux(1, 90, 7), want = Math.min(1, Math.pow(10, -0.4 * k * X(h)) / Math.pow(10, -0.4 * k)); worst = Math.max(worst, Math.abs(r - want) / want); assert.ok(r <= 1 + 1e-12, `brighter at ${h} deg than overhead`); }
  assert.ok(worst < 1e-6, `the flux against elevation off 10^(-0.4 k X) by ${worst}`);
  const bands = [[2, 5], [5, 10], [10, 20], [20, 40], [40, 90]], share = bands.map(([a, z]) => {
    let s = 0, n = 0; for (let h = a; h < z; h += 0.25) for (let i = 0; i < 400; i++) { const b = 0.95 * Math.pow((i + 0.5) / 400, 6) + 0.07; s += show(mag(b) + k * Math.max(X(h) - 1, 0), 7) > 0 ? 1 : 0; n++; } return s / n; });
  for (let i = 1; i < share.length; i++) assert.ok(share[i - 1] < share[i] || share[i] === 1 && share[i - 1] === 1, `the stars shown by band (${bands.map((b) => b.join('-')).join(', ')} deg): ${share.map((v) => v.toFixed(3)).join(', ')}: not falling toward the horizon`);
  assert.equal(share[4], 1, 'every star of the field overhead');
  assert.ok(share[0] < 0.6, `low down (2-5 deg) ${share[0].toFixed(3)} of the field still shows`);
  console.log(`# extinction: k ${k}, X(5) ${X(5).toFixed(2)}, X(20) ${X(20).toFixed(2)}; stars shown by band ${bands.map((b) => b.join('-')).join(', ')} deg: ${share.map((v) => v.toFixed(3)).join(', ')}`);
});

test('night: moonlight washes out the faint stars, most beside the moon', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  for (const L of ['const float MLIM_K = 0.3834, SKY_DARK_V = 21.8;', 'if (uMoon.w <= 0.0) return 0.0;',
    'float m = -12.73 + 0.026 * MOON_PHASE + 4e-9 * pow(MOON_PHASE, 4.0), I = pow(10.0, -0.4 * (m + 16.57));',
    'float f = pow(10.0, 5.36) * (1.06 + cr * cr) + pow(10.0, 6.15 - rho / 40.0);',
    'float zo = clamp(rd.y, 0.0, 1.0), zm = clamp(uMoon.y, 0.0, 1.0), Xo = inversesqrt(1.0 - 0.96 * (1.0 - zo * zo)), Xm = inversesqrt(1.0 - 0.96 * (1.0 - zm * zm));',
    'float Bm = f * I * pow(10.0, -0.4 * EXT_V * Xm) * (1.0 - pow(10.0, -0.4 * EXT_V * Xo));',
    'float B0 = 34.08 * exp(20.7233 - 0.92104 * SKY_DARK_V) * pow(10.0, -0.4 * EXT_V * (Xo - 1.0)) * Xo;',
    'return -MLIM_K * 2.5 * log(1.0 + uMoon.w * Bm / B0) / log(10.0);', 'float ml = nightLim(c - gL) + moonLim(rd);',
    'const float MOON_PHASE = 15.0;', 'const float EXT_V = 0.15;'])
    assert.ok(g.includes(L), `sky-body.glsl no longer holds, as run here: ${L}`);
  const k = 0.15, PH = 15, rad = Math.PI / 180;
  const nL = (V) => 34.08 * Math.exp(20.7233 - 0.92104 * V), Vof = (B) => (20.7233 - Math.log(B / 34.08)) / 0.92104;
  const X = (cz) => 1 / Math.sqrt(1 - 0.96 * (1 - cz * cz));
  const parts = (d, moon, w) => {
    const m = -12.73 + 0.026 * PH + 4e-9 * PH ** 4, I = 10 ** (-0.4 * (m + 16.57)), cr = Math.max(-1, Math.min(1, d[0] * moon[0] + d[1] * moon[1] + d[2] * moon[2])), rho = Math.acos(cr) / rad;
    const f = 10 ** 5.36 * (1.06 + cr * cr) + 10 ** (6.15 - rho / 40), Xo = X(Math.max(0, d[1])), Xm = X(Math.max(0, moon[1]));
    return [nL(21.8) * 10 ** (-0.4 * k * (Xo - 1)) * Xo, w * f * I * 10 ** (-0.4 * k * Xm) * (1 - 10 ** (-0.4 * k * Xo))];
  };
  const lim = (d, moon, w) => { const [B0, Bm] = parts(d, moon, w); return -0.3834 * 2.5 * Math.log10(1 + Bm / B0); };
  const moon = [0, Math.sin(30 * rad), Math.cos(30 * rad)];
  for (const [az, el] of [[0, 40], [90, 20], [180, 60], [30, 35], [-60, 10]]) {
    const d = [Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), Math.cos(az * rad) * Math.cos(el * rad)], [B0, Bm] = parts(d, moon, 1);
    const want = 0.3834 * (Vof(B0 + Bm) - Vof(B0));
    assert.ok(Math.abs(lim(d, moon, 1) - want) < 1e-3, `the limit's shift ${lim(d, moon, 1)} off the relation's ${want} at az ${az}, el ${el}`);
    assert.ok(lim(d, moon, 1) <= 0 && lim(d, moon, 0) === 0, 'a limit raised by the moon, or moved on a moonless night');
  }
  assert.ok(Math.abs(nL(21.8) - 64.9) < 0.5, `nL(21.8) ${nL(21.8)}`);
  const mag = (b) => 6.2 - 4 * Math.log10(b / 0.07);
  const shown = (ml) => { let s = 0; for (let i = 0; i < 2000; i++) { const b = 0.95 * ((i + 0.5) / 2000) ** 6 + 0.07; s += mag(b) < ml ? 1 : 0; } return s / 2000; };
  const ring = (r) => {
    let s = 0, n = 0;
    for (let a = 0; a < 360; a += 5) {
      const u = [1, 0, 0], v = [0, Math.cos(30 * rad), -Math.sin(30 * rad)], d = [0, 1, 2].map((i) => moon[i] * Math.cos(r * rad) + (u[i] * Math.cos(a * rad) + v[i] * Math.sin(a * rad)) * Math.sin(r * rad));
      if (d[1] < Math.sin(10 * rad)) continue; s += shown(7 + lim(d, moon, 1)); n++;
    }
    return s / n;
  };
  const R = [5, 15, 30, 60, 90], share = R.map(ring);
  for (let i = 1; i < R.length; i++) assert.ok(share[i] > share[i - 1], `the stars shown by angle from the moon (${R.join(', ')} deg): ${share.map((v) => v.toFixed(3)).join(', ')}: not rising outward`);
  assert.ok(share[0] < 0.6 * shown(7), `beside the moon ${share[0].toFixed(3)} of the field still shows (a dark night: ${shown(7).toFixed(3)})`);
  console.log(`# moon limit: stars shown ${R.map((r, i) => `${r} deg ${share[i].toFixed(3)}`).join(', ')}; a dark night ${shown(7).toFixed(3)}; the limit beside the moon ${(7 + lim([0, Math.sin(35 * rad), Math.cos(35 * rad)], moon, 1)).toFixed(2)}`);
});

test('physics: Looks: the aerosol keeps the look\'s amount, and takes its colour by wavelength, green\'s extinction that amount (aerU)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/world/370-frame-uniforms.js'), 'utf8');
  const a = src.indexOf('  var AER_RH'), b = src.indexOf('  function setFrameUniforms', a);
  assert.ok(a > 0 && b > a, 'aerU not found in 370');
  const code = src.slice(a, b) + '\n  this.aerU = aerU;';
  const WX = { vis: 10, moist: 0, dust: 0 }, got = [];
  const ctx = { Math, Float32Array, SIM: { t: 0 }, airWx: () => WX, AIR_WXK: { vis: [10, 4] }, gl: { uniform4fv: (u, v) => got.push(Array.from(v)) } };
  vm.runInNewContext(code, ctx);
  const g = fs.readFileSync(path.join(ROOT, 'src/world/glsl/lib-air.glsl'), 'utf8');
  assert.ok(g.includes('m * pow(vec3(680.0, 550.0, 440.0) / 550.0, vec3(-uAer.w))'), 'the aerosol\'s wavelength factor is not normalised at 550 nm (green would move off the look\'s amount)');
  const cases = [{ vis: 10, moist: 0, dust: 0 }, { vis: 4, moist: 0, dust: 1 }, { vis: 10, moist: 1, dust: 0 }, { vis: 7, moist: 0.5, dust: 0.5 }];
  let t = 0;
  for (const c of cases) {
    Object.assign(WX, c); ctx.SIM.t = ++t;
    ctx.aerU({ uAer: 1 }, {});
    const U = got[got.length - 1], rh = 0.3 + 0.6 * c.moist, gr = Math.pow((1 - rh) / 0.7, -0.3), main = 10 / c.vis * gr;
    assert.ok(Math.abs(U[0] - main) / main < 1e-6, `the aerosol's amount ${U[0]} is not the look's ${main} (vis ${c.vis} km, growth ${gr.toFixed(2)})`);
    assert.ok(U[3] >= 0 && U[3] <= 1.5, 'the wavelength exponent ' + U[3] + ' outside the measured 0-1.5');
    if (c.dust === 0 && c.moist === 0) assert.ok(Math.abs(U[3] - 1.3) < 1e-6, 'clean dry air: alpha ' + U[3] + ', not the continental 1.3');
    if (c.dust === 1) assert.ok(U[3] <= 0.31, 'blown dust: alpha ' + U[3] + ' (desert dust 0-0.5)');
  }
});

test('night: the evening star at its true scale: 15x Sirius, 21% kept at 4 deg, a steady core up to sigma 1.4 at its head', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  const STF = +/const float STF = ([\d.]+);/.exec(g)[1], EXT = +/const float EXT_V = ([\d.]+);/.exec(g)[1];
  const PS = /const float PL_SIRIUS = ([\d.]+) \* ([\d.]+) \* STF;/.exec(g); assert.ok(PS, 'PL_SIRIUS on the stars\' scale');
  const sirB = 0.07 * Math.pow(10, (6.2 + 1.46) / 4); assert.ok(Math.abs(+PS[1] * +PS[2] - sirB) / sirB < 1e-3, `PL_SIRIUS's b ${+PS[1] * +PS[2]} is a -1.46 star's on starMag (${sirB.toFixed(3)})`);
  assert.ok(g.includes('float planetE(float m, float y) { return PL_SIRIUS * exp2(-0.4 * 3.3219281 * (m + 1.46 + EXT_V * max(airmass(y) - 1.0, 0.0))); }'), 'planetE: the true light, the air taken from it');
  const am = (y) => { const h = Math.max(Math.asin(Math.min(Math.max(y, 0), 1)) * 180 / Math.PI, 0); return 1 / (Math.sin(h * Math.PI / 180) + 0.50572 * Math.pow(h + 6.07995, -1.6364)); };
  const E = (m, deg) => sirB * STF * Math.pow(10, -0.4 * (m + 1.46 + EXT * Math.max(am(Math.sin(deg * Math.PI / 180)) - 1, 0)));
  const r = E(-4.4, 90) / (sirB * STF); assert.ok(Math.abs(r - 15) / 15 < 0.1, `Venus overhead ${r.toFixed(2)}x a -1.46 star's light (15 within 10%)`);
  const kept = E(-4.4, 4) / E(-4.4, 90); assert.ok(Math.abs(kept - 0.21) < 0.02, `at 4 deg the air keeps ${(100 * kept).toFixed(1)}% (21%)`);
  const top = 0.118, draw = (m, deg, sky) => { const hv = Math.max(top - sky, 0), e = E(m, deg), sg = Math.min(Math.max(Math.sqrt(e / Math.max(1.1 * 2 * Math.PI * hv, 1e-6)), 0.85), 1.4); return { sg, F: Math.min(e, 1.1 * 2 * Math.PI * hv * sg * sg), hv }; };
  for (const deg of [4, 17, 45, 90]) for (const sky of [0.002, 0.05, 0.09]) {
    const d = draw(-4.4, deg, sky); assert.ok(d.sg === 1.4, `Venus at ${deg} deg on sky Y ${sky}: sigma ${d.sg.toFixed(2)} (its light fills sigma 1.4 at its head)`);
    assert.ok(d.sg <= 1.4 && d.F <= 1.1 * 2 * Math.PI * d.hv * 1.96 + 1e-12, 'never a disc, never over its head');
  }
  const STOP = +/STAR_TOP_Y = ([\d.]+)/.exec(WORLD)[1]; assert.ok(top > STOP, 'Venus\'s head over the stars\' top: the brightest point');
});

test('night: a meteor loses the air\'s extinction low down, as the stars do (and stays under its head)', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8'), M = g.match(/^vec3 meteorAt[\s\S]*?^}/m);
  assert.ok(M, 'meteorAt');
  assert.ok(M[0].includes('  float mX = airmass(uMetH.y);') && M[0].includes('return extTint(uMetC, mX) * min(v * exp2(-0.4 * 3.3219281 * EXT_V * max(mX - 1.0, 0.0)), max(MET_TOP - dot(c, LUMA), 0.0));'), 'the meteor\'s light dimmed and reddened by the air at its head\'s height, then capped at its head');
  const am = (y) => { const h = Math.max(Math.asin(Math.min(Math.max(y, 0), 1)) * 180 / Math.PI, 0); return 1 / (Math.sin(h * Math.PI / 180) + 0.50572 * Math.pow(h + 6.07995, -1.6364)); };
  const EXT = +/const float EXT_V = ([\d.]+);/.exec(g)[1], kept = (deg) => Math.pow(10, -0.4 * EXT * Math.max(am(Math.sin(deg * Math.PI / 180)) - 1, 0));
  assert.ok(kept(90) > 0.999 && Math.abs(kept(10) - 0.53) < 0.03 && kept(5) < kept(10) && kept(30) < 1, `a meteor's light kept: ${kept(90).toFixed(3)} overhead, ${kept(10).toFixed(2)} at 10 deg, ${kept(5).toFixed(2)} at 5`);
});

test('night: the great comet, in 1-2 of the 16 openings, on twilight only, its tail away from the sun', () => {
  const on = [];
  for (let k = 0; k < 16; k++) { const s = (11 + k * 0x9e3779b9) >>> 0; if (venusWorld(s, 0, { sky: 'afterglow' }).cometOn(s)) on.push(k); }
  assert.ok(on.length >= 1 && on.length <= 2, `the comet in openings ${on.join(', ')} of 16 (1 or 2)`);
  const SW = JSON.parse(/var STILL_WORDS = (\{.*?\});/.exec(WORLD)[1]), key = Object.keys(SW).find((k) => /^hi-1728x1080$/.test(k)) || Object.keys(SW).find((k) => /x1080$/.test(k));
  const [Wd, Hd] = key.split('-')[1].split('x').map(Number), tanY = Math.tan(32 * Math.PI / 180);
  let planned = 0, worst = 0, away = true, nonTw = 0;
  for (const k of on) for (let a = 0; a < 12; a++) for (const sky of ['afterglow', 'bluehour', 'firstlight', 'moonlit', 'milkyway', 'aurora']) {
    const s = (11 + k * 0x9e3779b9) >>> 0, keyAz = (a * 30 + 7) % 360, K = venusWorld(s, keyAz, { sky });
    const I = { W: Wd, H: Hd, tanY, tanX: tanY * Wd / Hd, pN: 8, pL: 8, keepPx: 12, boxes: SW[key], psi: keyAz + (sky === 'firstlight' ? 1 : -1) * 25 };
    K.venusPlan(K.V, I);
    const twi = sky === 'afterglow' || sky === 'bluehour' || sky === 'firstlight';
    if (!twi) { if (K.COMB.eps >= 0) nonTw++; continue; }
    if (K.COMB.eps < 0) continue;
    planned++;
    const N = K.NIGHTB, F = K.venusFrame(K.V, N.morning, N.D0);
    for (let D = N.D0; D <= 24; D += 1) {
      const h = K.cometDir(F, K.COMB.eps, N.side, K.COMB.b, D, N.D0, [0, 0, 0]), S = K.airSkySun(K.V, -D), T = K.cometTail(h, S, [0, 0, 0]);
      const n = [S[1] * h[2] - S[2] * h[1], S[2] * h[0] - S[0] * h[2], S[0] * h[1] - S[1] * h[0]], nl = Math.hypot(...n);
      let prev = -2;
      for (let x = 1; x <= K.COM_L; x += 1) {
        const t = Math.tan(x * Math.PI / 180), p = [0, 1, 2].map((i) => h[i] + T[i] * t), pl = Math.hypot(...p);
        const off = Math.asin(Math.abs((p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / (pl * nl))) * 180 / Math.PI, fromS = Math.acos((p[0] * S[0] + p[1] * S[1] + p[2] * S[2]) / pl);
        worst = Math.max(worst, off); if (fromS <= prev) away = false; prev = fromS;
      }
    }
  }
  assert.equal(nonTw, 0, `a comet on ${nonTw} non-twilight openings`);
  assert.ok(planned > 0, 'no comet planned on any twilight opening of its seeds (the test is not empty)');
  assert.ok(worst < 2, `the ion tail ${worst.toFixed(3)} deg off the great circle from the sun through its head (within 2)`);
  assert.ok(away, 'the tail runs toward the sun somewhere');
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'sky-body.glsl'), 'utf8');
  for (const L of ['float x = dot(p, uComT.xyz), y = dot(p, cross(uCom.xyz, uComT.xyz)), pa = 2.0 * atan(uProj.y) / uRes.y;',
    'float io = xf * exp(-x / 0.25 - y * y / (wi * wi)), du = xf * exp(-x / 0.3 - yd * yd / (wd * wd));', 'vec3 p = rd / z - uCom.xyz;'])
    assert.ok(g.includes(L), `sky-body.glsl's comet no longer drawn as tested: ${L}`);
  console.log(`# comet: openings ${on.join(', ')} of 16; planned on ${planned} of ${on.length * 12 * 3} twilight cases; the ion tail at most ${worst.toFixed(4)} deg off the anti-sun great circle`);
});

test('sky: the browser bars take the sky\'s own colour: the CPU\'s copy of it is the shader\'s, in a hold and with the sun changing over', () => {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'lib-air.glsl'), 'utf8'), body = (sig) => { const i = g.indexOf(sig); assert.ok(i >= 0, sig + ' not found'); return g.slice(i + sig.length, g.indexOf('\n}\n', i)); };
  assert.ok(g.includes('float sunSide(vec3 rd) { vec2 h = normalize(rd.xz + vec2(1e-6, 0.0)), s = normalize(uSkyS.xz + vec2(1e-6, 0.0)); return 0.5 + 0.5 * dot(h, s); }'), 'sunSide is not the one this test runs');
  const js = (s) => s.replace(/\bvec3\(0\.0\)/g, '0').replace(/\b(?:vec3|float)\s+(?=\w+ =)/g, 'let ').replace(/rd\.y/g, 'rd[1]').replace(/uSkyN\.xyz/g, 'uSkyN').replace(/uSkyN\.w/g, 'uSkyN[3]').replace(/(u[A-Z]\w*)\.([xyzw])\b/g, (m, u, c) => `${u}['xyzw'.indexOf('${c}')]`);
  const NAMES = ['uSky', 'uSkyE', 'uSkyW', 'uSkyK', 'uGlow', 'uGlowC', 'uSkyS', 'uSkyN', 'uGlowN', 'uSkyWT', 'uSkyWN', 'uSkyKT', 'uSkyKN', 'uSunK'];
  const shader = new Function('U', 'rd', `const { ${NAMES.join(', ')} } = U, { exp, max, min, pow, asin } = Math, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], degrees = (x) => x * 180 / Math.PI, clamp = (x, a, b) => min(max(x, a), b), mix = (a, b, t) => a + (b - a) * t, smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const sunSide = (rd) => { const a = Math.hypot(rd[0] + 1e-6, rd[2]), b = Math.hypot(uSkyS[0] + 1e-6, uSkyS[2]); return 0.5 + 0.5 * ((rd[0] + 1e-6) * (uSkyS[0] + 1e-6) + rd[2] * uSkyS[2]) / (a * b); };
    function skyGrad(e) { ${js(body('vec3 skyGrad(float e) {'))} } function skyWarmN(c, e, side) { ${js(body('vec3 skyWarmN(vec3 c, float e, float side) {'))} } ${js(body('vec3 skyCol(vec3 rd) {'))}`);
  const CPU = vm.runInThisContext('(function (SUNU) {\n  \'use strict\';\n  var DEG = Math.PI / 180;\n  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; } function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }\n' +
    cut(WORLD, '  function skyThemeWarm(', '\n  }\n', true) + cut(WORLD, '  var THEME = {', '  function skyTheme(force) {') + '  return skyColCPU;\n})');
  let s = 5; const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; }, col = (n, a, b) => Array.from({ length: n }, () => r(a, b)), dir = (e, a) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  let worst = 0, n = 0;
  for (let k = 0; k < 300; k++) {
    const on = k % 2 === 1, L = { skyFlat: col(18, 0, 0.6), skyE: SKYE0.slice(), skyW: col(3, 0, 0.8), skyK: [r(0, 0.9), r(3, 25), r(0, 0.4), 0], glow: [r(0, 0.4), r(2, 60), r(0, 0.4), r(100, 900)], glowC: col(3, 0, 1), sunDir: dir(r(0.05, 0.2), r(-3, 3)), skyS: k % 3 ? dir(r(-0.3, 0.1), r(-3, 3)) : null };
    const N = { on, L, k0: [0, r(3, 25), 0, 0], n: [...dir(r(0.05, 0.6), r(-3, 3)), 1], glowS: col(3, 0, 1), glowN: col(3, 0, 1), wT: col(3, 0, 0.8), wN: col(3, 0, 0.8), kT: [r(0, 0.9), r(3, 25), r(0, 0.4), 0], kN: [r(0, 0.9), r(3, 25), r(0, 0.4), 0], D: r(0, 15), band: r(0, 1), QN: r(0, 1) };
    const at = CPU(N);
    for (let q = 0; q < 20; q++) {
      const d = dir(r(-0.6, 1.4), r(-3, 3)), c = at(L, ...d, [0, 0, 0]);
      for (let ch = 0; ch < 3; ch++) {
        const U = { uSky: [0, 1, 2, 3, 4, 5].map((j) => L.skyFlat[j * 3 + ch]), uSkyE: L.skyE, uSkyW: L.skyW[ch], uSkyK: on ? N.k0 : L.skyK, uGlow: L.glow, uGlowC: (on ? N.glowS : L.glowC)[ch], uSkyS: L.skyS || L.sunDir, uSkyN: on ? N.n : [0, 1, 0, 0], uGlowN: N.glowN[ch], uSkyWT: N.wT[ch], uSkyWN: N.wN[ch], uSkyKT: N.kT, uSkyKN: N.kN, uSunK: [N.D, N.band, N.QN, 0] };
        const v = shader(U, d); assert.ok(Number.isFinite(v) && Number.isFinite(c[ch])); worst = Math.max(worst, Math.abs(v - c[ch])); n++;
      }
    }
  }
  assert.ok(n === 18000 && worst < 1e-4, `the bars' sky is off the shader's by ${worst.toExponential(2)} (linear light, at most 1e-4)`);
  assert.match(WORLD, /if \(u\.uSkyK\) gl\.uniform4fv\(u\.uSkyK, snU \? SUNU\.k0 : L\.skyK\);/); assert.match(WORLD, /if \(u\.uSunK\) gl\.uniform4fv\(u\.uSunK, SUNU\.sk\);/);
  assert.match(WORLD, /SUNU\.sk\[0\] = D; SUNU\.sk\[1\] = band; SUNU\.sk\[2\] = QN;/, 'the shader is given the numbers the CPU reads');
});
const SKYE0 = JSON.parse(/SKYE_W = (\[[^\]]*\])/.exec(WORLD)[1]);
