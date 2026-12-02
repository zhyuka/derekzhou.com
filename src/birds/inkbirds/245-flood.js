  /* ---------------- the flood: over the shoulder (work-flood; docs/birds.md, THE FLOOD) ---------------- */

  /* The Work click lets the bird on "Work" go and its call runs through the birds in view (264); then the world's own
     birds come: a flock of the sky's own kind sweeps in from the click's side with a wave of turning birds rolling
     through it, a skein (or a heron) crosses the other way, geese and gulls overtake from behind the eye over the top
     edge, two or three come so close a wing crosses the glass, and the last, the hero, brakes and flares in front of the
     eye until its wing root is the whole window: the page's paper, by distance alone (the page's light, (0.6 m / d)^2
     on facets facing the eye), and /work is printed on that paper.

     The plan is a pure function of the flood's substream, the window, the sky's class, the link's box and the camera
     at the click (no clock, no DOM, no state, no Math.random): every bird a closed-form path in metres in the level
     frame L at the click (origin the eye, x right, y up, z the view's heading on the level), two cubics in time with
     lines before, between and after them (C1), in story seconds from the click; the eye flies on at its own velocity
     (c(t) = vc t, its heading held). The pass (vs-flood) poses each bird from the kinds' pose table (64 beat phases, the
     glide and the flare) along its way through the air, banked as it turns, and projects it through the camera; floodAt
     below is its CPU mirror, line for line, for the tests and tools/birds/flood-frames.mjs. */
  var FL_TC = 1.4, FL_NF = 48, FL_NEAR = 64, FL_NMAX = 600;   // s the cover (a first flood); floats a bird; the near range's ids at most; birds at most
  var FL_KINDS = ['gull', 'goose', 'crow', 'ibis', 'heron'];
  var FL_V = { gull: 12, goose: 16.7, crow: 12, ibis: 14, heron: 10 };   // m/s through the air (goose and gull: doi:10.1371/journal.pbio.0050197)
  /* flap-glide bouts: beats [min, max], then a glide of [min, max] s; null: continuous */
  var FL_BOUT = { gull: [2, 4, 0.3, 0.8], crow: [4, 8, 0.2, 0.4], ibis: [3, 6, 0.3, 0.6], goose: null, heron: null };
  /* the cast by the sky's class (LIFE's kinds; no crows or ibis at night) */
  var FL_CAST = {
    glow: { flock: [['crow', 60], ['gull', 40]], other: [['skein', 55], ['ibis', 15], ['heron', 30]], over: [['goose', 70], ['gull', 30]], close: ['goose', 'gull', 'ibis'], hero: [['goose', 50], ['gull', 50]] },
    blue: { flock: [['crow', 75], ['gull', 25]], other: [['skein', 60], ['ibis', 15], ['heron', 25]], over: [['goose', 70], ['gull', 30]], close: ['goose', 'gull', 'ibis'], hero: [['goose', 50], ['gull', 50]] },
    first: { flock: [['crow', 70], ['gull', 30]], other: [['skein', 80], ['heron', 20]], over: [['goose', 70], ['gull', 30]], close: ['goose', 'gull'], hero: [['goose', 60], ['gull', 40]] },
    moon: { flock: [['gull', 1]], other: [['skein', 70], ['heron', 30]], over: [['goose', 70], ['gull', 30]], close: ['goose', 'gull'], hero: [['goose', 70], ['gull', 30]] }
  };
  var FG = { flock: 0, other: 1, over: 2, herald: 3, close: 4, hero: 5 };
  var FL_WHIFF = 0.25;   // a flood in four: one goose of the skein whiffles (https://en.wikipedia.org/wiki/Whiffling); 0 turns it off
  var FL_PAGE_D = 0.6;   // m: the page's light, (FL_PAGE_D / d)^2 on a facet facing the eye
  var FL_GLIDE_PX = 0.2;
  var FL_ZN = 0.06;   // m: a corner nearer the eye is seen as if this far along its own offset (no cut at a near plane, so no triangle pops as it crosses one); a triangle all of whose corners are nearer is none   // a bird glides once its image spans this share of the window's short side (WCAG 2.3.1)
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
  function flPick(r, tab) { var s = 0, i; for (i = 0; i < tab.length; i++) s += tab[i][1]; var x = r() * s; for (i = 0; i < tab.length; i++) { x -= tab[i][1]; if (x < 0) return tab[i][0]; } return tab[tab.length - 1][0]; }
  function flU(r, a, b) { return a + (b - a) * r(); }
  function flSpan(kind, r) { return B_SPAN * SORTS[kind].size * MODEL_K * (1 + SIZE_VAR * (2 * r() - 1)); }
  function flSm(a, b, x) { var u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }

  /* ---- the view: the camera at the click in L (its basis r, u, f; its velocity vc, m/s), the window (device px) ---- */
  /* V: { W, H, dpr, tanX, tanY, r, u, f, vc, ground (m, the land's height under the flock's way, in L) }; a point p of L
     at story time t seen: q = p - vc t; (X, Y) device px, Y up as gl_FragCoord; z its depth */
  function flProj(V, q, o) {
    var z = q[0] * V.f[0] + q[1] * V.f[1] + q[2] * V.f[2], zc = Math.max(z, FL_ZN);   // (a corner nearer than FL_ZN seen as if FL_ZN off, along its own offset: the pass's own)
    o[0] = V.W / 2 + (V.W / 2) / V.tanX * (q[0] * V.r[0] + q[1] * V.r[1] + q[2] * V.r[2]) / zc;
    o[1] = V.H / 2 + (V.H / 2) / V.tanY * (q[0] * V.u[0] + q[1] * V.u[1] + q[2] * V.u[2]) / zc;
    o[2] = z; return o;
  }
  /* the ray (unit, in L) through a window point (device px, Y up) */
  function flRay(V, X, Y) {
    var a = (2 * X / V.W - 1) * V.tanX, b = (2 * Y / V.H - 1) * V.tanY, o = [0, 0, 0], i;
    for (i = 0; i < 3; i++) o[i] = V.f[i] + a * V.r[i] + b * V.u[i];
    var l = Math.hypot(o[0], o[1], o[2]); return [o[0] / l, o[1] / l, o[2] / l];
  }
  /* the four side planes of the view (unit normals in L, inward): a sphere of radius rho at q touches the view when
     every n.q >= -rho */
  function flPlanes(V) {
    var P = [], s, k;
    for (s = -1; s <= 1; s += 2) {
      var n = [0, 0, 0], m = [0, 0, 0];
      for (k = 0; k < 3; k++) { n[k] = V.f[k] * V.tanX - s * V.r[k]; m[k] = V.f[k] * V.tanY - s * V.u[k]; }
      var ln = Math.hypot(n[0], n[1], n[2]), lm = Math.hypot(m[0], m[1], m[2]);
      P.push([n[0] / ln, n[1] / ln, n[2] / ln], [m[0] / lm, m[1] / lm, m[2] / lm]);
    }
    return P;
  }

  /* ---- a bird's path: two cubics in time, C1 lines before, between and after (the shader's own sums) ---- */
  /* b: the bird's FL_NF floats (see floodPack). pos, vel, acc out (L, m, m/s, m/s^2) */
  function flPath(b, o, t, pos, vel, acc) {
    var t0 = b[o + 3], t1 = b[o + 7], t2 = b[o + 11], t3 = b[o + 15], k, D, u, w;
    if (t < t0 || (t >= t1 && t < t2) || t >= t3 || t1 <= t0) {
      var base, v0i, v1i, tr, Dd;
      if (t < t0) { base = o; v0i = o; v1i = o + 4; tr = t0; Dd = t1 - t0; }
      else if (t < t2) { base = o + 12; v0i = o + 8; v1i = o + 12; tr = t1; Dd = t1 - t0; }
      else { base = o + 28; v0i = o + 24; v1i = o + 28; tr = t3; Dd = t3 - t2; }
      for (k = 0; k < 3; k++) { var vk = 3 * (b[v1i + k] - b[v0i + k]) / Dd; vel[k] = vk; pos[k] = b[base + k] + vk * (t - tr); acc[k] = 0; }
      return;
    }
    var c = t < t1 ? o : o + 16; D = t < t1 ? t1 - t0 : t3 - t2; u = (t - (t < t1 ? t0 : t2)) / D; w = 1 - u;
    for (k = 0; k < 3; k++) {
      var p0 = b[c + k], p1 = b[c + 4 + k], p2 = b[c + 8 + k], p3 = b[c + 12 + k];
      pos[k] = w * w * w * p0 + 3 * w * w * u * p1 + 3 * w * u * u * p2 + u * u * u * p3;
      vel[k] = (3 * w * w * (p1 - p0) + 6 * w * u * (p2 - p1) + 3 * u * u * (p3 - p2)) / D;
      acc[k] = (6 * w * (p2 - 2 * p1 + p0) + 6 * u * (p3 - 2 * p2 + p1)) / (D * D);
    }
  }

  /* ---- the bird's floats (12 x vec4) ----
     0 P0 t0 | 1 P1 t1 | 2 P2 t2 | 3 P3 t3          the first cubic on [t0, t1] (P), its points' times
     4 Q0 kind | 5 Q1 span | 6 Q2 birth | 7 Q3 group  the second on [t2, t3] (Q: Q0 on the line from P3); kind, span (m)
     8 rate (Hz), phase at 0, bout (s; 0 continuous), flap share
     9 glide from (s), pitch (rad, nose up), pitch from, pitch full (s)
     10 roll at (s), roll (rad, + right wing down), whiffle at (s; the hero: let go at), trim seed
     11 bank trim (rad), arm trim, retire (s), flare (the flare row's most) */
  var FL_FAR = 1e9;
  function floodPack(B, i, d) {
    var o = i * FL_NF, k;
    for (k = 0; k < 3; k++) { B[o + k] = d.P[0][k]; B[o + 4 + k] = d.P[1][k]; B[o + 8 + k] = d.P[2][k]; B[o + 12 + k] = d.P[3][k];
      B[o + 16 + k] = d.Q[0][k]; B[o + 20 + k] = d.Q[1][k]; B[o + 24 + k] = d.Q[2][k]; B[o + 28 + k] = d.Q[3][k]; }
    B[o + 3] = d.t[0]; B[o + 7] = d.t[1]; B[o + 11] = d.t[2]; B[o + 15] = d.t[3];
    B[o + 19] = FL_KINDS.indexOf(d.kind); B[o + 23] = d.span; B[o + 27] = d.birth; B[o + 31] = d.g;
    B[o + 32] = d.rate; B[o + 33] = d.ph; B[o + 34] = d.bout; B[o + 35] = d.flap;
    B[o + 36] = d.glide; B[o + 37] = d.pitch; B[o + 38] = d.pf; B[o + 39] = d.pF;
    B[o + 40] = d.rollT; B[o + 41] = d.roll; B[o + 42] = d.whiff; B[o + 43] = d.seed;
    B[o + 44] = d.trimB; B[o + 45] = d.trimA; B[o + 46] = d.retire; B[o + 47] = d.flare;
  }
  /* a path as one line (p at time ta, velocity v): the cubics' points on it */
  function flLine(d, p, v, ta) {
    var P = [], k, j;
    for (j = 0; j < 4; j++) { var q = []; for (k = 0; k < 3; k++) q.push(p[k] + v[k] * (j / 3)); P.push(q); }
    d.P = P; d.Q = P.map(function (q) { return q.slice(); }); d.t = [ta, ta + 1, FL_FAR, FL_FAR + 1];
  }
  /* a cubic on [ta, tb] from p (velocity v0) to p3 (velocity v1); lines before and after */
  function flCubic(d, p, v0, p3, v1, ta, tb) {
    var D = tb - ta, P = [p.slice(), [], [], p3.slice()], k;
    for (k = 0; k < 3; k++) { P[1][k] = p[k] + v0[k] * D / 3; P[2][k] = p3[k] - v1[k] * D / 3; }
    d.P = P; d.Q = P.map(function (q) { return q.slice(); }); d.t = [ta, tb, FL_FAR, FL_FAR + 1];
  }
  /* the second cubic after the first: on [ta, tb] (ta past the first's end, on its line) to p3 with velocity v1 */
  function flCubic2(d, ta, tb, p3, v1) {
    var t1 = d.t[1], D1 = d.t[1] - d.t[0], D = tb - ta, v0 = [], q0 = [], Q = [], k;
    for (k = 0; k < 3; k++) { v0[k] = 3 * (d.P[3][k] - d.P[2][k]) / D1; q0[k] = d.P[3][k] + v0[k] * (ta - t1); }
    Q.push(q0, [], [], p3.slice());
    for (k = 0; k < 3; k++) { Q[1][k] = q0[k] + v0[k] * D / 3; Q[2][k] = p3[k] - v1[k] * D / 3; }
    d.Q = Q; d.t[2] = ta; d.t[3] = tb;
  }
  /* a relative path (in the eye's frame of motion: q = p - vc t) as a world path: a cubic's points each moved by the
     eye's place at its own third */
  function flWorld(d, vc) {
    var k, j;
    for (j = 0; j < 4; j++) for (k = 0; k < 3; k++) {
      d.P[j][k] += vc[k] * (d.t[0] + (d.t[1] - d.t[0]) * j / 3);
      if (d.t[2] < FL_FAR) d.Q[j][k] += vc[k] * (d.t[2] + (d.t[3] - d.t[2]) * j / 3);
      else d.Q[j][k] = d.P[j][k];
    }
  }

  /* ---- the attitude and the pose (the shader's own sums) ---- */
  var FL_ROLL = [0.25, 0.15, 0.30], FL_BH = 0.15, FLQ0 = [0, 0, 0], FLQ1 = [0, 0, 0], FLQ2 = [0, 0, 0];   // s: a wave bird's roll in, held, out (doi:10.1007/s00265-015-1891-3)
  function flTrim(seed, t, a, b) {   // two slow sines (0.35-0.9 Hz) of the bird's own; SD 0.707 of the amplitude
    var f1 = 0.35 + 0.55 * ((seed * a) % 1), f2 = 0.35 + 0.55 * ((seed * b + 0.5) % 1), s1 = (seed * 13.7) % 1, s2 = (seed * 29.3) % 1;
    return 0.6 * Math.sin(TAU * (f1 * t + s1 + a)) + 0.8 * Math.sin(TAU * (f2 * t + s2 + b));
  }
  function flRollEnv(T, t) {
    if (t < T || T >= FL_FAR) return 0;
    var u = t - T;
    return u < FL_ROLL[0] ? flSm(0, FL_ROLL[0], u) : u < FL_ROLL[0] + FL_ROLL[1] ? 1 : 1 - flSm(FL_ROLL[0] + FL_ROLL[1], FL_ROLL[0] + FL_ROLL[1] + FL_ROLL[2], u);
  }
  /* the bird's frame at t (forward, left, up: unit, in L) and its pose's mix: { f, l, u, ph, g, trim, fl } */
  function flAttitude(b, o, t, tw, pos, vel, acc, A) {
    var vh2 = vel[0] * vel[0] + vel[2] * vel[2], vl = Math.sqrt(vh2 + vel[1] * vel[1]), f = [vel[0] / vl, vel[1] / vl, vel[2] / vl];
    /* the turn read off the way over +-0.15 s (its velocity's change): the bank continuous where a cubic meets a line */
    flPath(b, o, t + FL_BH, FLQ0, FLQ1, FLQ2); var ax = FLQ1[0], az = FLQ1[2]; flPath(b, o, t - FL_BH, FLQ0, FLQ1, FLQ2); ax = (ax - FLQ1[0]) / (2 * FL_BH); az = (az - FLQ1[2]) / (2 * FL_BH);
    var psiDot = vh2 > 1e-6 ? (vel[2] * ax - vel[0] * az) / vh2 : 0;
    var seed = b[o + 43], hero = b[o + 47] >= 1;
    var phi = Math.atan(Math.sqrt(vh2) * psiDot / G);
    phi = Math.max(-70 * DEG, Math.min(70 * DEG, phi)) + b[o + 44] * flTrim(seed, tw, 0.31, 0.77);
    var re = flRollEnv(b[o + 40], t); phi = phi * (1 - re) + b[o + 41] * re;   // (the wave's roll: up to 80 deg, the one exception)
    if (!hero && b[o + 42] < FL_FAR && t > b[o + 42]) { var uw = Math.min(1, (t - b[o + 42]) / 0.7); phi += 160 * DEG * 0.5 * (1 - Math.cos(TAU * uw)); }
    var pk = b[o + 37] * flSm(b[o + 38], b[o + 39], t) * (hero ? 1 - flSm(b[o + 42], b[o + 42] + 0.15, t) : 1);
    if (hero) phi *= 1 - flSm(b[o + 38], b[o + 39], t) * (1 - flSm(b[o + 42], b[o + 42] + 0.15, t));   // (its flare level: no bank in the hold)
    /* left: f x Y; up: left x f; pitched up by pk about left; banked by phi about forward (+: the right wing down) */
    var l = [-f[2], 0, f[0]], ll = Math.hypot(l[0], l[2]) || 1; l[0] /= ll; l[2] /= ll;
    var u = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]];
    var cp = Math.cos(pk), sp = Math.sin(pk), cb = Math.cos(phi), sb = Math.sin(phi), k;
    var f2 = [], u2 = [];
    for (k = 0; k < 3; k++) { f2[k] = f[k] * cp + u[k] * sp; u2[k] = u[k] * cp - f[k] * sp; }
    A.f = f2; A.l = []; A.u = [];
    for (k = 0; k < 3; k++) { A.l[k] = l[k] * cb + u2[k] * sb; A.u[k] = u2[k] * cb - l[k] * sb; }
    /* the wing: the beat's phase (wall time), the glide's share (the bout's, the forced glide's, the roll's), the arm's
       trim, the flare */
    A.ph = ((b[o + 33] + b[o + 32] * tw) % 1 + 1) % 1;
    var g = 0, bp = b[o + 34];
    if (bp > 0) { var ub = ((tw / bp + seed * 7.1) % 1 + 1) % 1, fs = b[o + 35], rr = Math.min(0.3, 0.15 / bp); g = flSm(fs, fs + rr, ub) * (1 - flSm(1 - rr, 1, ub)); }
    g = Math.max(g, flSm(b[o + 36], b[o + 36] + 0.15, t));
    if (b[o + 40] < FL_FAR) g = Math.max(g, flSm(b[o + 40] - 0.15, b[o + 40], t) * (1 - flSm(b[o + 40] + 0.7, b[o + 40] + 0.85, t)));
    A.g = g; A.trim = b[o + 45] * flTrim(seed, tw, 0.53, 0.19);
    A.fl = b[o + 47] * flSm(b[o + 38], b[o + 39], t) * (hero ? 1 - flSm(b[o + 42], b[o + 42] + 0.15, t) : 1);
    return A;
  }
  /* the pose table: per kind 66 rows of 46 points (body frame: x forward, y left, z up; spans): 64 beat phases, the
     glide, the flare. Rows 0-63 the beat (LB.cycle at k 1), 64 the glide (the kind's own), 65 the flare (the glide's arm
     and hand brought level and a little forward: the wing spread flat, square to the air it brakes on) */
  var FL_ROWS = 66;
  function floodPoseRow(kind, r, out, o) {
    var pose = LB.P.pose(), body = new Float64Array(3), v = new Float64Array(46 * 3), i;
    if (r < 64) LB.cycle(kind, r / 64, { k: 1, D: 0 }, pose, body);
    else {
      LB.P.glide(kind, 1, pose);
      if (r === 65) for (var s = 0; s < 2; s++) { var q = s * LB.P.NP; pose[q] -= 30; pose[q + 1] += 4; pose[q + 4] += 50; }   // (the flare: the arm level, a little forward, the hand level with it: the wing spread flat, braking)
    }
    LB.flexOf(kind, pose, v);
    for (i = 0; i < 46; i++) { out[o + 4 * i] = v[3 * i]; out[o + 4 * i + 1] = v[3 * i + 1]; out[o + 4 * i + 2] = v[3 * i + 2]; out[o + 4 * i + 3] = 0; }
  }
  function floodPoses(rows) {   // (rows: the next rows to bake, or all; the table's 330 rows x 46 x 4)
    var T = rows && rows.T || new Float32Array(FL_KINDS.length * FL_ROWS * 46 * 4), a = rows ? rows.a : 0, z = rows ? Math.min(rows.b, FL_KINDS.length * FL_ROWS) : FL_KINDS.length * FL_ROWS;
    for (var r = a; r < z; r++) floodPoseRow(FL_KINDS[(r / FL_ROWS) | 0], r % FL_ROWS, T, r * 46 * 4);
    return T;
  }
  /* a bird's 46 points posed at t (L, m) into X; false before its birth or after it retires. PT the pose table */
  var FLA = {}, FLP = [0, 0, 0], FLV = [0, 0, 0], FLC = [0, 0, 0];
  function floodAt(B, i, t, tw, PT, X) {
    var o = i * FL_NF;
    if (t < B[o + 27] || t > B[o + 46]) return false;
    flPath(B, o, t, FLP, FLV, FLC);
    var A = flAttitude(B, o, t, tw, FLP, FLV, FLC, FLA), kr = B[o + 19] * FL_ROWS, sp = B[o + 23];
    if (B[o + 31] <= FG.other) { var sd = B[o + 43]; FLP[0] += 0.3 * sp * Math.sin(TAU * (0.13 * t + sd)); FLP[1] += 0.15 * sp * Math.sin(TAU * (0.17 * t + 2 * sd)); FLP[2] += 0.3 * sp * Math.sin(TAU * (0.11 * t + 3 * sd)); }   // (each flock bird's slow wander, +-0.3 span)
    var f = A.ph * 64, r0 = Math.floor(f), r1 = (r0 + 1) % 64, w = f - r0, tr = A.trim, rt = tr >= 0 ? 0 : 32, at = Math.abs(tr), j, k;
    for (j = 0; j < 46; j++) {
      var p = [0, 0, 0];
      for (k = 0; k < 3; k++) {
        var a0 = PT[((kr + r0) * 46 + j) * 4 + k], a1 = PT[((kr + r1) * 46 + j) * 4 + k], gl = PT[((kr + 64) * 46 + j) * 4 + k], ft = PT[((kr + 65) * 46 + j) * 4 + k], tb = PT[((kr + rt) * 46 + j) * 4 + k];
        var bt = a0 + (a1 - a0) * w, gt = gl + (tb - gl) * at, q = bt + (gt - bt) * A.g;
        p[k] = q + (ft - q) * A.fl;
      }
      for (k = 0; k < 3; k++) X[3 * j + k] = FLP[k] + sp * (p[0] * A.f[k] + p[1] * A.l[k] + p[2] * A.u[k]);
    }
    return true;
  }
  /* a facet's tone (as encoded, 0-1): the ink birds' (their graded light under the night's floor, the facet's +-6 %
     step) and the page's light by its distance d and its facing c = |n.v|; the min against the paper (the shader's
     fs path, for the tools: tone0 the graded light) */
  var FL_PAPER = [253 / 255, 252 / 255, 247 / 255];
  function flLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function flEnc(c) { return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function floodTone(tone0, floor, facet, d, c, k) {
    var x = Math.max(tone0, floor) * (1 + 0.06 * (2 * ((facet * 0.618034) % 1) - 1)), G2 = (FL_PAGE_D / d) * (FL_PAGE_D / d) * c;
    return Math.min(flEnc(flLin(x) + G2 * flLin(FL_PAPER[k])), FL_PAPER[k]);
  }

  /* ---- the flock's body: a thin sheet of birds (spans, its own frame: a along its long axis, b across) ---- */
  /* a blue-noise fill of an ellipse of semi-axes A, Bh (its radius by two slow sines, +-15 %), at most n birds, the
     spacing sp (+-25 %) and on the rim (the outer 8 % by radius) 0.7 of it (flocks are densest at the border:
     doi:10.1016/j.anbehav.2008.02.004), never under 1 span; each bird's layer (0, 1: half a span up) */
  function floodSheet(r, A, Bh, sp, n) {
    var m1 = flU(r, 0.05, 0.15), m2 = flU(r, 0.05, 0.15), p1 = flU(r, 0, TAU), p2 = flU(r, 0, TAU);
    function R(th) { return 1 + m1 * Math.sin(2 * th + p1) + m2 * Math.sin(3 * th + p2); }
    var cell = 1.0, grid = {}, att = 0, out = [];
    while (out.length < n && att < 40 * n) {
      att++;
      var th = flU(r, 0, TAU), rho = Math.sqrt(r()) * 1.15;
      if (rho > R(th)) continue;
      var a = A * rho * Math.cos(th), b = Bh * rho * Math.sin(th), rim = rho > 0.92 * R(th) ? 1 : 0;
      var dmin = Math.max(1, sp * (1 + 0.25 * (2 * r() - 1)) * (rim ? 0.7 : 1)), gx = Math.floor(a / cell), gy = Math.floor(b / cell), ok = true, i, j, rr = Math.ceil(dmin / cell);
      for (i = -rr; i <= rr && ok; i++) for (j = -rr; j <= rr && ok; j++) {
        var L = grid[(gx + i) + ',' + (gy + j)];
        if (L) for (var q = 0; q < L.length; q++) if (Math.hypot(L[q][0] - a, L[q][1] - b) < Math.min(dmin, L[q][3])) { ok = false; break; }
      }
      if (!ok) continue;
      var pt = [a, b, out.length % 3 === 2 ? 1 : 0, dmin, rim];
      out.push(pt); (grid[gx + ',' + gy] = grid[gx + ',' + gy] || []).push(pt);
    }
    return out;
  }
  /* the wave's front: hops after u s, D(u) = v u - (v - 8) tau (1 - e^(-u / tau)) (slow at one bird, then about 3 x
     faster: doi:10.1038/309344a0, doi:10.1038/nphys3035); its inverse by bisection */
  function floodWaveT(Dh, v, tau) {
    var a = 0, b = 10, i;
    for (i = 0; i < 40; i++) { var m = (a + b) / 2, D = v * m - (v - 8) * tau * (1 - Math.exp(-m / tau)); if (D < Dh) a = m; else b = m; }
    return (a + b) / 2;
  }

  /* ---- entry and exit: a sphere (a bird's span about its centre) against the view's sides, sampled ---- */
  function flInView(V, PL, q, rho) {
    var z = q[0] * V.f[0] + q[1] * V.f[1] + q[2] * V.f[2];
    if (z < -rho) return false;
    for (var k = 0; k < 4; k++) if (PL[k][0] * q[0] + PL[k][1] * q[1] + PL[k][2] * q[2] < -rho) return false;
    return true;
  }
  /* the first and last time (s, sampled every dt over [0, tEnd]) a bird's sphere touches the view: [tIn, tOut] (tIn
     FL_FAR if never) */
  function floodSeen(V, PL, d, rho, tEnd, dt) {
    var B = new Float32Array(FL_NF), pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0], q = [0, 0, 0], tIn = FL_FAR, tOut = -1, t, k;
    floodPack(B, 0, d);
    for (t = 0; t <= tEnd; t += dt) {
      flPath(B, 0, t, pos, vel, acc);
      for (k = 0; k < 3; k++) q[k] = pos[k] - V.vc[k] * t;
      if (flInView(V, PL, q, rho)) { if (tIn === FL_FAR) tIn = t; tOut = t; }
    }
    return [tIn, tOut];
  }

  /* ---- the plan ---- */
  /* seed: the flood's substream; V the view (above); cls the sky's class; lk the link's centre (device px, Y down: the
     DOM's); n the flood's count in this page life (rate 1.556 after the first, 346); o.d_c the hero's hold distance
     (from FL_CORE, else measured here). Returns { B (FL_NF floats a bird), n, far: the flock and the other flock (ids),
     near (ids), hero (id), tc, dc, side, cast } */
  function floodPlan(seed, V, cls, lk) {
    var r = floodRnd(seed), C = FL_CAST[cls] || FL_CAST.glow, birds = [], PL = flPlanes(V), k, i;
    var cssW = V.W / V.dpr, cssH = V.H / V.dpr, ph = Math.max(0, Math.min(1, (cssW - 390) / (1440 - 390)));
    var fpx = (V.W / 2) / V.tanX, sh = Math.min(V.W, V.H), lx = lk ? lk.x : V.W * 0.2, ly = lk ? V.H - lk.y : V.H * 0.06;   // (fpx: device px a m at 1 m; the link's centre, Y up)
    var side = r() < 0.7 ? (lx < V.W / 2 ? -1 : 1) : (lx < V.W / 2 ? 1 : -1);   // the flock's way in: the click's side (-1 the left) on 70 % of visits
    var vcl = Math.hypot(V.vc[0], V.vc[1], V.vc[2]), hd = [V.vc[0] / (vcl || 1), 0, V.vc[2] / (vcl || 1)], hl = Math.hypot(hd[0], hd[2]);
    if (hl < 0.5) hd = [0, 0, 1]; else { hd[0] /= hl; hd[2] /= hl; }
    var rgt = [hd[2], 0, -hd[0]];   // (the heading's right on the level)
    function base(kind, g, span, rr) {
      var bt = FL_BOUT[kind], rate = LB.rate(kind, 'class') * (1 + 0.03 * (2 * rr() - 1)), boutP = 0, flap = 1;
      if (bt) { var nb = flU(rr, bt[0], bt[1]), gl = flU(rr, bt[2], bt[3]); boutP = nb / rate + gl; flap = (nb / rate) / boutP; }
      return { kind: kind, g: g, span: span, birth: 0, rate: rate, ph: rr(), bout: boutP, flap: flap, glide: FL_FAR, pitch: 0, pf: FL_FAR, pF: FL_FAR + 1,
        rollT: FL_FAR, roll: 0, whiff: FL_FAR, seed: rr(), trimB: 4.6 * DEG, trimA: 0.16, retire: FL_FAR, flare: 0 };
    }
    function hrot(v, a) { var c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; }   // (on the level: + turns right)
    /* the glide past the image size: the first time it is nearer than 3 m or wider than FL_GLIDE_PX of the short side */
    function glideFrom(d) {
      var B = new Float32Array(FL_NF), pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0], dg = Math.max(3, fpx * d.span / (FL_GLIDE_PX * sh));
      floodPack(B, 0, d);
      for (var t = 0; t < 4; t += 0.02) { flPath(B, 0, t, pos, vel, acc); if (Math.hypot(pos[0] - V.vc[0] * t, pos[1] - V.vc[1] * t, pos[2] - V.vc[2] * t) < dg) return Math.max(0, t - 0.2); }
      return FL_FAR;
    }

    /* 1. the flock: one body of one kind, a broad sheet 4-14 deg above the eye (and 15 m over the land), its long axis
       along the click's side of the view on the level (from 18-24 m out to 55-70 m), flying across the view at 75-95 deg
       to the eye's heading; its rim over the click's side at 200-400 ms */
    var fk = flPick(r, C.flock), fs = B_SPAN * SORTS[fk].size * MODEL_K, vF = FL_V[fk] * flU(r, 0.95, 1.05), dF = hrot(hd, -side * flU(r, 75, 95) * DEG);   // (entering from the left it flies right)
    var elev = flU(r, 8, 16) * DEG, dNear = flU(r, 18, 24), dFar = flU(r, 70, 90), eb = Math.atan(V.tanX) * 0.8, ax = hrot(hd, side * eb + flU(r, -8, 8) * DEG);
    var cD = (dNear + dFar) / 2, A = (dFar - dNear) / 2 / Math.cos(eb) / fs, Bh = A / 2.8, nrm = [ax[2], 0, -ax[0]];
    var S = floodSheet(r, A, Bh, flU(r, 1.05, 1.2), Math.round(220 + 230 * ph)), yF = Math.max(cD * Math.tan(elev), (V.ground || -1e3) + 15);
    var tRim = flU(r, 0.2, 0.4), wF = [dF[0] * vF, 0, dF[2] * vF];
    function sheetPt(p, c0) { return [c0[0] + (p[0] * ax[0] + p[1] * nrm[0]) * fs, c0[1] + p[2] * 0.5 * fs + p[0] * fs * Math.sin(elev) * 0.0, c0[2] + (p[0] * ax[2] + p[1] * nrm[2]) * fs]; }
    /* placed by its first entry: the sheet moved across the view (on the eye's right axis, at its depth) until its
       leading birds touch the click's side of the view at tRim (bisection) */
    function edgeShift(pts, w, t, sgn, tan) {   // pts: L points at time 0 moving at w; the shift along V.r putting their outermost on the edge at t
      var lo2 = -500, hi2 = 500, q = [0, 0, 0];
      function g(dl) {
        var m = -Infinity;
        for (var j = 0; j < pts.length; j++) for (var tt = 0; tt <= t + 1e-9; tt += t / 4) {   // (never in view before t either: a bird coming nearer was nearer the middle of the view before)
          for (var kk = 0; kk < 3; kk++) q[kk] = pts[j][kk] + w[kk] * tt - V.vc[kk] * tt + V.r[kk] * dl;
          var z = q[0] * V.f[0] + q[1] * V.f[1] + q[2] * V.f[2], x = q[0] * V.r[0] + q[1] * V.r[1] + q[2] * V.r[2];
          if (z < 1) continue;
          var e = sgn < 0 ? (x + pts[j][3]) / z : -(x - pts[j][3]) / z; if (e > m) m = e;
        }
        return m;   // (the left entry: the largest bearing; the right: the largest minus bearing)
      }
      for (var it = 0; it < 50; it++) { var md = (lo2 + hi2) / 2, gv = g(sgn < 0 ? md : -md); if (gv < -tan) lo2 = md; else hi2 = md; }
      return sgn < 0 ? lo2 : -lo2;
    }
    var c00 = [ax[0] * cD, yF, ax[2] * cD], pts0 = S.map(function (p) { var q = sheetPt(p, c00); q.push(0.9 * fs); return q; });
    var dl = edgeShift(pts0, wF, tRim, side, V.tanX);
    var cF = [c00[0] + V.r[0] * dl, c00[1] + V.r[1] * dl, c00[2] + V.r[2] * dl];
    /* the wave: from the rim bird nearest the released bird's way (the link, and up from it), at 650-750 ms, its front
       quickening from 8 to 28-40 hops a second; each bird it reaches rolls once (55-80 deg) to show the eye its
       underside, into a 30-40 deg turn away from the eye */
    var tW = flU(r, 0.65, 0.75), vmax = flU(r, 28, 40), tw0 = tW + 0.3, org = -1, bd = Infinity, pp = [0, 0, 0];
    for (i = 0; i < S.length; i++) {
      if (!S[i][4]) continue;
      var pw = sheetPt(S[i], cF); for (k = 0; k < 3; k++) pw[k] += wF[k] * tw0 - V.vc[k] * tw0;
      if (pw[0] * V.f[0] + pw[1] * V.f[1] + pw[2] * V.f[2] < 1) continue;
      flProj(V, pw, pp);
      var dd = Math.hypot(pp[0] - lx, pp[1] - (ly + 0.35 * V.H)); if (dd < bd) { bd = dd; org = i; }
    }
    if (org < 0) org = 0;
    var sp0 = 1.9;
    for (i = 0; i < S.length; i++) {
      var d = base(fk, FG.flock, flSpan(fk, r), r), p0 = sheetPt(S[i], cF);
      var Dh = Math.hypot(S[i][0] - S[org][0], S[i][1] - S[org][1]) / sp0, tw = tW + floodWaveT(Dh, vmax, 0.12) + flU(r, 0, 0.04);
      if (tw < 3.5) {
        var pt = [p0[0] + wF[0] * tw, p0[1], p0[2] + wF[2] * tw], qe = [pt[0] - V.vc[0] * tw, pt[1] - V.vc[1] * tw, pt[2] - V.vc[2] * tw];
        var lft = [-dF[2], 0, dF[0]], sgn = -(qe[0] * lft[0] + qe[2] * lft[2]) > 0 ? 1 : -1;   // (the eye on its left: it rolls right, its underside to the eye, and turns right, away)
        var dH = sgn * flU(r, 30, 40) * DEG, d1 = hrot(dF, dH), TT = 0.7, L = vF * TT, ch = L * Math.sin(Math.abs(dH) / 2) / (Math.abs(dH) / 2), bis = hrot(dF, dH / 2);
        var p3 = [pt[0] + bis[0] * ch, pt[1], pt[2] + bis[2] * ch];
        flCubic(d, pt, wF, p3, [d1[0] * vF, 0, d1[2] * vF], tw, tw + TT);
        d.rollT = tw; d.roll = sgn * flU(r, 55, 80) * DEG;
      } else flLine(d, p0, wF, 0);
      birds.push(d);
    }
    var nFlock = birds.length;

    /* 2. the other flock: a skein of 7-11 geese (or ibis in a line) at 30-45 m, crossing at 40-60 deg to the flock from
       the far side, 2 spans or more above or below its plane; or one heron at 25-40 m, its slow deep beat */
    var ok = flPick(r, C.other), oKind = ok === 'skein' ? 'goose' : ok, oN = ok === 'skein' ? Math.round(flU(r, 7, 11)) : ok === 'ibis' ? Math.round(flU(r, 5, 7)) : 1;
    var os = B_SPAN * SORTS[oKind].size * MODEL_K, oD = ok === 'heron' ? flU(r, 25, 40) : flU(r, 30, 45), vO = FL_V[oKind];
    var dO = hrot([-dF[0], 0, -dF[2]], -side * flU(r, 40, 60) * DEG), wO = [dO[0] * vO, 0, dO[2] * vO];
    var yO = yF + (r() < 0.5 ? -1 : 1) * flU(r, 2, 4) * os + (oD - cD) * Math.tan(elev); yO = Math.max(yO, (V.ground || -1e3) + 15, oD * Math.tan(2 * DEG));
    var oPts = [], whiff = ok === 'skein' && r() < FL_WHIFF ? 2 + Math.floor(r() * (oN - 2)) : -1, lphase = r(), oRate = LB.rate(oKind, 'class') * (1 + 0.03 * (2 * r() - 1));
    for (i = 0; i < oN; i++) {
      var stp = Math.ceil(i / 2), sd2 = i === 0 ? 0 : (i % 2 ? 1 : -1), gx = ok === 'skein' ? flU(r, 1.9, 3.0) : flU(r, 1.6, 2.2), gy = ok === 'skein' ? flU(r, 1.15, 1.45) : 0.15 * (2 * r() - 1);
      oPts.push([-stp * gx * os, sd2 * stp * gy * os, stp]);
    }
    var cO0 = [hd[0] * oD, yO, hd[2] * oD], tE = flU(r, 0.35, 0.7), lftO = [-dO[2], 0, dO[0]];
    function oPt(p, c0) { return [c0[0] + p[0] * dO[0] + p[1] * lftO[0], c0[1], c0[2] + p[0] * dO[2] + p[1] * lftO[2]]; }
    var oPts0 = oPts.map(function (p) { var q = oPt(p, cO0); q.push(0.9 * os); return q; }), dlO = edgeShift(oPts0, wO, tE, -side, V.tanX);
    var cO = [cO0[0] + V.r[0] * dlO, cO0[1] + V.r[1] * dlO, cO0[2] + V.r[2] * dlO];
    for (i = 0; i < oN; i++) {
      var d = base(oKind, FG.other, flSpan(oKind, r), r);
      flLine(d, oPt(oPts[i], cO), wO, 0);
      if (ok !== 'heron') { d.rate = oRate * (1 + 0.01 * (2 * r() - 1)); d.ph = ((lphase - oPts[i][2] * (oRate * 2.4 * os / vO - 0.18)) % 1 + 1) % 1; d.bout = 0; d.flap = 1; }   // (the beat's wave down each arm: the spatial phase f d / U - 0.18, doi:10.1038/nature12939)
      if (i === whiff) d.whiff = flU(r, 1.2, 2.2);
      birds.push(d);
    }
    var nFar = birds.length;

    /* 3. the near birds: heralds and overtakers from behind the eye over the top and upper side edges, converging on the
       name's height (the focus of contraction: the vanishing point of their parallel ways), each at its kind's air
       speed (only kinds faster than the eye overtake: geese, gulls in a descending glide) */
    var focY = V.H * flU(r, 0.6, 0.66), ovK = flPick(r, C.over);
    function overtaker(g, tEnter, pxEnter, angLo, angHi, sMax) {
      var kind = flPick(r, C.over), span = flSpan(kind, r), focX = V.W * flU(r, 0.4, 0.6), dir = flRay(V, focX, focY + flU(r, -0.04, 0.04) * V.H);
      var Va = (kind === 'gull' ? flU(r, 13, 15) : FL_V.goose * flU(r, 0.96, 1.04)) * (sMax > 6 ? 1.08 : 1);
      /* |vc + s dir| = Va */
      var bq = 2 * (V.vc[0] * dir[0] + V.vc[1] * dir[1] + V.vc[2] * dir[2]), cq = vcl * vcl - Va * Va, s = (-bq + Math.sqrt(Math.max(0, bq * bq - 4 * cq))) / 2;
      s = Math.max(2, Math.min(sMax, s));
      var ang = flU(r, angLo, angHi), ex = Math.cos(ang), ey = Math.sin(ang);
      /* its entry: on the window's edge in that direction from the focus, its centre half its span beyond it */
      var tx = ex > 0 ? (V.W - focX) / ex : ex < 0 ? -focX / ex : Infinity, ty = ey > 0 ? (V.H - focY) / ey : ey < 0 ? -focY / ey : Infinity, te = Math.min(tx, ty);
      var spanPx = pxEnter * V.dpr, ze = fpx * span / spanPx, ext = (0.12 * Math.abs(ey) + 0.47 * Math.abs(ex)) * spanPx, Ex = focX + ex * (te + ext), Ey = focY + ey * (te + ext);   // (its outline's reach beyond its centre that way: seen from below, its chord's and its span's)
      var ray = flRay(V, Ex, Ey), rz = ray[0] * V.f[0] + ray[1] * V.f[1] + ray[2] * V.f[2], qe = [ray[0] * ze / rz, ray[1] * ze / rz, ray[2] * ze / rz];
      var d = base(kind, g, span, r), w = [V.vc[0] + s * dir[0], V.vc[1] + s * dir[1], V.vc[2] + s * dir[2]];
      var pe = [qe[0] + V.vc[0] * tEnter, qe[1] + V.vc[1] * tEnter, qe[2] + V.vc[2] * tEnter];
      flLine(d, pe, w, tEnter);
      if (kind === 'gull') { d.bout = 0; d.flap = 0; d.glide = -FL_FAR; }   // (a gull overtakes only in a descending glide)
      d.birth = Math.max(0, tEnter - 0.05);
      return d;
    }
    var nH = ph > 0.5 ? 3 : 2, tH = ph > 0.5 ? [0.3, 0.6] : [0.42, 0.65], pxH = ph > 0.5 ? [500, 750] : [420, 590];
    for (i = 0; i < nH; i++) {
      var d = overtaker(FG.herald, flU(r, tH[0], tH[1]), flU(r, pxH[0], pxH[1]), (i % 2 ? 0.55 : 0.3) * Math.PI, (i % 2 ? 0.7 : 0.45) * Math.PI, 7);
      d.bout = 0; d.flap = 0; d.glide = -FL_FAR;   // (heralds glide, with trims)
      birds.push(d);
    }
    var nO = ph > 0.5 ? 10 : 6, pxO = ph > 0.5 ? [200, 1000] : [100, 500];
    for (i = 0; i < nO; i++) {
      var a0 = i % 3 === 0 ? [0.05, 0.3] : i % 3 === 1 ? [0.7, 0.95] : [0.35, 0.65];
      birds.push(overtaker(FG.over, flU(r, 0.35, 1.05), flU(r, (pxO[0] + pxO[1]) / 2, pxO[1]), a0[0] * Math.PI, a0[1] * Math.PI, 6));
    }

    /* 4. the closers: 2-3 of different kinds overtake 0.3-0.5 m above and beside the eye, 80-140 ms apart, turning in
       across the view ahead (a coordinated turn: 5-8 m/s^2 across, banked 27-39 deg, the inner wing down and the
       underside to the eye), their bodies outside the view while near, one near wing each crossing the upper window;
       braking from +4 to +2 m/s, then on and away, receding behind the hero */
    var nC = ph > 0.5 ? 3 : 2, ck = C.close.slice(), tC = flU(r, 1.0, 1.06), sideC = r() < 0.5 ? -1 : 1;
    function toL(q) { return [q[0] * V.r[0] + q[1] * V.u[0] + q[2] * V.f[0], q[0] * V.r[1] + q[1] * V.u[1] + q[2] * V.f[1], q[0] * V.r[2] + q[1] * V.u[2] + q[2] * V.f[2]]; }
    for (i = 0; i < nC; i++) {
      var kind = ck.splice(Math.floor(r() * ck.length), 1)[0] || 'gull', span = flSpan(kind, r), d = base(kind, FG.close, span, r);
      var sx = (i % 2 ? -sideC : sideC), bx = sx * flU(r, 0.6, 0.85) * (1 + 0.5 * ph), by = flU(r, 0.3, 0.45), t30 = tC + i * flU(r, 0.08, 0.14);
      /* relative: over the eye's shoulder straight, from 0.2 m behind to 0.4 m ahead at +4 m/s (no turn while its wing
         is that near), then the turn in across the view, braking toward +2 m/s */
      var ta = t30 - 0.125, t1 = ta + 0.15, T = 0.6, axc = -sx * flU(r, 5, 8), zs = 4, zb = -2.2;
      var q0 = [bx, by, -0.2], v0 = [0, -0.05, zs], q1 = [bx, by - 0.0075, -0.2 + zs * 0.15], qT = [bx + 0.5 * axc * T * T, by - 0.0075 - 0.03, q1[2] + zs * T + 0.5 * zb * T * T], vT = [axc * T, -0.05, zs + zb * T];
      flCubic(d, toL(q0), toL(v0), toL(q1), toL(v0), ta, t1);
      flCubic2(d, t1, t1 + T, toL(qT), toL(vT));
      flWorld(d, V.vc);
      d.bout = 0; d.flap = 0; d.glide = -FL_FAR; d.pitch = flU(r, 12, 22) * DEG; d.pf = -FL_FAR; d.pF = -FL_FAR + 1; d.flare = 0.3;
      d.birth = Math.max(0, ta - 0.3);
      birds.push(d);
    }

    /* 5. the hero: over the top edge from just above and behind the eye, enormous and gliding (left of centre on 70 %
       of seeds), braking at constant deceleration onto the window's centre ray to d_c at FL_TC - 40 ms; its flare (nose
       up, its wing root square to the eye's ray) held through FL_TC + 150 ms; then the let-go (Back) */
    var hk = flPick(r, C.hero), hs = flSpan(hk, r), d = base(hk, FG.hero, hs, r), core = floodCoreD(V, hk, hs), dc = core[0];
    var tA = FL_TC - 0.04, tS = tA - flU(r, 0.55, 0.6), wing = r() < 0.7 ? 1 : -1;   // (wing 1: its right wing holds the window, its body left of centre)
    var vp = Math.asin(Math.max(-1, Math.min(1, V.f[1]))), pH = (90 - 8) * DEG + vp;   // its hold attitude: nose up, the wing square to the centre ray within 8 deg
    var h0 = base(hk, FG.hero, hs, r), HB = new Float32Array(FL_NF), HA = {}, z3 = [0, 0, 0];
    flLine(h0, [0, 0, 0], V.vc, 0); h0.pitch = pH; h0.pf = -FL_FAR; h0.pF = -FL_FAR + 1; h0.flare = 1; h0.whiff = FL_FAR; h0.trimB = 0; h0.trimA = 0;
    floodPack(HB, 0, h0); flAttitude(HB, 0, 1, 1, z3, V.vc.slice(), z3, HA);
    var qc = [], qs = [], vs = [], vz = [0, 0, 0];
    for (k = 0; k < 3; k++) qc[k] = V.f[k] * dc - hs * (core[2] * HA.f[k] - wing * core[1] * HA.l[k]);
    /* its way in: from 0.7-1.0 m over the lens and behind it, on its own side, gliding down and ahead onto the hold at
       constant deceleration (tau-dot 0.5: the cubic's last two points the hold) */
    var up = flU(r, 0.7, 0.95), ah = flU(r, 1.1, 1.4), q1 = [];
    for (k = 0; k < 3; k++) { qs[k] = qc[k] + up * V.u[k] - 0.35 * V.f[k]; q1[k] = qc[k] + 0.45 * up * V.u[k] + ah * V.f[k]; }
    flCubic(d, qs, vz, qc, vz, tS, tA);
    d.P[1] = q1; d.P[2] = qc.slice();   // (over the eye and ahead, then back onto the hold: its last two points the hold, so its end r0 (1 - u)^2, constant deceleration)
    /* the let-go (Back): its nose drops and it dives ahead and down, its image off the bottom (the top uncovers first) */
    var tL = FL_TC + 0.15, tL2 = tL + 0.7, qe2 = [], ve2 = [];
    for (k = 0; k < 3; k++) { qe2[k] = qc[k] + 2.2 * V.f[k] - 2.4 * V.u[k]; ve2[k] = 5 * V.f[k] - 3 * V.u[k]; }
    flCubic2(d, tL, tL2, qe2, ve2);
    flWorld(d, V.vc);
    d.bout = 0; d.flap = 0; d.glide = -FL_FAR; d.trimB = 0.5 * DEG; d.trimA = 0.02;
    d.pitch = pH; d.pf = tA - 0.32; d.pF = tA - 0.08; d.flare = 1; d.whiff = tL;   // (square to the eye before its wing is near it)
    d.birth = Math.max(0, tS - 0.25);
    birds.push(d);
    var hero = birds.length - 1;

    /* births and retirements: born 50 ms before its sphere first touches the view (never in it), retired 250 ms after it
       last leaves it; the glide past the image size */
    var tEnd = 9;
    for (i = 0; i < birds.length; i++) {
      var b = birds[i], rho = (i < nFar ? 0.9 : 0.55) * b.span, sn = floodSeen(V, PL, b, rho, tEnd, i < nFar ? 0.05 : 0.01);
      if (i < nFar || b.g === FG.over || b.g === FG.herald) b.birth = Math.max(0, sn[0] - 0.05);
      b.retire = sn[1] < 0 ? -1 : sn[1] + 0.25;
      if (b.glide === FL_FAR) b.glide = glideFrom(b);
    }
    var B = new Float32Array(birds.length * FL_NF), far = [], near = [];
    for (i = 0; i < birds.length; i++) { floodPack(B, i, birds[i]); if (i < nFar) far.push(i); else near.push(i); }
    /* the far range back to front by its mean depth over the flood */
    var dep = far.map(function (j) { var b = birds[j], pp = [0, 0, 0], vv = [0, 0, 0], aa = [0, 0, 0]; flPath(B, j * FL_NF, 1, pp, vv, aa); return (pp[0] - V.vc[0]) * hd[0] + (pp[2] - V.vc[2]) * hd[2]; });
    far = far.map(function (j, q) { return [j, dep[q]]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; });
    return { B: B, n: birds.length, far: far, near: near, hero: hero, nFlock: nFlock, tc: FL_TC, dc: dc, side: side, cast: { flock: fk, other: ok, hero: hk, over: ovK } };
  }
  /* the hero's hold: the M has no body, its chord pinching to nothing at the root, so the window is held by the broadest
     part of one wing, the arm by the wrist. FL_CORE[kind]: for 24 window shapes (aspect w / h, log-spaced 0.3 to 3.5)
     the largest rectangle of that shape wholly inside the flare row seen square on, 1 device px in at its hold (spans:
     w, h, and its centre cx (right of the body seen from behind, -y) and cy (forward, x)); made again by
     test/unit/flood.mjs (floodCoreOf). The hold distance d_c is 0.94 of the largest at which it holds the window */
  function floodCoreD(V, kind, span) {
    var c = FL_CORE[kind] || FL_CORE.gull, ar = (V.W / V.H), best = null, i;
    for (i = 0; i < c.length; i++) {
      var w = Math.min(c[i][1], ar * c[i][2]), h = w / ar, d = 0.94 * Math.min(w * span / (2 * V.tanX), h * span / (2 * V.tanY));
      if (!best || d > best[0]) best = [d, c[i][3], c[i][4]];
    }
    return best;
  }
  /* the flare row seen square on, rasterised at R px a span: the largest rectangle of aspect a wholly inside, shrunk by
     e px a side ([w, h, cx, cy], spans); for the tests and the table */
  function floodCoreOf(kind, a, R, e, PT) {
    var kr = FL_KINDS.indexOf(kind) * FL_ROWS + 65, tri = LB.flexKind(kind).tri, m = new Uint8Array(R * R), i, x, y;
    function P(j) { return [R / 2 - PT[(kr * 46 + j) * 4 + 1] * R, R / 2 - PT[(kr * 46 + j) * 4] * R]; }
    for (var t = 0; t < tri.length; t += 3) {
      var A = P(tri[t]), B2 = P(tri[t + 1]), C2 = P(tri[t + 2]), ar2 = (B2[0] - A[0]) * (C2[1] - A[1]) - (B2[1] - A[1]) * (C2[0] - A[0]);
      if (Math.abs(ar2) < 1e-9) continue;
      var sg = ar2 > 0 ? 1 : -1, x0 = Math.max(0, Math.floor(Math.min(A[0], B2[0], C2[0]))), x1 = Math.min(R - 1, Math.ceil(Math.max(A[0], B2[0], C2[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B2[1], C2[1]))), y1 = Math.min(R - 1, Math.ceil(Math.max(A[1], B2[1], C2[1])));
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        var px = x + 0.5, py = y + 0.5;
        if (sg * ((B2[0] - A[0]) * (py - A[1]) - (B2[1] - A[1]) * (px - A[0])) >= 0 && sg * ((C2[0] - B2[0]) * (py - B2[1]) - (C2[1] - B2[1]) * (px - B2[0])) >= 0 && sg * ((A[0] - C2[0]) * (py - C2[1]) - (A[1] - C2[1]) * (px - C2[0])) >= 0) m[y * R + x] = 1;
      }
    }
    var S2 = new Int32Array((R + 1) * (R + 1));
    for (y = 0; y < R; y++) for (x = 0; x < R; x++) S2[(y + 1) * (R + 1) + x + 1] = m[y * R + x] + S2[y * (R + 1) + x + 1] + S2[(y + 1) * (R + 1) + x] - S2[y * (R + 1) + x];
    function full(x0, y0, w, h) { if (x0 < 0 || y0 < 0 || x0 + w > R || y0 + h > R) return false; return S2[(y0 + h) * (R + 1) + x0 + w] - S2[y0 * (R + 1) + x0 + w] - S2[(y0 + h) * (R + 1) + x0] + S2[y0 * (R + 1) + x0] === w * h; }
    var best = [0, 0, 0, 0], bh = 0;
    for (y = 0; y < R; y += 2) for (x = 0; x < R; x += 2) {
      if (!m[y * R + x]) continue;
      var lo = bh, hi = R;
      var ok = function (h) { var hh = Math.ceil(h) + 2 * e, ww = Math.ceil(h * a) + 2 * e; return full(Math.round(x - ww / 2), Math.round(y - hh / 2), ww, hh); };
      if (!ok(lo + 1)) continue;
      for (i = 0; i < 16; i++) { var md = (lo + hi) / 2; if (ok(md)) lo = md; else hi = md; }
      if (lo > bh) { bh = lo; best = [lo * a / R, lo / R, (x - R / 2) / R, (R / 2 - y) / R]; }
    }
    return best;
  }
  var FL_CORE = {
    gull: [[0.3, 0.0226, 0.0756, 0.2337, 0.0112], [0.3338, 0.025, 0.0749, 0.235, 0.0112], [0.3714, 0.0276, 0.0743, 0.2337, 0.0112], [0.4133, 0.0304, 0.0737, 0.23, 0.01], [0.4599, 0.0336, 0.0731, 0.2288, 0.01], [0.5118, 0.0371, 0.0724, 0.225, 0.0087], [0.5694, 0.0405, 0.0712, 0.23, 0.01], [0.6336, 0.0447, 0.0706, 0.2225, 0.0087], [0.7051, 0.0493, 0.0699, 0.2187, 0.0075], [0.7846, 0.0539, 0.0687, 0.2188, 0.0075], [0.873, 0.0589, 0.0674, 0.2188, 0.0075], [0.9714, 0.0643, 0.0662, 0.2175, 0.0075], [1.0809, 0.0702, 0.0649, 0.2125, 0.0062], [1.2028, 0.0766, 0.0637, 0.2075, 0.005], [1.3383, 0.0828, 0.0618, 0.2113, 0.0062], [1.4892, 0.0902, 0.0606, 0.2, 0.0037], [1.6571, 0.0973, 0.0587, 0.2013, 0.0037], [1.8439, 0.1048, 0.0568, 0.2, 0.0037], [2.0517, 0.1128, 0.0549, 0.2, 0.0037], [2.283, 0.1212, 0.0531, 0.1938, 0.0025], [2.5404, 0.1301, 0.0512, 0.1887, 0.0012], [2.8268, 0.1395, 0.0493, 0.1825, 0], [3.1454, 0.1494, 0.0474, 0.1688, -0.0038], [3.5, 0.1574, 0.0449, 0.1825, 0]],
    goose: [[0.3, 0.0239, 0.0799, 0.2375, 0.015], [0.3338, 0.0264, 0.0793, 0.2363, 0.015], [0.3714, 0.0292, 0.0787, 0.2375, 0.015], [0.4133, 0.0322, 0.0781, 0.2313, 0.0137], [0.4599, 0.0353, 0.0768, 0.2363, 0.015], [0.5118, 0.039, 0.0762, 0.2325, 0.0137], [0.5694, 0.043, 0.0756, 0.2262, 0.0125], [0.6336, 0.0471, 0.0743, 0.2263, 0.0125], [0.7051, 0.0515, 0.0731, 0.2263, 0.0125], [0.7846, 0.0563, 0.0718, 0.2213, 0.0112], [0.873, 0.0616, 0.0706, 0.2213, 0.0112], [0.9714, 0.0673, 0.0693, 0.2163, 0.01], [1.0809, 0.0736, 0.0681, 0.2113, 0.0087], [1.2028, 0.0796, 0.0662, 0.2075, 0.0075], [1.3383, 0.0861, 0.0643, 0.21, 0.0087], [1.4892, 0.094, 0.0631, 0.1962, 0.005], [1.6571, 0.1014, 0.0612, 0.1925, 0.0037], [1.8439, 0.1083, 0.0587, 0.2013, 0.0062], [2.0517, 0.1166, 0.0568, 0.195, 0.005], [2.283, 0.1255, 0.0549, 0.1875, 0.0025], [2.5404, 0.1349, 0.0531, 0.1763, 0], [2.8268, 0.143, 0.0506, 0.18, 0.0012], [3.1454, 0.1513, 0.0481, 0.18, 0.0012], [3.5, 0.1618, 0.0462, 0.1675, -0.0025]],
    crow: [[0.3, 0.0269, 0.0899, 0.2363, 0.005], [0.3338, 0.0298, 0.0893, 0.235, 0.005], [0.3714, 0.0327, 0.0881, 0.235, 0.005], [0.4133, 0.0361, 0.0874, 0.235, 0.005], [0.4599, 0.0399, 0.0868, 0.23, 0.0037], [0.5118, 0.0438, 0.0856, 0.23, 0.0037], [0.5694, 0.0484, 0.0849, 0.225, 0.0025], [0.6336, 0.053, 0.0837, 0.225, 0.0025], [0.7051, 0.0581, 0.0824, 0.22, 0.0012], [0.7846, 0.0637, 0.0812, 0.22, 0.0012], [0.873, 0.0698, 0.0799, 0.215, 0], [0.9714, 0.0758, 0.0781, 0.2163, 0.0012], [1.0809, 0.083, 0.0768, 0.2112, 0], [1.2028, 0.0901, 0.0749, 0.2075, -0.0013], [1.3383, 0.0986, 0.0737, 0.2026, -0.0025], [1.4892, 0.107, 0.0718, 0.1963, -0.0038], [1.6571, 0.1149, 0.0693, 0.195, -0.0038], [1.8439, 0.1244, 0.0674, 0.1875, -0.0063], [2.0517, 0.1333, 0.0649, 0.19, -0.005], [2.283, 0.1441, 0.0631, 0.18, -0.0075], [2.5404, 0.1539, 0.0606, 0.175, -0.0088], [2.8268, 0.1642, 0.0581, 0.1725, -0.0088], [3.1454, 0.1749, 0.0556, 0.1675, -0.01], [3.5, 0.1859, 0.0531, 0.1613, -0.0113]],
    ibis: [[0.3, 0.0249, 0.0831, 0.235, 0.0137], [0.3338, 0.0275, 0.0824, 0.2313, 0.0125], [0.3714, 0.0304, 0.0818, 0.23, 0.0125], [0.4133, 0.0333, 0.0806, 0.2338, 0.0137], [0.4599, 0.0367, 0.0799, 0.2313, 0.0125], [0.5118, 0.0406, 0.0793, 0.225, 0.0112], [0.5694, 0.0444, 0.0781, 0.225, 0.0112], [0.6336, 0.0487, 0.0768, 0.2288, 0.0125], [0.7051, 0.0533, 0.0756, 0.2238, 0.0112], [0.7846, 0.0583, 0.0743, 0.2238, 0.0112], [0.873, 0.0638, 0.0731, 0.2187, 0.01], [0.9714, 0.0698, 0.0718, 0.21, 0.0075], [1.0809, 0.0756, 0.0699, 0.215, 0.0087], [1.2028, 0.0826, 0.0687, 0.2063, 0.0062], [1.3383, 0.0894, 0.0668, 0.2, 0.005], [1.4892, 0.0967, 0.0649, 0.2013, 0.005], [1.6571, 0.1045, 0.0631, 0.195, 0.0037], [1.8439, 0.1129, 0.0612, 0.1913, 0.0025], [2.0517, 0.1205, 0.0587, 0.195, 0.0037], [2.283, 0.1298, 0.0568, 0.18, 0], [2.5404, 0.1381, 0.0543, 0.1838, 0.0012], [2.8268, 0.1466, 0.0518, 0.1838, 0.0012], [3.1454, 0.1572, 0.0499, 0.1663, -0.0038], [3.5, 0.1662, 0.0474, 0.1701, -0.0025]],
    heron: [[0.3, 0.0253, 0.0843, 0.1775, -0.0313], [0.3338, 0.0281, 0.0842, 0.1763, -0.0313], [0.3714, 0.0311, 0.0837, 0.1738, -0.0313], [0.4133, 0.0343, 0.0831, 0.175, -0.0313], [0.4599, 0.0379, 0.0824, 0.1738, -0.0313], [0.5118, 0.0418, 0.0818, 0.175, -0.0313], [0.5694, 0.0459, 0.0806, 0.175, -0.0313], [0.6336, 0.0506, 0.0799, 0.1725, -0.0313], [0.7051, 0.0556, 0.0788, 0.1675, -0.03], [0.7846, 0.0612, 0.0781, 0.1675, -0.03], [0.873, 0.0668, 0.0765, 0.1675, -0.03], [0.9714, 0.0737, 0.0759, 0.1638, -0.03], [1.0809, 0.0803, 0.0743, 0.1663, -0.03], [1.2028, 0.0879, 0.0731, 0.16, -0.0288], [1.3383, 0.0956, 0.0714, 0.1588, -0.0288], [1.4892, 0.1042, 0.0699, 0.1563, -0.0288], [1.6571, 0.1139, 0.0687, 0.155, -0.0288], [1.8439, 0.1232, 0.0668, 0.15, -0.0275], [2.0517, 0.1333, 0.0649, 0.1475, -0.0275], [2.283, 0.1437, 0.0629, 0.1475, -0.0275], [2.5404, 0.1539, 0.0606, 0.1425, -0.0263], [2.8268, 0.1655, 0.0585, 0.1401, -0.0263], [3.1454, 0.178, 0.0566, 0.1388, -0.0263], [3.5, 0.1902, 0.0543, 0.1325, -0.025]]
  };

  /* ---------------- the flood: its pass (one instanced draw a range) ---------------- */

  /* the two topologies (one surface: gull; slotted fingers: goose, crow, ibis, heron), each triangle's corners, which
     of its edges are the outline, its facet: written into the vertex shader */
  var FL_TOPO = (function () {
    function topo(kind, n) {
      var F = LB.flexKind(kind), T = F.tri, nT = T.length / 3, E = {}, i, j, bnd = [];
      function key(a, b) { return a < b ? a + '_' + b : b + '_' + a; }
      for (i = 0; i < nT; i++) for (j = 0; j < 3; j++) { var k = key(T[3 * i + j], T[3 * i + (j + 1) % 3]); E[k] = (E[k] || 0) + 1; }
      for (i = 0; i < nT; i++) { var o = 0; for (j = 0; j < 3; j++) if (E[key(T[3 * i + j], T[3 * i + (j + 1) % 3])] === 1) o |= 1 << j; bnd.push(o); }
      return 'const int FL_TRI' + n + '[' + T.length + '] = int[' + T.length + '](' + Array.prototype.join.call(T, ', ') + ');\nconst int FL_BND' + n + '[' + nT + '] = int[' + nT + '](' + bnd.join(', ') + ');\nconst int FL_TF' + n + '[' + nT + '] = int[' + nT + '](' + F.tf.join(', ') + ');\n';
    }
    return topo('gull', 0) + topo('goose', 1);
  })();
  var FL_NT = LB.flexKind('gull').tri.length / 3;
  var VS_FLOOD = HOST.glsl.HEAD + HOST.glsl.FRAME_U + (HOST.glsl.AIR || HOST.glsl.LIB) + `@glsl vs-flood` + FL_TOPO + GRADE_GLSL + `@glsl vs-flood-2`, FS_FLOOD = HOST.glsl.HEAD + `@glsl fs-flood`;
  var FL_UNIT = [7, 8];   // the pose table's unit, the plan's
  /* two plan slots (an ebbing flood's tail and a new one); each: its table, its far ids (static, back to front) and its
     near ids (sorted each frame), its view */
  var FLD = { prog: null, broken: false, posed: 0, tex: null, PT: null, samp: false, slots: [null, null], on: false, warm: false };
  function floodProgram() { if (!FLD.prog && !FLD.broken) FLD.prog = HOST.program(VS_FLOOD, FS_FLOOD, 'flood'); }
  function flSlot() {
    var s = { tex: gl.createTexture(), vf: gl.createVertexArray(), vn: gl.createVertexArray(), bf: gl.createBuffer(), bn: gl.createBuffer(), P: null, on: false, nf: 0, ids: new Uint16Array(FL_NEAR), V: null };
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[1]); gl.bindTexture(GL_TEXTURE_2D, s.tex);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    gl.texStorage2D(GL_TEXTURE_2D, 1, GL_RGBA32F, 12, FL_NMAX);
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    [[s.vf, s.bf, FL_NMAX], [s.vn, s.bn, FL_NEAR]].forEach(function (a) {
      gl.bindVertexArray(a[0]); gl.bindBuffer(GL_ARRAY_BUFFER, a[1]); gl.bufferData(GL_ARRAY_BUFFER, 2 * a[2], GL_DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, 5123, 2, 0); gl.vertexAttribDivisor(0, 1);   // (5123: UNSIGNED_SHORT)
    });
    gl.bindVertexArray(null); gl.bindBuffer(GL_ARRAY_BUFFER, null);
    return s;
  }
  function floodBoot() {
    if (FLD.tex) return;
    FLD.tex = gl.createTexture(); gl.activeTexture(GL_TEXTURE0 + FL_UNIT[0]); gl.bindTexture(GL_TEXTURE_2D, FLD.tex);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    gl.texStorage2D(GL_TEXTURE_2D, 1, GL_RGBA32F, 46, FL_KINDS.length * FL_ROWS);   // (baked in chunks after the show: floodReady)
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    FLD.slots[0] = flSlot(); FLD.slots[1] = flSlot();
    if (HOST.warm && FLD.prog) HOST.warm({ n: 'birds.flood', p: FLD.prog, vao: FLD.slots[0].vf, mode: 4, cnt: 3 * FL_NT, inst: 1, bl: [GL_ONE, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE] });   // (a bird of row 0 at a zeroed table: born at 0, retired at 0, drawn as none)
  }
  /* ready: linked and warmed (never compiled in the click's frame: the host's lateReady) and its pose table baked, 8
     rows a frame after the show (330 rows: the five kinds' 66) */
  function floodReady() {
    if (FLD.broken || FORCED || HOST.reduced()) return false;
    floodProgram();
    var r = HOST.linked(FLD.prog);
    if (r !== true) { if (r === false && FLD.prog.u && !FLD.prog.ok) FLD.broken = true; return false; }
    if (!FLD.tex) floodBoot();
    var NR = FL_KINDS.length * FL_ROWS;
    if (FLD.posed < NR) {
      if (!FLD.PT) FLD.PT = new Float32Array(NR * 46 * 4);
      var a = FLD.posed, b = Math.min(NR, a + 8);
      floodPoses({ T: FLD.PT, a: a, b: b });
      gl.activeTexture(GL_TEXTURE0 + FL_UNIT[0]); gl.bindTexture(GL_TEXTURE_2D, FLD.tex);
      gl.texSubImage2D(GL_TEXTURE_2D, 0, 0, a, 46, b - a, GL_RGBA, GL_FLOAT, FLD.PT, a * 46 * 4);
      gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
      FLD.posed = b;
      return false;
    }
    return true;
  }
  /* the flood's level frame L at the click: the eye's place (world), its axes (x right, y up, z the view's heading on
     the level) and the eye's basis and velocity in it */
  function flFrame(C, o) {
    var fx = C.f[0], fz = C.f[2], l = Math.hypot(fx, fz) || 1, z = [fx / l, 0, fz / l], x = [z[2], 0, -z[0]], y = [0, 1, 0];
    function toL(v) { return [v[0] * x[0] + v[1] * x[1] + v[2] * x[2], v[1], v[0] * z[0] + v[1] * z[1] + v[2] * z[2]]; }
    o.pos = [C.pos[0], C.pos[1], C.pos[2]]; o.ax = [x, y, z]; o.toL = toL;
    o.r = toL(C.r); o.u = toL(C.u); o.f = toL(C.f);
    return o;
  }
  var FLF = {}, FLFL = { ok: false };
  /* the click: the plan (seed: the flood's substream; lk the link's centre, CSS px; rate its story's rate) built and
     its table uploaded once; returns the plan (its cover time and its hold), or null (a cut) */
  function floodStart(seed, lk, key) {
    if (!floodReady()) return null;
    var si = !FLD.slots[0].on ? 0 : !FLD.slots[1].on ? 1 : -1;
    if (si < 0) return null;   // (a third concurrent flood: a cut)
    HOST.view(VW);
    var C = HOST.camera(), F = flFrame(C, {}), fl = HOST.flight(FLFL), k = VW.outW / Math.max(1, W);
    var vw = fl.ok ? [Math.sin(fl.psi) * fl.speed, fl.vy || 0, Math.cos(fl.psi) * fl.speed] : [C.f[0] * 12, 0, C.f[2] * 12];
    var V = { W: VW.outW, H: VW.outH, dpr: VW.dpr, tanX: VW.tanX, tanY: VW.tanY, r: F.r, u: F.u, f: F.f, vc: F.toL(vw), ground: fl.ok ? fl.ground - C.pos[1] : -1e3 };
    var P = floodPlan(seed, V, skyCls(), lk ? { x: lk.x * k, y: lk.y * k } : null);
    if (!P || P.n > FL_NMAX) return null;
    var s = FLD.slots[si];
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[1]); gl.bindTexture(GL_TEXTURE_2D, s.tex);
    gl.texSubImage2D(GL_TEXTURE_2D, 0, 0, 0, 12, P.n, GL_RGBA, GL_FLOAT, P.B, 0);
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    gl.bindBuffer(GL_ARRAY_BUFFER, s.bf); gl.bufferSubData(GL_ARRAY_BUFFER, 0, new Uint16Array(P.far)); gl.bindBuffer(GL_ARRAY_BUFFER, null);
    s.P = P; s.V = V; s.F = F; s.on = true; s.nf = P.far.length; s.T = 0; s.ebb = null;
    FLD.on = true;
    if (lk) floodCall(lk, key, C);   // (the bird on "Work" lets go, and its call: 264)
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
  var FLE = { r: [0, 0, 0], u: [0, 0, 0], f: [0, 0, 0], e: [0, 0, 0] }, FLX = new Float64Array(46 * 3), FLNS = [], FLLW = new Float32Array(9);
  /* a frame of a slot at story T and wall time Tw (s): the near ids sorted by depth (back to front), 2 draws */
  function floodDraw1(s, T, Tw) {
    var P = s.P, u = FLD.prog.u, E = flEye(s, T, FLE), i, n = 0, k;
    FLNS.length = 0;
    for (i = 0; i < P.near.length; i++) {
      var id = P.near[i], o = id * FL_NF;
      if (T < P.B[o + 27] || T > P.B[o + 46]) continue;
      flPath(P.B, o, T, FLP, FLV, FLC);
      FLNS.push([id, (FLP[0] - E.e[0]) * E.f[0] + (FLP[1] - E.e[1]) * E.f[1] + (FLP[2] - E.e[2]) * E.f[2]]);
    }
    FLNS.sort(function (a, b) { return b[1] - a[1]; });
    for (i = 0; i < FLNS.length && i < FL_NEAR; i++) s.ids[n++] = FLNS[i][0];
    gl.uniform3fv(u.uCr, E.r); gl.uniform3fv(u.uCu, E.u); gl.uniform3fv(u.uCf, E.f); gl.uniform3fv(u.uEye, E.e);
    for (k = 0; k < 3; k++) { FLLW[k] = s.F.ax[0][k]; FLLW[3 + k] = s.F.ax[1][k]; FLLW[6 + k] = s.F.ax[2][k]; }
    gl.uniformMatrix3fv(u.uLW, false, FLLW);
    gl.uniform2f(u.uFT, T, Tw);
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[1]); gl.bindTexture(GL_TEXTURE_2D, s.tex); gl.activeTexture(GL_TEXTURE0);
    gl.bindVertexArray(s.vf); gl.drawArraysInstanced(4, 0, 3 * FL_NT, s.nf);
    if (n) { gl.bindBuffer(GL_ARRAY_BUFFER, s.bn); gl.bufferSubData(GL_ARRAY_BUFFER, 0, s.ids, 0, n); gl.bindBuffer(GL_ARRAY_BUFFER, null); gl.bindVertexArray(s.vn); gl.drawArraysInstanced(4, 0, 3 * FL_NT, n); }
    HOST.count(n ? 2 : 1, s.nf + n);
  }
  /* a frame: each slot on, at its story time (346: HOST.floodT(slot)) */
  var FLUGR = new Float32Array(4), FLLT = new Float32Array(4);
  function floodDraw() {
    if (!FLD.on) return;
    var P = FLD.prog, u = P.u, E = HOST.grade(), N = HOST.night ? HOST.night() : 0, any = false, i;
    HOST.target();
    gl.useProgram(P.p); HOST.frameUniforms(P);
    if (!FLD.samp) { gl.uniform1i(u.uPose, FL_UNIT[0]); gl.uniform1i(u.uBird, FL_UNIT[1]); FLD.samp = true; }
    FLUGR[0] = E ? E.exposure : 1; FLUGR[1] = E ? E.sat : 1; FLUGR[2] = 0; FLUGR[3] = 1;
    var am = LZ.ambD, au = LZ.ambU; FLLT[0] = 0.5 * (am[0] + au[0]); FLLT[1] = 0.5 * (am[1] + au[1]); FLLT[2] = 0.5 * (am[2] + au[2]); FLLT[3] = GLOW_ENC * N;
    gl.uniform2f(u.uOut, VW.outW, VW.outH); gl.uniform2f(u.uTan, VW.tanX, VW.tanY);
    gl.uniform4fv(u.uGr, FLUGR); gl.uniform3fv(u.uLift, E ? E.lift : LIFT0); gl.uniform3fv(u.uGain, E ? E.gain : GAIN0); gl.uniform4fv(u.uLt, FLLT);
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[0]); gl.bindTexture(GL_TEXTURE_2D, FLD.tex); gl.activeTexture(GL_TEXTURE0);
    gl.disable(GL_DEPTH_TEST); gl.disable(GL_CULL_FACE); gl.depthMask(false);
    gl.enable(GL_BLEND); gl.blendFuncSeparate(GL_ONE, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE);
    for (i = 0; i < 2; i++) { var s = FLD.slots[i]; if (s && s.on) { var T = HOST.floodT(i); if (T) { floodDraw1(s, T[0], T[1]); any = true; } } }
    gl.disable(GL_BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
    for (i = 0; i < 2; i++) { gl.activeTexture(GL_TEXTURE0 + FL_UNIT[i]); gl.bindTexture(GL_TEXTURE_2D, null); }
    gl.activeTexture(GL_TEXTURE0);
    return any;
  }
  /* the ebb's first frame (Back): the live camera noted, the story from T (346) */
  function floodEbb(si, T) { var s = FLD.slots[si], C = HOST.camera(); if (!s || !s.on) return; s.ebb = { pos: C.pos.slice(), r: C.r.slice(), u: C.u.slice(), f: C.f.slice(), T: T }; }
  /* a slot's birds all retired at T (its tail done) */
  function floodDone(si, T) { var s = FLD.slots[si]; if (!s || !s.on) return true; var B = s.P.B; for (var i = 0; i < s.P.n; i++) if (B[i * FL_NF + 46] > T) return false; return true; }
  function floodEnd(si) { var s = FLD.slots[si]; if (s) { s.on = false; s.P = null; } FLD.on = !!(FLD.slots[0] && FLD.slots[0].on) || !!(FLD.slots[1] && FLD.slots[1].on); }
  function floodLost() { FLD.prog = null; FLD.tex = null; FLD.PT = FLD.PT; FLD.posed = 0; FLD.slots = [null, null]; FLD.on = false; FLD.broken = false; FLD.samp = false; floodProgram(); }
