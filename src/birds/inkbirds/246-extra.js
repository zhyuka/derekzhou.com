  /* ---------------- the flood's birds, drawn only (FLH.extra) ---------------- */

  /* (the hub, 2026-12-09: the flood made of the world's own birds; route B, agreed with the flood) the flood plans its
     birds, exact in time, and hands them to the pass each frame it is on: the draw calls FM.birds() just before the pass,
     and the flood calls FLH.extra(list, n) inside it. Each is drawn as a bird of the world, by the world's own pass (the
     pen along its M, the outline's filter, lodK's tone, the night halo, the wing model's poses), and is never stepped,
     planned or met by the world. An item: id (stable from frame to frame), kind, k (its size of its kind's, at most 1),
     p and v (world m and m/s, at the frame's own time), bank and pitch (rad, optional: pitch nose up on its climb), beat
     (its phase, 0-1), flap (0 gliding to 1 beating), fold (0-1, optional: a stoop's wings swept back, flap then 0). A
     drawn-only bird is a bird's own shape (birdOf) kept by its id, let go EXT_LIVE s after its id stops coming */
  var EXT = { df: -1, n: 0, q: [], pool: {}, r: null, k: 0, live: 0, last: -1, share: 1, tot: 0, kept: 0, nw: [] }, EXT_LIVE = 1, EXT_EASE = 0.22;   // (s: a fold or flap eased over EXT_EASE from where it is, at rest at both ends, as 230's wing hand-overs (XF_T), so a step in the plan's never snaps)
  function extra(list, n) {
    EXT.df = DF + 1; EXT.n = 0;   // (for the frame about to be drawn)
    if (FORCED || HOST.reduced() || !list) return;
    if (!EXT.r) EXT.r = vstream(9100);
    var ft = t - (1 - HOST.alpha()) * STEP_DT, i, j, id;
    n = Math.min(n >>> 0, list.length);
    /* (the hub, 2026-12-09 20:15Z and 20:35Z) under the governor's top rung, the rung's share of the flood's birds (its
       scale squared, its share of the pixels: 0.85 72 %, 0.72 52 %, 0.6 36 %, 0.5 25 %), read once at the flood's first fed
       frame and held through it and its ebb (a later rung step changes nothing until the next flood); each bird drawn or
       let go once, at its first fed frame (born out of view, the flood's own rule), the nearest of each frame's newcomers
       first, so none ever pops in or out mid-flood. On a phone at 4x CPU the pass takes about 4-5 ms a frame for the
       flood's 130-140 (1.0-1.2 ms in the sim) */
    var sc = VW.sUx > 0 ? Math.min(1, VW.sUx) : 1;
    if (EXT.last < 0 || ft - EXT.last > EXT_LIVE) { EXT.share = sc * sc; EXT.tot = EXT.kept = 0; }
    EXT.last = ft; EXT.nw.length = 0;
    for (i = 0; i < n; i++) {
      var x = list[i]; if (!x || !x.p || !x.v) continue;
      var kind = KINDS[x.kind] && SORTS[x.kind] ? x.kind : 'gull', b = EXT.pool[x.id];
      if (!b || b.kind !== kind) { b = EXT.pool[x.id] = birdOf(kind, EXT.r, 0, 0, 0, 0, 0, null, -(++EXT.k)); EXT.live++; b.ext = { dec: -1, fold: 0, flap: 0, beat: 0, pitch: 0, t: -1, fo: [0, 0, 0, -1], fl: [0, 0, 0, -1] }; }
      var e = b.ext, v = x.v, hz = Math.sqrt(v[0] * v[0] + v[2] * v[2]), dt = e.t < 0 ? 0 : clamp(ft - e.t, 0, 0.25), a = e.t < 0 ? 1 : 1 - Math.exp(-dt / EXT_EASE);   // (a: a turn's bank eased)
      for (j = 0; j < 3; j++) { b.p[j] = +x.p[j]; b.v0[j] = b.v[j]; b.v[j] = +v[j]; }
      b.sz = B_SPAN * b.S.size * MODEL_K * clamp(+x.k || 1, 0.05, 1);
      b.V = Math.sqrt(hz * hz + v[1] * v[1]);
      var psi = hz > 0.05 ? Math.atan2(v[0], v[2]) : b.psi, w = dt > 0 ? angDiff(psi, b.psi) / dt : 0;
      b.phi = x.bank === +x.bank ? +x.bank : b.phi + (clamp(Math.atan(b.V * w / G), -b.K.bank * DEG, b.K.bank * DEG) - b.phi) * a;   // (its bank given, or its turn's, eased)
      b.phi0 = b.phi; b.psi = psi; b.gam = Math.atan2(v[1], Math.max(hz, 0.5)); b.stT = -1;   // (never a step's: drawn where it is given)
      var fo = clamp(+x.fold || 0, 0, 1);
      e.fold = toward(e.fo, fo, ft, e.t < 0); e.flap = toward(e.fl, fo > 0 ? 0 : clamp(+x.flap || 0, 0, 1), ft, e.t < 0);
      e.beat = +x.beat || 0; e.pitch = +x.pitch || 0; e.t = ft;
      b.dq = (b.p[0] - LVC.x) * (b.p[0] - LVC.x) + (b.p[1] - LVC.y) * (b.p[1] - LVC.y) + (b.p[2] - LVC.z) * (b.p[2] - LVC.z);   // (its distance from the eye, squared: the cap's order)
      if (e.dec < 0) EXT.nw.push(b); else if (e.dec) EXT.q[EXT.n++] = b;
    }
    if (EXT.nw.length) {   // (the newcomers decided, nearest first)
      EXT.nw.sort(byNear);
      var ok = Math.ceil(EXT.share * (EXT.tot + EXT.nw.length)) - EXT.kept;
      for (i = 0; i < EXT.nw.length; i++) { b = EXT.nw[i]; b.ext.dec = ok-- > 0 ? 1 : 0; EXT.tot++; if (b.ext.dec) { EXT.kept++; EXT.q[EXT.n++] = b; } }
    }
    extFree(ft);
  }
  function byNear(a, c) { return a.dq - c.dq; }
  /* a value eased toward its target (E: from, to, now, since): a new target starts a new ease from where it is */
  function toward(E, to, ft, first) {
    if (first) { E[0] = E[1] = E[2] = to; E[3] = -1; return to; }
    if (to !== E[1]) { E[0] = E[2]; E[1] = to; E[3] = ft; }
    E[2] = E[3] < 0 ? to : E[0] + (to - E[0]) * ease(clamp((ft - E[3]) / EXT_EASE, 0, 1));
    return E[2];
  }
  /* the drawn-only birds whose ids have stopped coming, let go (by the call, and by the pass once the calls stop) */
  function extFree(ft) { if (!EXT.live) return; for (var id in EXT.pool) if (ft - EXT.pool[id].ext.t > EXT_LIVE) { delete EXT.pool[id]; EXT.live--; } }
  /* a stoop: the wrists a little ahead of the shoulders and drawn in, the hands swept hard back, the pleats closed (from
     below a narrow chevron, side on a short swept dart); per side: arm dih, swp (+ forward), twi, ext; hand dih, swp, twi;
     tip dih, swp, twi, spread (facetpose.js) */
  var EXT_STOOP = null, STOOP_A = [-4, 22, 0, 0.78, 2, -72, 0, -2, -22, 0, -28];
  function stoop() { var p = FP.pose(); for (var i = 0; i < 11; i++) p[i] = p[11 + i] = STOOP_A[i]; return p; }
  /* its wings: the item's beat at its phase, eased into its glide by its flap; a stoop's fold toward the half-folded wing */
  function extWings(b, s) {
    var e = b.ext, kind = s.kind;
    glide22(kind, s.P22);
    if (e.flap > 0.001) gmix(s.P22, s.P22, gbeat(kind, e.beat, 1, GP22), e.flap);
    if (e.fold > 0.001) gmix(s.P22, s.P22, EXT_STOOP || (EXT_STOOP = stoop()), e.fold);
    nob(s, e.flap);
  }
