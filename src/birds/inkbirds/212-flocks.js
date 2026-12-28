  function slotsOf(r, pat, n, kind) {
    var S = [[0, 0, 0]], i, k, side;
    for (i = 1; i < n; i++) {
      if (pat === 'skein') { var VG = V_GEOM[kind] || V_GEOM.goose; k = Math.ceil(i / 2); side = i % 2 ? 1 : -1; S.push([k * pick(r, VG.x), side * k * pick(r, VG.y), (side * 0.5 + 0.25) * k + (r() - 0.5) * 0.2]); }
      else if (pat === 'line') S.push([i * mix(r(), 1.8, 2.5), (r() - 0.5) * 0.6, (i % 2 ? 0.55 : -0.55) + (r() - 0.5) * 0.3]);
      else if (pat === 'pair') S.push([mix(r(), -0.4, 0.6), (r() < 0.5 ? 1 : -1) * mix(r(), 1.4, 2.1), (r() - 0.5) * 0.6]);
      else {
        var rr = Math.sqrt(n) * 1.9, c, tr;
        for (tr = 0; tr < 30; tr++) { c = [(r() * 2 - 0.5) * rr, (r() * 2 - 1) * rr, (r() * 2 - 1) * 0.8 * rr]; if (S.every(function (q) { var a = q[0] - c[0], bb = q[1] - c[1], e = q[2] - c[2]; return a * a + bb * bb + e * e >= 5; })) break; }
        S.push(c);
      }
    }
    return S;
  }
  function flockWhat(r, cls) {
    var L = LIFE[cls] || LIFE.glow, pat = weighted(r, L.pat);
    var kind = weighted(r, L.kinds[pat]);
    return [pat, kind, lvCount(r, pat)];
  }
  function perchWhat(r, cls) { var w; for (var k = 0; k < 6; k++) { w = flockWhat(r, cls); if (KINDS[w[1]] && KINDS[w[1]].perch) return w; } return w; }
  function lvCount(r, pat) {
    if (pat === 'single') return 1; if (pat === 'pair') return 2;
    return weighted(r, LIFE_N[pat] || [[3, 1]]);
  }
  var BIRDS_MAX = 256;
  function newFlock(x, y, z, psi, cls, what, free) {
    var fk = ++POP.k;
    var r = sm32((visitSeed ^ Math.imul(9001 + fk, 0x9E3779B9)) >>> 0), w = what || flockWhat(r, cls), pat = w[0], kind = w[1], n = free ? w[2] : Math.min(w[2], BIRDS_MAX - BIRDS.length);
    if (n < 1) return null;
    var F = flockRec(fk, kind, pat, r);
    var sl = slotsOf(r, pat, n, kind), i;
    for (i = 0; i < n; i++) { var b = newBird(kind, sm32((visitSeed ^ Math.imul(77003 + fk * 31 + i, 0x85EBCA6B)) >>> 0), x, y, z, psi, 0, F); b.slot = sl[i]; F.m.push(b); }
    F.lead = F.m[0];
    for (i = 1; i < n; i++) holdPlace(F, F.m[i]);
    FLOCKS.push(F);
    nextGoal(F);
    return F;
  }
  var SI = new Int32Array(64), SK = new Float64Array(64), SO = new Int32Array(64);
  function sortPut(n, i, key) {
    if (n === SI.length) { var I2 = new Int32Array(2 * n), K2 = new Float64Array(2 * n); I2.set(SI); K2.set(SK); SI = I2; SK = K2; SO = new Int32Array(2 * n); }
    SI[n] = i; SK[n] = key; return n + 1;
  }
  function sortAll(n) {
    var i, e, v, O = SO;
    for (i = 0; i < n; i++) O[i] = i;
    for (i = (n >> 1) - 1; i >= 0; i--) siftDown(O, SK, i, n);
    for (e = n - 1; e > 0; e--) { v = O[0]; O[0] = O[e]; O[e] = v; siftDown(O, SK, 0, e); }
    return O;
  }
  function siftDown(O, K, r, m) { var c, v; while ((c = 2 * r + 1) < m) { if (c + 1 < m && K[O[c + 1]] > K[O[c]]) c++; if (K[O[c]] <= K[O[r]]) return; v = O[r]; O[r] = O[c]; O[c] = v; r = c; } }
  function joinStep() {
    var n = 0, i, j, k;
    for (j = 0; j < FLOCKS.length; j++) {
      var C = FLOCKS[j]; if (C.far || C.m.length > 2 || !C.lead || C.lead.st !== 'fly') continue;
      n = sortPut(n, j, C.lead.p[0]);
    }
    if (!n) return;
    var O = sortAll(n);
    for (i = 0; i < FLOCKS.length; i++) {
      var A = FLOCKS[i]; if (A.far || !A.lead || A.lead.st !== 'fly') continue;
      var ax = A.lead.p[0], lo = 0, hi = n;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (SK[O[mid]] < ax - 40) lo = mid + 1; else hi = mid; }
      var best = -1;
      for (k = lo; k < n && SK[O[k]] <= ax + 40; k++) {
        j = SI[O[k]]; if (best >= 0 && j > best) continue;
        var B = FLOCKS[j]; if (B === A || B.kind !== A.kind || B.m.length > A.m.length) continue;
        if (A.m.length + B.m.length > 11) continue;
        var dx = B.lead.p[0] - A.lead.p[0], dy = B.lead.p[1] - A.lead.p[1], dz = B.lead.p[2] - A.lead.p[2];
        if (dx * dx + dy * dy + dz * dz > 40 * 40 || Math.cos(angDiff(B.lead.psi, A.lead.psi)) < 0.6) continue;
        best = j;
      }
      if (best >= 0) {
        B = FLOCKS[best];
        while (B.m.length) {
          var b = B.m.pop(), q = endPlace(A);
          if (A.pat === 'line') q[1] = (B.r() - 0.5) * 0.6;
          q[2] = (B.r() - 0.5) * 0.5; b.slot = q; b.F = A; b.goal = null; A.m.push(b); A.lk = true;
        }
        if (A.m.length === 2) A.pat = 'pair';
        A.off = false; A.acc = 0;
        FLOCKS.splice(best, 1); B.out = true;
        return;
      }
    }
  }
  function coarseFly(F, cdt, off) {
    var L = F.lead, j, b, w;
    if (off) {
      for (j = 0; j < F.m.length; j++) { b = F.m[j]; b.age += cdt; wingOff(b); b.flap = 1; }
      w = goalVel(F, L, cdt); flyTo(L, cdt, w[0], w[1], w[2]);
      for (j = 0; j < F.m.length; j++) if (F.m[j] !== L) holdPlace(F, F.m[j]);
    } else {
      if (L.st === 'fly') { wingOff(L); L.flap = 1; w = goalVel(F, L, cdt); flyTo(L, cdt, w[0], w[1], w[2]); L.age += cdt; }
      for (j = 0; j < F.m.length; j++) { b = F.m[j]; if (b === L || b.st !== 'fly') continue; holdPlace(F, b); b.age += cdt; wingOff(b); }
    }
    for (j = 0; j < F.m.length; j++) { F.m[j].stT = t; F.m[j].cs = true; }
  }
  function speckFly(F, sdt) {
    var L = F.lead, j, b;
    for (j = 0; j < F.m.length; j++) {
      b = F.m[j]; b.age += sdt; wingOff(b); b.flap = 1;
      var sv = b === L ? goalVel(F, b, sdt) : placeVel(F, b);
      flyTo(b, sdt, sv[0], sv[1], sv[2]); b.stT = t; b.cs = true;
    }
  }
  function catchUp(F) {
    var a = F.acc; if (!(a > 0) || !F.lead) return; F.acc = 0;
    for (var j = 0; j < F.m.length; j++) { var b = F.m[j]; if (b.st !== 'fly') continue; coast(b, a); b.age += a; b.stT = t; }
  }
  function splitOff(b) {
    var F0 = b.F; if (!F0 || F0.m.length < 2) return F0;
    if ((F0.off || F0.far || F0.spk) && F0.acc > 0) { coast(b, F0.acc); b.age += F0.acc; b.stT = t; }
    leaveFlock(b); b.slot = [0, 0, 0];
    return soloFlock(b);
  }

  function liveCount(R) {
    var n = 0, r2 = (R || LIVE_R) * (R || LIVE_R);
    for (var i = 0; i < FLOCKS.length; i++) { var F = FLOCKS[i], L = F.lead; if (!L || F.crossA) continue; var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z; if (!R && behind(dx, dz)) continue; if (dx * dx + dz * dz < r2 || (!R && F.goal && F.goal.home)) n++; }
    return n;
  }
  function skyFlocks() { for (var i = 0, n = 0; i < FLOCKS.length; i++) if (!FLOCKS[i].crossA) n++; return n; }
  function behind(dx, dz) { var v = len2(LVC.vx, LVC.vz); return v > 3 && (dx * LVC.vx + dz * LVC.vz) / v < -600; }
  var SEED_OFF = 50 * DEG, SEED_D = [120, 600];
  function seed(C) {
    var cls = skyCls(), r = POP.r, pass = cls === 'moon' && !FORCED && passR() < PASS_P, want = LIVE_N[cls] || 6, i, k, fl = HOST.flight(PASSF), mv = fl.ok && fl.speed > 3, lag = !FORCED && !HOST.reduced();
    var nb0 = BIRDS.length, nf0 = FLOCKS.length;
    SEEDQ.length = 0; SEEDI = 0; SEEDMB.length = 0; SEEDMF.length = 0; if (lag) seedSnap(C, fl, cls);
    for (i = 0; i < want; i++) {
      for (k = 0; k < 12; k++) {
        var near = i < 2, lk = Math.atan2(C.f[0], C.f[2]), a, d;
        if (mv) { a = near ? lk + (r() - 0.5) * 1.2 : TAU * r(); d = near ? mix(r(), 140, 600) : Math.abs(angDiff(a, lk)) < SEED_OFF ? mix(r(), SEED_D[0], SEED_D[1]) : LIVE_R * Math.sqrt(mix(r(), 0.03, 1)); }
        else { d = near ? mix(r(), 140, 600) : LIVE_R * Math.sqrt(mix(r(), 0.03, 1)); a = near ? lk + (r() - 0.5) * 1.2 : TAU * r(); }
        var x = LVC.x + d * Math.sin(a), z = LVC.z + d * Math.cos(a), y = Math.max(hideTop(x, z) + 30, LVC.y + mix(r(), -30, 80));
        if (y < lvGround(x, z) + 15) continue;
        var ps = TAU * r(); if (pass && i === want - 1) POP.k++; else if (near || !lag) newFlock(x, y, z, ps, cls, near ? perchWhat(r, cls) : null); else SEEDQ.push(['f', ++POP.k, x, y, z, ps]);
        break;
      }
    }
    if (lag) { if (pass) SEEDQ.push(['p']); SEEDQ.push(['c']); }
    else if (pass) passage(C, cls, passR, true);
    POP.crossT = t - 20; if (!lag) crossStep(cls, true);
    if (lag) { SEEDCR = POP.cr; SEEDPR = PASSR; SEEDRO = RO.r; }
    POP.nightT = Infinity;
    seededAt(0);
    POP.seeded = true; POP.nextT = t + 2; POP.seenT = t;
    var nb = BIRDS.length, nf = FLOCKS.length;
    firstArrival(C);
    if (lag) { for (i = nb0; i < nb; i++) SEEDMB.push(BIRDS[i]); for (i = nf0; i < nf; i++) SEEDMF.push(FLOCKS[i]); }
  }
  function seedPut(L, M, i0) {
    var n = L.length - i0, j = i0, i; if (n <= 0) return;
    while (j > 0 && M.indexOf(L[j - 1]) < 0) j--;
    var nw = L.splice(i0, n); for (i = 0; i < n; i++) { L.splice(j + i, 0, nw[i]); M.push(nw[i]); }
  }
  function seededAt(i0) { for (var i = i0; i < BIRDS.length; i++) { var q = BIRDS[i]; for (var k = 0; k < 3; k++) { q.pp[k] = q.p[k]; q.v0[k] = q.v[k]; } q.phi0 = q.phi; } }
  var SEEDQ = [], SEEDI = 0, SEEDMB = [], SEEDMF = [], SEEDC = {}, SEEDS = { t: 0, vs: 0, cls: '', on: false, fog: null }, SEEDLV = {}, SEEDW = [0, 0, 0], SEEDF = {}, SEEDX = { n: 0, m: 0, HZ: 0, evx: 0, evz: 0, v: 0, ps: 0, r: null, left: 0 }, SEEDCR = null, SEEDPR = null, SEEDRO = null;
  var SAVLV = {}, SAVW = [0, 0, 0], SAVS = { t: 0, vs: 0, cr: null, pr: null, ro: null };
  function seedSnap(C, fl, cls) {
    for (var k in C) { var v = C[k]; SEEDC[k] = v && typeof v === 'object' && v.length !== undefined ? Array.prototype.slice.call(v) : v; }
    for (k in LVC) SEEDLV[k] = LVC[k];
    for (k in fl) SEEDF[k] = fl[k];
    SEEDW[0] = WINDV[0]; SEEDW[1] = WINDV[1]; SEEDW[2] = WINDV[2];
    var L = HOST.light(); SEEDS.fog = L && L.fog ? Array.prototype.slice.call(L.fog) : null;
    SEEDS.t = t; SEEDS.vs = visitSeed; SEEDS.cls = cls; SEEDX.r = null; if (HOST.hold) HOST.hold(1), HOST.hold(0);
  }
  function flightNow() { return SEEDS.on ? SEEDF : HOST.flight(PASSF); }
  function seedIn() {
    var k; for (k in LVC) { SAVLV[k] = LVC[k]; LVC[k] = SEEDLV[k]; }
    SAVW[0] = WINDV[0]; SAVW[1] = WINDV[1]; SAVW[2] = WINDV[2]; WINDV[0] = SEEDW[0]; WINDV[1] = SEEDW[1]; WINDV[2] = SEEDW[2];
    SAVS.t = t; SAVS.vs = visitSeed; SAVS.cr = POP.cr; SAVS.pr = PASSR; SAVS.ro = RO.r;
    t = SEEDS.t; visitSeed = SEEDS.vs; POP.cr = SEEDCR; PASSR = SEEDPR; RO.r = SEEDRO; SEEDS.on = true; if (HOST.hold) HOST.hold(2);
  }
  function seedOut() {
    for (var k in LVC) LVC[k] = SAVLV[k];
    WINDV[0] = SAVW[0]; WINDV[1] = SAVW[1]; WINDV[2] = SAVW[2];
    SEEDCR = POP.cr; SEEDPR = PASSR; SEEDRO = RO.r;
    var cut = SAVS.vs !== SEEDS.vs;
    t = SAVS.t; visitSeed = SAVS.vs; POP.cr = cut ? SAVS.cr : SEEDCR; PASSR = cut ? SAVS.pr : SEEDPR; RO.r = cut ? SAVS.ro : SEEDRO; SEEDS.on = false; if (HOST.hold) HOST.hold(0);
  }
  var SEED_W = 4, SEED_WU = { f: 0.4, p: 4, c: 0.6 }, SEED_WB = 0.2, SEED_WF = 0.6;
  function seedMore() {
    var w = 0;
    do {
      var u = SEEDQ[SEEDI], b0 = BIRDS.length, f0 = FLOCKS.length;
      seedIn();
      if (u[0] === 'f') { var k0 = POP.k; POP.k = u[1] - 1; newFlock(u[2], u[3], u[4], u[5], SEEDS.cls, null); POP.k = k0; SEEDI++; w += SEED_WU.f + SEED_WF * (BIRDS.length - b0); }
      else if (u[0] === 'p') { passage(SEEDC, SEEDS.cls, passR, true); SEEDI++; w += SEED_WU.p; }
      else { SEEDX.left = SEED_W - w; if (crossStep(SEEDS.cls, true) !== 1) SEEDI++; w = SEED_W - SEEDX.left; }
      seedOut();
      seededAt(b0); seedPut(BIRDS, SEEDMB, b0); seedPut(FLOCKS, SEEDMF, f0);
    } while (SEEDI < SEEDQ.length && (w < SEED_W || HOST.reduced()));
    if (SEEDI >= SEEDQ.length) { SEEDMB.length = 0; SEEDMF.length = 0; }
  }
  function sightD(kind, y) {
    var lo = 300, hi = 60000, m = B_SPAN * (SORTS[kind] || SORTS.gull).size * FDEV_MAX * 1.4, dy = y - LVC.y;
    for (var k = 0; k < 24; k++) { var d = 0.5 * (lo + hi); if (m / d * airT(d, dy, 0) < 0.5) hi = d; else lo = d; }
    return hi;
  }
  var FAR_A = [55 * DEG, 85 * DEG], FAR_AHEAD = [150, 450];
  function addFar(C, cls, r) {
    if (FORCED) return addOutOfView(C, cls, r);
    for (var k = 0; k < 8; k++) {
      var what = r() < 0.5 ? perchWhat(r, cls) : flockWhat(r, cls), y = LVC.y + mix(r(), -30, 90), d = sightD(what[1], y) * 1.05, a = TAU * r(), ev = len2(LVC.vx, LVC.vz);
      if (ev > 3) a = Math.atan2(LVC.vx, LVC.vz) + (a < Math.PI ? 1 : -1) * (FAR_A[0] + (FAR_A[1] - FAR_A[0]) * ((a % Math.PI) / Math.PI));
      var x = LVC.x + d * Math.sin(a), z = LVC.z + d * Math.cos(a);
      if (y < lvGround(x, z) + 30) continue;
      var F = newFlock(x, y, z, 0, cls, what); if (!F) return null;
      var T = d / F.lead.K.v;
      var fw = ev > 3 ? mix(r(), FAR_AHEAD[0], FAR_AHEAD[1]) / ev : 0, ax = LVC.x + LVC.vx * (T + fw) + (r() - 0.5) * (ev > 3 ? 200 : LIVE_R) - x, az = LVC.z + LVC.vz * (T + fw) + (r() - 0.5) * (ev > 3 ? 200 : LIVE_R) - z;
      var g = sendOn(F, cls, Math.atan2(ax, az), T * 1.2);
      for (var m = 0; m < F.m.length; m++) F.m[m].psi = g.psi;
      return F;
    }
    return null;
  }
  function sendOn(F, cls, psi, T, y) { var g = newGoal(F, 'commute', F.r, cls); g.psi = psi; g.T = T; if (y !== undefined) g.y = y; g.home = true; return g; }
  function len2(x, z) { return Math.sqrt(x * x + z * z); }
  var CROSS_GAP = [30, 45], CROSS_GAP_FIRST = [27, 40], CROSS_A = [70, 320], CROSS_H = 720, CROSS_PX = 8;
  function crossAt(kind, r) { var f = (W / 2) / Math.max(VW.tanX, 0.05), d = B_SPAN * (SORTS[kind] || SORTS.gull).size * f / CROSS_PX; return clamp(d / mix(r(), 1, 1.8), CROSS_A[0], CROSS_A[1]); }
  var CPQ = [0, 0];
  function crossReach(F, L, T, V, evx, evz, ps) {
    var px = LVC.x + evx * T + Math.sin(ps) * F.crossA - L.p[0], pz = LVC.z + evz * T + Math.cos(ps) * F.crossA - L.p[2], pl = len2(px, pz) || 1; CPQ[0] = px; CPQ[1] = pz;
    return pl <= gsOf(V, F.cwx || 0, F.cwz || 0, px / pl, pz / pl) * T;
  }
  function gsOf(V, wx, wz, ux, uz) { var wa = wx * ux + wz * uz, wp = wx * uz - wz * ux, va = V * clamp(1 - 0.2 * wa / V, 0.85, 1.35); return wa + Math.sqrt(Math.max(0, va * va - wp * wp)); }
  function crossAir(F, G, ux, uz) { var wx = F.cwx || 0, wz = F.cwz || 0, wa = wx * ux + wz * uz, wp = wx * uz - wz * ux, va = Math.sqrt((G - wa) * (G - wa) + wp * wp); return va / clamp(1 - 0.2 * wa / Math.max(1, va), 0.85, 1.35); }
  function latOf(p, ps) { return (p[0] - LVC.x) * Math.cos(ps) - (p[2] - LVC.z) * Math.sin(ps); }
  function outWay(p, r) { var ps = Math.atan2(LVC.vx, LVC.vz); return ps + (latOf(p, ps) >= 0 ? 1 : -1) * (Math.PI / 2 + r() * (Math.PI / 6)); }
  function crossDone(F) {
    F.cross = 0; F.paceK = 0;
    var L = F.lead, g = newGoal(F, 'out', F.r, POP.cls);
    g.psi = outWay(L.p, F.r); g.y = L.p[1]; g.leave = true;
  }
  var CROSS_VIEW = 45 * DEG, CROSS_DRAG = 70 * DEG;
  var CROSS_N = 7, CROSS_SP = 0.92, CROSS_PACE = [0.85, 1.2], CROSS_LATE = 120, CROSS_ANG = 75 * DEG;
  var CROSS_HD = 90 * DEG, CROSS_HDS = 110 * DEG, CROSS_HDW = 20 * DEG;
  function crossGone(F, C) {
    var lim = Math.cos(CROSS_VIEW + CROSS_DRAG), j;
    for (j = 0; j < F.m.length; j++) {
      var b = F.m[j]; if (b.st !== 'fly') return false;
      var dx = b.p[0] - C.pos[0], dy = b.p[1] - C.pos[1], dz = b.p[2] - C.pos[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if ((dx * C.f[0] + dy * C.f[1] + dz * C.f[2]) / d > lim || d < 1.25 * sightD(b.kind, b.p[1])) return false;
    }
    return true;
  }
  var CROSS_SINK = 3000;
  function crossSink(F) { var L = F.lead; if (!L || L.st !== 'fly' || F.cross || !F.goal || F.goal.k !== 'out' || F.crossS) return; var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z; if (dx * dx + dz * dz < CROSS_SINK * CROSS_SINK) return; F.crossS = true; var g0 = F.goal, g = newGoal(F, 'sink', F.r, POP.cls); if (g.k !== 'sink') F.goal = g0; }
  function crossLive(L) { for (var k = 0, m = 0, F; k < L.length; k++) if ((F = L[k]).cross) { if (F.crossDue < t - 60) { F.cross = 0; if (F.lead && F.goal && F.goal.k !== 'sink') crossDone(F); } else m++; } return m; }
  function crossStep(cls, first) {
    var X = SEEDX, lag = first && SEEDS.on;
    if (lag && X.r) return crossAdd(cls, first, X);
    var evx = LVC.vx, evz = LVC.vz, v = len2(evx, evz), r = POP.cr || (POP.cr = vstream(8802)), k;
    if (FORCED) return;
    if (first) { var fl = flightNow(); if (fl.ok && fl.speed > 3) { evx = fl.speed * Math.sin(fl.psi); evz = fl.speed * Math.cos(fl.psi); v = fl.speed; } }
    if (v < 3) return;
    var ps = Math.atan2(evx, evz);
    for (k = 0; k < FLOCKS.length; k++) {
      var Fc = FLOCKS[k], Lc = Fc.lead; if (Fc.crossA && !Fc.cross) crossSink(Fc);
      if (!Fc.cross || !Lc || Lc.st !== 'fly' || !Fc.goal || (Fc.goal.k !== 'commute' && Fc.goal.k !== 'loiter')) continue;
      if (cls === 'moon' && !NIGHT_K[Fc.kind]) { crossDone(Fc); continue; }
      if (Fc.crossW) {
        var T0 = Math.max(2, Fc.crossDue - t), Tw = T0, Vm = CROSS_PACE[1] * Math.max(1, Lc.K.v * paceOf(Lc));
        if (Fc.cwx === undefined) { Fc.cwx = Lc.wx || 0; Fc.cwz = Lc.wz || 0; } else { Fc.cwx += ((Lc.wx || 0) - Fc.cwx) * 0.05; Fc.cwz += ((Lc.wz || 0) - Fc.cwz) * 0.05; }
        if (!crossReach(Fc, Lc, T0, Vm, evx, evz, ps)) { if (!(Fc.slowAt >= 0)) Fc.slowAt = t; } else Fc.slowAt = -1;
        if (Fc.slowAt >= 0 && t - Fc.slowAt > 3) {
          for (Tw = T0 + 1; Tw <= T0 + CROSS_LATE && !crossReach(Fc, Lc, Tw, Vm, evx, evz, ps); Tw += 1);
          if (Tw > T0 + CROSS_LATE) { if (!(Fc.lateAt >= 0)) Fc.lateAt = t; if (t - Fc.lateAt > 10) { crossDone(Fc); continue; } Tw = T0 + CROSS_LATE; } else Fc.lateAt = -1;
          Fc.crossDue = t + Tw; Fc.slowAt = -1;
        }
        crossReach(Fc, Lc, Tw, Vm, evx, evz, ps); var px = CPQ[0], pz = CPQ[1];
        var latw = latOf(Lc.p, ps); if (Fc.crossL === undefined) Fc.crossL = latw;
        if (latw * Fc.crossL < 0) { crossDone(Fc); continue; }
        if (Fc.goal.k === 'loiter') Fc.goal.k = 'commute';
        var Vk = Math.max(1, Lc.K.v * paceOf(Lc)), pq = len2(px, pz) || 1, need = crossAir(Fc, pq / Tw, px / pq, pz / pq), hq = Math.atan2(px, pz);
        if (need < CROSS_PACE[0] * Vk) {
          var th = Math.acos(Math.max(Math.cos(CROSS_ANG), need / (CROSS_PACE[0] * Vk))), sl = latw >= 0 ? 1 : -1;
          hq = Math.sin(hq + th - ps) * sl > Math.sin(hq - th - ps) * sl ? hq + th : hq - th;
        }
        Fc.paceK = clamp(need / Vk, CROSS_PACE[0], CROSS_PACE[1]); Fc.goal.psi = hq; Fc.goal.T = Math.max(Fc.goal.T, t - Fc.goal.t0 + Tw + 30); Fc.cross = Fc.crossDue;
        continue;
      }
      Fc.crossV = Fc.crossV ? Fc.crossV + (len2(Lc.v[0], Lc.v[2]) - Fc.crossV) * 0.15 : Lc.K.v * 0.8; var gs = Math.max(4, Fc.crossV), Tq = 0, qx = 0, qz = 0;
      var dx0 = LVC.x + Math.sin(ps) * Fc.crossA - Lc.p[0], dz0 = LVC.z + Math.cos(ps) * Fc.crossA - Lc.p[2], qa = evx * evx + evz * evz - gs * gs, qb = 2 * (dx0 * evx + dz0 * evz), qc = dx0 * dx0 + dz0 * dz0, qd = qb * qb - 4 * qa * qc;
      if (Math.abs(qa) < 1e-6) Tq = qb < 0 ? -qc / qb : 0; else if (qd >= 0) { var r1 = (-qb - Math.sqrt(qd)) / (2 * qa), r2 = (-qb + Math.sqrt(qd)) / (2 * qa); Tq = r1 > 0 && (r1 < r2 || r2 <= 0) ? r1 : r2 > 0 ? r2 : 0; }
      qx = dx0 + evx * Tq; qz = dz0 + evz * Tq;
      var lat = latOf(Lc.p, ps);
      if (Fc.crossL === undefined) Fc.crossL = lat;
      if (lat * Fc.crossL < 0) { if ((Lc.p[0] - LVC.x) * Math.sin(ps) + (Lc.p[2] - LVC.z) * Math.cos(ps) < 2.5 * Fc.crossA) { crossDone(Fc); continue; } Fc.crossL = lat; }
      if (Tq <= 0 && lat * Fc.crossL > 0) { crossDone(Fc); continue; }
      var early = Fc.crossDue - t - Tq, gq = Fc.goal;
      if (early > 6 && Tq > 45 && lat * Fc.crossL > 0 && Lc.K.v > 1.6 * len2(WINDV[0], WINDV[2])) { if (gq.k !== 'loiter') { gq.k = 'loiter'; gq.cx = Lc.p[0]; gq.cz = Lc.p[2]; gq.R = 80; gq.psi = Lc.psi; } continue; }
      if (gq.k === 'loiter') { if (early > 2 && Tq > 45) continue; gq.k = 'commute'; }
      if (lat * Fc.crossL > 0 && len2(qx, qz) > 150) { Fc.goal.psi = Math.atan2(qx, qz); Fc.goal.T = Math.max(Fc.goal.T, t - Fc.goal.t0 + Tq + 30); Fc.cross = t + Tq; }
    }
    if (POP.psiT >= 0 && t > POP.psiT) POP.turn += (angDiff(ps, POP.psiP) / (t - POP.psiT) - POP.turn) * 0.5; POP.psiP = ps; POP.psiT = t;
    if (Math.abs(angDiff(ps, POP.crossPsi)) > 25 * DEG) { POP.crossPsi = ps; POP.crossT = Math.max(t, Math.min(POP.crossT, t + 30)); }
    if (!lag) X = CROSSX;
    X.m = crossLive(FLOCKS) + crossLive(SLEEP); X.n = 0; X.evx = evx; X.evz = evz; X.v = v; X.ps = ps; X.r = r;
    X.HZ = clamp(sightD('goose', LVC.y) / (v + 6) + 90, 300, CROSS_H);
    return crossAdd(cls, first, X);
  }
  var CROSSX = { n: 0, m: 0, HZ: 0, evx: 0, evz: 0, v: 0, ps: 0, r: null, left: Infinity };
  function crossAdd(cls, first, X) {
    var evx = X.evx, evz = X.evz, v = X.v, ps = X.ps, r = X.r, k;
    while (POP.crossT < t + X.HZ && X.n++ < (first ? 30 : 1) && X.m++ < 24 && Math.abs(POP.turn) < 0.6 * DEG) {
      var what = flockWhat(r, cls); for (var kq = 0; kq < 8 && KINDS[what[1]].v < 1.1 * v; kq++) what = flockWhat(r, cls);
      if (what[2] > CROSS_N) what = [what[0], what[1], CROSS_N];
      var V = KINDS[what[1]].v, A = crossAt(what[1], r), sd = r() < 0.5 ? 1 : -1, hd = ps + sd * ((V < 1.1 * v ? CROSS_HDS : CROSS_HD) + (r() - 0.5) * CROSS_HDW), ux = Math.sin(hd), uz = Math.cos(hd);
      var cl = LVC.y - lvGround(LVC.x, LVC.z), dyc = A * VW.tanY * mix(r(), 0.08, 0.5), y = LVC.y + dyc;
      HOST.wind(PASSA, cl + dyc); var sp = (V < v ? 0.75 : V < 1.1 * v ? 0.85 : CROSS_SP) * gsOf(V, PASSA[0], PASSA[2], ux, uz);
      if (POP.crossF <= 30 && (sp < 7 || sp < 0.75 * V || V < 1.6 * len2(PASSA[0], PASSA[2]))) { POP.crossF++; if (first) { X.n--; X.m--; continue; } return; }
      var Tc = Math.max(POP.crossT + pick(r, cls === 'first' ? CROSS_GAP_FIRST : CROSS_GAP), t + (first ? 6 : 20)), x0, z0;
      var KT = first || POP.crossF > 60 ? 60 : 3;
      for (k = 0; k < KT; k++, Tc += 8) {
        var T = Tc - t, ex = LVC.x + evx * T + Math.sin(ps) * A, ez = LVC.z + evz * T + Math.cos(ps) * A;
        x0 = ex - ux * sp * T; z0 = ez - uz * sp * T; y = Math.max(lvGround(ex, ez) + cl, lvGround(ex, ez) + CLEAR + 15) + dyc;
        if (first || len2(x0 - LVC.x, z0 - LVC.z) > sightD(what[1], y) * 1.05) break;
      }
      if (k === KT) { if (KT === 60) { POP.crossF = 0; POP.crossT = t + X.HZ; } else POP.crossF++; return; }
      POP.crossF = 0;
      HOST.wind(PASSA, y - lvGround(x0, z0)); var wu = PASSA[0] * ux + PASSA[2] * uz, ww = PASSA[0] * PASSA[0] + PASSA[2] * PASSA[2], sq = wu * wu - ww + V * V, sa = wu + Math.sqrt(Math.max(0, sq)), ah = sq > 0 ? Math.atan2(sa * ux - PASSA[0], sa * uz - PASSA[2]) : hd;
      var k0 = POP.k; POP.k = 70000 + POP.crN++; var F = newFlock(x0, Math.max(y, lvGround(x0, z0) + 40), z0, ah, cls, what); POP.k = k0; if (!F) return;
      sendOn(F, cls, hd, Tc - t + 60, y); F.cross = F.crossDue = Tc; F.crossA = A; F.crossW = V >= 1.1 * v ? 1 : 0;
      for (k = 1; k < F.m.length; k++) { holdPlace(F, F.m[k]); seatPlace(F, F.m[k]); }
      POP.crossT = Tc;
      if ((X.left -= SEED_WU.c + SEED_WB * F.m.length) <= 0) return 1;
    }
  }
  var IVO = {}, GAP_GO = 20;
  function anyInView(C) {
    for (var i = 0; i < FLOCKS.length; i++) for (var j = 0, F = FLOCKS[i]; j < F.m.length; j++) {
      var b = F.m[j]; if (b.st !== 'fly') continue; projReal(b.p[0], b.p[1], b.p[2], C, IVO);
      if (IVO.x > 0 && IVO.x < W && IVO.y > 0 && IVO.y < H && b.sz / MODEL_K * (W / 2) / VW.tanX / IVO.z >= 4) return true;
    }
    return false;
  }
  function comeSoon() {
    for (var i = 0; i < FLOCKS.length; i++) { var F = FLOCKS[i], L = F.lead; if (!L || !F.goal || !(F.goal.come >= COME_AH) || L.st !== 'fly' || (L.p[0] - LVC.x) * LVC.vx + (L.p[2] - LVC.z) * LVC.vz < 0) continue; if (len2(L.p[0] - LVC.x, L.p[2] - LVC.z) < 30 * (L.K.v + len2(LVC.vx, LVC.vz))) return true; }
    return false;
  }
  function recruit(po, u) {
    var best = null, bd = 1e18, i, dk = !u && (POP.cls === 'glow' || POP.cls === 'blue' || POP.cls === 'moon');
    for (i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i], L = F.lead; if (!L || L.st !== 'fly' || F.passage || F.crossA || (F.goal && (F.goal.k === 'sink' || F.goal.come)) || (POP.cls === 'moon' && !NIGHT_K[F.kind])) continue;
      var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z, dd = dx * dx + dz * dz;
      if (dd < 150 * 150 || dd > (dk ? 1 : u ? 9 : 4) * LIVE_R * LIVE_R) continue;
      if (!KINDS[F.kind].perch && !u) { if (po) continue; dd *= 16; }
      if (!dk && dx * LVC.vx + dz * LVC.vz < 0) continue;
      if (KINDS[F.kind].perch) { var nr = Math.min(F.m.length, 8); dd /= nr * nr; }
      if (dd < bd) { bd = dd; best = F; }
    }
    if (!best) return;
    var L2 = best.lead, g = newGoal(best, 'pass', best.r, POP.cls);
    g.d = pick(best.r, COME_D) * (best.r() < 0.5 ? 1 : -1); g.T = dist3(L2.p, [LVC.x, LVC.y, LVC.z]) / L2.K.v + 30; g.y = LVC.y + mix(best.r(), 5, 40); g.come = dk ? 4 : COME_AH;
  }
  function outOfView(b, C) {
    var dx = b.p[0] - C.pos[0], dy = b.p[1] - C.pos[1], dz = b.p[2] - C.pos[2], zc = dx * C.f[0] + dy * C.f[1] + dz * C.f[2];
    if (zc < 1) return true;
    var xc = (dx * C.r[0] + dy * C.r[1] + dz * C.r[2]) / zc, yc = (dx * C.u[0] + dy * C.u[1] + dz * C.u[2]) / zc, m = 2 * b.sz / zc;
    return Math.abs(xc) > VW.tanX * 1.6 + m || Math.abs(yc) > VW.tanY * 1.6 + m;
  }
  function addOutOfView(C, cls, r) {
    var side = r() < 0.5 ? 1 : -1, d = mix(r(), 150, 700), look = Math.atan2(C.f[0], C.f[2]), a = look + side * (VW.tanX ? Math.atan(VW.tanX * 1.9) : 1.2);
    var x = C.pos[0] + d * Math.sin(a), z = C.pos[2] + d * Math.cos(a), y = C.pos[1] + mix(r(), 10, 120);
    var F = newFlock(x, y, z, look - side * mix(r(), 1.2, 1.9), cls); if (!F) return null;
    sendOn(F, cls, F.lead.psi, 600).home = false;
    for (var i = 0; i < F.m.length; i++) if (!outOfView(F.m[i], C)) { dropFlock(F); return null; }
    return F;
  }
  var PASS_P = 0.6, PASS_H = [300, 600], PASS_N = [9, 12], PASS_TC = [30, 90], PASSA = [0, 0, 0], PASSW = new Float64Array(4), PASSF = {};
  var PASSR = null;
  function passR() { if (!PASSR) PASSR = vstream(8801); return PASSR(); }
  function passWay(C, h, Tc, side, near, u, v) {
    var V = KINDS.goose.v, fl = flightNow(), vx = LVC.vx, vz = LVC.vz, k;
    if (fl.ok) { vx = fl.speed * Math.sin(fl.psi); vz = fl.speed * Math.cos(fl.psi); }
    u *= VW.tanX; v *= VW.tanY;
    var dx0 = C.f[0] + u * C.r[0] + v * C.u[0], dy0 = C.f[1] + u * C.r[1] + v * C.u[1], dz0 = C.f[2] + u * C.r[2] + v * C.u[2];
    if (dy0 < 0.03 * Math.hypot(dx0, dy0, dz0)) return false;
    for (k = 0; k < 24; k++, Tc += 30) {
      var ex = LVC.x + vx * Tc, ez = LVC.z + vz * Tc, gy = lvGround(ex, ez) + h; if (gy <= LVC.y) continue;
      var s = (gy - LVC.y) / dy0, px = ex + dx0 * s, pz = ez + dz0 * s, tr = Math.atan2(dx0, dz0) + side * Math.PI / 2, tx = Math.sin(tr), tz = Math.cos(tr);
      HOST.wind(PASSA, h); var gs = gsOf(V, PASSA[0], PASSA[2], tx, tz);
      var sx = px - tx * gs * Tc, sz = pz - tz * gs * Tc;
      if (gs < 0.5 * V || (!near && Math.hypot(sx - LVC.x, sz - LVC.z) < sightD('goose', gy) * 1.05) || lvGround(sx, sz) + 30 > gy) continue;
      PASSW[0] = sx; PASSW[1] = gy; PASSW[2] = sz; PASSW[3] = tr; return true;
    }
    return false;
  }
  function passage(C, cls, r, near) {
    var n = Math.round(pick(r, PASS_N)), h = pick(r, PASS_H), Tc = pick(r, PASS_TC), side = r() < 0.5 ? 1 : -1, u = (r() - 0.5) * 1.4, v = mix(r(), 0.2, 0.9);
    if (!passWay(C, h, Tc, side, near, u, v)) return;
    var k0 = POP.k; POP.k = 50000 + POP.passN++;
    var F = newFlock(PASSW[0], PASSW[1], PASSW[2], PASSW[3], cls, ['skein', 'goose', n]); POP.k = k0; if (!F) return;
    sendOn(F, cls, PASSW[3], 900, PASSW[1]);
    F.passage = 1;
    return F;
  }
  function popStep(C) {
    if (!POP.r) POP.r = vstream(8800);
    var cls = skyCls();
    if (cls !== POP.cls) { POP.cls = cls; POP.line = TAU * POP.r(); POP.nightT = cls === 'moon' && passR() < PASS_P ? t + pick(passR, [4, 40]) : Infinity; }
    if (!POP.seeded) { seed(C); return; }
    if (SEEDI < SEEDQ.length) { seedMore(); return; }
    for (var i = FLOCKS.length - 1; i >= 0; i--) {
      var F = FLOCKS[i];
      if (F.lead && F.lead.st === 'fly' && F.goal && F.goal.k === 'sink') {
        if (goneUnseen(F)) { dropFlock(F); continue; }
        for (var j = F.m.length - 1; j >= 0; j--) if (F.m[j].st === 'fly' && hidden(F.m[j])) dropBird(F.m[j]);
        if (F.out) continue;
      }
      if (F.crossA && !F.cross && !FORCED && crossGone(F, C)) { sleepFlock(F, i); continue; }
      if (F.lead && F.lead.st === 'fly' && unseen(F.lead) && goneUnseen(F)) { if (FORCED) dropFlock(F); else sleepFlock(F, i); continue; }
      if (FORCED && F.lead && F.lead.st === 'fly') { var allOut = true; for (var q = 0; q < F.m.length && allOut; q++) allOut = outOfView(F.m[q], C) && dist3(F.m[q].p, C.pos) > 600; if (allOut) dropFlock(F); }
    }
    if (!FORCED) wakeStep();
    if (t >= POP.nextT) {
      POP.nextT = t + 1.5;
      if (!FORCED) disperse(cls);
      if (t >= POP.nightT && !FORCED) { POP.nightT = Infinity; passage(C, cls, passR, false); }
      crossStep(cls);
      var nl = LIVE_N[cls] || 6; if (liveCount() < nl && skyFlocks() < 3 * nl) addFar(C, cls, POP.r);
      if (anyInView(C) || len2(LVC.vx, LVC.vz) < 3) POP.seenT = t; else if (t - POP.seenT > GAP_GO && !comeSoon()) recruit(0, 1);
      if (t >= (POP.comeT || PFIRST)) { recruit(); POP.comeT = t + pick(POP.r, COME_GAP) * (cls === 'glow' || cls === 'blue' || cls === 'moon' ? 3 : 1); }
    }
    if (STEPS % 30 === 0) { joinStep(); homeStep(); }
  }
  function homeStep() {
    for (var i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i], L = F.lead; if (!L || L.st !== 'fly' || !F.goal || F.goal.k === 'sink' || F.goal.home || F.goal.leave) continue;
      var dx = LVC.x - L.p[0], dz = LVC.z - L.p[2]; if (dx * dx + dz * dz < HOME_R * HOME_R) continue;
      var g = newGoal(F, 'sink', F.r, POP.cls);
      if (g.k !== 'sink') { g.psi = Math.atan2(dx, dz) + (F.r() - 0.5) * 1.2; g.T = pick(F.r, [80, 160]); g.home = true; }
    }
  }

  function disperse(cls) {
    var n = 0, stay = 0, i, j, r2 = LIVE_R * LIVE_R;
    for (i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i], L = F.lead; if (!L || F.crossA || (F.goal && F.goal.leave) || (L.fa && L.P)) continue;
      var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z, dd = dx * dx + dz * dz;
      if (dd >= r2 && !(F.goal && F.goal.home)) continue;
      stay++;
      if (F.passage || (F.goal && (F.goal.k === 'sink' || F.goal.come || F.goal.k === 'pass'))) continue;
      var fly = true; for (j = 0; j < F.m.length && fly; j++) fly = F.m[j].st === 'fly';
      if (!fly) continue;
      n = sortPut(n, i, dd);
    }
    var ex = stay - (LIVE_N[cls] || 6); if (ex <= 0 || !n) return;
    var O = sortAll(n);
    var k = Math.min(n, Math.max(1, Math.ceil(0.05 * ex)));
    for (i = 0; i < k; i++) {
      var G = FLOCKS[SI[O[n - 1 - i]]];
      var Lg = G.lead, g = newGoal(G, 'out', G.r, cls);
      g.psi = len2(LVC.vx, LVC.vz) > 3 ? outWay(Lg.p, G.r) : Math.atan2(Lg.p[0] - LVC.x, Lg.p[2] - LVC.z) + (G.r() - 0.5) * 0.6; g.leave = true;
    }
  }
  var SLEEP = [], SWK = 0, SIGHT0 = {}, SIGHTT = {};
  function sleepFlock(F, i) {
    FLOCKS.splice(i, 1); F.out = true; F.zT = t;
    for (var j = 0; j < F.m.length; j++) { var b = F.m[j], k = BIRDS.indexOf(b); if (k >= 0) BIRDS.splice(k, 1); b.s = null; b.w = null; b.wOff = true; }
    SLEEP.push(F);
  }
  function wakeStep() {
    var n = SLEEP.length; if (!n) return;
    var m = Math.ceil(n / 90), q;
    for (q = 0; q < m && SLEEP.length; q++) {
      if (SWK >= SLEEP.length) SWK = 0;
      var F = SLEEP[SWK], L = F.lead, dt = t - F.zT;
      var x = L.p[0] + L.v[0] * dt - LVC.x, y = L.p[1] + L.v[1] * dt - LVC.y, z = L.p[2] + L.v[2] * dt - LVC.z, d = Math.sqrt(x * x + y * y + z * z);
      var s0 = SIGHT0[F.kind]; if (!(s0 > 0) || t - (SIGHTT[F.kind] || -99) > 1.5) { s0 = SIGHT0[F.kind] = sightD(F.kind, LVC.y); SIGHTT[F.kind] = t; }
      if (d < 1.5 * s0 && d < 1.05 * sightD(F.kind, L.p[1] + L.v[1] * dt) && BIRDS.length + F.m.length <= BIRDS_MAX) { SLEEP.splice(SWK, 1); wakeFlock(F, dt); }
      else SWK++;
    }
  }
  function wakeFlock(F, dt) {
    var L = F.lead, j, b, x = L.p[0] + L.v[0] * dt, z = L.p[2] + L.v[2] * dt, y = L.p[1] + L.v[1] * dt;
    var lift = Math.max(0, lvGround(x, z) + 30 - y, hideTop(x, z) + 30 - y);
    for (j = 0; j < F.m.length; j++) {
      b = F.m[j]; b.p[0] += b.v[0] * dt; b.p[1] += b.v[1] * dt + lift; b.p[2] += b.v[2] * dt; b.age += dt;
      wingOn(b); BIRDS.push(b);
    }
    F.out = false; F.far = true; F.off = false; F.acc = 0; FLOCKS.push(F);
    if (!F.crossA) nextGoal(F);
  }

  var GLIDE_DN = -5 * DEG, GLIDE_BANK = 15 * DEG, EVG = { goose: 1, heron: 1 };
  function toGlide(b) { var g = b.w.wing, p = BW.psiAt(g, b.age); return (1 - (p - Math.floor(p)) + 0.1 + BW.LB.RAMP.E_OUT) / Math.max(g.f, 0.5); }
  function glideWhen(F, b, wv, dt) {
    var hz = Math.sqrt(wv[0] * wv[0] + wv[2] * wv[2]), dn = Math.atan2(wv[1], Math.max(hz, 0.5)) < GLIDE_DN;
    b.dsT = dn ? b.dsT + dt : 0;
    var soar = b.soarT === t;
    if (!b.w || b.wOff || b.burst || (b.flap !== 1 && !soar) || t < b.gOK) return;
    var ab = Math.abs(b.phi), roll = ab > GLIDE_BANK && ab > Math.abs(b.phi0) + 1e-4;
    if (EVG[b.kind]) {
      var thr = 0.6 * Math.atan(b.V * b.K.w * DEG / G); if (ab < 0.5 * thr) b.tg = 0;
      roll = ab > thr && b.tg !== (b.phi > 0 ? 1 : -1) && !!F.goal && Math.abs(angDiff(F.goal.psi, b.psi)) > 20 * DEG;
    }
    if (b.dsT < 1 && !roll && !soar) return;
    if (roll && EVG[b.kind]) b.tg = b.phi > 0 ? 1 : -1;
    var dur = soar ? 2 : pick(b.r, [1.5, 6]), t0 = t + toGlide(b); BW.glide(b.w.wing, b.age, dur); b.gOK = soar ? t + 0.5 : t + dur + 4; F.gD = dur;
    for (var j = 0; j < F.m.length; j++) { var q = F.m[j]; if (q !== b && q.st === 'fly') q.gAt = t0 + Math.max(0, q.slot[0] * b.sz) / Math.max(b.V, 3) + q.lat; }
  }

  var FQ = [];
  var OFF_A = 0.35, OFF_D = 160, OTX = 1, OTY = 1, SPECK_W = 2.5, HOLD_W = 3, SPK_DT = 4 / 60;
  function offView(F, C) {
    var L = F.lead, i;
    for (i = 0; i < F.m.length; i++) if (F.m[i].st !== 'fly') return false;
    var rad = 2 * L.sz * (F.m.length + 1);
    for (i = 0; i < F.m.length; i++) {
      var q = F.m[i], dx = q.p[0] - C.pos[0], dy = q.p[1] - C.pos[1], dz = q.p[2] - C.pos[2];
      if (dx * dx + dy * dy + dz * dz < OFF_D * OFF_D) return false;
      var zc = dx * C.f[0] + dy * C.f[1] + dz * C.f[2], xc = dx * C.r[0] + dy * C.r[1] + dz * C.r[2], yc = dx * C.u[0] + dy * C.u[1] + dz * C.u[2];
      if (!(Math.abs(xc) - rad > zc * OTX || Math.abs(yc) - rad > zc * OTY)) return false;
    }
    return true;
  }
  function birdsStep(C, dt) {
    lvCam(C); windNow();
    for (var q = 0; q < BIRDS.length; q++) { var bq = BIRDS[q]; bq.pp[0] = bq.p[0]; bq.pp[1] = bq.p[1]; bq.pp[2] = bq.p[2]; bq.v0[0] = bq.v[0]; bq.v0[1] = bq.v[1]; bq.v0[2] = bq.v[2]; bq.phi0 = bq.phi; bq.tum0 = bq.tum; }
    popStep(C);
    OTX = Math.tan(Math.atan(VW.tanX || 1) + OFF_A); OTY = Math.tan(Math.atan(VW.tanY || 1) + OFF_A);
    var i, j, F, b;
    var nq = FLOCKS.length; for (i = 0; i < nq; i++) FQ[i] = FLOCKS[i];
    for (i = 0; i < nq; i++) {
      F = FQ[i]; if (!F.lead || F.out) continue;
      trailPush(F); if (F.lk) flockLocks(F);
      var L = F.lead, dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z, dd = dx * dx + dz * dz;
      F.far = !F.passage && (F.far ? dd > (0.92 * NEAR_R) * (0.92 * NEAR_R) : dd > NEAR_R * NEAR_R);
      var off = !F.far && !FORCED && offView(F, C);
      if (F.off && !off) { catchUp(F); for (j = 0; j < F.m.length; j++) if (F.m[j].wOff) wingOn(F.m[j]); }
      F.off = off;
      if (off || F.far) {
        F.acc = (F.acc || 0) + dt; if (F.acc < COARSE) continue;
        var cdt = F.acc; F.acc = 0; coarseFly(F, cdt, off);
        continue;
      }
      var spk = !FORCED && dd > OFF_D * OFF_D;
      for (j = 0; j < F.m.length && spk; j++) { b = F.m[j]; spk = b.st === 'fly' && !b.burst && !!b.s && b.s.seenF >= DF - 1 && b.s.spanPx > 0 && b.s.spanPx < (F.spk ? HOLD_W : SPECK_W); }
      if (F.spk && !spk) catchUp(F);
      F.spk = spk;
      if (spk) {
        F.acc += dt; if (F.acc < SPK_DT - 1e-9) continue;
        var sdt = F.acc; F.acc = 0; speckFly(F, sdt);
        continue;
      }
      var held = true;
      for (j = 0; j < F.m.length && held; j++) { b = F.m[j]; if (b.st === 'fly' && !(!b.burst && b.s && b.s.seenF >= DF - 1 && b.s.spanPx > 0 && b.s.spanPx < (b.wOff ? HOLD_W : SPECK_W))) held = false; }
      for (j = 0; j < F.m.length; j++) {
        b = F.m[j]; b.age += dt; wingTrim(b); b.stT = t; b.cs = false;
        if (b.st === 'perch' || b.st === 'land') BW.ensure(b.w.wing, b.age);
        else if (b.st === 'fly' && held) { wingOff(b); b.flap = 1; }
        else wingNow(b);
        if (b.st !== 'fly') { perchStep(b, dt, C); continue; }
        var wv = b === L ? goalVel(F, b, dt) : placeVel(F, b);
        clearOfEye(b, wv, true);
        if (b === L) glideWhen(F, b, wv, dt); else if (b.gAt && b.w && !b.wOff && t + toGlide(b) >= b.gAt - 0.5 / Math.max(b.w.wing.f, 0.5)) { b.gAt = 0; if (!b.burst) BW.glide(b.w.wing, b.age, F.gD); }
        flyTo(b, dt, wv[0], wv[1], wv[2]);
      }
    }
  }
  function birdsClear() { SEEDQ.length = 0; SEEDI = 0; SEEDMB.length = 0; SEEDMF.length = 0; while (FLOCKS.length) dropFlock(FLOCKS[0]); BIRDS.length = 0; SLEEP.length = 0; SWK = 0; POP.seeded = false; POP.k = 0; POP.crN = 0; POP.crossF = 0; POP.cr = null; RO.r = null; POP.passT = 60; SEAC.clear(); perchReset(); POP.r = vstream(8800); POP.cls = ''; }
  function lvG(r) { return (r() + r() + r() + r() - 2) * 1.7320508; }
  function lvGround(x, z) { var g = HOST.ground && !FORCED ? HOST.ground(x, z) : -1e4; return g === g ? g : 0; }
  var LVC = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0 }, LVP0 = [0, 0, 0], LVT0 = -1;
  function lvCam(C) {
    if (LVT0 >= 0 && t > LVT0) { var dtc = t - LVT0, k = Math.min(1, dtc / 0.3), h0 = Math.atan2(LVC.vx, LVC.vz), s0 = len2(LVC.vx, LVC.vz); LVC.vx += ((C.pos[0] - LVP0[0]) / dtc - LVC.vx) * k; LVC.vy += ((C.pos[1] - LVP0[1]) / dtc - LVC.vy) * k; LVC.vz += ((C.pos[2] - LVP0[2]) / dtc - LVC.vz) * k; LVC.w += ((s0 > 1 && len2(LVC.vx, LVC.vz) > 1 ? angDiff(Math.atan2(LVC.vx, LVC.vz), h0) / dtc : 0) - LVC.w) * k; }
    if (Math.abs(C.pos[0] - LVC.x) + Math.abs(C.pos[2] - LVC.z) > 200) { LVC.vx = LVC.vy = LVC.vz = LVC.w = 0; }
    LVP0[0] = C.pos[0]; LVP0[1] = C.pos[1]; LVP0[2] = C.pos[2]; LVT0 = t;
    LVC.x = C.pos[0]; LVC.y = C.pos[1]; LVC.z = C.pos[2];
    return LVC;
  }

