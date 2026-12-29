  var KINDS = {
    goose:   { v: 17, w: 8, bank: 30, climb: 10, dive: 18, roll: 60 },
    ibis:    { v: 14, w: 12, bank: 30, climb: 10, dive: 18, roll: 70 },
    gull:    { v: 11, w: 25, bank: 40, climb: 14, dive: 28, roll: 110, perch: true },
    heron:   { v: 10, w: 8, bank: 25, climb: 8, dive: 16, roll: 50 },
    crow:    { v: 11, w: 22, bank: 40, climb: 14, dive: 26, roll: 110, perch: true },
    swallow: { v: 10, w: 70, bank: 55, climb: 18, dive: 30, roll: 200, perch: true },
    stork:   { v: 12, w: 12, bank: 28, climb: 8, dive: 14, roll: 50 },
    finch:   { v: 9, w: 30, bank: 40, climb: 16, dive: 26, roll: 150, perch: true }
  };
  var G = 9.81;
  var LIVE_R = 2600;
  var LIVE_N = { glow: 7, blue: 6, first: 6, moon: 4 };
  var HOME_R = 1.25 * LIVE_R;
  var NEAR_R = 3000;
  var COARSE = 0.5;
  var COME_D = [60, 140];
  var COME_AH = 25;
  var COME_GAP = [8, 16];
  var CLEAR = 15;
  var SEA_DEEP = 18;
  var AVOID_TAN = Math.tan(36 * Math.PI / 180);
  var AVOID_KV = 1.35;
  var AVOID = 14;
  var CONTRAST = 0.4;
  var UNSEEN = 0.4 / 255;
  var FDEV_MAX = 2560 * 2 / 2 / Math.tan(36 * DEG);
  var BIRDS = [], FLOCKS = [], BK = 0, POP = { r: null, nextT: 0, seeded: false, cls: '', line: 0, k: 0, passT: 60, comeT: 0, passN: 0, seenT: 0, crossT: 0, crN: 0, crossF: 0, crossPsi: 0, cr: null, turn: 0, psiP: 0, psiT: -1 };
  var SEAC = new Map();
  function seaAt(x, z) {
    var k = (Math.round(x / 64) + 32768) * 65536 + (Math.round(z / 64) + 32768), c = SEAC.get(k);
    if (!c) { if (SEAC.size > 4096) SEAC.clear(); c = HOST.seaAt && !FORCED ? HOST.seaAt(x, z, { w: 0, lv: 0 }) : { w: 0, lv: -1e9 }; SEAC.set(k, c); }
    return c;
  }
  function hideTop(x, z) {
    if (FORCED) return -1e9;
    var dx = x - LVC.x, dz = z - LVC.z, s = seaAt(x, z);
    if (dx * dx + dz * dz < 280 * 280 && HOST.groundReach && HOST.groundReach() > 0) { var g = lvGround(x, z); return s.w > 0.85 ? g : g - 1e4; }
    return s.w > 0.85 ? s.lv - 60 : -1e9;
  }
  function hidden(b) { return b.p[1] + b.sz < LVC.y - 20 && b.p[1] + b.sz < hideTop(b.p[0], b.p[2]) - SEA_DEEP; }
  function airT(dx, dy, dz) {
    var L = FORCED || SEEDS.on ? null : HOST.light(), f = SEEDS.on ? SEEDS.fog : L && L.fog; if (!f) return 1;
    var t = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3, rdy = dy / t, b = f[1], k = b * rdy * t, ff = Math.abs(k) < 1e-4 ? 1 - 0.5 * k : (1 - Math.exp(-k)) / k;
    return Math.exp(-(f[0] * Math.exp(-b * (LVC.y - f[2])) * t * ff + f[3] * t));
  }
  function unseen(b) {
    var dx = b.p[0] - LVC.x, dy = b.p[1] - LVC.y, dz = b.p[2] - LVC.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 4000) return false;
    var span = b.sz / MODEL_K * FDEV_MAX / d;
    return Math.min(1, 3 * span) * CONTRAST * airT(dx, dy, dz) < UNSEEN;
  }
  function goneUnseen(F) { for (var i = 0; i < F.m.length; i++) { var b = F.m[i]; if (b.st !== 'fly' || !(unseen(b) || hidden(b))) return false; } return true; }

  function newBird(kind, r, x, y, z, psi, gam, F) {
    var S = SORTS[kind] || SORTS.gull, K = KINDS[kind] || KINDS.gull;
    var b = { id: ++BK, kind: kind, S: S, K: K, r: r, age: pick(r, [0, 40]), sz: B_SPAN * S.size * MODEL_K * (1 + SIZE_VAR * (r() * 2 - 1)),
      p: [x, y, z], v: [0, 0, 0], psi: psi, gam: gam || 0, V: K.v * (0.95 + 0.1 * r()), phi: 0,
      vJ: 0.92 + 0.16 * r(), vK: Math.floor(r() * NOISE_N), lat: pick(r, [0.08, 0.25]),
      st: 'fly', F: F || null, slot: [0, 0, 0], goal: null, w: null, s: null, dq: 0, P: null,
      flap: -1, flapA: undefined, flareU: 0, burst: null, lift: 0, wx: 0, wz: 0, tum: 0, tum0: 0, tumT: -1, tumS: 1, soarT: -1, soarH: 0, soarX: 0, soarZ: 0, vLo: 0, vHi: 0, lvT: -1e9, lvY: 0, lvP: 71, tg: 0, evT: -1, wtT: 0, wsT: -1, offT: 0, wOff: false, wP: 0, stT: t, pp: [x, y, z], v0: [0, 0, 0], phi0: 0, cs: false, dsT: 0, gAt: 0, gOK: 0, hT: -1e9,
      WS: { flap: 0, ph: 0, k: 1, D: 0, a: 0, e: 0, beat: -1, pause: 0, tuck: 0, psi: 0, lock: 0, bank: 0, trim: 0 } };
    b.w = placeWing(kind, r, b.age, inV(F)); if (F) F.lk = true;
    ownWind(b); airV(b); b.v[1] = b.V * Math.sin(b.gam);
    BIRDS.push(b);
    return b;
  }
  function dropBird(b) {
    if (b.P) perchFree(b);
    var i = BIRDS.indexOf(b); if (i >= 0) BIRDS.splice(i, 1);
    if (b.F) { var F = leaveFlock(b); if (!F.m.length) dropFlock(F); }
  }
  function leaveFlock(b) { var F = b.F, j = F.m.indexOf(b); if (j >= 0) F.m.splice(j, 1); b.F = null; F.lk = true; if (b.w) BW.relock(b.w.wing, null); if (F.lead === b) relead(F); return F; }
  function flockRec(id, kind, pat, r) { return { id: id, kind: kind, pat: pat, r: r, m: [], lead: null, goal: null, cross: 0, crossA: 0, crossW: 0, paceK: 0, lateAt: -1, slowAt: -1, crossL: undefined, crossV: 0, crossDue: 0, crossS: false, t0: t, far: false, off: false, spk: false, acc: 0, out: false, tr: new Float64Array(4 * TR_N), trI: 0, trN: 0, trT: -1, lk: true, gD: 0 }; }
  function soloFlock(b) { var F = flockRec(++POP.k, b.kind, 'single', b.r); F.m.push(b); F.lead = b; b.F = F; FLOCKS.push(F); return F; }
  function endPlace(F) { var n = F.m.length; return [n * 1.9, (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 1.2, 0]; }
  function dropFlock(F) { while (F.m.length) dropBird(F.m[F.m.length - 1]); var i = FLOCKS.indexOf(F); if (i >= 0) FLOCKS.splice(i, 1); F.out = true; }
  function relead(F) {
    if (!F.m.length) return;
    var best = F.m[0], i;
    for (i = 1; i < F.m.length; i++) if (F.m[i].slot[0] < best.slot[0]) best = F.m[i];
    var s0 = best.slot.slice();
    for (i = 0; i < F.m.length; i++) { var q = F.m[i].slot; q[0] -= s0[0]; q[1] -= s0[1]; q[2] -= s0[2]; }
    F.lead = best; if (!best.goal) best.goal = F.goal; F.trN = 0; F.lk = true;
    if (F.m.length === 1) F.pat = 'single'; else if (F.m.length === 2) F.pat = 'pair';
  }

  var BWV = [0, 0, 0], LIFT_H = 40, LIFT_D = 6, TUM_W = 0.8, TUM_P = 0.12;
  function slopeW(x, y, z) {
    var u = len2(WINDV[0], WINDV[2]); if (u < 0.5) return 0;
    var g0 = lvGround(x, z), hg = y - g0; if (!(hg < 3 * LIFT_H) || hg < 0) return 0;
    var ex = WINDV[0] / u * LIFT_D, ez = WINDV[2] / u * LIFT_D, gr = (lvGround(x + ex, z + ez) - lvGround(x - ex, z - ez)) / (2 * LIFT_D);
    return gr > 0 ? u * gr / Math.sqrt(1 + gr * gr) * Math.exp(-hg / LIFT_H) : 0;
  }
  function ownWind(b, dt) {
    var k = Math.min(1, dt * 4 || 1); b.wx = mix(k, b.wx, WINDV[0]); b.wz = mix(k, b.wz, WINDV[2]);
    if (b.st !== 'fly' || b.P || !WIND_ON || FORCED || !HOST.gust) return;
    var hg = Math.max(2, b.p[1] - lvGround(b.p[0], b.p[2])), w; HOST.wind(BWV, hg); w = len2(BWV[0], BWV[2]); w = w > 0 ? 1 + HOST.gust(b.p[0], b.p[2], hg) / w : 1; b.wx = BWV[0] * w; b.wz = BWV[2] * w;
  }
  function flyTo(b, dt, dx, dy, dz, vk) {
    var K = b.K;
    ownWind(b, dt); var wx = b.wx, wz = b.wz;
    b.lift = b.st === 'fly' && !b.P ? slopeW(b.p[0], b.p[1], b.p[2]) : 0;
    if (b.tumT >= 0) { var tu = t - b.tumT;
      if (tu >= 1) { b.tumT = -1; b.tum0 -= TAU * b.tumS; b.tum = 0; } else { b.tum = TAU * tu * tu * (3 - 2 * tu) * b.tumS; b.lift = -1.5 * Math.sin(Math.PI * tu); } }
    else if (b.kind === 'crow' && b.lift > TUM_W && b.r() < TUM_P * dt) { b.tumT = t; b.tumS = b.r() < 0.5 ? 1 : -1; }
    var ax = dx - wx, az = dz - wz, ay = dy, hz = len2(ax, az);
    var psiD = hz > 0.3 ? Math.atan2(ax, az) : b.psi, gamD = clamp(Math.atan2(ay, Math.max(hz, 0.5)), -K.dive * DEG, K.climb * DEG);
    var lo = b.vLo || 0.72 * K.v, hi = b.vHi || 1.45 * K.v, VD = clamp(Math.sqrt(ax * ax + ay * ay + az * az) * (vk || 1), lo, hi);
    if (b.flap === 0 && gamD > -0.02) gamD = Math.min(gamD, -0.02 + 0.04 * Math.max(0, gamD));
    var e = angDiff(psiD, b.psi), wCmd = clamp(1.1 * e, -K.w * DEG, K.w * DEG), bk = (b.fa && b.st === 'appr' ? FA_BANK : K.bank) * DEG, phiT = clamp(Math.atan(b.V * wCmd / G), -bk, bk);
    b.phi += easeBy(phiT - b.phi, dt, 0.18, -K.roll * DEG, K.roll * DEG);
    b.psi = angDiff(b.psi + G * Math.tan(b.phi) / Math.max(b.V, 3) * dt, 0);
    b.gam += easeBy(gamD - b.gam, dt, 0.7, -0.5, 0.5);
    b.V += easeBy(VD - b.V, dt, 1.6, -2.5, 2);
    integrate(b, dt);
  }
  function easeBy(d, dt, T, lo, hi) { return clamp(d * Math.min(1, dt / T), lo * dt, hi * dt); }
  function airV(b) { var ch = Math.cos(b.gam); b.v[0] = b.V * ch * Math.sin(b.psi) + b.wx; b.v[2] = b.V * ch * Math.cos(b.psi) + b.wz; }
  function integrate(b, dt) {
    airV(b); var vx = b.v[0], vy = b.V * Math.sin(b.gam) + b.lift, vz = b.v[2];
    b.v[1] = vy;
    b.p[0] += vx * dt; b.p[1] += vy * dt; b.p[2] += vz * dt;
  }
  function paceOf(b) { return b.vJ * (1 + 0.06 * wave(b.vK, b.age / 9)); }
  function wingState(b) { if (b.wOff) wingOn(b); if (b.wsT !== b.age) { BW.state(b.w.wing, b.age, b.WS); b.wsT = b.age; } return b.WS; }
  function wingOff(b) { if (!b.wOff) { b.wOff = true; b.wP = b.age; } }
  function wingOn(b) {
    if (b.w && b.w.V !== inV(b.F) && b.kind === 'ibis') b.w = null;
    if (b.w) { var g = b.w.wing, d = Math.round((b.age - b.wP) / g.dt) * g.dt; if (d > 0) BW.skip(g, d); }
    else { b.w = placeWing(b.kind, b.r, b.age, inV(b.F)); b.wtT = 0; if (b.F) b.F.lk = true; }
    b.wOff = false; b.wsT = -1;
  }
  function wingTrim(b) { if (b.age > b.wtT || b.w.wing.nk > 200) { BW.trim(b.w.wing, b.age - 2); b.wtT = b.age + 5; } }
  function wingNow(b) { b.flap = wingState(b).e > 0.5 ? 1 : 0; }
  function clearOfEye(b, o, wide) {
    var rx = b.p[0] - LVC.x, ry = b.p[1] - LVC.y, rz = b.p[2] - LVC.z, d2 = rx * rx + ry * ry + rz * rz;
    if (d2 > 160 * 160) { b.evT = -1; return; }
    var vx = o[0] - LVC.vx, vy = o[1] - LVC.vy, vz = o[2] - LVC.vz, vv = vx * vx + vy * vy + vz * vz, tc = vv > 1e-3 ? clamp(-(rx * vx + ry * vy + rz * vz) / vv, 0, 4) : 0;
    var cx = rx + vx * tc, cy = ry + vy * tc, cz = rz + vz * tc, dm;
    if (Math.abs(LVC.w) > 0.02) {
      var es = len2(LVC.vx, LVC.vz), h0 = Math.atan2(LVC.vx, LVC.vz), bm = Infinity;
      for (var q = 0; q <= 4.001; q += 0.2) {
        var hq = h0 + LVC.w * q, ex = es * (Math.cos(h0) - Math.cos(hq)) / LVC.w, ez = es * (Math.sin(hq) - Math.sin(h0)) / LVC.w;
        var qx = rx + o[0] * q - ex, qy = ry + vy * q, qz = rz + o[2] * q - ez, qm = qx * qx + qy * qy + qz * qz;
        if (qm < bm) { bm = qm; tc = q; cx = qx; cy = qy; cz = qz; }
      }
    }
    dm = Math.sqrt(cx * cx + cy * cy + cz * cz);
    var kv = wide && VW.tanX > 0 ? clamp(AVOID_TAN / VW.tanX, 1, AVOID_KV) : 1, R = Math.max(AVOID, 4 * b.sz) * kv + b.sz;
    if (dm >= (b.evT >= 0 ? 1.6 * R : R)) { b.evT = -1; return; }
    if (!(b.evT >= 0)) b.evT = t;
    if (t - b.evT < b.lat) return;
    b.flap = 1;
    if (dm < 1e-3) { cx = -vz; cy = 0; cz = vx; dm = len2(cx, cz) || 1; }
    var k = Math.max(0.6, 3 * (R - dm) / R) * b.K.v * (1 - 0.3 * tc / 4);
    o[0] += cx / dm * k; o[1] += cy / dm * k; o[2] += cz / dm * k;
  }

  var GOALS = {
    glow: [['commute', 50], ['wheel', 14], ['loiter', 16], ['sink', 12], ['out', 8]], blue: [['commute', 45], ['wheel', 10], ['loiter', 13], ['sink', 25], ['out', 7]],
    first: [['commute', 60], ['loiter', 20], ['out', 20]], moon: [['commute', 60], ['loiter', 20], ['sink', 10], ['out', 10]] };
  var ROOST_B = { glow: [0.9, 0], blue: [0.75, 0], first: [0.9, Math.PI] };
  var NIGHT_K = { goose: 1, gull: 1, heron: 1 };
  var PASS_OFF = 1.2;
  var PASS_GAP = [120, 300], PASS_D = [30, 70];
  var PLQ = [];
  function passTaken(r) { POP.passT = t + pick(r, PASS_GAP); }
  function newGoal(F, kind, r, cls) {
    var Lb = F.lead, x = Lb.p[0], z = Lb.p[2], g = { k: kind, t0: t, T: 0, psi: Lb.psi, y: Lb.p[1], cx: x, cz: z, R: 0, sense: r() < 0.5 ? 1 : -1, eh: 0, ec: 0, d: 0, place: false, home: false, come: 0, leave: false };
    var eye = LVC.y, gr = lvGround(x, z), top = Math.max(hideTop(x, z), gr);
    if (kind === 'commute') {
      var rb = ROOST_B[cls];
      g.psi = r() < (rb ? rb[0] : 0.6) ? POP.line + (rb ? rb[1] : r() < 0.65 ? 0 : Math.PI) + (r() - 0.5) * 0.9 : TAU * r();
      g.y = Math.max(top + 25, eye + mix(r(), -40, 90)); g.T = pick(r, [40, 120]);
    } else if (kind === 'wheel') {
      HOST.places && HOST.places(1500, PLQ);
      var pl = null, i; for (i = 0; i < PLQ.length; i++) { var q = PLQ[i], ddx = q.x - x, ddz = q.z - z; if (ddx * ddx + ddz * ddz < 1200 * 1200 && (!pl || r() < 0.5)) pl = q; }
      if (pl) { g.cx = pl.x; g.cz = pl.z; g.R = clamp(pl.orbit || 40, 22, 90); g.y = Math.max(pl.y + 20, top + 30); g.place = true; }
      else return newGoal(F, 'commute', r, cls);
      g.T = (TAU * g.R / Lb.K.v) * pick(r, [1.5, 3.5]);
    } else if (kind === 'loiter') { g.R = mix(r(), 120, 320); g.y = Math.max(top + 15, eye + mix(r(), -30, 40)); g.T = pick(r, [40, 90]); }
    else if (kind === 'sink') {
      var s = seaAt(x, z);
      g.y = sinkY(x, z, s, Lb); g.T = 90;
      if (s.w < 0.85 || !sinkWay(g, x, z, Lb.p[1] - g.y, Lb.psi)) return newGoal(F, cls === 'moon' && !NIGHT_K[F.kind] ? 'out' : 'commute', r, cls);
    } else if (kind === 'out') { g.psi = TAU * r(); g.y = eye + mix(r(), 120, 300); g.T = 600; }
    else if (kind === 'pass') { g.T = 40; g.d = pick(r, PASS_D) * (r() < 0.5 ? 1 : -1); g.y = eye + mix(r(), 10, 28); }
    F.goal = g; Lb.goal = g;
    return g;
  }
  function sinkY(x, z, s, b) { return Math.min(hideTop(x, z), s.lv - 60) - SEA_DEEP - 2 * b.sz - 10; }
  function nextGoal(F) {
    var r = F.r, cls = skyCls(), k = weighted(r, GOALS[cls] || GOALS.glow);
    if ((k === 'wheel' && !(F.kind === 'gull' || (F.kind === 'crow' && cls !== 'blue'))) || (k === 'loiter' && F.kind === 'goose')) k = 'commute';
    if (cls === 'moon' && !NIGHT_K[F.kind]) k = 'sink';
    if (k === 'commute' && t > POP.passT && F.kind !== 'goose' && F.m.length <= 2 && r() < 0.25) { k = 'pass'; passTaken(r); }
    return newGoal(F, k, r, cls);
  }
  function sinkWay(g, x, z, drop, psi) {
    var need = Math.max(drop, 0) / 0.21 + 100, n = Math.ceil(need / 48), bh = 0, bt = Infinity, i, k;
    for (i = 0; i < 16; i++) {
      var a = i * TAU / 16, ax = Math.sin(a), az = Math.cos(a), turn = Math.abs(angDiff(a, psi));
      if (turn >= bt) continue;
      for (k = 1; k <= n; k++) { var px = x + ax * 48 * k, pz = z + az * 48 * k; if (!(seaAt(px, pz).w > 0.85 && seaAt(px + az * 60, pz - ax * 60).w > 0.85 && seaAt(px - az * 60, pz + ax * 60).w > 0.85)) break; }
      if (k > n) { bt = turn; bh = a; }
    }
    if (bt === Infinity) return false;
    g.psi = bh; return true;
  }
  function floorUp(b, dy, v, top) {
    var x = b.p[0], z = b.p[2], fl = Math.min(Math.max(lvGround(x, z), lvGround(x + b.v[0] * 2, z + b.v[2] * 2)) + CLEAR + b.sz, top);
    if (!(b.p[1] < fl + 10)) return dy;
    var up = clamp(0.4 * (fl + 10 - b.p[1]), 0, v * 0.35);
    if (b.p[1] < fl && up > dy) b.flap = 1;
    return Math.max(dy, up);
  }
  var WV = [0, 0, 0], SOAR_K = { gull: 1 }, SOAR_W = [0.12, 0.35];
  function toY(g, b, v) { return clamp(0.12 * (g.y - b.p[1]), -v * 0.4, v * 0.25); }
  function goalVel(F, b, dt) {
    var g = F.goal || nextGoal(F), r = F.r, v = b.K.v * paceOf(b) * (F.paceK || 1), x = b.p[0], z = b.p[2], h = g.psi;
    g.eh += -g.eh * dt / 8 + 9 * DEG * Math.sqrt(2 * dt / 8) * lvG(r);
    g.ec += -g.ec * dt / 6 + 2 * DEG * Math.sqrt(2 * dt / 6) * lvG(r);
    if (g.k === 'wheel') {
      g.cx += WINDV[0] * dt * 0.7; g.cz += WINDV[2] * dt * 0.7;
      var rx = x - g.cx, rz = z - g.cz, rr = len2(rx, rz) || 1, ph = Math.atan2(rx, rz);
      h = ph + g.sense * Math.PI / 2 - g.sense * clamp(1.2 * (rr - g.R) / g.R, -0.7, 0.7);
    } else if (g.k === 'loiter') {
      var hx = g.cx - x, hz = g.cz - z, hd = len2(hx, hz);
      if (hd > g.R) g.psi = Math.atan2(hx, hz); else if (r() < 0.003) g.psi += (r() * 2 - 1) * 1.2;
      h = g.psi + g.eh;
    } else if (g.k === 'pass') {
      var lt = g.come || 4, ex = LVC.x + LVC.vx * lt, ez = LVC.z + LVC.vz * lt, cs = len2(LVC.vx, LVC.vz) || 1;
      var sx = -LVC.vz / cs, sz = LVC.vx / cs, D = len2(x - ex, z - ez) || 1, nx = -(z - ez) / D, nz2 = (x - ex) / D; if ((nx * sx + nz2 * sz < 0) !== (g.d < 0)) { nx = -nx; nz2 = -nz2; }
      var off = Math.max(Math.abs(g.d), (cs > 3 ? PASS_OFF : 0) * D); ex += nx * off; ez += nz2 * off;
      var qx = ex - x, qz = ez - z; h = Math.atan2(qx, qz);
      if (qx * qx + qz * qz < 30 * 30 || t - g.t0 > g.T || (POP.cls === 'moon' && !NIGHT_K[b.kind])) { g.k = 'commute'; g.psi = b.psi; g.T = POP.cls === 'moon' && !NIGHT_K[b.kind] ? 0 : 60; g.t0 = t; }
    } else h = g.psi + g.eh;
    var ch, sh, dy = toY(g, b, v) + v * g.ec;
    var so = SOAR_K[b.kind] && !b.P && !F.cross && (g.k === 'commute' || g.k === 'loiter' || g.k === 'wheel');
    if (so && !F.passage && b.lift > (b.soarT >= 0 && t - b.soarT < 1 ? SOAR_W[0] : SOAR_W[1])) {
      var gx = lvGround(x + LIFT_D, z) - lvGround(x - LIFT_D, z), gz = lvGround(x, z + LIFT_D) - lvGround(x, z - LIFT_D); h = Math.atan2(-gz, gx); if (Math.abs(angDiff(h, t - b.soarT < 1 ? b.soarH : b.psi)) > Math.PI / 2) h += Math.PI;
      var ax = 30 * Math.sin(h), az = 30 * Math.cos(h); if (slopeW(x + ax, b.p[1], z + az) < SOAR_W[1] && slopeW(x - ax, b.p[1], z - az) >= SOAR_W[1]) h += Math.PI;
      b.soarH = h;
      var gl = len2(gx, gz) || 1, ux = gx / gl * 15, uz = gz / gl * 15, y = b.p[1], dl = slopeW(x + ux, y, z + uz) - slopeW(x - ux, y, z - uz), sd = angDiff(Math.atan2(gx, gz), h) > 0 ? 1 : -1;
      h += sd * clamp(dl / 0.3, -1, 1) * 25 * DEG;
      dy = Math.max(dy, 0); b.soarT = t; b.soarX = x; b.soarZ = z;
    } else if (so && b.soarT >= 0 && t - b.soarT < 10) {
      var sx = b.soarX - x, sz = b.soarZ - z; if (sx * sx + sz * sz < 200 * 200) h = Math.atan2(sx, sz);
    }
    ch = Math.cos(h); sh = Math.sin(h);
    if (g.k === 'sink') {
      var sk = seaAt(x, z); if (sk.w > 0.85) g.y = sinkY(x, z, sk, b);
      dy = Math.min(toY(g, b, v), -v * Math.sin(10 * DEG));
      if (Math.abs(angDiff(h, b.psi)) > 30 * DEG) dy = Math.max(dy, -v * Math.sin(4 * DEG));
    }
    if (!(g.k === 'sink' && seaAt(x, z).w > 0.85)) dy = floorUp(b, dy, v, Infinity);
    var wa = b.wx * sh + b.wz * ch, wp = b.wx * ch - b.wz * sh, va = v * clamp(1 - 0.2 * wa / v, 0.85, 1.35), gs = b.P || t - b.hT < 30 || (b.K.perch && F.m.length < 2) ? v : wa + Math.sqrt(Math.max(0, va * va - wp * wp));
    WV[0] = gs * sh; WV[1] = dy; WV[2] = gs * ch;
    if (t - g.t0 > g.T && g.k !== 'out' && g.k !== 'sink') nextGoal(F);
    return WV;
  }
  var TR_DT = 0.1, TR_N = 80, TP = [0, 0, 0, 0, 0];
  function trailPush(F) {
    var L = F.lead; if (F.trN && t - F.trT < TR_DT - 1e-9) return;
    var o = 4 * F.trI; F.tr[o] = L.p[0]; F.tr[o + 1] = L.p[1]; F.tr[o + 2] = L.p[2]; F.tr[o + 3] = L.psi;
    F.trI = (F.trI + 1) % TR_N; if (F.trN < TR_N) F.trN++; F.trT = t;
  }
  function atLead(L, o) { o[0] = L.p[0]; o[1] = L.p[1]; o[2] = L.p[2]; o[3] = L.psi; }
  function trailAt(F, tau, o) {
    var L = F.lead, d0 = t - F.trT, a, f, i0, i1, k;
    if (!F.trN || tau <= 0) { atLead(L, o); return true; }
    if (tau <= d0) { f = d0 > 0 ? tau / d0 : 0; i1 = 4 * ((F.trI + TR_N - 1) % TR_N); for (k = 0; k < 3; k++) o[k] = mix(f, L.p[k], F.tr[i1 + k]); o[3] = L.psi + angDiff(F.tr[i1 + 3], L.psi) * f; return true; }
    a = (tau - d0) / TR_DT; var j = Math.floor(a); f = a - j; if (j + 1 >= F.trN) return false;
    i0 = 4 * ((F.trI + TR_N - 1 - j) % TR_N); i1 = 4 * ((F.trI + TR_N - 2 - j) % TR_N);
    for (k = 0; k < 3; k++) o[k] = mix(f, F.tr[i0 + k], F.tr[i1 + k]);
    o[3] = F.tr[i0 + 3] + angDiff(F.tr[i1 + 3], F.tr[i0 + 3]) * f; return true;
  }
  function slotAt(F, b, back, side, up) {
    var L = F.lead, c = (F.pat === 'skein' || F.pat === 'line' ? 1.5 : 2.5) * b.K.v, tau = back > 0 ? back / c : 0, V = len2(L.v[0], L.v[2]);
    if (!(tau < TR_N * TR_DT - 0.2 && trailAt(F, tau, TP))) { atLead(L, TP); tau = 0; }
    var h = TP[3], ch = Math.cos(h), sh = Math.sin(h), rem = back - V * tau;
    TP[0] += -rem * sh + side * ch; TP[2] += -rem * ch - side * sh; TP[1] += up; TP[4] = V;
    return h + (V > 1e-6 ? angDiff(Math.atan2(L.v[0], L.v[2]), L.psi) : 0);
  }
  function slotDrift(F, b) {
    var sp = F.lead.sz, q = b.slot;
    return slotAt(F, b, q[0] * sp + 0.18 * sp * wave(b.vK + 11, b.age / 6.5), q[1] * sp + 0.3 * sp * wave(b.vK + 53, b.age / 8.3), q[2] * sp + 0.22 * sp * wave(b.vK + 97, b.age / 7.1));
  }
  var MV = [0, 0, 0];
  function placeVel(F, b) {
    var L = F.lead, g = slotDrift(F, b), V = TP[4];
    var ex = TP[0] - b.p[0], ey = TP[1] - b.p[1], ez = TP[2] - b.p[2], k = 0.45, cap = 0.1 * b.K.v;
    var cx = k * ex, cy = k * ey, cz = k * ez, cn = Math.sqrt(cx * cx + cy * cy + cz * cz), cs = cn > cap ? cap / cn : 1;
    cx *= cs; cy *= cs; cz *= cs;
    MV[0] = V * Math.sin(g) + cx; MV[1] = L.v[1] + cy; MV[2] = V * Math.cos(g) + cz;
    if (!(F.goal && F.goal.k === 'sink' && seaAt(b.p[0], b.p[2]).w > 0.85)) MV[1] = floorUp(b, MV[1], b.K.v, Infinity);
    return MV;
  }
  function seatPlace(F, b) {
    slotDrift(F, b);
    b.p[0] = TP[0]; b.p[1] = TP[1]; b.p[2] = TP[2];
    ownWind(b); airV(b);
  }
  function holdPlace(F, b) {
    var L = F.lead, sp = L.sz, q = b.slot, g = slotAt(F, b, q[0] * sp, q[1] * sp, q[2] * sp), h = TP[3], V = TP[4];
    b.p[0] = TP[0]; b.p[1] = TP[1]; b.p[2] = TP[2];
    b.v[0] = V * Math.sin(g); b.v[1] = L.v[1]; b.v[2] = V * Math.cos(g); b.psi = h; b.gam = L.gam; b.V = L.V; b.phi = L.phi;
  }

