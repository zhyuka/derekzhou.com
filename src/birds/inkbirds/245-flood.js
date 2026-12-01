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
  /* the band (spans about the row's line, y up) that a row of birds FL_P spans apart covers at every x: one period
     sampled every 1/36000 span (1/4 device px at spans up to 9000 px) and at each outline breakpoint, each sample's
     union of intervals intersected with the band so far; the widest piece left. A pure function of the wing model: its
     value is FL_BAND below, made again by test/unit/flood.mjs */
  function floodBandSpans(S, res) {
    var xs = [], i, k, t, cur = [[-Infinity, Infinity]], tmp = [0, 0];
    for (i = 0; i * res < FL_P; i++) xs.push(i * res);
    for (i = 0; i < 46; i++) { var b = (S.x[i] % FL_P + FL_P) % FL_P; xs.push(b - 1e-9, b + 1e-9); }
    var K = Math.ceil(0.5 / FL_P) + 1;
    for (var j = 0; j < xs.length; j++) {
      var X = xs[j], U = [];
      for (k = -K; k <= K; k++) {
        var lx = X - k * FL_P;
        if (lx < -0.51 || lx > 0.51) continue;
        for (t = 0; t < S.n; t++) if (floodTriAt(S, t, lx, tmp)) U.push([tmp[0], tmp[1]]);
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
    var best = cur[0];
    for (i = 1; i < cur.length; i++) if (cur[i][1] - cur[i][0] > best[1] - best[0]) best = cur[i];
    return best;
  }
  var FL_BAND = [-0.028749, 0.033867], FL_YMAX = 0.042528;   // (FL_YMAX: the outline's top, its head side: test/unit/flood.mjs)   // floodBandSpans(floodSilOf(LB), 1 / 36000), rounded inward to 1e-6 (test/unit/flood.mjs)
  /* the lattice for a window (device px) and the name's line ny: the smallest span whose rows and birds fit aim, its
     band eroded by FL_ERODE + FL_JIT px. The rows above the name are turned head down (toward the name): their band is
     the mirror, -hi .. -lo */
  function floodLattice(W, H, ny, aim) {
    var e = FL_ERODE + FL_JIT, s;
    for (s = Math.max(W, H) * 0.6; s < Math.max(W, H) * 12; s *= 1.04) {
      var lo = FL_BAND[0] * s + e, hi = FL_BAND[1] * s - e, step = hi - lo;
      if (step < 8) continue;
      var up = Math.ceil(ny / step) + 1, dn = Math.ceil((H - ny) / step) + 1, per = FL_P * s, cols = Math.floor((W + s) / per) + 2;
      if ((up + dn) * cols <= aim) return { s: s, flBand: [lo, hi], flBandA: [-hi, -lo], step: step, flUp: up, flDn: dn, flPer: per, flCols: cols, n: (up + dn) * cols };
    }
    return null;
  }
  function floodRnd(seed) {   // the flood's own stream (on the visit's seed): no Math.random, no clock
    var st = seed >>> 0;
    return function () {
      st = (st + 0x6D2B79F5) >>> 0;
      var z = st;
      z = Math.imul(z ^ (z >>> 15), z | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* the settled birds, seeded: the rows above the name (head down, their bands' bottom on ny, then stacked up) and
     below (head up, top on ny, stacked down), each row's phase from the stream, each bird moved by at most FL_JIT px.
     Screen y is down: a row whose line is at yl covers [yl - band[1], yl - band[0]] of its own band */
  function floodSettled(rnd, L, W, ny) {
    var out = [], r, c;
    for (r = 0; r < L.flUp + L.flDn; r++) {
      var above = r < L.flUp, i = above ? r : r - L.flUp, B = above ? L.flBandA : L.flBand;
      var yl = above ? ny - i * L.step + B[0] : ny + i * L.step + B[1];
      var x0 = W / 2 - (L.flCols - 1) / 2 * L.flPer + (rnd() - 0.5) * L.flPer;
      for (c = 0; c < L.flCols; c++) {
        var jr = FL_JIT * Math.sqrt(rnd()), ja = rnd() * 2 * Math.PI;
        out.push({ x: x0 + c * L.flPer + jr * Math.cos(ja), y: yl + jr * Math.sin(ja), s: L.s, row: r, flAbove: above, flRing: i });
      }
    }
    return out;
  }

  /* ---------------- the flood: its plan (a pure function of seed, window and camera) ---------------- */

  /* the cover curve, a cubic through (0.825, 0.12) and (0.575, 1): the share of the window that is paper at t / FL_COVER */
  function floodBez(x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var a = 0, b = 1, u = x, i;
    for (i = 0; i < 40; i++) { u = (a + b) / 2; var bx = 3 * (1 - u) * (1 - u) * u * 0.825 + 3 * (1 - u) * u * u * 0.575 + u * u * u; if (bx < x) a = u; else b = u; }
    return 3 * (1 - u) * (1 - u) * u * 0.12 + 3 * (1 - u) * u * u + u * u * u;
  }
  function floodBezAt(y) {   // the time share at which the curve reaches y
    var a = 0, b = 1, i;
    for (i = 0; i < 40; i++) { var m = (a + b) / 2; if (floodBez(m) < y) a = m; else b = m; }
    return (a + b) / 2;
  }
  var FL_NF = 16, FL_K0 = 1.15, FL_P0 = 25 * Math.PI / 180, FL_PF = FL_PITCH * Math.PI / 180, FL_FLARE_MS = 260;
  /* the plan: seed, the window (device px), dpr, the name's centre and the link's (device px). Instances of FL_NF
     floats: the centre at the start and the end (device px, y down), the span at the start and the end, t0, t1 (ms);
     the heading at the start and the end, the pitch at the start and flared; the beat (Hz) and its phase, the glide from,
     the flare from. The far (F) and middle (M) flocks first, then the settled rows outermost first (the later drawn
     over the earlier) */
  function floodPlan(seed, W, H, dpr, nm, lk) {
    var rnd = floodRnd(seed), cw = W / dpr, ph = Math.max(0, Math.min(1, (cw - 390) / (1440 - 390)));
    var L = floodLattice(W, H, nm.y, 40);
    if (!L) return null;
    var vcap = (0.9 - 0.3 * ph) * W / 1000;   // (device px a ms: 0.9 window widths a second on a phone, 0.6 on a laptop)
    var nF = Math.round(130 + 70 * ph), nM = Math.round(80 + 30 * ph), birds = [], i, room = FL_NMAX - L.n;
    if (nF + nM > room) { nF = Math.round(room * nF / (nF + nM)); nM = room - nF; }   // (the settled first: they are the cover)
    var side = lk && lk.x < W / 2 ? -1 : 1;
    function flock(n, ta, tb, s0a, s0b, sideBias) {
      for (var j = 0; j < n; j++) {
        var s0 = (s0a + (s0b - s0a) * rnd()) * dpr, m = 0.6 * s0, x0, y0, q = rnd();
        if (q < 0.5) {   // over a side edge (sideBias of them on the click's side)
          var sd = rnd() < sideBias ? side : -side;
          x0 = sd < 0 ? -m : W + m; y0 = H * (0.08 + 0.84 * rnd());
        } else { x0 = W * (0.05 + 0.9 * rnd()); y0 = q < 0.8 ? -m : H + m; }   // (over the top, or under the bottom)
        var x1 = nm.x + (x0 - nm.x) * 0.12, y1 = nm.y + (y0 - nm.y) * 0.12, d = Math.hypot(x1 - x0, y1 - y0);
        var t0 = ta + (tb - ta) * rnd(), dur = 2 * d / (0.96 * vcap), hd = Math.atan2(-(x1 - x0), -(y1 - y0));
        var hz = (2.2 + 0.4 * rnd()) * (1 + 0.03 * (2 * rnd() - 1));
        birds.push([x0, y0, x1, y1, s0, s0 * 0.12, t0, t0 + dur, hd, hd, 0.2, 0.2, hz, rnd(), 1e9, 1e9]);
      }
    }
    flock(nF, 120, 900, 34, 70, 0.65);
    flock(nM, 200, 1000, 70, 150, 0.5);
    /* the settled rows ride the curve: each row's leading edge (its band's side toward the name) at the front, the
       share C(t) of the way from beyond the edge to the name's line, until it is home. A bird starts wholly beyond the
       edge (its head side, FL_YMAX, past it) FL_K0 nearer (larger, further from the name) and shrinks to its place;
       its way along is e = (reach C - D (1 - C)^4 + D) / (its own + D): its leading edge at the front, born just beyond the
       edge (the shader's front mode: the beat < 0; aD.y = reach / (its own + D), aD.z = D / (its own + D)) */
    var S = floodSettled(rnd, L, W, nm.y), e = FL_ERODE + FL_JIT;
    for (var pass = 0; pass < 2; pass++) for (var j = 0; j < S.length; j++) {
      var b = S[j], up = b.flAbove;
      if (pass === 0 ? b.flRing < 2 : b.flRing >= 2) continue;   // (the outer rows first: the inner drawn over them)
      var s0 = b.s * FL_K0, x0 = nm.x + (b.x - nm.x) * FL_K0, D = (FL_YMAX - FL_BAND[1]) * s0 + e + 2;
      var reach = up ? nm.y : H - nm.y, Lk = reach - b.flRing * L.step;   // (its leading edge's place, from its edge)
      var y0 = up ? -FL_YMAX * s0 - 2 : H + FL_YMAX * s0 + 2, hd = up ? Math.PI : 0;
      var gy = Lk + D > 1 ? reach / (Lk + D) : 1e6, gz = Lk + D > 1 ? D / (Lk + D) : 0;   // (home beyond the edge: there from the start, never seen)
      birds.push([x0, y0, b.x, b.y, s0, b.s, 0, FL_COVER, hd, hd, FL_P0, FL_PF, -1, gy, gz, 0]);
    }
    var inst = new Float32Array(birds.length * FL_NF);
    for (i = 0; i < birds.length; i++) for (var f = 0; f < FL_NF; f++) inst[i * FL_NF + f] = birds[i][f];
    return { n: birds.length, inst: inst, L: L, settled: S.length, vcap: vcap, hold: FL_COVER * floodBezAt(0.35) };
  }

  /* ---------------- the flood: its pass (one instanced draw) ---------------- */

  /* the pose table: the gull's flexing form at 64 beat phases, the glide and the flare (46 points x 66 rows, RGBA32F,
     ~48 KB), baked once as the module is made; the form's 58 triangles and which of each one's edges are its outline
     written into the vertex shader */
  var FL_TOPO = (function () {
    var F = LB.flexKind('gull'), T = F.tri, nT = T.length / 3, E = {}, i, j, tri = [], bnd = [];
    function key(a, b) { return a < b ? a + '_' + b : b + '_' + a; }
    for (i = 0; i < nT; i++) for (j = 0; j < 3; j++) { var k = key(T[3 * i + j], T[3 * i + (j + 1) % 3]); E[k] = (E[k] || 0) + 1; }
    for (i = 0; i < nT; i++) {
      var o = 0;
      for (j = 0; j < 3; j++) if (E[key(T[3 * i + j], T[3 * i + (j + 1) % 3])] === 1) o |= 1 << j;
      tri.push(T[3 * i], T[3 * i + 1], T[3 * i + 2]); bnd.push(o);
    }
    return 'const int FL_TRI[' + tri.length + '] = int[' + tri.length + '](' + tri.join(', ') + ');\nconst int FL_BND[' + nT + '] = int[' + nT + '](' + bnd.join(', ') + ');\n';
  })();
  function floodPoses() {
    var pose = LB.P.pose(), body = new Float64Array(3), v = new Float64Array(46 * 3), out = new Float32Array(46 * 66 * 4), r, i;
    for (r = 0; r < 66; r++) {
      LB.cycle('gull', r < 64 ? r / 64 : FL_FLARE_PH, { k: 1, D: 0 }, pose, body);
      LB.flexOf('gull', pose, v);
      for (i = 0; i < 46; i++) { out[(r * 46 + i) * 4] = v[3 * i]; out[(r * 46 + i) * 4 + 1] = v[3 * i + 1]; out[(r * 46 + i) * 4 + 2] = v[3 * i + 2]; }
    }
    return out;
  }
  var VS_FLOOD = HOST.glsl.HEAD + FL_TOPO + `@glsl vs-flood`, FS_FLOOD = HOST.glsl.HEAD + `@glsl fs-flood`;
  var FLD = { prog: null, broken: false, vao: null, vbo: null, tex: null, n: 0, on: false, unit: 7, samp: false, posed: false };
  function floodProgram() { if (!FLD.prog && !FLD.broken) FLD.prog = HOST.program(VS_FLOOD, FS_FLOOD, 'flood'); }
  function floodBoot() {
    if (FLD.vao) return;
    FLD.vao = gl.createVertexArray(); FLD.vbo = gl.createBuffer();
    gl.bindVertexArray(FLD.vao); gl.bindBuffer(GL_ARRAY_BUFFER, FLD.vbo);
    var one = new Float32Array(FL_NMAX * FL_NF); one[0 * FL_NF + 6] = 1e9; one[4] = one[5] = 1;   // (one bird that never comes: the warm's)
    gl.bufferData(GL_ARRAY_BUFFER, one, GL_DYNAMIC_DRAW);
    for (var i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, GL_FLOAT, false, FL_NF * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); gl.bindBuffer(GL_ARRAY_BUFFER, null);
    FLD.tex = gl.createTexture(); gl.activeTexture(GL_TEXTURE0 + FLD.unit); gl.bindTexture(GL_TEXTURE_2D, FLD.tex);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    gl.texStorage2D(GL_TEXTURE_2D, 1, GL_RGBA32F, 46, 66);   // (filled once the program is linked, after the show: floodReady)
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    if (HOST.warm && FLD.prog) HOST.warm({ n: 'birds.flood', p: FLD.prog, vao: FLD.vao, mode: 4, cnt: 3 * FL_TOPO_N, inst: 1, bl: [GL_ONE, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE] });
  }
  var FL_TOPO_N = LB.flexKind('gull').tri.length / 3;
  /* ready: linked and warmed (never compiled in the click's frame: the host's lateReady) */
  function floodReady() {
    if (FLD.broken || FORCED || HOST.reduced()) return false;
    floodProgram();
    var r = HOST.linked(FLD.prog);
    if (r !== true) { if (r === false && FLD.prog.u && !FLD.prog.ok) FLD.broken = true; return false; }
    if (!FLD.vao) floodBoot();
    if (!FLD.posed) {   // (the pose table baked once, never before the show)
      gl.activeTexture(GL_TEXTURE0 + FLD.unit); gl.bindTexture(GL_TEXTURE_2D, FLD.tex);
      gl.texSubImage2D(GL_TEXTURE_2D, 0, 0, 0, 46, 66, GL_RGBA, GL_FLOAT, floodPoses(), 0);
      gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0); FLD.posed = true;
    }
    return true;
  }
  /* the click: the plan built (window and name in device px) and its instances uploaded once */
  function floodStart(seed, nm, lk) {
    if (!floodReady()) return false;
    HOST.view(VW);
    var k = VW.outW / Math.max(1, W), P = floodPlan(seed, VW.outW, VW.outH, k, { x: nm.x * k, y: nm.y * k }, lk ? { x: lk.x * k, y: lk.y * k } : null);
    if (!P) return false;
    gl.bindBuffer(GL_ARRAY_BUFFER, FLD.vbo); gl.bufferSubData(GL_ARRAY_BUFFER, 0, P.inst, 0, P.n * FL_NF); gl.bindBuffer(GL_ARRAY_BUFFER, null);
    FLD.n = P.n; FLD.on = true;
    /* the birds on the words leap: each perched bird startles (its own startle and take-off, 264), rippling out from
       the link, 40 ms apart (the perches' feet and the link in CSS px) */
    if (lk) {
      var row = PERCHED.filter(function (o) { return o.st === 'perch' && o.P; }).sort(function (a, c) { return Math.abs(a.P.foot[0] - lk.x) - Math.abs(c.P.foot[0] - lk.x); });
      for (var i = 0; i < row.length; i++) row[i].P.startleT = t + 0.04 * i;
    }
    return P;
  }
  /* a frame of it: 3 uniforms, 1 draw, no upload */
  function floodDraw(T) {
    if (!FLD.on || !FLD.n) return;
    var P = FLD.prog, u = P.u;
    HOST.target();
    gl.useProgram(P.p);
    if (!FLD.samp) { gl.uniform1i(u.uPose, FLD.unit); FLD.samp = true; }
    var eb = HOST.floodEbb ? HOST.floodEbb() : null, k = VW.outW / Math.max(1, W);   // (the ebb: the name's centre and the hole's radius, CSS px)
    gl.uniform2f(u.uOut, VW.outW, VW.outH); gl.uniform1f(u.uT, T);
    gl.uniform3f(u.uEbb, eb ? eb[0] * k : 0, eb ? eb[1] * k : 0, eb ? eb[2] * k : 0);
    gl.activeTexture(GL_TEXTURE0 + FLD.unit); gl.bindTexture(GL_TEXTURE_2D, FLD.tex); gl.activeTexture(GL_TEXTURE0);
    gl.bindVertexArray(FLD.vao);
    gl.disable(GL_DEPTH_TEST); gl.disable(GL_CULL_FACE); gl.depthMask(false);
    gl.enable(GL_BLEND); gl.blendFuncSeparate(GL_ONE, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE);
    gl.drawArraysInstanced(4, 0, 3 * FL_TOPO_N, FLD.n);
    gl.disable(GL_BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
    gl.activeTexture(GL_TEXTURE0 + FLD.unit); gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
  }
  function floodLost() { FLD.prog = null; FLD.vao = null; FLD.vbo = null; FLD.tex = null; FLD.on = false; FLD.n = 0; FLD.broken = false; FLD.samp = false; FLD.posed = false; floodProgram(); }
