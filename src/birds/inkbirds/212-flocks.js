  /* ---------------- flocks ---------------- */
  /* the places in a pattern, in spans (back, aside, up) from the lead */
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
  /* what flies: a pattern, its kind, how many (the sky's tables) */
  function flockWhat(r, cls) {
    var L = LIFE[cls] || LIFE.glow, pat = weighted(r, L.pat);   // (no sky is 'day': its tables and its stork's soar gone, the hub's bird bytes)
    var kind = weighted(r, L.kinds[pat]);
    return [pat, kind, lvCount(r, pat)];
  }
  /* a flock of a kind that perches, where the sky has one (a few draws of its own mix) */
  function perchWhat(r, cls) { var w; for (var k = 0; k < 6; k++) { w = flockWhat(r, cls); if (KINDS[w[1]] && KINDS[w[1]].perch) return w; } return w; }
  function lvCount(r, pat) {
    if (pat === 'single') return 1; if (pat === 'pair') return 2;
    return weighted(r, LIFE_N[pat] || [[3, 1]]);
  }
  /* a flock made at (x, y, z) heading psi; the sky's own trimmed to the room left under BIRDS_MAX, none (null) with no
     room; a click's (free) never: "there shouldnt be any limit" (the owner, 2026-11-13) */
  var BIRDS_MAX = 256;   // (the birds in the world at most: the cost bound, true by construction (the hub, 2026-12-03): with nothing holding the total, a change that reshuffled a sky could take it over, first light's seed 2 at 258)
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
  /* (the owner, 2026-11-06: any bird joins a flock or forms one) a lone bird, or a flock's few, near another flock of
     its kind flying the same way joins it: a place at the end of its pattern, eased into by its own steering. (The
     flocks that may join, sorted by their leader's x: a flock looks only at those within 40 m of it in x and takes the
     first of them in FLOCKS' order, as a search of every flock would; the pairs no longer grow as the count squared) */
  /* the flocks a step sorts (joinStep's by their leader's x, disperse's by distance: never both at once): SI[k] a flock's
     index, SK[k] its key; sortPut adds one (the stores doubled when full), sortAll returns SO, the order of the first n */
  var SI = new Int32Array(64), SK = new Float64Array(64), SO = new Int32Array(64);
  function sortPut(n, i, key) {
    if (n === SI.length) { var I2 = new Int32Array(2 * n), K2 = new Float64Array(2 * n); I2.set(SI); K2.set(SK); SI = I2; SK = K2; SO = new Int32Array(2 * n); }
    SI[n] = i; SK[n] = key; return n + 1;
  }
  /* SO[0..n) sorted in place by SK[SO[i]], least first (a heapsort: no store made, as a typed array's sort with a rule makes) */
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
        A.off = false; A.acc = 0;   // (joined: judged again with its new birds)
        FLOCKS.splice(best, 1); B.out = true;
        return;
      }
    }
  }
  /* a flock off view or far (off: off view), a coarse step of cdt s: its leader flown, the rest held in their places */
  function coarseFly(F, cdt, off) {
    var L = F.lead, j, b, w;
    if (off) {
      for (j = 0; j < F.m.length; j++) { b = F.m[j]; b.age += cdt; wingOff(b); b.flap = 1; }
      w = goalVel(F, L, cdt); flyTo(L, cdt, w[0], w[1], w[2]);
      for (j = 0; j < F.m.length; j++) if (F.m[j] !== L) holdPlace(F, F.m[j]);
    } else {
      if (L.st === 'fly') { wingOff(L); L.flap = 1; w = goalVel(F, L, cdt); flyTo(L, cdt, w[0], w[1], w[2]); L.age += cdt; }
      for (j = 0; j < F.m.length; j++) { b = F.m[j]; if (b === L || b.st !== 'fly') continue; holdPlace(F, b); b.age += cdt; wingOff(b); }   // (a speck that far holds its glide: its wing paused, going on from there when it is near)
    }
    for (j = 0; j < F.m.length; j++) { F.m[j].stT = t; F.m[j].cs = true; }
  }
  /* a flock of specks, a step of sdt s */
  function speckFly(F, sdt) {
    var L = F.lead, j, b;
    for (j = 0; j < F.m.length; j++) {
      b = F.m[j]; b.age += sdt; wingOff(b); b.flap = 1;
      var sv = b === L ? goalVel(F, b, sdt) : placeVel(F, b);
      flyTo(b, sdt, sv[0], sv[1], sv[2]); b.stT = t; b.cs = true;
    }
  }
  /* (the audit's lost steps, the hub's live-sim run of 2026-12-03) a flock leaving a coarse step (off view, far, specks)
     carries its birds on along their way for the time it has not yet flown: a bird taking off to join one, or the flock coming
     into view, threw it away, and its birds stood still that step (perch, drop and click seeds 7-16: 11 lost steps) */
  function catchUp(F) {
    var a = F.acc; if (!(a > 0) || !F.lead) return; F.acc = 0;
    for (var j = 0; j < F.m.length; j++) { var b = F.m[j]; if (b.st !== 'fly') continue; coast(b, a); b.age += a; b.stT = t; }   // (carried on along its way: no turn made in a step, which a coarse step's held places would be)
  }
  /* a bird leaves its flock (to land, or a straggler on its own way): a flock of its own, on its own goal */
  function splitOff(b) {
    var F0 = b.F; if (!F0 || F0.m.length < 2) return F0;
    if ((F0.off || F0.far || F0.spk) && F0.acc > 0) { coast(b, F0.acc); b.age += F0.acc; b.stT = t; }   // (a bird off a flock in a coarse step: the time it has not flown flown on its way, as it leaves)
    leaveFlock(b); b.slot = [0, 0, 0];
    return soloFlock(b);
  }

  /* ---------------- the population ---------------- */
  function liveCount(R) {
    var n = 0, r2 = (R || LIVE_R) * (R || LIVE_R);
    for (var i = 0; i < FLOCKS.length; i++) { var F = FLOCKS[i], L = F.lead; if (!L || F.crossA) continue; var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z; if (!R && behind(dx, dz)) continue; if (dx * dx + dz * dz < r2 || (!R && F.goal && F.goal.home)) n++; }   // (a flock left behind a moving eye is not its sky's: it will not be seen again)   // (the whole sky's count takes in the flocks coming in)
    return n;
  }
  /* the sky's own flocks, the crossings (on their way or done) apart */
  function skyFlocks() { for (var i = 0, n = 0; i < FLOCKS.length; i++) if (!FLOCKS[i].crossA) n++; return n; }
  /* well behind a moving eye (600 m back of it, the eye at 3 m/s or more) */
  function behind(dx, dz) { var v = len2(LVC.vx, LVC.vz); return v > 3 && (dx * LVC.vx + dz * LVC.vz) / v < -600; }
  /* the visit's first sky (before its first frame: nothing is seen yet): the visitor's sky filled, a flock or two near */
  var SEED_OFF = 50 * DEG, SEED_D = [120, 600];   // (the by-eye review (1)) the first sky's far flocks spread over the area out to LIVE_R as before, but, the eye flying, those within SEED_OFF of its look (in a window) at SEED_D m, drawn at a size that reads (a gull 4-20 px across on a laptop): out to 2.6 km ahead, nearly all were specks, rows of them on the horizon
  function seed(C) {
    var cls = skyCls(), r = POP.r, pass = cls === 'moon' && !FORCED && passR() < PASS_P, want = LIVE_N[cls] || 6, i, k, fl = HOST.flight(PASSF), mv = fl.ok && fl.speed > 3, lag = !FORCED && !HOST.reduced();   // (mv: an eye that flies; one held still keeps the old spread, its flocks as they were)
    var nb0 = BIRDS.length, nf0 = FLOCKS.length;
    SEEDQ.length = 0; SEEDI = 0; SEEDMB.length = 0; SEEDMF.length = 0; if (lag) seedSnap(C, fl, cls);
    for (i = 0; i < want; i++) {
      for (k = 0; k < 12; k++) {
        var near = i < 2, lk = Math.atan2(C.f[0], C.f[2]), a, d;
        if (mv) { a = near ? lk + (r() - 0.5) * 1.2 : TAU * r(); d = near ? mix(r(), 140, 600) : Math.abs(angDiff(a, lk)) < SEED_OFF ? mix(r(), SEED_D[0], SEED_D[1]) : LIVE_R * Math.sqrt(mix(r(), 0.03, 1)); }
        else { d = near ? mix(r(), 140, 600) : LIVE_R * Math.sqrt(mix(r(), 0.03, 1)); a = near ? lk + (r() - 0.5) * 1.2 : TAU * r(); }   // (held still: as before, draw for draw)
        var x = LVC.x + d * Math.sin(a), z = LVC.z + d * Math.cos(a), y = Math.max(hideTop(x, z) + 30, LVC.y + mix(r(), -30, 80));
        if (y < lvGround(x, z) + 15) continue;
        var ps = TAU * r(); if (pass && i === want - 1) POP.k++; else if (near || !lag) newFlock(x, y, z, ps, cls, near ? perchWhat(r, cls) : null); else SEEDQ.push(['f', ++POP.k, x, y, z, ps]);   // (the near ones of kinds that perch: a visit sees one come down soon; a passage takes the last place, the draws kept)
        break;
      }
    }
    if (lag) { if (pass) SEEDQ.push(['p']); SEEDQ.push(['c']); }
    else if (pass) passage(C, cls, passR, true);   // (a night opening's passage, on its way at the cut)
    POP.crossT = t - 20; if (!lag) crossStep(C, cls, true);   // (the crossings of the visit's first minutes, placed before anything is seen: the first within half a minute)
    if (lag) { SEEDCR = POP.cr; SEEDPR = PASSR; SEEDRO = RO.r; }
    POP.nightT = Infinity;   // (the opening's sky drawn here)
    seededAt(0);   // (seeded where they are: no step behind them to draw between)
    POP.seeded = true; POP.nextT = t + 2; POP.seenT = t;
    var nb = BIRDS.length, nf = FLOCKS.length;
    firstArrival(C);   // (the visit's first arrival on the name: 264)
    if (lag) { for (i = nb0; i < nb; i++) SEEDMB.push(BIRDS[i]); for (i = nf0; i < nf; i++) SEEDMF.push(FLOCKS[i]); }
  }
  function seedPut(L, M, i0) {
    var n = L.length - i0, j = 0, i, k; if (n <= 0) return;
    for (i = 0; i < M.length; i++) { k = L.indexOf(M[i]); if (k >= j) j = k + 1; }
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
  var SEED_W = 4, SEED_WU = { f: 0.4, p: 4, c: 0.6 }, SEED_WB = 0.2;
  function seedMore() {
    var w = 0;
    do {
      var u = SEEDQ[SEEDI], b0 = BIRDS.length, f0 = FLOCKS.length;
      seedIn();
      if (u[0] === 'f') { var k0 = POP.k; POP.k = u[1] - 1; newFlock(u[2], u[3], u[4], u[5], SEEDS.cls, null); POP.k = k0; SEEDI++; w += SEED_WU.f + SEED_WB * (BIRDS.length - b0); }
      else if (u[0] === 'p') { passage(SEEDC, SEEDS.cls, passR, true); SEEDI++; w += SEED_WU.p; }
      else { SEEDX.left = SEED_W - w; if (crossStep(SEEDC, SEEDS.cls, true) !== 1) SEEDI++; w = SEED_W - SEEDX.left; }
      seedOut();
      seededAt(b0); seedPut(BIRDS, SEEDMB, b0); seedPut(FLOCKS, SEEDMF, f0);
    } while (SEEDI < SEEDQ.length && (w < SEED_W || HOST.reduced()));
    if (SEEDI >= SEEDQ.length) { SEEDMB.length = 0; SEEDMF.length = 0; }
  }
  /* a new flock (the owner, 2026-11-06: never born near the viewer, not under the land nor in the sea of cloud): only
     beyond sight (under half a pixel on the largest window, through the air between), on its way into the visitor's
     sky, aimed where the eye will be by the time it comes; it counts as the sky's while it comes in (g.home) */
  function sightD(kind, y) {
    var lo = 300, hi = 60000, m = B_SPAN * (SORTS[kind] || SORTS.gull).size * FDEV_MAX * 1.4, dy = y - LVC.y;   // (the widest a bird of the kind is, with a margin)
    for (var k = 0; k < 24; k++) { var d = 0.5 * (lo + hi); if (m / d * airT(d, dy, 0) < 0.5) hi = d; else lo = d; }
    return hi;
  }
  var FAR_A = [55 * DEG, 85 * DEG], FAR_AHEAD = [150, 450];
  function addFar(C, cls, r) {
    if (FORCED) return addOutOfView(C, cls, r);
    for (var k = 0; k < 8; k++) {
      var what = r() < 0.5 ? perchWhat(r, cls) : flockWhat(r, cls), y = LVC.y + mix(r(), -30, 90), d = sightD(what[1], y) * 1.05, a = TAU * r(), ev = len2(LVC.vx, LVC.vz);
      if (ev > 3) a = Math.atan2(LVC.vx, LVC.vz) + (a < Math.PI ? 1 : -1) * (FAR_A[0] + (FAR_A[1] - FAR_A[0]) * ((a % Math.PI) / Math.PI));   // (a moving eye: out to one side of its way, 55-85 deg off it, out of the window all its way in: from ahead (within 60 deg) it was a speck on the horizon for minutes (the by-eye review (1)))
      var x = LVC.x + d * Math.sin(a), z = LVC.z + d * Math.cos(a);
      if (y < lvGround(x, z) + 30) continue;
      var F = newFlock(x, y, z, 0, cls, what); if (!F) return null;
      var T = d / F.lead.K.v;
      var fw = ev > 3 ? mix(r(), FAR_AHEAD[0], FAR_AHEAD[1]) / ev : 0, ax = LVC.x + LVC.vx * (T + fw) + (r() - 0.5) * (ev > 3 ? 200 : LIVE_R) - x, az = LVC.z + LVC.vz * (T + fw) + (r() - 0.5) * (ev > 3 ? 200 : LIVE_R) - z;   // (a moving eye: to a place 150-450 m ahead of where it will be, so it comes into the window near, at the size it is drawn (a gull 4-12 px on a laptop))
      var g = sendOn(F, cls, Math.atan2(ax, az), T * 1.2);
      for (var m = 0; m < F.m.length; m++) F.m[m].psi = g.psi;
      return F;
    }
    return null;
  }
  /* a commute on a way given (psi, for T s, at a height y if given), counted as the sky's while it comes in (home) */
  function sendOn(F, cls, psi, T, y) { var g = newGoal(F, 'commute', F.r, cls); g.psi = psi; g.T = T; if (y !== undefined) g.y = y; g.home = true; return g; }
  function len2(x, z) { return Math.sqrt(x * x + z * z); }   // (Math.hypot builds its arguments: a step makes no objects)
  /* THE CROSSINGS (PR C: the population about a moving eye). A flying eye passes the sky's flocks once: those behind it
     it never sees again, and one coming the other way is in view a few seconds. So while the eye flies (3 m/s or more)
     the sky sends flocks across its way: each a straight crossing coming at it aslant (135 deg off its way, give or take 20: it closes on the eye, so it starts beyond sight only five minutes before it crosses, and few are on their way at once), timed to pass ahead of where the eye will be at a distance its kind reads at on this window (crossAt), CROSS_GAP s after the last; it starts beyond sight
     (or, before the visit's first frame, anywhere) and keeps its way through sleep. A turn of the eye's way (over 25
     deg) lets them go and the schedule starts again from where the eye heads now */
  var CROSS_GAP = [30, 45], CROSS_GAP_FIRST = [27, 40], CROSS_A = [70, 320], CROSS_H = 720, CROSS_PX = 8;
  /* where a crossing passes ahead of the eye: near enough that its kind is drawn CROSS_PX px across or a little larger
     (1-1.8 times) on this window, within CROSS_A (a goose 4 px across 200 m off on a phone, 264 m on a laptop: passing
     180-320 m off, the phone's crossings were specks, and the sky with nothing in view at 4 px for 54-78 s; B2 (b)) */
  function crossAt(kind, r) { var f = (W / 2) / Math.max(VW.tanX, 0.05), d = B_SPAN * (SORTS[kind] || SORTS.gull).size * f / CROSS_PX; return clamp(d / mix(r(), 1, 1.8), CROSS_A[0], CROSS_A[1]); }
  /* a crossing done (crossed, or out of its reach): on along its own way and out, never turned back (as the sky thins) */
  /* a crossing's speed over the ground at an air speed V heading for (ux, uz) in its own wind (smoothed), as goalVel flies it (a
     little more into a headwind, crabbed against the side wind), and the air speed it needs for a ground speed G */
  var CPQ = [0, 0];
  function crossReach(F, L, T, V, evx, evz, ps) {   // (its place at T from now, from it, in CPQ; and whether its best pace V reaches it by then)
    var px = LVC.x + evx * T + Math.sin(ps) * F.crossA - L.p[0], pz = LVC.z + evz * T + Math.cos(ps) * F.crossA - L.p[2], pl = len2(px, pz) || 1; CPQ[0] = px; CPQ[1] = pz;
    return pl <= gsOf(V, F.cwx || 0, F.cwz || 0, px / pl, pz / pl) * T;
  }
  function gsOf(V, wx, wz, ux, uz) { var wa = wx * ux + wz * uz, wp = wx * uz - wz * ux, va = V * clamp(1 - 0.2 * wa / V, 0.85, 1.35); return wa + Math.sqrt(Math.max(0, va * va - wp * wp)); }   // (the wind (wx, wz); as passWay and crossStep fly it too)
  function crossAir(F, G, ux, uz) { var wx = F.cwx || 0, wz = F.cwz || 0, wa = wx * ux + wz * uz, wp = wx * uz - wz * ux, va = Math.sqrt((G - wa) * (G - wa) + wp * wp); return va / clamp(1 - 0.2 * wa / Math.max(1, va), 0.85, 1.35); }
  /* how far p lies to the side of the eye's way ps */
  function latOf(p, ps) { return (p[0] - LVC.x) * Math.cos(ps) - (p[2] - LVC.z) * Math.sin(ps); }
  /* a way out across the eye's way (90-120 deg off it), on the side p is on */
  function outWay(p, r) { var ps = Math.atan2(LVC.vx, LVC.vz); return ps + (latOf(p, ps) >= 0 ? 1 : -1) * (Math.PI / 2 + r() * (Math.PI / 6)); }
  function crossDone(F) {
    F.cross = 0; F.paceK = 0;   // (its own pace again, the crossing done)
    var L = F.lead, g = newGoal(F, 'out', F.r, POP.cls);
    g.psi = outWay(L.p, F.r); g.y = L.p[1]; g.leave = true;   // (out across the eye's way (90-120 deg off it, never forward of square: 60 deg off it, a bird out to the side flew off down the line from the eye, a scratch: the by-eye review, 2), on the side it is on: the eye goes on and it falls behind within a minute or so; away from the eye, ahead of it, was the eye's own way, and a done crossing flew beside it for 12 minutes, B2; at its own height, not climbing into the clearer air aloft)
  }
  /* a done crossing gone: every bird of it behind the view by more than the widest window's half-diagonal (CROSS_VIEW,
     45 deg: 2560x1440's is 39.8, a tall phone's 42.7) and a drag's turn of a second (CROSS_DRAG, 70 deg: a drag turns the
     view about 69 deg/s, 356's note), and beyond its kind's sight: no window draws it, nor would after such a turn either
     way (the hub's ruling of 2026-12-02: a flock behind the eye is put to sleep there, never removed in view) */
  var CROSS_VIEW = 45 * DEG, CROSS_DRAG = 70 * DEG;
  /* (the hub's by-eye review, 2026-12-02 (1) and (2)) a crossing's way: square across the eye's (90 deg, give or take 10; a
     kind no faster than the eye, which could never catch a place ahead of it so, 110), drawn from the kinds faster than the
     eye where it can be. At 135 deg, closing from ahead, its minutes in were in view: 71-92% of the sky's specks, a row of
     dust along the horizon, and near the eye it was seen head on, a slash across the words. Square across, it comes into the
     window near its pass, at a readable size, its way well off the line from the eye */
  var CROSS_N = 7, CROSS_SP = 0.92, CROSS_PACE = [0.85, 1.2], CROSS_LATE = 120, CROSS_ANG = 75 * DEG;   // (s: the most a late crossing's time moves on)   // (CROSS_PACE: the pace a crossing straight across flies to be at its place on time, of its kind's own: a flock flies slower or faster as it needs)   // (CROSS_SP: a fast kind's crossing planned at its own pace: a goose skein flies 15-19 m/s, its kind 17; it cannot fly much slower than that, so it speeds up when late and is never planned to wait)
  var CROSS_HD = 90 * DEG, CROSS_HDS = 110 * DEG, CROSS_HDW = 20 * DEG;   // (CROSS_HDS: a kind no faster than the eye can never catch a place ahead of it flying partly its way (a heron at 8 m/s let go at once: no intercept); it comes a little toward the eye, 100-120 deg off its way, still 60-80 deg off the line of sight where it passes)
  function crossGone(F, C) {
    var lim = Math.cos(CROSS_VIEW + CROSS_DRAG), j;   // (its direction at least VIEW + DRAG off the view's forward)
    for (j = 0; j < F.m.length; j++) {
      var b = F.m[j]; if (b.st !== 'fly') return false;
      var dx = b.p[0] - C.pos[0], dy = b.p[1] - C.pos[1], dz = b.p[2] - C.pos[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if ((dx * C.f[0] + dy * C.f[1] + dz * C.f[2]) / d > lim || d < 1.25 * sightD(b.kind, b.p[1])) return false;   // (clear of wakeStep's 1.05: never put to sleep only to be woken)
    }
    return true;
  }   // (on along its own way: away from the eye where it crossed ahead of it was the eye's own way, and a done crossing flew beside it for 12 minutes, 25 of them in the world at once; at its own height, not climbing into the clearer air aloft, where a bird is seen farther and was the longer in the world, B2)
  /* a crossing done and CROSS_SINK m off: down into the sea of cloud where one lies under it (nearer, the sea's domes passing
     under a bird going down let it out over them again in sight) */
  var CROSS_SINK = 3000;
  function crossSink(F) { var L = F.lead; if (!L || L.st !== 'fly' || F.cross || !F.goal || F.goal.k !== 'out' || F.crossS) return; var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z; if (dx * dx + dz * dz < CROSS_SINK * CROSS_SINK) return; F.crossS = true; var g0 = F.goal, g = newGoal(F, 'sink', F.r, POP.cls); if (g.k !== 'sink') F.goal = g0; }
  /* the crossings still on their way in a list; one a minute past its time is let go wherever it is (a flock of the sky's) */
  function crossLive(L) { for (var k = 0, m = 0, F; k < L.length; k++) if ((F = L[k]).cross) { if (F.crossDue < t - 60) { F.cross = 0; if (F.lead && F.goal && F.goal.k !== 'sink') crossDone(F); } else m++; } return m; }
  function crossStep(C, cls, first) {
    var X = SEEDX, lag = first && SEEDS.on;
    if (lag && X.r) return crossAdd(C, cls, first, X);
    var evx = LVC.vx, evz = LVC.vz, v = len2(evx, evz), r = POP.cr || (POP.cr = vstream(8802)), k;   // (their own stream: the sky's other draws as they were)
    if (FORCED) return;
    if (first) { var fl = flightNow(); if (fl.ok && fl.speed > 3) { evx = fl.speed * Math.sin(fl.psi); evz = fl.speed * Math.cos(fl.psi); v = fl.speed; } }   // (at the cut the eye's way is the flight's own: its measured one is still none)
    if (v < 3) return;
    var ps = Math.atan2(evx, evz);
    /* each awake crossing aimed afresh at the place crossA ahead of where the eye will be when it gets there (a flock
       flies slower than its kind on its own, and the wind and its meander take it off its line), till it has crossed
       the eye's way or is near that place: then on, straight across */
    for (k = 0; k < FLOCKS.length; k++) {
      var Fc = FLOCKS[k], Lc = Fc.lead; if (Fc.crossA && !Fc.cross) crossSink(Fc);
      if (!Fc.cross || !Lc || Lc.st !== 'fly' || !Fc.goal || (Fc.goal.k !== 'commute' && Fc.goal.k !== 'loiter')) continue;
      if (cls === 'moon' && !NIGHT_K[Fc.kind]) { crossDone(Fc); continue; }   // (night: a crow, swallow or finch sent across at dusk goes on out, and down)
      if (Fc.crossW) {   // (straight across the eye's way: to its place as it will be at its time, at the pace that takes it there then (CROSS_PACE): no wheel to wait, no race to the earliest meeting; its way then, and the size it passes at, as planned)
        var T0 = Math.max(2, Fc.crossDue - t), Tw = T0, Vm = CROSS_PACE[1] * Math.max(1, Lc.K.v * paceOf(Lc));
        if (Fc.cwx === undefined) { Fc.cwx = Lc.wx || 0; Fc.cwz = Lc.wz || 0; } else { Fc.cwx += ((Lc.wx || 0) - Fc.cwx) * 0.05; Fc.cwz += ((Lc.wz || 0) - Fc.cwz) * 0.05; }   // (its own wind, smoothed: a gust's step is not its way's wind)
        if (!crossReach(Fc, Lc, T0, Vm, evx, evz, ps)) { if (!(Fc.slowAt >= 0)) Fc.slowAt = t; } else Fc.slowAt = -1;
        if (Fc.slowAt >= 0 && t - Fc.slowAt > 3) {   // (late for 3 s running: its time moved on, to the first its best pace still meets its place; let go at its time, a late one passed beside the window and the sky stood empty 79 s, the by-eye review's long stays)
          for (Tw = T0 + 1; Tw <= T0 + CROSS_LATE && !crossReach(Fc, Lc, Tw, Vm, evx, evz, ps); Tw += 1);
          if (Tw > T0 + CROSS_LATE) { if (!(Fc.lateAt >= 0)) Fc.lateAt = t; if (t - Fc.lateAt > 10) { crossDone(Fc); continue; } Tw = T0 + CROSS_LATE; } else Fc.lateAt = -1;   // (no place it can reach within CROSS_LATE s of its time for 10 s more: let go)
          Fc.crossDue = t + Tw; Fc.slowAt = -1;
        }
        crossReach(Fc, Lc, Tw, Vm, evx, evz, ps); var px = CPQ[0], pz = CPQ[1];
        var latw = latOf(Lc.p, ps); if (Fc.crossL === undefined) Fc.crossL = latw;
        if (latw * Fc.crossL < 0) { crossDone(Fc); continue; }   // (across the eye's way, wherever: done, on and out; never back to its place (early, it turned back in view and passed 7 m off the eye))
        if (Fc.goal.k === 'loiter') Fc.goal.k = 'commute';
        var Vk = Math.max(1, Lc.K.v * paceOf(Lc)), pq = len2(px, pz) || 1, need = crossAir(Fc, pq / Tw, px / pq, pz / pq), hq = Math.atan2(px, pz);   // (need: its pace through the air for the ground speed it needs, in its own wind)
        if (need < CROSS_PACE[0] * Vk) {   // (early, past what its slowest pace takes up: angled off its line to its place (never wheeling: a wheel swung it wide, and late), on the side away from the eye's way, closing as fast as it needs; early and straight, it reached the eye's line far ahead and was done there, 500-700 m off, under 4 px)
          var th = Math.acos(Math.max(Math.cos(CROSS_ANG), need / (CROSS_PACE[0] * Vk))), sl = latw >= 0 ? 1 : -1;
          hq = Math.sin(hq + th - ps) * sl > Math.sin(hq - th - ps) * sl ? hq + th : hq - th;
        }
        Fc.paceK = clamp(need / Vk, CROSS_PACE[0], CROSS_PACE[1]); Fc.goal.psi = hq; Fc.goal.T = Math.max(Fc.goal.T, t - Fc.goal.t0 + Tw + 30); Fc.cross = Fc.crossDue;
        continue;
      }
      Fc.crossV = Fc.crossV ? Fc.crossV + (len2(Lc.v[0], Lc.v[2]) - Fc.crossV) * 0.15 : Lc.K.v * 0.8; var gs = Math.max(4, Fc.crossV), Tq = 0, qx = 0, qz = 0;   // (its ground speed, smoothed: a turn's loss and a gust do not swing its aim)
      var dx0 = LVC.x + Math.sin(ps) * Fc.crossA - Lc.p[0], dz0 = LVC.z + Math.cos(ps) * Fc.crossA - Lc.p[2], qa = evx * evx + evz * evz - gs * gs, qb = 2 * (dx0 * evx + dz0 * evz), qc = dx0 * dx0 + dz0 * dz0, qd = qb * qb - 4 * qa * qc;   // (where it meets that place: |D + V T| = gs T, the least T > 0)
      if (Math.abs(qa) < 1e-6) Tq = qb < 0 ? -qc / qb : 0; else if (qd >= 0) { var r1 = (-qb - Math.sqrt(qd)) / (2 * qa), r2 = (-qb + Math.sqrt(qd)) / (2 * qa); Tq = r1 > 0 && (r1 < r2 || r2 <= 0) ? r1 : r2 > 0 ? r2 : 0; }
      qx = dx0 + evx * Tq; qz = dz0 + evz * Tq;   // (none: at it as it is now)
      var lat = latOf(Lc.p, ps);
      if (Fc.crossL === undefined) Fc.crossL = lat;
      if (lat * Fc.crossL < 0) { if ((Lc.p[0] - LVC.x) * Math.sin(ps) + (Lc.p[2] - LVC.z) * Math.cos(ps) < 2.5 * Fc.crossA) { crossDone(Fc); continue; } Fc.crossL = lat; }   // (it has crossed the eye's way near its place: on and out; one coming nearly head-on that wavers across the eye's line far out has not: a crow let go so 1.7 km off left the sky empty 123 s)
      if (Tq <= 0 && lat * Fc.crossL > 0) { crossDone(Fc); continue; }   // (out of its reach: let go)
      var early = Fc.crossDue - t - Tq, gq = Fc.goal;
      if (early > 6 && Tq > 45 && lat * Fc.crossL > 0 && Lc.K.v > 1.6 * len2(WINDV[0], WINDV[2])) { if (gq.k !== 'loiter') { gq.k = 'loiter'; gq.cx = Lc.p[0]; gq.cz = Lc.p[2]; gq.R = 80; gq.psi = Lc.psi; } continue; }   // (early: it waits where it is, wheeling (never in its last 45 s: a wheel there swung it wide, and late), never faster than its kind: a crossing can be held back, not hurried)
      if (gq.k === 'loiter') { if (early > 2 && Tq > 45) continue; gq.k = 'commute'; }
      if (lat * Fc.crossL > 0 && len2(qx, qz) > 150) { Fc.goal.psi = Math.atan2(qx, qz); Fc.goal.T = Math.max(Fc.goal.T, t - Fc.goal.t0 + Tq + 30); Fc.cross = t + Tq; }
    }
    if (POP.psiT >= 0 && t > POP.psiT) POP.turn += (angDiff(ps, POP.psiP) / (t - POP.psiT) - POP.turn) * 0.5; POP.psiP = ps; POP.psiT = t;   // (the eye's rate of turn, smoothed)
    if (Math.abs(angDiff(ps, POP.crossPsi)) > 25 * DEG) { POP.crossPsi = ps; POP.crossT = Math.max(t, Math.min(POP.crossT, t + 30)); }   // (its way turned: the schedule from where it heads now; the crossings on their way kept, aimed afresh or let go below)
    if (!lag) X = CROSSX;
    X.m = crossLive(FLOCKS) + crossLive(SLEEP); X.n = 0; X.evx = evx; X.evz = evz; X.v = v; X.ps = ps; X.r = r;
    X.HZ = clamp(sightD('goose', LVC.y) / (v + 6) + 90, 300, CROSS_H);   // (the schedule's horizon: as long as a crossing beyond sight takes to come in, on this sky's air: a clear night's sight asks 10 minutes, the old 420 s planned too late and the next came 172 s after its time)
    return crossAdd(C, cls, first, X);
  }
  var CROSSX = { n: 0, m: 0, HZ: 0, evx: 0, evz: 0, v: 0, ps: 0, r: null, left: Infinity };
  function crossAdd(C, cls, first, X) {
    var evx = X.evx, evz = X.evz, v = X.v, ps = X.ps, r = X.r, k;
    while (POP.crossT < t + X.HZ && X.n++ < (first ? 30 : 1) && X.m++ < 24 && Math.abs(POP.turn) < 0.6 * DEG) {   // (one a step, 24 on their way at most; none sent while the eye turns: a turning eye's way is not foreseen)
      var what = flockWhat(r, cls); for (var kq = 0; kq < 8 && KINDS[what[1]].v < 1.1 * v; kq++) what = flockWhat(r, cls);   // (a kind faster than the eye: only it can cross out of the window all the way in and still meet its place (the by-eye review (1)); slower kinds fill the sky by its own flocks, the perch and the passes)
      if (what[2] > CROSS_N) what = [what[0], what[1], CROSS_N];   // (at most CROSS_N birds a crossing: drawn now from the fast kinds, the skeins of 9-11, two dozen of them on their way held 270 birds, over the cost bound's 256)
      var V = KINDS[what[1]].v, A = crossAt(what[1], r), sd = r() < 0.5 ? 1 : -1, hd = ps + sd * ((V < 1.1 * v ? CROSS_HDS : CROSS_HD) + (r() - 0.5) * CROSS_HDW), ux = Math.sin(hd), uz = Math.cos(hd);
      var cl = LVC.y - lvGround(LVC.x, LVC.z), dyc = A * VW.tanY * mix(r(), 0.08, 0.5), y = LVC.y + dyc;
      HOST.wind(PASSA, cl + dyc); var sp = (V < v ? 0.75 : V < 1.1 * v ? 0.85 : CROSS_SP) * gsOf(V, PASSA[0], PASSA[2], ux, uz);   // (its ground speed on its way in the wind, as goalVel flies it, and a quarter less: a flock flies slower than its kind alone; a kind slower than the eye a third less, as a heron came 30 s late: early it is held back, late it cannot be hurried)
      if (POP.crossF <= 30 && (sp < 7 || sp < 0.75 * V || V < 1.6 * len2(PASSA[0], PASSA[2]))) { POP.crossF++; if (first) { X.n--; X.m--; continue; } return; }   // (after 30 draws of none, any: in a gale every kind fails, and the sky had none for 6 minutes; a draw refused at the cut is not one of its places, or a gale's opening placed none and the first came at 641 s)   // (one the wind would hold under 7 m/s over the ground, or a quarter under its pace, or too slow against it to wheel and wait (held back, a heron arrived 50 s early): another drawn next step; a heron into the wind fell to 3 m/s, never reached its place and was let go 8 km off, its slot left empty)
      var Tc = Math.max(POP.crossT + pick(r, cls === 'first' ? CROSS_GAP_FIRST : CROSS_GAP), t + (first ? 6 : 20)), x0, z0;
      var KT = first || POP.crossF > 60 ? 60 : 3;   // (a few looks just after its time, else another crossing drawn next step: the first time that worked for a slow kind, 190 s on, left the sky empty 102 s; after 60 steps of none, any time: the wind's own refusals give way at 30)
      for (k = 0; k < KT; k++, Tc += 8) {
        var T = Tc - t, ex = LVC.x + evx * T + Math.sin(ps) * A, ez = LVC.z + evz * T + Math.cos(ps) * A;
        x0 = ex - ux * sp * T; z0 = ez - uz * sp * T; y = Math.max(lvGround(ex, ez) + cl, lvGround(ex, ez) + CLEAR + 15) + dyc;   // (over the ground where it crosses as the eye will be: the eye keeps its clearance)
        if (first || len2(x0 - LVC.x, z0 - LVC.z) > sightD(what[1], y) * 1.05) break;
      }
      if (k === KT) { if (KT === 60) { POP.crossF = 0; POP.crossT = t + X.HZ; } else POP.crossF++; return; }
      POP.crossF = 0;
      HOST.wind(PASSA, y - lvGround(x0, z0)); var wu = PASSA[0] * ux + PASSA[2] * uz, ww = PASSA[0] * PASSA[0] + PASSA[2] * PASSA[2], sq = wu * wu - ww + V * V, sa = wu + Math.sqrt(Math.max(0, sq)), ah = sq > 0 ? Math.atan2(sa * ux - PASSA[0], sa * uz - PASSA[2]) : hd;   // (its heading through the air that, with the wind at its start, keeps it on its way: a + w along u, |a| = V)
      var k0 = POP.k; POP.k = 70000 + POP.crN++; var F = newFlock(x0, Math.max(y, lvGround(x0, z0) + 40), z0, ah, cls, what); POP.k = k0; if (!F) return;   // (its own flock keys, as a passage's: the sky's other flocks keep their draws; over the land where it starts, coming down to its height on its way: a start required to be at that height turned away every draw toward high ground, the schedule 172 s late)
      sendOn(F, cls, hd, Tc - t + 60, y); F.cross = F.crossDue = Tc; F.crossA = A; F.crossW = V >= 1.1 * v ? 1 : 0;
      for (k = 1; k < F.m.length; k++) { holdPlace(F, F.m[k]); seatPlace(F, F.m[k]); }   // (its birds in their places as they will be flown, drift and all)
      POP.crossT = Tc;
      if ((X.left -= SEED_WU.c + SEED_WB * F.m.length) <= 0) return 1;
    }
  }
  /* (PR C: the population about a moving eye) any bird in the air in the window, 4 px across at least (a readable size, B2 (b): at 2 px a speck kept the empty sky's recruit from coming) */
  var IVO = {}, GAP_GO = 20;
  function anyInView(C) {
    for (var i = 0; i < FLOCKS.length; i++) for (var j = 0, F = FLOCKS[i]; j < F.m.length; j++) {
      var b = F.m[j]; if (b.st !== 'fly') continue; projReal(b.p[0], b.p[1], b.p[2], C, IVO);
      if (IVO.x > 0 && IVO.x < W && IVO.y > 0 && IVO.y < H && b.sz / MODEL_K * (W / 2) / VW.tanX / IVO.z >= 4) return true;
    }
    return false;
  }
  /* a flock sent across the eye's way, aimed into its view (COME_AH ahead: a dusk recruit aimed 4 s ahead passes beside the eye, out of view), that will be in view within 30 s */
  function comeSoon() {
    for (var i = 0; i < FLOCKS.length; i++) { var F = FLOCKS[i], L = F.lead; if (!L || !F.goal || !(F.goal.come >= COME_AH) || L.st !== 'fly' || (L.p[0] - LVC.x) * LVC.vx + (L.p[2] - LVC.z) * LVC.vz < 0) continue; if (len2(L.p[0] - LVC.x, L.p[2] - LVC.z) < 30 * (L.K.v + len2(LVC.vx, LVC.vz))) return true; }
    return false;
  }
  /* now and then (COME_GAP) one of the sky's flocks, of a kind that perches if it has one, turns to cross the camera's
     way ahead of it: the flocks that fly by, from which the words' birds come down (none is made for it) */
  function recruit(po, u) {
    var best = null, bd = 1e18, i, dk = !u && (POP.cls === 'glow' || POP.cls === 'blue' || POP.cls === 'moon');   // (dusk and night: the roost's own, as it was)
    for (i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i], L = F.lead; if (!L || L.st !== 'fly' || F.passage || F.crossA || (F.goal && (F.goal.k === 'sink' || F.goal.come)) || (POP.cls === 'moon' && !NIGHT_K[F.kind])) continue;   // (never the night's passage: it flies on)   // (at night never a day kind: it is going to roost)
      var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z, dd = dx * dx + dz * dz;
      if (dd < 150 * 150 || dd > (dk ? 1 : u ? 9 : 4) * LIVE_R * LIVE_R) continue;
      if (!KINDS[F.kind].perch && !u) { if (po) continue; dd *= 16; }   // (one that perches first: it may come down on the words)
      if (!dk && dx * LVC.vx + dz * LVC.vz < 0) continue;   // (one behind a moving eye never catches it up)
      if (KINDS[F.kind].perch) { var nr = Math.min(F.m.length, 8); dd /= nr * nr; }   // (the hub's review of #736, 2026-12-27 05:19Z: a bigger flock sent first, so more of one comes down on the words; up to 8 of it, as a group lands)
      if (dd < bd) { bd = dd; best = F; }
    }
    if (!best) return;
    /* by the eye's way, wide of it (the pass goal: aimed afresh each step beside where the eye will be) */
    var L2 = best.lead, g = newGoal(best, 'pass', best.r, POP.cls);
    g.d = pick(best.r, COME_D) * (best.r() < 0.5 ? 1 : -1); g.T = dist3(L2.p, [LVC.x, LVC.y, LVC.z]) / L2.K.v + 30; g.y = LVC.y + mix(best.r(), 5, 40); g.come = dk ? 4 : COME_AH;
  }
  /* (forced colours: the world not drawn, the camera held still, so the view can never turn to them) a flock added
     beyond the view's side, already flying across it */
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
  /* THE NIGHT PASSAGE (delight-life 2; geese migrate at night, calling, mostly 300-400 m up on marine radar). Once a
     night sky, by the visit's stream (PASS_P), a goose skein of 9-12 birds (25 at most once: so high and far, a row of
     specks across the sky, over the by-eye review's 12 in a band) flies a straight way 300-600 m over the land
     across the eye's sky; it takes a flock's place in the count. On a night opening it is seeded at the visit's cut
     (nothing seen yet), on its way, over a place in the upper sky ahead 30-90 s off (as seen from where the eye will be,
     by the flight's own heading and speed); a sky that turns to night bears it beyond sight (at that height a goose
     shows to about 9 km: a long way in). A drag makes it pass elsewhere: nothing follows the view. If it crosses the
     moon it is by chance (the hub, 2026-11-25). passWay fills PASSW (x, y, z, heading) or returns false */
  var PASS_P = 0.6, PASS_H = [300, 600], PASS_N = [9, 12], PASS_TC = [30, 90], PASSA = [0, 0, 0], PASSW = new Float64Array(4), PASSF = {};
  var PASSR = null;
  function passR() { if (!PASSR) PASSR = vstream(8801); return PASSR(); }   // (the passage's own stream: the sky's other flocks draw as they did)
  function passWay(C, h, Tc, side, near, u, v) {   // (u, v: the place ahead it crosses, as fractions of the window's half widths)
    var V = KINDS.goose.v, fl = flightNow(), vx = LVC.vx, vz = LVC.vz, k;
    if (fl.ok) { vx = fl.speed * Math.sin(fl.psi); vz = fl.speed * Math.cos(fl.psi); }   // (the eye's way: the flight's own heading and speed; the eye's measured velocity is still none at a visit's cut)
    u *= VW.tanX; v *= VW.tanY;
    var dx0 = C.f[0] + u * C.r[0] + v * C.u[0], dy0 = C.f[1] + u * C.r[1] + v * C.u[1], dz0 = C.f[2] + u * C.r[2] + v * C.u[2];   // (the line of sight to it: its length matters to nothing but its slope's least)
    if (dy0 < 0.03 * Math.hypot(dx0, dy0, dz0)) return false;
    for (k = 0; k < 24; k++, Tc += 30) {   // (later, farther, till its start is beyond sight)
      var ex = LVC.x + vx * Tc, ez = LVC.z + vz * Tc, gy = lvGround(ex, ez) + h; if (gy <= LVC.y) continue;   // (where the eye will be, and the skein's height there)
      var s = (gy - LVC.y) / dy0, px = ex + dx0 * s, pz = ez + dz0 * s, tr = Math.atan2(dx0, dz0) + side * Math.PI / 2, tx = Math.sin(tr), tz = Math.cos(tr);   // (the place it crosses, and its way over the ground: across the line of sight)
      HOST.wind(PASSA, h); var gs = gsOf(V, PASSA[0], PASSA[2], tx, tz);   // (its ground speed as goalVel flies it in the wind at its height)
      var sx = px - tx * gs * Tc, sz = pz - tz * gs * Tc;
      if (gs < 0.5 * V || (!near && Math.hypot(sx - LVC.x, sz - LVC.z) < sightD('goose', gy) * 1.05) || lvGround(sx, sz) + 30 > gy) continue;
      PASSW[0] = sx; PASSW[1] = gy; PASSW[2] = sz; PASSW[3] = tr; return true;
    }
    return false;
  }
  function passage(C, cls, r, near) {
    var n = Math.round(pick(r, PASS_N)), h = pick(r, PASS_H), Tc = pick(r, PASS_TC), side = r() < 0.5 ? 1 : -1, u = (r() - 0.5) * 1.4, v = mix(r(), 0.2, 0.9);
    if (!passWay(C, h, Tc, side, near, u, v)) return;
    var k0 = POP.k; POP.k = 50000 + POP.passN++;   // (its own flock keys: the sky's other flocks keep theirs)
    var F = newFlock(PASSW[0], PASSW[1], PASSW[2], PASSW[3], cls, ['skein', 'goose', n]); POP.k = k0; if (!F) return;
    sendOn(F, cls, PASSW[3], 900, PASSW[1]);
    F.passage = 1;
    return F;
  }
  function popStep(C) {
    if (!POP.r) POP.r = vstream(8800);
    var cls = skyCls();
    if (cls !== POP.cls) { POP.cls = cls; POP.line = TAU * POP.r(); POP.nightT = cls === 'moon' && passR() < PASS_P ? t + pick(passR, [4, 40]) : Infinity; }   // (a night's passage: drawn once, as the sky turns)
    if (!POP.seeded) { seed(C); return; }
    if (SEEDI < SEEDQ.length) { seedMore(); return; }
    for (var i = FLOCKS.length - 1; i >= 0; i--) {   // (taken out: only where unseen or hidden, every bird of it)
      var F = FLOCKS[i];
      if (F.lead && F.lead.st === 'fly' && F.goal && F.goal.k === 'sink') {
        if (goneUnseen(F)) { dropFlock(F); continue; }
        /* (the hub, 2026-12-09) and a sink's bird hidden in the cloud taken out on its own, however its flock straggles: two
           gulls of a sink kept flying inside it (a straggler of the flock still above) passed over the patch's edge and were
           out in clear air at once, 63 m up, 34-39 px (click 12) */
        for (var j = F.m.length - 1; j >= 0; j--) if (F.m[j].st === 'fly' && hidden(F.m[j])) dropBird(F.m[j]);
        if (F.out) continue;
      }
      if (F.crossA && !F.cross && !FORCED && crossGone(F, C)) { sleepFlock(F, i); continue; }   // (a done crossing behind the view and beyond sight: drawn on no window, nor after a drag's turn of a second)
      if (F.lead && F.lead.st === 'fly' && unseen(F.lead) && goneUnseen(F)) { if (FORCED) dropFlock(F); else sleepFlock(F, i); continue; }
      if (FORCED && F.lead && F.lead.st === 'fly') { var allOut = true; for (var q = 0; q < F.m.length && allOut; q++) allOut = outOfView(F.m[q], C) && dist3(F.m[q].p, C.pos) > 600; if (allOut) dropFlock(F); }
    }
    if (!FORCED) wakeStep();
    if (t >= POP.nextT) {
      POP.nextT = t + 1.5;
      if (!FORCED) disperse(cls);
      if (t >= POP.nightT && !FORCED) { POP.nightT = Infinity; passage(C, cls, passR, false); }   // (it takes a flock's place: the count's own pace evens it)
      crossStep(C, cls);
      var nl = LIVE_N[cls] || 6; if (liveCount() < nl && skyFlocks() < 3 * nl) addFar(C, cls, POP.r);   // (and never over three times its count in all, the crossings apart (their own cap): those left behind go as they pass out of sight; counted in, the crossings crowded out the flocks the words and the pointer draw on, B2)
      if (anyInView(C) || len2(LVC.vx, LVC.vz) < 3) POP.seenT = t; else if (t - POP.seenT > GAP_GO && !comeSoon()) recruit(0, 1);   // (a still eye: as before)   // (the sky gone quiet and nothing on its way: one sent across the eye's way now, whatever the sky's pace)
      if (t >= (POP.comeT || PFIRST)) { recruit(); POP.comeT = t + pick(POP.r, COME_GAP) * (cls === 'glow' || cls === 'blue' || cls === 'moon' ? 3 : 1); }
    }
    if (STEPS % 30 === 0) { joinStep(); homeStep(); }
  }
  /* the world's birds live round the eye: one gone past the live circle goes down into the sea of cloud if one lies
     under it (hidden there, then taken out), else turns back toward the eye's country. (Out past a few km a bird is
     a speck, but it stays seeable for tens of km in clear air: left on its way, the world would fill with them.) */
  function homeStep() {
    for (var i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i], L = F.lead; if (!L || L.st !== 'fly' || !F.goal || F.goal.k === 'sink' || F.goal.home || F.goal.leave) continue;
      var dx = LVC.x - L.p[0], dz = LVC.z - L.p[2]; if (dx * dx + dz * dz < HOME_R * HOME_R) continue;
      var g = newGoal(F, 'sink', F.r, POP.cls);
      if (g.k !== 'sink') { g.psi = Math.atan2(dx, dz) + (F.r() - 0.5) * 1.2; g.T = pick(F.r, [80, 160]); g.home = true; }
    }
  }

  /* (the owner, 2026-11-13: "the birds furthest away start flying further away") a sky holding more flocks than its
     count (clicks let any number go) thins from its far edge: every 1.5 s a twentieth of the excess (one at least),
     the farthest first, turns out, away from the eye, and flies on (homeStep never turns it back) */
  function disperse(cls) {
    var n = 0, stay = 0, i, j, r2 = LIVE_R * LIVE_R;
    for (i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i], L = F.lead; if (!L || F.crossA || (F.goal && F.goal.leave) || (L.fa && L.P)) continue;   // (the crossings their own count, on their way or done: never thinned; and the visit's first arrival (264) while it comes to the name and sits there: added over the sky's count, it sends none of the sky's own out)
      var dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z, dd = dx * dx + dz * dz;
      if (dd >= r2 && !(F.goal && F.goal.home)) continue;
      stay++;
      if (F.passage || (F.goal && (F.goal.k === 'sink' || F.goal.come || F.goal.k === 'pass'))) continue;   // (never the night's passage on its way)
      var fly = true; for (j = 0; j < F.m.length && fly; j++) fly = F.m[j].st === 'fly';
      if (!fly) continue;
      n = sortPut(n, i, dd);
    }
    var ex = stay - (LIVE_N[cls] || 6); if (ex <= 0 || !n) return;
    var O = sortAll(n);   // (nearest first: the farthest at the end)
    var k = Math.min(n, Math.max(1, Math.ceil(0.05 * ex)));
    for (i = 0; i < k; i++) {
      var G = FLOCKS[SI[O[n - 1 - i]]];
      var Lg = G.lead, g = newGoal(G, 'out', G.r, cls);
      g.psi = len2(LVC.vx, LVC.vz) > 3 ? outWay(Lg.p, G.r) : Math.atan2(Lg.p[0] - LVC.x, Lg.p[2] - LVC.z) + (G.r() - 0.5) * 0.6; g.leave = true;   // (a moving eye: out across its way, on the side it is, as a done crossing leaves, so it goes out of the window at the size it is; straight away from the eye it shrank in view for minutes, a speck on the horizon: the hub's by-eye review (1))
    }
  }
  /* a flock gone where no one can see it is kept, asleep: out of the lists, its wing and draw stores let go (its
     record, about a kilobyte a bird, kept), flying on its way in a straight line at its speed (worked out only when
     it wakes). Each step a 90th of the sleepers is looked at: one the eye could see again (it came nearer, or the eye
     went to it) wakes where its way has brought it, still beyond sight, over the land and the cloud, on a goal of its
     own: the world's birds are never thrown away, only let be where nothing of them shows */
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
      if (d < 1.5 * s0 && d < 1.05 * sightD(F.kind, L.p[1] + L.v[1] * dt) && BIRDS.length + F.m.length <= BIRDS_MAX) { SLEEP.splice(SWK, 1); wakeFlock(F, dt); }   // (no room under BIRDS_MAX: it sleeps on, looked at again)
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
    if (!F.crossA) nextGoal(F);   // (a crossing keeps its way, and one done its way out)
  }

  /* (physics: birds/glides) a leader (or a bird on its own) glides, whatever its kind, when its way goes down steeper than
     a glide's (5 deg) for over a second, or as it banks past 15 deg rolling into a turn (a goose or a heron, 0.6 of the bank its turn rate allows): 1.5-6 s, then at least 4 s on its
     wings. Its flock glides after it, each bird as it reaches the point its leader began from (its distance back over its
     speed, and its own reaction, b.lat) */
  var GLIDE_DN = -5 * DEG, GLIDE_BANK = 15 * DEG, EVG = { goose: 1, heron: 1 };
  /* how long its wing takes from now to glide, asked now: the rest of the beat it is in, and the ramp out (RAMP.E_OUT) */
  function toGlide(b) { var g = b.w.wing, p = BW.psiAt(g, b.age); return (1 - (p - Math.floor(p)) + 0.1 + BW.LB.RAMP.E_OUT) / Math.max(g.f, 0.5); }
  function glideWhen(F, b, wv, dt) {
    var hz = Math.sqrt(wv[0] * wv[0] + wv[2] * wv[2]), dn = Math.atan2(wv[1], Math.max(hz, 0.5)) < GLIDE_DN;
    b.dsT = dn ? b.dsT + dt : 0;
    var soar = b.soarT === t;   // (soaring: its glide asked on and on, twice a second, its flock after it)
    if (!b.w || b.wOff || b.burst || (b.flap !== 1 && !soar) || t < b.gOK) return;
    var ab = Math.abs(b.phi), roll = ab > GLIDE_BANK && ab > Math.abs(b.phi0) + 1e-4;
    if (EVG[b.kind]) {   // (geese and herons, whose turn rates hold their bank to 14 and 8 deg, under 15: they glided in 15-20 % of their turns, against the owner's "only on descents and turns" (2026-11-04); now at 0.6 of the bank they can reach, once a turn toward a way over 20 deg off, again once level or banked the other way: the hub's audit, 2026-11-30)
      var thr = 0.6 * Math.atan(b.V * b.K.w * DEG / G); if (ab < 0.5 * thr) b.tg = 0;
      roll = ab > thr && b.tg !== (b.phi > 0 ? 1 : -1) && !!F.goal && Math.abs(angDiff(F.goal.psi, b.psi)) > 20 * DEG;
    }
    if (b.dsT < 1 && !roll && !soar) return;
    if (roll && EVG[b.kind]) b.tg = b.phi > 0 ? 1 : -1;
    var dur = soar ? 2 : pick(b.r, [1.5, 6]), t0 = t + toGlide(b); BW.glide(b.w.wing, b.age, dur); b.gOK = soar ? t + 0.5 : t + dur + 4; F.gD = dur;
    for (var j = 0; j < F.m.length; j++) { var q = F.m[j]; if (q !== b && q.st === 'fly') q.gAt = t0 + Math.max(0, q.slot[0] * b.sz) / Math.max(b.V, 3) + q.lat; }
  }

  /* ---------------- each step ---------------- */
  var FQ = [];
  /* a flock no one can see now: every bird of it flying, past the eye's reach (clearOfEye's 160 m) and out of the view by 20 degrees
     and its own breadth. It steps as a far flock does (its leader a coarse step, the rest held in their places); back
     in the margin it steps every frame again from where it is (the time it skipped is skipped: no catching up, so no
     jump), still out of the view. Seen birds cost a step a frame; the rest a step every COARSE s */
  var OFF_A = 0.35, OFF_D = 160, OTX = 1, OTY = 1, SPECK_W = 2.5, HOLD_W = 3, SPK_DT = 4 / 60;   // (SPK_DT: a speck flock's step; HOLD_W: back to a wing only from the held glide's 3 px; SPECK_W: device px; under it a drawn bird works out no wing: it holds its glide from 3 px)
  function offView(F, C) {
    var L = F.lead, i;
    for (i = 0; i < F.m.length; i++) if (F.m[i].st !== 'fly') return false;
    var rad = 2 * L.sz * (F.m.length + 1);
    for (i = 0; i < F.m.length; i++) {   // (every bird of it, not its leader alone: a straggler or a joiner may be in view while its leader is not)
      var q = F.m[i], dx = q.p[0] - C.pos[0], dy = q.p[1] - C.pos[1], dz = q.p[2] - C.pos[2];
      if (dx * dx + dy * dy + dz * dz < OFF_D * OFF_D) return false;
      var zc = dx * C.f[0] + dy * C.f[1] + dz * C.f[2], xc = dx * C.r[0] + dy * C.r[1] + dz * C.r[2], yc = dx * C.u[0] + dy * C.u[1] + dz * C.u[2];
      if (!(Math.abs(xc) - rad > zc * OTX || Math.abs(yc) - rad > zc * OTY)) return false;
    }
    return true;
  }
  function birdsStep(C, dt) {
    lvCam(C); windNow();
    for (var q = 0; q < BIRDS.length; q++) { var bq = BIRDS[q]; bq.pp[0] = bq.p[0]; bq.pp[1] = bq.p[1]; bq.pp[2] = bq.p[2]; bq.v0[0] = bq.v[0]; bq.v0[1] = bq.v[1]; bq.v0[2] = bq.v[2]; bq.phi0 = bq.phi; bq.tum0 = bq.tum; }   // (where each was as the step began: the draw goes between)
    popStep(C);
    OTX = Math.tan(Math.atan(VW.tanX || 1) + OFF_A); OTY = Math.tan(Math.atan(VW.tanY || 1) + OFF_A);
    var i, j, F, b;
    var nq = FLOCKS.length; for (i = 0; i < nq; i++) FQ[i] = FLOCKS[i];   // (a stable list: a bird taking off joins or leaves a flock mid-step; filled in place, never emptied: no new store a step)
    for (i = 0; i < nq; i++) {
      F = FQ[i]; if (!F.lead || F.out) continue;
      trailPush(F); if (F.lk) flockLocks(F);
      var L = F.lead, dx = L.p[0] - LVC.x, dz = L.p[2] - LVC.z, dd = dx * dx + dz * dz;
      F.far = !F.passage && (F.far ? dd > (0.92 * NEAR_R) * (0.92 * NEAR_R) : dd > NEAR_R * NEAR_R);   // (a passage is seen far off: it steps as specks do, never a far flock's coarse step, whose held places snap)
      var off = !F.far && !FORCED && offView(F, C);
      if (F.off && !off) { catchUp(F); for (j = 0; j < F.m.length; j++) if (F.m[j].wOff) wingOn(F.m[j]); }   // (its time off view flown before it is stepped in view: none lost)
      F.off = off;
      if (off || F.far) {
        F.acc = (F.acc || 0) + dt; if (F.acc < COARSE) continue;
        var cdt = F.acc; F.acc = 0; coarseFly(F, cdt, off);
        continue;
      }
      /* a flock of specks (every bird of it flying and drawn last frame under SPECK_W device px, past the eye's reach)
         steps one frame in four, a step of their time; between, the draw carries each bird on along its way
         (stT: the time of its last step), so it moves every frame, its way corrected by far under a pixel */
      var spk = !FORCED && dd > OFF_D * OFF_D;
      for (j = 0; j < F.m.length && spk; j++) { b = F.m[j]; spk = b.st === 'fly' && !b.burst && !!b.s && b.s.seenF >= DF - 1 && b.s.spanPx > 0 && b.s.spanPx < (F.spk ? HOLD_W : SPECK_W); }
      if (F.spk && !spk) catchUp(F);   // (its specks' time flown before it is stepped whole)
      F.spk = spk;
      if (spk) {
        F.acc += dt; if (F.acc < SPK_DT - 1e-9) continue;
        var sdt = F.acc; F.acc = 0; speckFly(F, sdt);
        continue;
      }
      var held = true;   // (a speck holds its glide only with its whole flock: a wing locked to a paused one, woken, ran it over the whole pause, 666 knots never trimmed, PR C)
      for (j = 0; j < F.m.length && held; j++) { b = F.m[j]; if (b.st === 'fly' && !(!b.burst && b.s && b.s.seenF >= DF - 1 && b.s.spanPx > 0 && b.s.spanPx < (b.wOff ? HOLD_W : SPECK_W))) held = false; }
      for (j = 0; j < F.m.length; j++) {
        b = F.m[j]; b.age += dt; wingTrim(b); b.stT = t; b.cs = false;
        if (b.st === 'perch' || b.st === 'land') BW.ensure(b.w.wing, b.age);
        else if (b.st === 'fly' && held) { wingOff(b); b.flap = 1; }   // (a speck holds its glide: HOLD_POSE; its wing paused till it is larger)
        else wingNow(b);
        if (b.st !== 'fly') { perchStep(b, dt, C); continue; }
        var wv = b === L ? goalVel(F, b, dt) : placeVel(F, b);
        clearOfEye(b, wv, true);
        if (b === L) glideWhen(F, b, wv, dt); else if (b.gAt && b.w && !b.wOff && t + toGlide(b) >= b.gAt - 0.5 / Math.max(b.w.wing.f, 0.5)) { b.gAt = 0; if (!b.burst) BW.glide(b.w.wing, b.age, F.gD); }   // (asked as its beat takes to end, at the beat's end nearest its time: it glides from its own time)
        flyTo(b, dt, wv[0], wv[1], wv[2]);
      }
    }
  }
  function birdsClear() { SEEDQ.length = 0; SEEDI = 0; SEEDMB.length = 0; SEEDMF.length = 0; while (FLOCKS.length) dropFlock(FLOCKS[0]); BIRDS.length = 0; SLEEP.length = 0; SWK = 0; POP.seeded = false; POP.k = 0; POP.crN = 0; POP.crossF = 0; POP.cr = null; RO.r = null; POP.passT = 60; SEAC.clear(); perchReset(); POP.r = vstream(8800); POP.cls = ''; }
  function lvG(r) { return (r() + r() + r() + r() - 2) * 1.7320508; }
  /* the land's height under a point (the world's own ground; 0 where it gives none) */
  function lvGround(x, z) { var g = HOST.ground && !FORCED ? HOST.ground(x, z) : -1e4; return g === g ? g : 0; }
  /* the camera's way: where it is and goes (m/s) */
  var LVC = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0 }, LVP0 = [0, 0, 0], LVT0 = -1;   // (w: the eye's turn, rad/s, about the up: a drag's or the flight's own)
  function lvCam(C) {
    if (LVT0 >= 0 && t > LVT0) { var dtc = t - LVT0, k = Math.min(1, dtc / 0.3), h0 = Math.atan2(LVC.vx, LVC.vz), s0 = len2(LVC.vx, LVC.vz); LVC.vx += ((C.pos[0] - LVP0[0]) / dtc - LVC.vx) * k; LVC.vy += ((C.pos[1] - LVP0[1]) / dtc - LVC.vy) * k; LVC.vz += ((C.pos[2] - LVP0[2]) / dtc - LVC.vz) * k; LVC.w += ((s0 > 1 && len2(LVC.vx, LVC.vz) > 1 ? angDiff(Math.atan2(LVC.vx, LVC.vz), h0) / dtc : 0) - LVC.w) * k; }
    if (Math.abs(C.pos[0] - LVC.x) + Math.abs(C.pos[2] - LVC.z) > 200) { LVC.vx = LVC.vy = LVC.vz = LVC.w = 0; }
    LVP0[0] = C.pos[0]; LVP0[1] = C.pos[1]; LVP0[2] = C.pos[2]; LVT0 = t;
    LVC.x = C.pos[0]; LVC.y = C.pos[1]; LVC.z = C.pos[2];
    return LVC;
  }
