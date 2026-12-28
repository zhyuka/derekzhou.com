(function (root) {
  'use strict';
  var TAU = Math.PI * 2, DEG = Math.PI / 180;
  var SCHED = {
    goose:   { cont: true, src: 'continuous flapping, never gliding even in steep descents (doi:10.1126/science.1258732, facts)' },
    heron:   { cont: true, src: 'continuous flapping (doi:10.1242/jeb.204.19.3283, facts)' },
    swan:    { cont: true, src: 'continuous flapping (doi:10.1242/jeb.204.19.3283, facts)' },
    ibis:    { flap: [8, 0.35, 5, 12], glide: [2, 0.3, 1.5, 3], was: 'flap [13.6, 1.2, 3, 140], glide [3.2, 0.76, 1, 14] at 4 Hz (round 3, kinds: the same seconds, tighter, at the 2.5 Hz class)', src: 'flap bouts median 3.2-3.6 s (quartiles 1.6-8.3) at 3.9-4.1 Hz, glides 0.7-0.9 s (0.5-1.4): doi:10.1007/s10336-022-01978-1 (CC BY), in beats' },
    ibisV:   { flap: [95, 1.2, 20, 900], glide: [3.2, 0.76, 1, 14], src: 'in a V, 97% flapping (doi:10.1038/nature12939, facts); glides as doi:10.1007/s10336-022-01978-1' },
    gull:    { flap: [30, 0.9, 3, 400], glide: [15, 0.9, 1, 200], src: 'bouts fitted to the CC0 lesser black-backed gull tags (doi:10.5281/zenodo.4963689): flap median 30 beats, glides 15 beat-lengths, lognormal sigma 0.9 -> windows 0.574 / 0.180 / 0.246 against 0.586 / 0.164 / 0.250; flapping share 0.67' },
    stork:   { flap: [6, 0.9, 2, 80], glide: [50, 0.9, 6, 600], src: 'bouts fitted to the CC0 white stork tags (doi:10.5441/001/1.78152p3q): flap median 6 beats, glides 50 beat-lengths, sigma 0.9 -> windows 0.040 / 0.152 / 0.808 against 0.031 / 0.154 / 0.815; flapping share 0.11' },
    crow:    { cont: true, src: 'continuous flapping (hooded crow, doi:10.1242/jeb.204.19.3283 Table 2: facts)' },
    swallow: { cont: true, pause: [0.5, 1.8, 6, 0.14, 0.06, 0.40], src: 'continuous flapping with upstroke pauses of 8-56 ms (about 20 at 10 m/s) in up to 61-69% of beats, runs of 1-3 (at most 6), wings held at mid-upstroke (doi:10.1242/jeb.204.15.2741, wind tunnel: facts); no measured flap-glide bouts' },
    finch:   { flap: [3, 0.3, 2, 5], glide: [2.4, 0.3, 1.5, 4], src: 'bounding (not a target kind: the last round\'s numbers)' }
  };
  var CALM = { gull: [[2, 4], [3, 6.5]], goose: [[3, 6], [2.5, 5]], ibis: [[3, 6], [2.5, 6]], heron: [[3, 6], [2.5, 5.5]], crow: [[4, 8], [2, 4.5]], swallow: [[2, 4], [1.2, 3]], finch: [[2, 4], [0.28, 0.5]], stork: [[2, 3], [8, 16]] };
  var VAR = {
    PERIOD_CV: 0.03,
    AMP_SD: 0.04,
    BOUT_SD: 0.05,
    WANDER: 0.035,
    SPREAD: 0.03
  };
  var RAMP = { A_IN: 0.4, A_OUT: 0.6, E_IN: 0.45, E_OUT: 0.75 };
  var LOCK = { HOLD: [2, 1.03], FREE: [4.25, 1.03], GAIN: 1.0, MAXF: 0.15, PHASE: -0.18 };
  var PRIMW = {
    one: [1, 0.95, 0.9], slot: [1, 0.8, 0.6], deep: [1, 0.7, 0.45]
  };
  var PRIMK = { gull: 'one', swallow: 'one', goose: 'slot', heron: 'slot', ibis: 'slot', finch: 'slot', crow: 'deep', stork: 'deep' };
  var FLEXK = { gull: [0.5, 0, 0], swallow: [0.5, 0, 0], goose: [0.6, 1, 0.45], heron: [0.67, 1, 0.23], ibis: [0.7, 1, 0.4], finch: [0.5, 0, 0], crow: [0.45, 1, 0.45], stork: [0.45, 1, 0.5] };
  var TAPER = 0.3, CURL_TIP = 17;
  var FW = (function () { var n = 2000, th = 0, w = [0], k, u, du = 1 / n; for (var i = 0; i < n; i++) { u = (i + 0.5) * du; k = (1 - u) * (1 - u) / Math.pow(1 - (1 - TAPER) * u, 3); var t1 = th + k * du; w.push(w[i] + 0.5 * (th + t1) * du); th = t1; } return { w: w, th: th, n: n }; })();
  var CURL_R = CURL_TIP * FW.w[FW.n] / FW.th;
  var CH2 = [0, 0];
  function chords(e) { var i = Math.round(e * FW.n), we = FW.w[i], w1 = FW.w[FW.n]; CH2[0] = we / e / w1; CH2[1] = (w1 - we) / (1 - e) / w1; return CH2; }
  var RATE_CLASS = { heron: 1.65, stork: 1.85, gull: 1.95, goose: 2.4, crow: 2.45, ibis: 2.5, swallow: 4.8 };
  var TRIM = { BANK: 3.2, SYM: 5.6, PER: [1.4, 2.9, 5.0] };
  function LABBIRD(FORM, FACETPOSE, WINGMODEL, MODEL) {
    var P = FACETPOSE(FORM), W = WINGMODEL(MODEL, P), KM = MODEL.kinds, WINGMODEL_CURL = W.consts.CURL;
    var PW0 = { curl: FORM.primw.curl.slice(), twist: FORM.primw.twist.slice() };
    function fr(x) { return x - Math.floor(x); }
    function ss(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
    function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s + 0x9e3779b9) | 0; var z = s; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); return ((z ^ (z >>> 16)) >>> 0) / 4294967296; }; }
    function stdNormal(r) { var u = 0; for (var i = 0; i < 6; i++) u += r(); return (u - 3) * Math.SQRT2; }
    function clip(x, a) { return x < -a ? -a : x > a ? a : x; }
    function logn(r, m) { var x = m[0] * Math.exp(m[1] * stdNormal(r)); return Math.min(m[3], Math.max(m[2], x)); }
    function rate(kind, mode) { var m = KM[kind]; return mode === 'real' ? m.real.f : mode === 'class' && RATE_CLASS[kind] ? RATE_CLASS[kind] : W.rate(kind, m.world_span_m || m.real.b); }

    var SK = {};
    function skel(kind) {
      if (SK[kind]) return SK[kind];
      var m = KM[kind], s = m.skeleton, L = m.linkage, F = P.kinds[kind], A = F.A;
      var Es = L.elbow_spread * DEG, d0 = Math.sqrt(s.humerus * s.humerus + s.ulna * s.ulna - 2 * s.humerus * s.ulna * Math.cos(Es));
      var k = (A - s.shoulder * 0.5) / (0.5 * d0);
      return (SK[kind] = { sh: 0.5 * s.shoulder, h: 0.5 * s.humerus * k, u: 0.5 * s.ulna * k, d0: 0.5 * d0 * k, Es: Es, A: A });
    }
    var GF_W = [54.3, 60.5, 68.3, 74.9, 84.8, 93.3, 104.9, 113.3, 122.1, 131.5, 142.4, 151.4, 158.3, 165.9];
    var GF_R = [0.224, 0.233, 0.240, 0.251, 0.257, 0.265, 0.272, 0.279, 0.287, 0.293, 0.299, 0.302, 0.305, 0.304];
    function gullExt(Wdeg) {
      var i = 0; if (Wdeg <= GF_W[0]) return GF_R[0] / 0.304; if (Wdeg >= GF_W[13]) return 1;
      while (GF_W[i + 1] < Wdeg) i++;
      return (GF_R[i] + (GF_R[i + 1] - GF_R[i]) * (Wdeg - GF_W[i]) / (GF_W[i + 1] - GF_W[i])) / 0.304;
    }
    function elbowExt(kind, Edeg) {
      var S = skel(kind), E = Edeg * DEG, d = Math.sqrt(S.h * S.h + S.u * S.u - 2 * S.h * S.u * Math.cos(E));
      return d / S.d0;
    }
    var AN = new Float64Array(W.NA), OPT = { k: 1, D: 0 };
    function cycle(kind, ph, o, pose, body) {
      W.flap(kind, ph, o, pose, body);
      if (!KM[kind].channels.fold_coord) {
        W.anatomy(kind, ph, o, AN);
        var ex = Math.min(1, kind === 'gull' ? gullExt(AN[W.IX.wrist]) : elbowExt(kind, AN[W.IX.elbow]));
        pose[3] = ex; pose[P.NP + 3] = ex;
      }
      var TGk = P.kinds[kind].tipg[0], ck = CURL_R / WINGMODEL_CURL;
      pose[7] = TGk + ck * (pose[7] - TGk); pose[P.NP + 7] = TGk + ck * (pose[P.NP + 7] - TGk);
      return pose;
    }
    var G22 = P.pose(), F22 = P.pose(), M22 = P.pose(), B3 = new Float64Array(3);
    function bird(seed, kind, o) {
      o = o || {};
      var r = typeof seed === 'function' ? seed : rng(seed), m = KM[kind];
      var f0 = (o.f || rate(kind, o.rate)) * (1 + VAR.SPREAD * (o.spread === undefined ? 2 * r() - 1 : o.spread));
      var from = o.from === undefined ? -5 : o.from, to = o.to === undefined ? 120 : o.to, dt = o.dt || 1 / 240;
      var sc = o.sched === 'continuous' ? { cont: true } : o.sched === 'calm' ? { calm: CALM[kind] } : SCHED[o.V && kind === 'ibis' ? 'ibisV' : kind] || { cont: true };
      var b = { kind: kind, f: f0, D: m.D, from: from, dt: dt, n: Math.ceil((to - from) / dt) + 2, sched: o.sched || 'measured', lead: o.lead || null, lock: o.lock || null };
      var n = b.n, PH = new Float64Array(n), FL = new Uint8Array(n), BI = new Int32Array(n), AE = new Float32Array(n), EE = new Float32Array(n), PZ = new Uint8Array(n), LK = new Float32Array(n);
      var NB = Math.ceil((to - from) * f0 * 1.4) + 64, EPS = new Float32Array(NB), KK = new Float32Array(NB), PAU = new Float32Array(NB), pz = 0, pzrun = 0;
      for (var j = 0; j < NB; j++) {
        EPS[j] = clip(VAR.PERIOD_CV * stdNormal(r), 0.08); KK[j] = 1 + clip(VAR.AMP_SD * stdNormal(r), 0.12);
        if (sc.pause) {
          var pi = sc.pause[0], p11 = 1 - 1 / sc.pause[1], p01 = pi * (1 - p11) / (1 - pi);
          pz = pzrun >= sc.pause[2] ? 0 : (r() < (pz ? p11 : p01) ? 1 : 0); pzrun = pz ? pzrun + 1 : 0;
          PAU[j] = pz ? Math.min(sc.pause[5], Math.max(sc.pause[4], sc.pause[3] * Math.exp(0.45 * stdNormal(r)))) : 0;
        }
      }
      b.EPS = EPS; b.KK = KK; b.PAU = PAU;
      var tsc = m.real.f / f0; b.trim = [TAU * r(), TAU * r(), TAU * r(), TAU * r(), TAU * r(), TAU * r(), tsc * TRIM.PER[0] * (0.85 + 0.3 * r()), tsc * TRIM.PER[1] * (0.85 + 0.3 * r()), tsc * TRIM.PER[2] * (0.85 + 0.3 * r())];
      var wq = [TAU * r(), TAU * r(), TAU * r(), 8 + 4 * r(), 15 + 6 * r(), 26 + 8 * r()];
      function wander(t) { return VAR.WANDER * Math.SQRT2 * (0.6 * Math.sin(TAU * t * f0 / wq[3] + wq[0]) + 0.6 * Math.sin(TAU * t * f0 / wq[4] + wq[1]) + 0.53 * Math.sin(TAU * t * f0 / wq[5] + wq[2])) / 1.0; }
      var flap = !!sc.cont || r() < 0.6, left = 0, boutF = f0, Psi = 0, inBout = false, s0 = 0, nb = 0, glideLeft = 0, hold = 0, beatPaused = -1;
      function newBout() {
        nb = sc.cont ? 1e9 : sc.calm ? sc.calm[0][0] + Math.floor((sc.calm[0][1] - sc.calm[0][0] + 1) * r()) : Math.max(2, Math.round(logn(r, sc.flap)));
        boutF = f0 * (sc.cont ? 1 : 1 + clip(VAR.BOUT_SD * stdNormal(r), 0.12)); s0 = Math.round(Psi); Psi = s0; inBout = true;
      }
      function newGlide() { glideLeft = sc.calm ? sc.calm[1][0] + (sc.calm[1][1] - sc.calm[1][0]) * r() : logn(r, sc.glide) / f0; }
      if (flap) { newBout(); var pre = sc.cont ? 0 : Math.floor(r() * Math.max(0, nb - 2)); nb = Math.max(nb, pre + 2); Psi = pre + r(); }
      else { newGlide(); glideLeft *= r(); Psi = r(); }
      var tucks = [];
      if (sc.tucks) { var sz = Math.sqrt((m.world_span_m || m.real.b) / m.real.b), tt = from; while (tt < to) { tt += -Math.log(1 - r()) * 60 / sc.tucks[0]; tucks.push(tt, sc.tucks[1] * sz); } }
      b.tucks = tucks;
      var lockOn = [], lt = from - r() * 4, lon = r() < 0.32;
      if (b.lead && b.lock) { while (lt < to) { var dur = Math.exp(Math.log(lon ? LOCK.HOLD[0] : LOCK.FREE[0]) + (lon ? LOCK.HOLD[1] : LOCK.FREE[1]) * stdNormal(r) * 0.7); if (lon) lockOn.push(lt, lt + dur); lt += dur; lon = !lon; } }
      b.lockOn = lockOn;
      var delta = b.lead && b.lock ? f0 * b.lock.d / b.lock.U + LOCK.PHASE : 0; b.delta = delta;
      var lockW = 0, abs0 = 0;
      for (var i = 0; i < n; i++) {
        var t = from + i * dt;
        var bj = Math.floor(Psi), u = Psi - bj, jj = ((bj % NB) + NB) % NB, fb = boutF * (sc.cont ? 1 + wander(t) : 1);
        var fi = fb / (1 + EPS[jj]);
        var lk = 0;
        if (lockOn.length) { for (var q = 0; q < lockOn.length; q += 2) if (t >= lockOn[q] - 1 && t <= lockOn[q + 1] + 1) { lk = Math.max(lk, ss(t - lockOn[q] + 1) * (1 - ss(t - lockOn[q + 1]))); } }
        if (lk > 0 && b.lead && b.lead.PSI) {
          var li = Math.min(b.lead.n - 1, Math.max(0, Math.round((t - b.lead.from) / b.lead.dt)));
          if (b.lead.FL[li] && inBout) { var err = (b.lead.PSI[li] - delta) - Psi; err = err - Math.round(err); fi += clip(LOCK.GAIN * f0 * err, LOCK.MAXF * f0) * lk; }
        }
        LK[i] = lk;
        var D = b.D, mid = D + 0.5 * (1 - D);
        if (hold > 0) { hold -= dt; PZ[i] = 1; }
        else {
          var Psi1 = Psi + fi * dt;
          if (inBout && PAU[jj] > 0 && beatPaused !== bj && u < mid && Psi1 - bj >= mid) { Psi1 = bj + mid; hold = PAU[jj] / fi; beatPaused = bj; }
          Psi = Psi1;
        }
        var x = Psi - s0, a = 0, e = 0;
        if (inBout) {
          a = ss(x / RAMP.A_IN) * (1 - ss((x - nb) / RAMP.A_OUT));
          e = ss(x / RAMP.E_IN) * (1 - ss((x - nb - 0.1) / RAMP.E_OUT));
          if (!sc.cont && x >= nb + 0.1 + RAMP.E_OUT) { inBout = false; newGlide(); }
        } else {
          glideLeft -= dt;
          if (glideLeft <= 0 && fr(Psi) > 0.97) newBout();
        }
        PH[i] = Psi; FL[i] = inBout ? 1 : 0; AE[i] = a; EE[i] = e; BI[i] = inBout ? Math.floor(x) : -1;
      }
      b.PSI = PH; b.FL = FL; b.AE = AE; b.EE = EE; b.BI = BI; b.PZ = PZ; b.LK = LK;
      return b;
    }
    var S0 = { flap: 0, ph: 0, k: 1, D: 0, a: 0, e: 0, beat: -1, pause: 0, tuck: 0, psi: 0, lock: 0 };
    function state(b, t, S) {
      S = S || S0;
      var x = (t - b.from) / b.dt, i = Math.floor(x), w = x - i;
      if (i < 0) { i = 0; w = 0; } if (i >= b.n - 1) { i = b.n - 2; w = 1; }
      var psi = b.PSI[i] + (b.PSI[i + 1] - b.PSI[i]) * w, bj = Math.floor(psi), NB = b.EPS.length, j0 = ((bj % NB) + NB) % NB, j1 = (j0 + 1) % NB;
      S.psi = psi; S.ph = psi - bj; S.flap = b.FL[w < 0.5 ? i : i + 1];
      S.a = b.AE[i] + (b.AE[i + 1] - b.AE[i]) * w; S.e = b.EE[i] + (b.EE[i + 1] - b.EE[i]) * w;
      S.k = b.KK[j0] + (b.KK[j1] - b.KK[j0]) * ss(S.ph);
      S.D = b.D / (1 + b.EPS[j0]);
      S.beat = b.BI[i]; S.pause = b.PZ[i]; S.lock = b.LK[i];
      S.tuck = 0;
      for (var q = 0; q < b.tucks.length; q += 2) { var d = t - b.tucks[q]; if (d > 0 && d < b.tucks[q + 1]) { var s = Math.sin(Math.PI * d / b.tucks[q + 1]); S.tuck = s * s; break; } }
      return S;
    }
    var K = { k: 1, D: 0.5 };
    function pose(b, t, out, body, o) {
      var S = state(b, t), kind = b.kind, gk = o && o.k !== undefined ? o.k : 1, j;
      P.glide(kind, 1, G22);
      var lam0 = KM[kind].channels.tip_load ? KM[kind].channels.tip_load.a0 : 0, gw = 1 - S.e, tr = b.trim, sq = Math.sqrt(2 / 3);
      for (var sd = 0; sd < 2; sd++) { G22[sd * P.NP + 7] += CURL_R * lam0; G22[sd * P.NP + 9] -= W.consts.TWT * lam0; }
      var sym = TRIM.SYM * sq * (Math.sin(TAU * t / tr[6] + tr[0]) + Math.sin(TAU * t / tr[7] + tr[1]) + Math.sin(TAU * t / tr[8] + tr[2]));
      var bank = TRIM.BANK * sq * (Math.sin(TAU * t / tr[6] + tr[3]) + Math.sin(TAU * t / tr[7] + tr[4]) + Math.sin(TAU * t / tr[8] + tr[5]));
      if (gw > 0) { G22[0] += sym; G22[P.NP] += sym; }
      S.bank = bank * gw; S.trim = sym;
      if (body) { body[0] = 0; body[1] = S.bank; body[2] = 0; }
      if (S.e > 0) {
        K.k = S.k * gk; K.D = S.D;
        cycle(kind, S.ph, K, F22, B3);
        W.mean(kind, M22); M22[3] = Math.min(1, M22[3]); M22[P.NP + 3] = M22[3];
        for (j = 0; j < 2 * P.NP; j++) out[j] = G22[j] + S.e * (M22[j] - G22[j]) + S.a * (F22[j] - M22[j]);
        if (body) { body[0] = S.a * B3[0]; body[2] = S.a * B3[2]; }
      } else for (j = 0; j < 2 * P.NP; j++) out[j] = G22[j];
      return S;
    }
    function setPrimw(kind, beat) {
      var w = beat === 'this' || beat === undefined ? PRIMW[PRIMK[kind] || 'slot'] : null, pw = FORM.primw;
      for (var i = 0; i < 3; i++) { pw.curl[i] = w ? w[i] : PW0.curl[i]; pw.twist[i] = w ? w[i] : PW0.twist[i]; }
    }
    var FK = {};
    function flexKind(kind) { return FK[kind] || makeFlexKind(kind); }
    function makeFlexKind(kind) {
      var K = P.kinds[kind], sl = (FLEXK[kind] || [0.5, 0])[1], tri = [], tf = [], facets = [], i;
      for (i = 0; i < 18; i++) { tri.push(K.tri[3 * i], K.tri[3 * i + 1], K.tri[3 * i + 2]); tf.push(K.tf[i]); }
      for (i = 0; i < 9; i++) facets.push(K.facets[i]);
      function side(mp, fo, rev) {
        var m0 = 30 + fo, m1 = 31 + fo, m2 = 32 + fo, m3 = 33 + fo, s0 = 34 + fo, s1 = 35 + fo, n0 = 36 + fo, n1 = 37 + fo;
        var T = [[8, m0, m1, 0], [8, m1, 12, 0], [m0, 16, sl ? s0 : 14, 1], [m0, sl ? s0 : 14, sl ? n0 : m1, 1], [12, m1, m2, 2], [12, m2, 13, 2], [m1, 14, sl ? s1 : 15, 3], [m1, sl ? s1 : 15, sl ? n1 : m2, 3], [13, m2, m3, 4], [13, m3, 10, 4], [m2, 15, m3, 5]];
        T.forEach(function (q) { var a = q[0] < 30 ? mp(q[0]) : q[0], b2 = q[1] < 30 ? mp(q[1]) : q[1], c2 = q[2] < 30 ? mp(q[2]) : q[2]; if (rev) tri.push(a, c2, b2); else tri.push(a, b2, c2); tf.push(facets.length + q[3]); });
        ['pleat0_in', 'pleat0_out', 'pleat1_in', 'pleat1_out', 'pleat2_in', 'pleat2_out'].forEach(function (n) { facets.push({ name: n + (rev ? '_R' : '_L'), cls: 'pleat', side: rev ? 'R' : 'L', panel: n.slice(0, 6) }); });
      }
      side(function (v) { return v; }, 0, false);
      for (i = 23; i < 41; i++) { tri.push(K.tri[3 * i], K.tri[3 * i + 1], K.tri[3 * i + 2]); tf.push(K.tf[i] - 12 + 15); }
      for (i = 12; i < 21; i++) facets.push(K.facets[i]);
      side(function (v) { return v < 4 ? v : v + 13; }, 8, true);
      var b = []; for (i = 0; i < 46; i++) b.push(i < 30 ? K.b[i] : 0);
      return (FK[kind] = { tri: tri, tf: tf, facets: facets, b: b, chain: K.chain, slotted: !!sl, e: (FLEXK[kind] || [0.5])[0], open: (FLEXK[kind] || [0, 0, 0])[2], glide: K.glide, tipg: K.tipg, size: K.size });
    }
    var FV_BASE = [8, 12, 13, 10], FV_TIP = [16, 14, 15, 15], FV_BONE = [4, 5, 6, 6];
    var PIn = new Float64Array(22), POut = new Float64Array(22), BI = new Float64Array(156), BO = new Float64Array(156), QB = [0, 0, 0], QT = [0, 0, 0], QM = [0, 0, 0], MP = new Float64Array(24);
    function apply(Bn, k, q, o, oi) { var j = 12 * k; o[oi] = Bn[j] * q[0] + Bn[j + 1] * q[1] + Bn[j + 2] * q[2] + Bn[j + 9]; o[oi + 1] = Bn[j + 3] * q[0] + Bn[j + 4] * q[1] + Bn[j + 5] * q[2] + Bn[j + 10]; o[oi + 2] = Bn[j + 6] * q[0] + Bn[j + 7] * q[1] + Bn[j + 8] * q[2] + Bn[j + 11]; }
    function rotv(Bn, k, q, o, oi) { var j = 12 * k; o[oi] += Bn[j] * q[0] + Bn[j + 1] * q[1] + Bn[j + 2] * q[2]; o[oi + 1] += Bn[j + 3] * q[0] + Bn[j + 4] * q[1] + Bn[j + 5] * q[2]; o[oi + 2] += Bn[j + 6] * q[0] + Bn[j + 7] * q[1] + Bn[j + 8] * q[2]; }
    function flexVerts(kind, pose22, out) {
      var K = P.kinds[kind], FKk = flexKind(kind), e = FKk.e, TG = K.tipg[0], v = K.v, i, sd;
      var ch2 = chords(e), cin = ch2[0], cout = ch2[1];
      for (i = 0; i < 22; i++) { PIn[i] = pose22[i]; POut[i] = pose22[i]; }
      for (sd = 0; sd < 2; sd++) { var o7 = sd * P.NP + 7, ld = pose22[o7] - TG; PIn[o7] = TG + cin * ld; POut[o7] = TG + cout * ld; }
      P.bones(kind, PIn, BI); P.bonesTips(kind, POut, BO);
      var vb = K.b, nb = vb.length;
      for (i = 0; i < nb; i++) { QB[0] = v[3 * i]; QB[1] = v[3 * i + 1]; QB[2] = v[3 * i + 2]; apply(BI, vb[i], QB, out, 3 * i); }
      var kx = K.dims.kx, yK = K.yK;
      for (sd = 0; sd < 2; sd++) {
        var sg = sd ? -1 : 1, off = sd ? 13 : 0, bo = sd ? 6 : 0, base = FV_BASE, tipv = FV_TIP, bone = FV_BONE, oN = 30 + 8 * sd, j, op = FKk.open;
        for (j = 0; j < 4; j++) {
          var bv = base[j] + off, tv = tipv[j] + off, bk = bone[j] + bo;
          QB[0] = v[3 * bv] + kx; QB[1] = v[3 * bv + 1] - sg * yK; QB[2] = v[3 * bv + 2];
          QT[0] = v[3 * tv]; QT[1] = v[3 * tv + 1]; QT[2] = v[3 * tv + 2];
          for (i = 0; i < 3; i++) QM[i] = QB[i] + e * (QT[i] - QB[i]);
          apply(BI, bk, QM, MP, 3 * j); out[3 * (oN + j)] = MP[3 * j]; out[3 * (oN + j) + 1] = MP[3 * j + 1]; out[3 * (oN + j) + 2] = MP[3 * j + 2];
          for (i = 0; i < 3; i++) QT[i] -= QM[i];
          MP[12 + 3 * j] = MP[3 * j]; MP[13 + 3 * j] = MP[3 * j + 1]; MP[14 + 3 * j] = MP[3 * j + 2];
          if (j < 3) { out[3 * tv] = MP[3 * j]; out[3 * tv + 1] = MP[3 * j + 1]; out[3 * tv + 2] = MP[3 * j + 2]; rotv(BO, bk, QT, out, 3 * tv); }
          if (j === 1 || j === 2) {
            var fi = oN + 4 + (j - 1); out[3 * fi] = MP[3 * j]; out[3 * fi + 1] = MP[3 * j + 1]; out[3 * fi + 2] = MP[3 * j + 2]; rotv(BO, bone[j - 1] + bo, QT, out, 3 * fi);
          }
        }
        for (j = 0; j < 2; j++) {
          var mj = oN + j, mn = oN + j + 1, fj = oN + 4 + j, nj = oN + 6 + j, tl = tipv[j] + off;
          for (i = 0; i < 3; i++) { out[3 * nj + i] = out[3 * mj + i] + (1 - op) * (out[3 * mn + i] - out[3 * mj + i]); out[3 * fj + i] = out[3 * tl + i] + (1 - op) * (out[3 * fj + i] - out[3 * tl + i]); }
        }
      }
      return 46;
    }
    function geom(kind, pose22, body, out, beat, pitchDeg) {
      setPrimw(kind, beat);
      var nv;
      if ((beat === 'this' || beat === undefined) && out.length >= 138) nv = flexVerts(kind, pose22, out);
      else { P.verts(kind, pose22, out); nv = P.kinds[kind].b.length; }
      return bodyOn(nv, body, out, pitchDeg);
    }
    function flexOf(kind, pose22, out) { setPrimw(kind, 'this'); return flexVerts(kind, pose22, out); }
    function bodyOn(nv, body, out, pitchDeg) {
      var c = 1, s = 0, bk = body && body[1] ? body[1] * DEG : 0, cr = Math.cos(bk), sr = Math.sin(bk);
      if (pitchDeg) { c = Math.cos(pitchDeg * DEG); s = Math.sin(pitchDeg * DEG); }
      for (var i = 0; i < nv; i++) {
        var x = out[3 * i], y = out[3 * i + 1], z = out[3 * i + 2];
        if (bk) { var y2 = cr * y - sr * z, z3 = sr * y + cr * z; y = y2; z = z3; }
        if (pitchDeg) { var x2 = c * x - s * z, z2 = s * x + c * z; x = x2; z = z2; }
        out[3 * i] = x + (body ? body[0] : 0); out[3 * i + 1] = y; out[3 * i + 2] = z + (body ? body[2] : 0);
      }
      return out;
    }
    var BNS = new Float64Array(156);
    function skeleton(kind, pose22, body, out, beat) {
      setPrimw(kind, beat);
      P.bones(kind, pose22, BNS);
      var F = P.kinds[kind], S = skel(kind), V = new Float64Array(3 * F.b.length);
      P.verts(kind, pose22, V);
      var ch = F.chain;
      for (var sd = 0; sd < 2; sd++) {
        var o = 12 * (1 + 6 * sd), ext = pose22[sd * P.NP + 3], sg = sd ? -1 : 1;
        var Dw = ext * S.A - S.sh;
        var ya = (S.h * S.h - S.u * S.u + Dw * Dw) / (2 * Dw), xb = -Math.sqrt(Math.max(0, S.h * S.h - ya * ya));
        var pts = [[0, S.sh, 0], [xb, S.sh + ya, 0]], q = 15 * sd, k;
        for (k = 0; k < 2; k++) { var lx = pts[k][0], ly = pts[k][1] * sg, lz = 0, R = BNS;
          out[q + 3 * k] = R[o] * lx + R[o + 1] * ly + R[o + 2] * lz + R[o + 9];
          out[q + 3 * k + 1] = R[o + 3] * lx + R[o + 4] * ly + R[o + 5] * lz + R[o + 10];
          out[q + 3 * k + 2] = R[o + 6] * lx + R[o + 7] * ly + R[o + 8] * lz + R[o + 11]; }
        var iw = sd ? ch[4] : ch[2], ik = sd ? ch[5] : ch[1], it = sd ? ch[6] : ch[0];
        [iw, ik, it].forEach(function (vi, m2) { out[q + 6 + 3 * m2] = V[3 * vi]; out[q + 7 + 3 * m2] = V[3 * vi + 1]; out[q + 8 + 3 * m2] = V[3 * vi + 2]; });
      }
      for (var p = 0; p < 10; p++) { out[3 * p] += body ? body[0] : 0; out[3 * p + 2] += body ? body[2] : 0; }
      return out;
    }
    var P2 = null;
    function flexPose() { if (!P2) { var ks = {}; Object.keys(P.kinds).forEach(function (k) { ks[k] = flexKind(k); }); P2 = FACETPOSE({ kinds: ks, primw: FORM.primw }); } return P2; }
    return { P: P, W: W, flexKind: flexKind, flexPose: flexPose, FLEXK: FLEXK, CURL_TIP: CURL_TIP, TRIM: TRIM, bird: bird, state: state, pose: pose, cycle: cycle, geom: geom, flexOf: flexOf, bodyOn: bodyOn, skeleton: skeleton, elbowExt: elbowExt, gullExt: gullExt, skel: skel, rate: rate, setPrimw: setPrimw,
             SCHED: SCHED, CALM: CALM, VAR: VAR, RAMP: RAMP, LOCK: LOCK, PRIMW: PRIMW, PRIMK: PRIMK, rng: rng, kinds: Object.keys(P.kinds).filter(function (k) { return !!KM[k]; }) };
  }
  root.LABBIRD = LABBIRD;
  if (typeof module !== 'undefined' && module.exports) module.exports = LABBIRD;
})(typeof self !== 'undefined' ? self : this);
