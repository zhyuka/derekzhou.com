  /* ---------------- the flood: the window fills with paper birds on the Work click (the lattice) ---------------- */

  /* The settled near birds of the flood (N and C) are gulls in one fixed flare pose: the gull's flexing form (LB.flexOf)
     at its widest beat phase (FL_FLARE_PH of 64), wings flat to the glass, pitched up FL_PITCH degrees (seen from the
     eye: x the span, y up the forward axis foreshortened by the pitch). They settle in a staggered screen-space lattice:
     rows of one depth each (one span s, device px), birds FL_P spans apart in a row, the rows' phase and every bird's
     place jittered from the flood's own stream by at most FL_JIT device px. The coverage is proved once per window,
     not per seed: floodBand() samples one period of a row at 4 x the device px and the breakpoints of its outline, keeps
     the y every sample covers, and erodes that band by FL_ERODE + FL_JIT device px; the rows are stacked so their eroded
     bands meet, from one cell past the top edge to one past the bottom, the seam between the two blocks on the name's
     line (the last gap, closed from above and below). A pixel centre of the window then lies at least FL_ERODE device
     px inside some bird, whatever the seed (test/unit/flood.mjs proves it, and rasterises the frames).
     Pure functions of the silhouette, seed, window and camera: no clock, no DOM, no state, no Math.random. */
  var FL_FLARE_PH = 25 / 64, FL_PITCH = 60, FL_P = 0.3, FL_ERODE = 1, FL_JIT = 0.5, FL_COVER = 1400, FL_NMAX = 400, FL_NV = 174;
  /* the flare outline: its 46 points (spans; x across, y up) and the form's 58 triangles */
  function floodSilOf(LB) {
    var pose = LB.P.pose(), body = new Float64Array(3), v = new Float64Array(46 * 3), tri = LB.flexKind('gull').tri, i;
    LB.cycle('gull', FL_FLARE_PH, { k: 1, D: 0 }, pose, body);
    LB.flexOf('gull', pose, v);
    var sp = Math.sin(FL_PITCH * Math.PI / 180), cp = Math.cos(FL_PITCH * Math.PI / 180), x = new Float64Array(46), y = new Float64Array(46);
    for (i = 0; i < 46; i++) { x[i] = -v[3 * i + 1]; y[i] = v[3 * i] * sp + v[3 * i + 2] * cp; }
    return { x: x, y: y, tri: tri.slice(), n: tri.length / 3 };
  }
  /* the y range (spans) a triangle covers at x, into out[0..1]; false where it misses x */
  function floodTriAt(S, t, X, out) {
    var lo = Infinity, hi = -Infinity, e, a, b;
    for (e = 0; e < 3; e++) {
      a = S.tri[3 * t + e]; b = S.tri[3 * t + (e + 1) % 3];
      var xa = S.x[a], xb = S.x[b];
      if ((xa - X) * (xb - X) > 0 || xa === xb) continue;
      var y = S.y[a] + (S.y[b] - S.y[a]) * (X - xa) / (xb - xa);
      if (y < lo) lo = y; if (y > hi) hi = y;
    }
    if (!(hi >= lo)) return false;
    out[0] = lo; out[1] = hi; return true;
  }
  /* the band (device px about the row's line, y up) that a row of span s px, its birds FL_P s apart, covers at every x:
     one period sampled at 1/4 px and at each outline breakpoint, each sample's union of intervals intersected with the
     band so far; the widest piece left, eroded by e px */
  function floodBand(S, s, e) {
    var per = FL_P * s, xs = [], i, k, t, I = [-Infinity, Infinity], cur = [I], tmp = [0, 0];
    for (i = 0; i * 0.25 < per; i++) xs.push(i * 0.25);
    for (i = 0; i < 46; i++) { var b = ((S.x[i] * s) % per + per) % per; xs.push(b - 1e-6, b + 1e-6); }
    var K = Math.ceil(0.5 / FL_P) + 1;
    for (var j = 0; j < xs.length; j++) {
      var X = xs[j], U = [];
      for (k = -K; k <= K; k++) {
        var lx = (X - k * per) / s;
        if (lx < -0.51 || lx > 0.51) continue;
        for (t = 0; t < S.n; t++) if (floodTriAt(S, t, lx, tmp)) U.push([tmp[0] * s, tmp[1] * s]);
      }
      U.sort(function (p, q) { return p[0] - q[0]; });
      var M = [];
      for (i = 0; i < U.length; i++) { var m = M[M.length - 1]; if (m && U[i][0] <= m[1]) { if (U[i][1] > m[1]) m[1] = U[i][1]; } else M.push(U[i].slice()); }
      var nx = [];
      for (i = 0; i < cur.length; i++) for (k = 0; k < M.length; k++) {
        var lo = Math.max(cur[i][0], M[k][0]), hi = Math.min(cur[i][1], M[k][1]);
        if (hi > lo) nx.push([lo, hi]);
      }
      cur = nx;
      if (!cur.length) return null;
    }
    var best = null;
    for (i = 0; i < cur.length; i++) if (!best || cur[i][1] - cur[i][0] > best[1] - best[0]) best = cur[i];
    return best[1] - best[0] > 2 * e ? [best[0] + e, best[1] - e] : null;
  }
  /* the lattice for a window (device px) and the name's line ny: the smallest span whose rows and birds fit the count
     (at most aim birds), proved; null if none does */
  function floodLattice(S, W, H, ny, aim) {
    var e = FL_ERODE + FL_JIT, s, band, step, up, dn, per, cols;
    for (s = Math.max(W, H) * 0.6; s < Math.max(W, H) * 12; s *= 1.06) {
      band = floodBand(S, s, e);
      if (!band) continue;
      step = band[1] - band[0];
      up = Math.ceil(ny / step) + 1; dn = Math.ceil((H - ny) / step) + 1;   // (one cell past each edge)
      per = FL_P * s; cols = Math.floor((W + s) / per) + 2;
      if ((up + dn) * cols <= aim) return { s: s, flBand: band, step: step, flUp: up, flDn: dn, flPer: per, flCols: cols, n: (up + dn) * cols };
    }
    return null;
  }
  /* the settled birds, seeded: the rows above the name (their eroded bands' bottom on ny, then stacked up) and below (top
     on ny, stacked down), each row's phase from the stream, each bird moved by at most FL_JIT px. Screen y is down: a
     row whose line is at yl covers [yl - band[1], yl - band[0]] */
  function floodSettled(seed, L, W, ny) {
    var st = seed >>> 0, out = [], r, c;
    function rnd() {
      st = (st + 0x6D2B79F5) >>> 0;
      var z = st;
      z = Math.imul(z ^ (z >>> 15), z | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    }
    for (r = 0; r < L.flUp + L.flDn; r++) {
      var above = r < L.flUp, i = above ? r : r - L.flUp;
      var yl = above ? ny - i * L.step + L.flBand[0] : ny + i * L.step + L.flBand[1];   // (the row's line: its band's edge on the seam, then a step a row)
      var x0 = W / 2 - (L.flCols - 1) / 2 * L.flPer + (rnd() - 0.5) * L.flPer;
      for (c = 0; c < L.flCols; c++) {
        var jr = FL_JIT * Math.sqrt(rnd()), ja = rnd() * 2 * Math.PI;
        out.push({ x: x0 + c * L.flPer + jr * Math.cos(ja), y: yl + jr * Math.sin(ja), s: L.s, row: r, flAbove: above, flRing: i });
      }
    }
    return out;
  }
