  /* ---------------- the flood: its birds, drawn by the ink birds' own pass (FLH.extra, 246) ---------------- */

  /* (the hub, 2026-12-09: the flood made of the world's own birds, drawn by the world's own pass; route B, agreed with
     the ink birds) the flood draws nothing itself. Each frame it is on, the ink birds' draw calls FM.birds() just before
     its pass, and the flood hands it its live birds (FLH.extra): each where the plan's eye sees it, laid on the live
     camera (so the window shows what the proofs measure, whatever the camera does: the held world, Back's ebb), its
     velocity turned the same way, the plan's bank and pitch, its beat and glide (a steep glide's wings spread as the M:
     the hub, 22:18Z). Two plan slots (an ebbing flood's tail and a new one): each its plan, its view,
     its frame */
  var FLD = { slots: [null, null], on: false };
  function floodReady() { return !H.forced() && !HOST.reduced(); }
  /* the flood's level frame L at the click: the eye's place (world), its axes (x right, y up, z the view's heading on
     the level) and the eye's basis and velocity in it */
  function flFrame(C, o) {
    var fx = C.f[0], fz = C.f[2], l = Math.hypot(fx, fz) || 1, z = [fx / l, 0, fz / l], rx = C.r[0], rz = C.r[2], lr = Math.hypot(rx, rz) || 1, x = [rx / lr, 0, rz / lr], y = [0, 1, 0];   // (x the eye's own right on the level)
    function toL(v) { return [v[0] * x[0] + v[1] * x[1] + v[2] * x[2], v[1], v[0] * z[0] + v[1] * z[1] + v[2] * z[2]]; }
    o.pos = [C.pos[0], C.pos[1], C.pos[2]]; o.ax = [x, y, z]; o.toL = toL;
    o.r = toL(C.r); o.u = toL(C.u); o.f = toL(C.f);
    return o;
  }
  var FLF = {}, FLFL = { ok: false };
  /* the click: the plan (seed: the flood's substream; lk the link's centre, CSS px; rate its story's rate) built and
     kept; returns the plan (its cover time and its hold), or null (a cut) */
  function floodStart(seed, lk, key) {
    if (!floodReady()) return null;
    var si = !(FLD.slots[0] && FLD.slots[0].on) ? 0 : !(FLD.slots[1] && FLD.slots[1].on) ? 1 : -1;
    if (si < 0) return null;   // (a third concurrent flood: a cut)
    HOST.view(VW);
    var C = HOST.camera(), F = flFrame(C, {}), fl = HOST.flight(FLFL), k = VW.outW / Math.max(1, H.W());
    var vw = fl.ok ? [Math.sin(fl.psi) * fl.speed, fl.vy || 0, Math.cos(fl.psi) * fl.speed] : [C.f[0] * 12, 0, C.f[2] * 12];
    var V = { W: VW.outW, H: VW.outH, dpr: VW.dpr, tanX: VW.tanX, tanY: VW.tanY, r: F.r, u: F.u, f: F.f, vc: F.toL(vw), ground: fl.ok ? fl.ground - C.pos[1] : -1e3 };
    var P = floodPlan(seed, V, skyCls(), lk ? { x: lk.x * k, y: lk.y * k } : null);
    if (!P || P.n > FL_NMAX) return null;
    var s = FLD.slots[si] = { P: P, V: V, F: F, on: true, ebb: null };
    FLD.on = true;
    var ax = F.ax, dw = [P.dF[0] * ax[0][0] + P.dF[2] * ax[2][0], 0, P.dF[0] * ax[0][2] + P.dF[2] * ax[2][2]];   // (the flock's bearing in the world: B)
    if (lk) H.call(lk, key, C, Math.atan2(dw[0], dw[2]));   // (the bird on "Work" lets go, and its call: 264)
    return { slot: si, tc: P.tc, n: P.n };
  }
  /* the eye in L at story time T: during the flood the frame's own (c(t) = vc t, its basis held); from the ebb, the live
     camera's moves since the ebb's first frame laid on the cover's view (so the first ebb frame is the cover frame, and
     after it the birds stay where they are in the world) */
  function flEye(s, T, o) {
    var V = s.V, k;
    if (!s.ebb) { for (k = 0; k < 3; k++) { o.r[k] = V.r[k]; o.u[k] = V.u[k]; o.f[k] = V.f[k]; o.e[k] = V.vc[k] * T; } return o; }
    var C = HOST.camera(), E = s.ebb, d = [C.pos[0] - E.pos[0], C.pos[1] - E.pos[1], C.pos[2] - E.pos[2]];
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var M = [[dot(C.r, E.r), dot(C.r, E.u), dot(C.r, E.f)], [dot(C.u, E.r), dot(C.u, E.u), dot(C.u, E.f)], [dot(C.f, E.r), dot(C.f, E.u), dot(C.f, E.f)]];   // (the live basis in the ebb's first)
    var dl = [dot(d, E.r), dot(d, E.u), dot(d, E.f)];
    for (k = 0; k < 3; k++) {
      o.r[k] = M[0][0] * V.r[k] + M[0][1] * V.u[k] + M[0][2] * V.f[k]; o.u[k] = M[1][0] * V.r[k] + M[1][1] * V.u[k] + M[1][2] * V.f[k]; o.f[k] = M[2][0] * V.r[k] + M[2][1] * V.u[k] + M[2][2] * V.f[k];
      o.e[k] = V.vc[k] * E.T + dl[0] * V.r[k] + dl[1] * V.u[k] + dl[2] * V.f[k];
    }
    return o;
  }
  var FLE = { r: [0, 0, 0], u: [0, 0, 0], f: [0, 0, 0], e: [0, 0, 0] }, FLI = [], FLQ = [0, 0, 0], FLW = [0, 0, 0], FLX = [0, 0, 0], FLT = {};
  /* a frame's birds (FM.birds, before the ink birds' pass): each slot on, at its story and wall time (346:
     HOST.floodT(slot)), every bird born and not retired (born and retired out of view: the pass never sees one pop) */
  function floodBirds() {
    var C = HOST.camera(), n = 0, i, j, k;
    for (i = 0; i < 2; i++) {
      var s = FLD.slots[i], T = s && s.on ? HOST.floodT(i) : null;
      if (!T) continue;
      var E = flEye(s, T[0], FLE), B = s.P.B;
      for (j = 0; j < s.P.n; j++) {
        var o = j * FL_NF;
        if (T[0] < B[o + 27] || T[0] > B[o + 46]) continue;
        flPath(B, o, T[0], FLQ, FLW, FLX);
        var A = flAttitude(B, o, T[0], T[1], FLQ, FLW, FLX, FLT), kind = FL_KINDS[B[o + 19]], sp = B[o + 23];
        if (B[o + 31] <= FG.other) { var sd = B[o + 43]; FLQ[0] += 0.3 * sp * Math.sin(TAU * (0.13 * T[0] + sd)); FLQ[1] += 0.15 * sp * Math.sin(TAU * (0.17 * T[0] + 2 * sd)); FLQ[2] += 0.3 * sp * Math.sin(TAU * (0.11 * T[0] + 3 * sd)); }   // (each flock bird's slow wander, +-0.3 span)
        var d0 = FLQ[0] - E.e[0], d1 = FLQ[1] - E.e[1], d2 = FLQ[2] - E.e[2];
        var cx = d0 * E.r[0] + d1 * E.r[1] + d2 * E.r[2], cy = d0 * E.u[0] + d1 * E.u[1] + d2 * E.u[2], cz = d0 * E.f[0] + d1 * E.f[1] + d2 * E.f[2];   // (by the plan's eye)
        var vx = FLW[0] * E.r[0] + FLW[1] * E.r[1] + FLW[2] * E.r[2], vy = FLW[0] * E.u[0] + FLW[1] * E.u[1] + FLW[2] * E.u[2], vz = FLW[0] * E.f[0] + FLW[1] * E.f[1] + FLW[2] * E.f[2];
        var it = FLI[n] || (FLI[n] = { id: 0, kind: '', k: 1, p: [0, 0, 0], v: [0, 0, 0], bank: 0, pitch: 0, beat: 0, flap: 0, fold: 0 });
        it.id = i * 4096 + j + 1; it.kind = kind; it.k = Math.min(1, sp / (B_SPAN * SORTS[kind].size * MODEL_K));   // (at most its kind's own: the agreed k <= 1, the cap the plan judged on its own span)
        for (k = 0; k < 3; k++) { it.p[k] = C.pos[k] + C.r[k] * cx + C.u[k] * cy + C.f[k] * cz; it.v[k] = C.r[k] * vx + C.u[k] * vy + C.f[k] * vz; }   // (laid on the live camera)
        it.bank = -A.phi; it.pitch = A.pk;   // (the bank by the world's own hand: its frame's handedness is the mirror of the plan's, so a bank given as planned rolls the bird edge-on, an upright stroke)
        it.beat = A.ph; it.fold = 0; it.flap = 1 - A.g;   // (a steep glide's wings spread as the M, no fold: the hub, 22:18Z)
        n++;
      }
    }
    H.extra(FLI, n);
  }
  /* the ebb's first frame (Back): the live camera noted, the story from T (346) */
  function floodEbb(si, T) { var s = FLD.slots[si], C = HOST.camera(); if (!s || !s.on) return; s.ebb = { pos: C.pos.slice(), r: C.r.slice(), u: C.u.slice(), f: C.f.slice(), T: T }; }
  /* a slot's birds all retired at T (its tail done) */
  function floodDone(si, T) { var s = FLD.slots[si]; if (!s || !s.on) return true; var B = s.P.B; for (var i = 0; i < s.P.n; i++) if (B[i * FL_NF + 46] > T) return false; return true; }
  function floodEnd(si) { var s = FLD.slots[si]; if (s) { s.on = false; s.P = null; } FLD.on = !!(FLD.slots[0] && FLD.slots[0].on) || !!(FLD.slots[1] && FLD.slots[1].on); }
  function floodLost() { FLD.slots = [null, null]; FLD.on = false; }
