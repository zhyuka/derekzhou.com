  /* ---------------- the flood: the world's own birds (work-flood; docs/birds.md, THE FLOOD) ---------------- */

  /* The Work click lets the bird on "Work" go and its call runs through the birds in view (264); then the world's own
     birds come, as the world flies them and at its scale (the owner, 2026-12-09, through the hub: the flood is made of
     the same birds as the world; no bird ever comes at the screen): a flock of the sky's own kind sweeps in from the
     side away from the link with a wave of turning birds rolling through it, a skein (or a heron) with it, and the
     flow: birds of the sky's kinds coming in over the top and both sides at many points, every way converging on the
     link, the stoopers among them at up to FL_STOOP, so that by the cut the link's quarter is the densest (the hub,
     2026-12-09 19:51Z). Every
     one is drawn by the ink birds' own pass as a bird of the world, and none is ever wider on the window than the world's largest bird (a gull
     perched on the name: flWorldPx). At the cover (1.4 s) the page cuts to its paper (346) and /work follows.

     The plan is a pure function of the flood's substream, the window, the sky's class, the link's box and the camera
     at the click (no clock, no DOM, no state, no Math.random): every bird a closed-form path in metres in the level
     frame L at the click (origin the eye, x right, y up, z the view's heading on the level), two cubics in time with
     lines before, between and after them (C1), in story seconds from the click; the eye flies on at its own velocity
     (c(t) = vc t, its heading held). The ink birds' own pass draws each bird (020: FLH.extra, 246) along its way
     through the air, banked as it turns; tools/birds/flood-pose.js poses it for the tests and the frames tools. */
  var FL_TC = 1.4, FL_NF = 68, FL_NMAX = 600;   // s the cover (a first flood); floats a bird; birds at most
  var FL_KINDS = ['gull', 'goose', 'crow', 'ibis', 'heron'];
  var FL_V = { gull: 12, goose: 16.7, crow: 12, ibis: 14, heron: 10 };   // m/s through the air (goose and gull: doi:10.1371/journal.pbio.0050197)
  /* flap-glide bouts: beats [min, max], then a glide of [min, max] s; null: continuous */
  var FL_BOUT = { gull: [2, 4, 0.3, 0.8], crow: [4, 8, 0.2, 0.4], ibis: [3, 6, 0.3, 0.6], goose: null, heron: null };
  /* a bird's longest drawn line within 30 deg of upright (device px; 0 if its longest is not): it posed on the wing model's
     own rows (16 beat phases and the glide a kind, made once), blended by its phase, glide and trim as it is drawn */
  var FLR = {}, FLU = [], FLUP = [0, 0, 0];
  function flUpright(V, q, A, sp, kind) {
    var R = FLR[kind], j, k, a, b;
    if (!R) {
      R = FLR[kind] = [];
      for (j = 0; j <= 16; j++) { var pose = LB.P.pose(), v = new Float64Array(138); if (j < 16) LB.cycle(kind, j / 16, { k: 1, D: 0 }, pose, new Float64Array(3)); else LB.P.glide(kind, 1, pose); LB.flexOf(kind, pose, v); R.push(v); }
    }
    var f = A.ph * 16, r0 = Math.floor(f) % 16, r1 = (r0 + 1) % 16, w = f - Math.floor(f), tb = R[A.trim >= 0 ? 0 : 8], at = Math.abs(A.trim);
    for (j = 0; j < 46; j++) {
      for (k = 0; k < 3; k++) { var bt = R[r0][3 * j + k] + (R[r1][3 * j + k] - R[r0][3 * j + k]) * w, gt = R[16][3 * j + k] + (tb[3 * j + k] - R[16][3 * j + k]) * at; FLUP[k] = bt + (gt - bt) * A.g; }
      var X = [0, 0, 0]; for (k = 0; k < 3; k++) X[k] = q[k] + sp * (FLUP[0] * A.f[k] + FLUP[1] * A.l[k] + FLUP[2] * A.u[k]);
      FLU[j] = FLU[j] || [0, 0, 0]; flProj(V, X, FLU[j]);
    }
    var L = 0, dx = 0, dy = 0;
    for (a = 0; a < 46; a++) for (b = a + 1; b < 46; b++) { var ex = FLU[a][0] - FLU[b][0], ey = FLU[a][1] - FLU[b][1], e2 = ex * ex + ey * ey; if (e2 > L) { L = e2; dx = ex; dy = ey; } }
    return Math.abs(dy) > 1.732 * Math.abs(dx) ? Math.sqrt(L) : 0;
  }
  /* the cast by the sky's class (LIFE's kinds; no crows or ibis at night) */
  var FL_CAST = {
    glow: { flock: [['crow', 60], ['gull', 40]], other: [['skein', 55], ['ibis', 15], ['heron', 30]], stream: [['goose', 60], ['gull', 20], ['crow', 20]] },
    blue: { flock: [['crow', 75], ['gull', 25]], other: [['skein', 60], ['ibis', 15], ['heron', 25]], stream: [['goose', 60], ['crow', 20], ['gull', 20]] },
    first: { flock: [['crow', 70], ['gull', 30]], other: [['skein', 80], ['heron', 20]], stream: [['goose', 60], ['gull', 20], ['crow', 20]] },
    moon: { flock: [['gull', 1]], other: [['skein', 70], ['heron', 30]], stream: [['goose', 70], ['gull', 30]] }
  };
  var FG = { flock: 0, other: 1, stream: 2, stoop: 3 };
  var FL_STOOP = 32, FL_EL0 = 10 * DEG, FL_EL1 = 4 * DEG, FL_EL2 = -3 * DEG, FL_PACE = 1.2, FL_ELHI = 28 * DEG, FL_SPACE = 0.9, FL_UPPX = 15, FL_AXIS = Math.SQRT1_2, FL_NE = 2.4, FL_BANK = 35 * DEG;   // m/s at most, a steep-gliding flood bird (the hub, 2026-12-09 19:51Z and 22:18Z), every other bird 23 at most; readable gulls (the hub, 2026-12-10 03:25Z): every 100 ms to the cut each bird's centre FL_SPACE x the larger span drawn from every other's (spacing), none drawn over FL_UPPX px upright, no flow bird under 45 deg to the eye's ray (FL_AXIS), at most FL_BANK of bank or roll; FL_NE x the ways in, for the spacing to choose among
  var FL_WHIFF = 0.25;   // a flood in four: one goose of the skein whiffles (https://en.wikipedia.org/wiki/Whiffling); 0 turns it off
  /* the world's largest bird on the window (the hub, 2026-12-09: the flood is made of the world's own birds at the
     world's scale; none nearer, or larger in the window, than the world's own birds get): a gull perched on the name,
     260's perchSpan at k 1, SPAN (010) x PERCH.scale (260) x SORTS.gull.size, CSS px at view 1 (test/unit/flood.mjs
     checks it against those sources); by the window as 040's view. No flood bird's span on the window is ever over it */
  var FL_WORLD_SPAN = 22 * 4.2 * 1.05;
  function flWorldPx(V) {
    var cw = V.W / V.dpr, ch = V.H / V.dpr, view = Math.max(0.72, Math.min(1.12, Math.pow(Math.min(cw, 1.6 * ch) / 1100, 0.4)));
    return FL_WORLD_SPAN * view * V.dpr;   // (device px)
  }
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
  /* never edge-on (the hub, 2026-12-03 02:31Z): the least pitch (nose up 20 to down 30 deg) and steady bank (to +-ph deg)
     that turn a bird at p (by the eye) flying at vel so its up is at least tgt (0.62: its wings 38 deg or more off the
     line of sight) along the ray to it; flAttitude's own frame: l = Y x f, u = l x f, pitched about l, banked about f. Failing
     that, the most it can face. bankOnly: its pitch held level (the hero's is its flare's) */
  function flFace(p, vel, ph, bankOnly, tgt) {
    tgt = tgt || 0.62;
    var vl = Math.hypot(vel[0], vel[1], vel[2]) || 1, f = [vel[0] / vl, vel[1] / vl, vel[2] / vl], l = [-f[2], 0, f[0]], ll = Math.hypot(l[0], l[2]) || 1;
    l[0] /= ll; l[2] /= ll;
    var u = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]], best = { pk: 0, phi: 0, face: -1, c: 1e9 }, ps = typeof p[0] === 'number' ? [p] : p;   // (p: a point, or several: the face the least over them)
    for (var a = 20; a >= -30; a -= 2.5) for (var bb = -ph; bb <= ph; bb += 2.5) {
      if (bankOnly && a !== 0) continue;
      var pk = a * DEG, b = bb * DEG, cp = Math.cos(pk), sp = Math.sin(pk), cb = Math.cos(b), sb = Math.sin(b), fc = 1;
      for (var m = 0; m < ps.length; m++) { var fm = 0, pm = ps[m]; for (var k = 0; k < 3; k++) fm += ((u[k] * cp - f[k] * sp) * cb - l[k] * sb) * pm[k]; fc = Math.min(fc, Math.abs(fm) / (Math.hypot(pm[0], pm[1], pm[2]) || 1)); }
      var c = Math.abs(a) + Math.abs(bb), ok = fc >= tgt, bok = best.face >= tgt;
      if (ok ? !bok || c < best.c : !bok && fc > best.face) best = { pk: pk, phi: b, face: fc, c: c };
    }
    return best;
  }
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
    var T = [b[o + 3], b[o + 7], b[o + 11], b[o + 15], b[o + 51], b[o + 55]], C = [o, o + 16, o + 48], k, D, u, w, j, last = -1;
    for (j = 0; j < 3; j++) {
      if (T[2 * j] >= FL_FAR) break;
      if (t >= T[2 * j] && t < T[2 * j + 1]) {   // (on cubic j)
        var c = C[j]; D = T[2 * j + 1] - T[2 * j]; u = (t - T[2 * j]) / D; w = 1 - u;
        for (k = 0; k < 3; k++) {
          var p0 = b[c + k], p1 = b[c + 4 + k], p2 = b[c + 8 + k], p3 = b[c + 12 + k];
          pos[k] = w * w * w * p0 + 3 * w * w * u * p1 + 3 * w * u * u * p2 + u * u * u * p3;
          vel[k] = (3 * w * w * (p1 - p0) + 6 * w * u * (p2 - p1) + 3 * u * u * (p3 - p2)) / D;
          acc[k] = (6 * w * (p2 - 2 * p1 + p0) + 6 * u * (p3 - 2 * p2 + p1)) / (D * D);
        }
        return;
      }
      if (t >= T[2 * j + 1]) last = j;
    }
    if (last < 0) { D = T[1] - T[0]; for (k = 0; k < 3; k++) { vel[k] = 3 * (b[o + 4 + k] - b[o + k]) / D; pos[k] = b[o + k] + vel[k] * (t - T[0]); acc[k] = 0; } return; }   // (the line before the first)
    var e = C[last]; D = T[2 * last + 1] - T[2 * last];   // (the line after the last cubic passed: its end, its end's velocity)
    for (k = 0; k < 3; k++) { vel[k] = 3 * (b[e + 12 + k] - b[e + 8 + k]) / D; pos[k] = b[e + 12 + k] + vel[k] * (t - T[2 * last + 1]); acc[k] = 0; }
  }

  /* ---- the bird's floats (17 x vec4) ----
     0 P0 t0 | 1 P1 t1 | 2 P2 t2 | 3 P3 t3          the first cubic on [t0, t1] (P), its points' times
     4 Q0 kind | 5 Q1 span | 6 Q2 birth | 7 Q3 group  the second on [t2, t3] (Q: Q0 on the line from P3); kind, span (m)
     8 rate (Hz), phase at 0, bout (s; 0 continuous), flap share
     9 glide from (s), pitch (rad, nose up), pitch from, pitch full (s)
     10 roll at (s), roll (rad, + right wing down), whiffle at (s; the hero: let go at), trim seed
     11 bank trim (rad), arm trim, retire (s), flare (the flare row's most)
     12 R0 t4 | 13 R1 t5 | 14 R2 brake off from | 15 R3 brake off by   the third cubic on [t4, t5] (R: R0 on the line from Q3; t4 FL_FAR: none); the brake row's let-go (0: none)
     16 braking: yaw (rad, about the world's up), bank (rad), the tail's twist (rad): each with the brake's weight; a steady bank (rad: its planform to the eye; the wave's roll takes its place; the hero's: its pitch till the flare)
     (the path: a line, P, a line, Q, a line, R, a line; each line the cubic before it's end velocity) */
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
    var R = d.R || d.Q, tr = d.R ? d.tR : [FL_FAR, FL_FAR + 1];
    for (k = 0; k < 3; k++) { B[o + 48 + k] = R[0][k]; B[o + 52 + k] = R[1][k]; B[o + 56 + k] = R[2][k]; B[o + 60 + k] = R[3][k]; }
    B[o + 51] = tr[0]; B[o + 55] = tr[1]; B[o + 59] = d.bk ? d.bk[0] : 0; B[o + 63] = d.bk ? d.bk[1] : 0;
    B[o + 64] = d.yaw || 0; B[o + 65] = d.bank || 0; B[o + 66] = d.twist || 0; B[o + 67] = d.sbank || 0;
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
    var seed = b[o + 43];
    var phi = Math.atan(Math.sqrt(vh2) * psiDot / G);
    phi = Math.max(-70 * DEG, Math.min(70 * DEG, phi)) + b[o + 44] * flTrim(seed, tw, 0.31, 0.77);
    var re = flRollEnv(b[o + 40], t); phi = (phi + b[o + 67]) * (1 - re) + b[o + 41] * re;   // (its steady bank, its planform to the eye; the wave's roll, to the eye and never past it, in its place)
    if (b[o + 42] < FL_FAR && t > b[o + 42]) { var uw = Math.min(1, (t - b[o + 42]) / 0.7); phi += 160 * DEG * 0.5 * (1 - Math.cos(TAU * uw)); }
    var pk = b[o + 37] * flSm(b[o + 38], b[o + 39], t);
    /* left: f x Y; up: left x f; pitched up by pk about left; banked by phi about forward (+: the right wing down) */
    var l = [-f[2], 0, f[0]], ll = Math.hypot(l[0], l[2]) || 1; l[0] /= ll; l[2] /= ll;
    var u = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]];
    var cp = Math.cos(pk), sp = Math.sin(pk), cb = Math.cos(phi), sb = Math.sin(phi), k;
    var f2 = [], u2 = [];
    for (k = 0; k < 3; k++) { f2[k] = f[k] * cp + u[k] * sp; u2[k] = u[k] * cp - f[k] * sp; }
    A.f = f2; A.l = []; A.u = []; A.phi = phi; A.pk = pk;
    for (k = 0; k < 3; k++) { A.l[k] = l[k] * cb + u2[k] * sb; A.u[k] = u2[k] * cb - l[k] * sb; }
    /* the wing: the beat's phase (wall time), the glide's share (the bout's, the forced glide's, the roll's), the arm's
       trim */
    A.ph = ((b[o + 33] + b[o + 32] * tw) % 1 + 1) % 1;
    var g = 0, bp = b[o + 34];
    if (bp > 0) { var ub = ((tw / bp + seed * 7.1) % 1 + 1) % 1, fs = b[o + 35], rr = Math.min(0.3, 0.15 / bp); g = flSm(fs, fs + rr, ub) * (1 - flSm(1 - rr, 1, ub)); }
    g = Math.max(g, flSm(b[o + 36], b[o + 36] + 0.15, t));
    if (b[o + 40] < FL_FAR) g = Math.max(g, flSm(b[o + 40] - 0.15, b[o + 40], t) * (1 - flSm(b[o + 40] + 0.7, b[o + 40] + 0.85, t)));
    A.g = g; A.trim = b[o + 45] * flTrim(seed, tw, 0.53, 0.19);
    return A;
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
     DOM's). Every bird the world's own kind at the world's scale: none ever wider on the window than the world's largest
     (flWorldPx). Returns { B (FL_NF floats a bird), n, far (ids, back to front), tc, side, dF, wpx (the cap, device
     px), cast } */
  function floodPlan(seed, V, cls, lk, PT) {
    var r = floodRnd(seed), C = FL_CAST[cls] || FL_CAST.glow, birds = [], PL = flPlanes(V), k, i;
    var cssW = V.W / V.dpr, cssH = V.H / V.dpr, ph = Math.max(0, Math.min(1, (cssW - 390) / (1440 - 390)));
    var fpx = (V.W / 2) / V.tanX, sh = Math.min(V.W, V.H), lx = lk ? lk.x : V.W * 0.2, ly = lk ? V.H - lk.y : V.H * 0.06;   // (fpx: device px a m at 1 m; the link's centre, Y up)
    var side = lx < V.W / 2 ? 1 : -1;   // the flock's way in: the side away from the link (-1 the left), flying toward it (the hub, 2026-12-09 19:51Z: every bird's way converges on the link)
    var vcl = Math.hypot(V.vc[0], V.vc[1], V.vc[2]), hd = [V.vc[0] / (vcl || 1), 0, V.vc[2] / (vcl || 1)], hl = Math.hypot(hd[0], hd[2]);
    if (hl < 0.5) hd = [0, 0, 1]; else { hd[0] /= hl; hd[2] /= hl; }
    var rgt = [hd[2], 0, -hd[0]];   // (the heading's right on the level)
    function base(kind, g, span, rr) {
      var bt = FL_BOUT[kind], rate = LB.rate(kind, 'class') * (1 + 0.03 * (2 * rr() - 1)), boutP = 0, flap = 1;
      if (bt) { var nb = flU(rr, bt[0], bt[1]), gl = Math.min(flU(rr, bt[2], bt[3]), 0.54 * nb / rate); boutP = nb / rate + gl; flap = (nb / rate) / boutP; }   // (beating 65 % of the time or more, its glides short: the hub, 22:47Z, the beat shows the M)
      return { kind: kind, g: g, span: span, birth: 0, rate: rate, ph: rr(), bout: boutP, flap: flap, glide: FL_FAR, pitch: 0, pf: FL_FAR, pF: FL_FAR + 1,
        rollT: FL_FAR, roll: 0, whiff: FL_FAR, seed: rr(), trimB: 4.6 * DEG, trimA: 0.16, retire: FL_FAR, flare: 0 };
    }
    /* the cap: the world's largest bird on this window; dMin(span) the nearest a bird of that span may be, and the eye's
       own way to the cover added (a bird ahead comes nearer as the eye flies on) */
    var wpx = flWorldPx(V), eyeW = vcl * FL_TC;
    function dMin(span) { return fpx * span / wpx; }
    function hrot(v, a) { var c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; }   // (on the level: + turns right)
    /* past the cover (or its own turn), a bird turns onto the eye's own heading, faster than the eye (vcl + 6, at most
       21 m/s): it draws away, never nearer, as Back's ebb flies on (the flock was eaten by the cap without it) */
    function flAway(d, rr) {
      var D1 = d.t[1] - d.t[0], v0 = [], q0 = [], ta = Math.max(FL_TC, d.t[1]) + flU(rr, 0.1, 0.3), vA = Math.max(vcl + 1, Math.min(21, FL_PACE * FL_V[d.kind])), k2;
      for (k2 = 0; k2 < 3; k2++) { v0[k2] = 3 * (d.P[3][k2] - d.P[2][k2]) / D1; q0[k2] = d.P[3][k2] + v0[k2] * (ta - d.t[1]); }
      var v1 = [hd[0] * vA + v0[0] * 0.3, Math.max(v0[1], 0.5), hd[2] * vA + v0[2] * 0.3], l1 = Math.hypot(v1[0], v1[1], v1[2]) || 1;
      for (k2 = 0; k2 < 3; k2++) v1[k2] *= vA / l1;
      flCubic2(d, ta, ta + 0.8, [q0[0] + (v0[0] + v1[0]) * 0.4, q0[1] + (v0[1] + v1[1]) * 0.4, q0[2] + (v0[2] + v1[2]) * 0.4], v1);
    }

    /* 1. the flock: one body of one kind, a broad sheet 4-14 deg above the eye (and 15 m over the land), its long axis
       along the click's side of the view on the level (from 18-24 m out to 42-50 m: a bird farther, face on, is a dash: its chord, 7.3 % of its span, under 2 px), flying across the view at 60-75 deg
       to the eye's heading; its rim over the click's side at 200-400 ms */
    var fk = flPick(r, C.flock), fs = B_SPAN * SORTS[fk].size * MODEL_K, vF = FL_V[fk] * flU(r, 0.95, 1.05), dF = hrot(hd, -side * flU(r, 35, 50) * DEG);   // (entering from the left it flies right, at 35-50 deg to the heading: square across, its span lay along the view and its beat drew upright, a tall arc: the hub, 2026-12-10 03:25Z)
    var pv = Math.asin(Math.max(-1, Math.min(1, V.f[1]))), fy = Math.atan(V.tanY);   // (the camera's pitch and half its vertical field: the sheet held inside the view, whatever the pitch)
    var elev = Math.max(pv - 0.5 * fy, Math.min(pv + 0.45 * fy, flU(r, 16, 26) * DEG)), dNear = Math.max(flU(r, 14, 19), 1.15 * dMin(fs) + eyeW), dFar = Math.max(flU(r, 42, 50), dNear + flU(r, 24, 32)), eb = Math.atan(V.tanX) * 0.8, ax = hrot(hd, side * eb + flU(r, -8, 8) * DEG);   // (its near edge beyond the world's largest bird's distance, with the eye's way)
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
      if (fk === 'gull' && ph > 0.5) { d.bout = 0; d.flap = 1; }
      d.ph = (i * 0.6180339887 + 0.25) % 1;   // (the flock's beats spread evenly round the stroke, as the flow's)   // (on a wide window a flock gull beats on: its glide's long flat wing drew as a dash, 98 % flat, the frames over the bar while the flock is in view: BIRDS' measure of 02:10Z)
      var Dh = Math.hypot(S[i][0] - S[org][0], S[i][1] - S[org][1]) / sp0, tw = tW + floodWaveT(Dh, vmax, 0.12) + flU(r, 0, 0.04);
      var pt = [p0[0] + wF[0] * tw, p0[1], p0[2] + wF[2] * tw], qe = [pt[0] - V.vc[0] * tw, pt[1] - V.vc[1] * tw, pt[2] - V.vc[2] * tw];
      /* never edge-on (the hub, 2026-12-03 02:31Z): pitched and banked so the eye sees its planform; the wave's turn
         rolls it to the bank that faces the eye most, never past edge-on to it (where that faces the ray 0.62 or more;
         else it flies straight on); under 45 px by the cover it glides, its wings spread (a far beat's upstroke is
         edge-on) */
      var q12 = [p0[0] + (wF[0] - V.vc[0]) * 1.2, p0[1] - V.vc[1] * 1.2, p0[2] + (wF[2] - V.vc[2]) * 1.2];   // (where it is at 1.2 s, by the eye)
      var q12l = Math.max(1, Math.hypot(q12[0], q12[1], q12[2])), sp12 = fpx * d.span / q12l / V.dpr;
      var fF = flFace(q12, wF, 35); d.pitch = fF.pk; d.pf = -2; d.pF = -1; d.sbank = Math.max(-FL_BANK, Math.min(FL_BANK, fF.phi));
      var lft = [-dF[2], 0, dF[0]], sgn = -(qe[0] * lft[0] + qe[2] * lft[2]) > 0 ? 1 : -1;   // (the eye on its left: it turns right, away)
      var dH = sgn * flU(r, 30, 40) * DEG, rl = flU(r, 0, 1), bis = hrot(dF, dH / 2), d1 = hrot(dF, dH), rF = flFace(qe, [d1[0] * vF, 0, d1[2] * vF], 80, true);
      if (tw < 3.5 && rF.face >= 0.5) {
        var TT = 0.7, L = vF * TT, ch = L * Math.sin(Math.abs(dH) / 2) / (Math.abs(dH) / 2);
        var p3 = [pt[0] + bis[0] * ch, pt[1], pt[2] + bis[2] * ch];
        flCubic(d, pt, wF, p3, [d1[0] * vF, 0, d1[2] * vF], tw, tw + TT);
        d.rollT = tw; d.roll = Math.max(-FL_BANK, Math.min(FL_BANK, rF.phi));   // (at most FL_BANK: rolled past it, its span drew upright, a tall arc: the hub, 2026-12-10 03:25Z)
      } else flLine(d, p0, wF, 0);
      flAway(d, r);
      birds.push(d);
    }
    var nFlock = birds.length;

    /* 2. the other flock: a skein of 7-11 geese (or ibis in a line) at 30-45 m, in over the flock's side and flying
       with it toward the link (within -10 to 25 deg of its way), 2 spans or more above or below its plane; or one heron
       at 25-40 m, its slow deep beat */
    var ok = flPick(r, C.other), oKind = ok === 'skein' ? 'goose' : ok, oN = ok === 'skein' ? Math.round(flU(r, 7, 11)) : ok === 'ibis' ? Math.round(flU(r, 5, 7)) : 1;
    var os = B_SPAN * SORTS[oKind].size * MODEL_K, oD = Math.max(ok === 'heron' ? flU(r, 25, 40) : flU(r, 30, 45), 1.15 * dMin(os) + eyeW), vO = FL_V[oKind];
    var dO = hrot(dF, side * flU(r, -10, 25) * DEG), wO = [dO[0] * vO, 0, dO[2] * vO];
    var yO = yF + (r() < 0.5 ? -1 : 1) * flU(r, 2, 4) * os + (oD - cD) * Math.tan(elev); yO = Math.max(yO, (V.ground || -1e3) + 15, oD * Math.tan(2 * DEG));
    var oPts = [], whiff = ok === 'skein' && r() < FL_WHIFF ? 2 + Math.floor(r() * (oN - 2)) : -1, lphase = r(), oRate = LB.rate(oKind, 'class') * (1 + 0.03 * (2 * r() - 1));
    for (i = 0; i < oN; i++) {
      var stp = Math.ceil(i / 2), sd2 = i === 0 ? 0 : (i % 2 ? 1 : -1), gx = ok === 'skein' ? flU(r, 1.9, 3.0) : flU(r, 1.6, 2.2), gy = ok === 'skein' ? flU(r, 1.15, 1.45) : 0.15 * (2 * r() - 1);
      oPts.push([-stp * gx * os, sd2 * stp * gy * os, stp]);
    }
    var cO0 = [hd[0] * oD, yO, hd[2] * oD], tE = flU(r, 0.35, 0.7), lftO = [-dO[2], 0, dO[0]];
    function oPt(p, c0) { return [c0[0] + p[0] * dO[0] + p[1] * lftO[0], c0[1], c0[2] + p[0] * dO[2] + p[1] * lftO[2]]; }
    var oPts0 = oPts.map(function (p) { var q = oPt(p, cO0); q.push(0.9 * os); return q; }), dlO = edgeShift(oPts0, wO, tE, side, V.tanX);
    var cO = [cO0[0] + V.r[0] * dlO, cO0[1] + V.r[1] * dlO, cO0[2] + V.r[2] * dlO];
    for (i = 0; i < oN; i++) {
      var d = base(oKind, FG.other, flSpan(oKind, r), r);
      flLine(d, oPt(oPts[i], cO), wO, 0);
      if (ok !== 'heron') { d.rate = oRate * (1 + 0.01 * (2 * r() - 1)); d.ph = ((lphase - oPts[i][2] * (oRate * 2.4 * os / vO - 0.18)) % 1 + 1) % 1; d.bout = 0; d.flap = 1; }   // (the beat's wave down each arm: the spatial phase f d / U - 0.18, doi:10.1038/nature12939)
      if (i === whiff) d.whiff = flU(r, 1.2, 2.2);
      var qO = oPt(oPts[i], cO); for (k = 0; k < 3; k++) qO[k] += (wO[k] - V.vc[k]) * 1.0;
      var fO = flFace(qO, wO, 35); d.pitch = fO.pk; d.pf = -2; d.pF = -1; d.sbank = fO.phi;   // (never edge-on: its planform to the eye)
      birds.push(d);
    }

    /* 3. the flow (the hub's 2026-12-09 19:51Z: every bird's way converges on the link, the link's quarter the densest
       by the cut, never a wall at an edge; nothing larger than the perched gull): NE ways in along the top and both sides
       (above the link's height), more of them nearer the link's quarter, each a few birds of the sky's kinds coming in
       over that point one after another (more nearer the link). Each at its own depth, beyond the cap's (held past it off the
       axis, where the window stretches a bird by 1 / cos^2), flying for a point on its way to the link (up to 0.45 of the way out from it, never on its edge's side of it, and
       100 CSS px or more in from the sides, 60 up from the foot) at that depth, to be there
       at 1.0-1.35 s, at what speed that asks: its kind's cruise to 21 m/s on the level, or, a
       bird whose way falls 30 deg or more, a steep glide (its wings spread as the M, no beat) at up to FL_STOOP,
       never steeper than 32 deg (the hub, 22:18Z); each pitched and banked (at most 35 deg: the hub, 20:27Z, the M level as the world's birds fly, seen
       from below or behind) to show the eye its planform all through its time in the flood */
    function flYEl(X, e) { var lo3 = -V.H, hi3 = 2 * V.H; for (var it3 = 0; it3 < 30; it3++) { var m3 = (lo3 + hi3) / 2; if (flRay(V, X, m3)[1] < Math.sin(e)) lo3 = m3; else hi3 = m3; } return lo3; }   // (the window's Y, up, at elevation e above the eye line on column X)
    var FLE0 = [0, 0, 0], FLE1 = [0, 0, 0], NE = Math.round(FL_NE * (90 + 50 * ph)), nK = {}, y0 = Math.max(0, Math.min(V.H, flYEl(0, FL_EL0))), per = V.W + 2 * (V.H - y0), dg = Math.hypot(V.W, V.H), ns = 0;
    function perPt(u) { return u < V.H - y0 ? [-0.01 * V.W, y0 + u, 1, 0] : u < V.H - y0 + V.W ? [u - (V.H - y0), 1.01 * V.H, 0, -1] : [1.01 * V.W, V.H - (u - (V.H - y0) - V.W), -1, 0]; }   // (the left side up from the link's height, the top left to right, the right side down: the point, the inward normal)
    function perW(u) { var e = perPt(u); var qx = lx < V.W / 2 ? [0, V.W / 2] : [V.W / 2, V.W], qy = [flYEl(e[0], -2 * DEG), flYEl(e[0], 8 * DEG)], dq = Math.hypot(Math.max(qx[0] - e[0], 0, e[0] - qx[1]), Math.max(qy[0] - e[1], 0, e[1] - qy[1])); return (0.27 - 0.12 * ph + Math.exp(-dq / ((0.06 + 0.04 * ph) * dg))) * (e[3] < 0 ? 0.3 : 1) * ((e[0] < V.W / 2) === (lx < V.W / 2) ? 1 : 0.25 + 0.15 * ph) * (ph > 0.5 && flRay(V, e[0], e[1])[1] > Math.sin(FL_ELHI) ? 0.1 : 1); }   // (a wide window's ways in high up fewer: a bird 30 deg or more overhead drew flat, the frames over the bar: BIRDS' measure of 02:10Z; 0.1 since the spacing's choice among more ways, the early frames' few birds high: BIRDS' tool on 8f26e0e)   // (the top's ways fewer: a glide down from there, at most 32 deg, is still high at the cut: the hub, 00:16Z, the densest at the cut the left-centre)   // (more ways in nearer the link's quarter of the window: their birds reach it by the cut)
    var cum = [0], NQ = 240; for (i = 1; i <= NQ; i++) cum.push(cum[i - 1] + perW((i - 0.5) / NQ * per));
    for (var si = 0; si < NE; si++) {
      var cq = (si + flU(r, 0.15, 0.85)) / NE * cum[NQ], qi = 1; while (qi < NQ && cum[qi] < cq) qi++;
      var u0 = (qi - 1 + (cq - cum[qi - 1]) / (cum[qi] - cum[qi - 1] || 1)) / NQ * per, ep = perPt(u0), ex = ep[0], ey = ep[1], enl = [ep[2], ep[3]], gap = per / NE / perW(u0) * cum[NQ] / NQ / (per / NQ);
      var sk = flPick(r, C.stream); if (sk === 'crow' && ph > 0.5) sk = 'goose';   // (a wide window's flow: no crows, geese in their place: crossing a wide view a crow drew flat, 65 % against the world's 36 %, BIRDS' measure of 01:21Z)
      var ss = B_SPAN * SORTS[sk].size * MODEL_K, nb = Math.round(flU(r, 1.6, 4.4) * (0.7 + 0.5 * Math.max(0, perW(u0) - 0.27 + 0.12 * ph))), te0 = flU(r, 0.05, 0.4);   // (each way's first bird; its entry held later below if it is slow to cross its edge)
      var e0 = flRay(V, ex, ey), c0 = e0[0] * V.f[0] + e0[1] * V.f[1] + e0[2] * V.f[2], d0 = (1.08 * dMin(ss) + 2 * ss) / Math.max(0.3, c0 * c0), sD = d0 * flU(r, 1, 1.45);   // (the cap's distance, and two spans for its sphere seen from its nearest point; no eye's way added: flying with the eye's own velocity in its way, it comes no nearer as the eye flies on)
      for (i = 0; i < nb; i++) {
        var te = te0 + i * flU(r, 0.07, 0.16), dd = sD * flU(r, 0.95, 1.08), jg = flU(r, -0.4, 0.4) * gap, mo = 0;   // (on the edge itself at te: its entry time is held late enough below that its sphere was wholly outside at the click)
        var er = flRay(V, ex + enl[1] * jg - enl[0] * mo, ey - enl[0] * jg - enl[1] * mo);
        var pe = [0, 0, 0]; for (k = 0; k < 3; k++) pe[k] = er[k] * dd + V.vc[k] * te;   // (at the view's edge at te, the eye on by then)
        var ta = flU(r, 0.85, 1.25), tX = Math.min(V.W - 100 * V.dpr, Math.max(100 * V.dpr, lx + flU(r, 0.05, 0.35) * V.W)), at = flRay(V, tX, flYEl(tX, flU(r, -2, 6) * DEG)), dT = dd * flU(r, 0.9, 1.1), cT = at[0] * V.f[0] + at[1] * V.f[1] + at[2] * V.f[2]; dT = Math.max(dT, (1.08 * dMin(ss) + 2 * ss) / Math.max(0.3, cT * cT));
        /* its way by the eye: straight from where it comes in (by the eye) toward that point, at the world's own pace
           (the hub, 2026-12-10 00:21Z: readability over arrival; at 21-32 m/s a turn's bank rolled the birds edge-on):
           between its kind's cruise and 1.2 times it, never falling over 20 deg: w = vc + s u, the eye's own velocity
           added, so it never drifts back out over its edge */
        var du = [0, 0, 0]; for (k = 0; k < 3; k++) du[k] = at[k] * dT - er[k] * dd;
        var dul = Math.hypot(du[0], du[1], du[2]) || 1; for (k = 0; k < 3; k++) du[k] /= dul;
        var vu = V.vc[0] * du[0] + V.vc[1] * du[1] + V.vc[2] * du[2], cr = FL_V[sk], w = [0, 0, 0], vmx = Math.min(21, FL_PACE * cr);
        var sMx = -vu + Math.sqrt(Math.max(0, vu * vu - vcl * vcl + vmx * vmx)), sMn = vu * vu - vcl * vcl + cr * cr > 0 ? -vu + Math.sqrt(vu * vu - vcl * vcl + cr * cr) : 0;
        var sv = Math.max(sMn, Math.min(sMx, dul / Math.max(0.3, ta - te)));
        for (k = 0; k < 3; k++) w[k] = V.vc[k] + sv * du[k];
        var dv = Math.atan2(-w[1], Math.hypot(w[0], w[2]));
        if (dv > 20 * DEG) { var wh = Math.hypot(w[0], w[2]) || 1, wl = Math.hypot(w[0], w[1], w[2]); w[1] = -wh * Math.tan(20 * DEG); var sc = wl / Math.hypot(w[0], w[1], w[2]); for (k = 0; k < 3; k++) w[k] *= sc; }   // (a gentle descent, never a steep glide)
        /* its sphere crosses the edge at its own speed on the window: it comes in at te, born no sooner than 60 ms (born out
           of view, the flood's rule); a slow bird (the world's pace) comes in later */
        var qa = [er[0] * dd, er[1] * dd, er[2] * dd], qb = [qa[0] + (w[0] - V.vc[0]) * 0.1, qa[1] + (w[1] - V.vc[1]) * 0.1, qa[2] + (w[2] - V.vc[2]) * 0.1];
        flProj(V, qa, FLE0); flProj(V, qb, FLE1);
        var vin = ((FLE1[0] - FLE0[0]) * enl[0] + (FLE1[1] - FLE0[1]) * enl[1]) / 0.1, mpx = 1.1 * fpx * ss / dd / Math.max(0.3, c0);
        if (vin < 2) continue;   // (one that would never come in over its edge: not flown)
        te = Math.max(te, 0.06 + mpx / vin);
        for (k = 0; k < 3; k++) pe[k] = er[k] * dd + V.vc[k] * te;
        var ds = base(sk, FG.stream, flSpan(sk, r), r);
        ds.ph = ((nK[sk] = (nK[sk] || 0) + 1) * 0.6180339887 + 0.5) % 1;   // (each kind's beats spread evenly round the stroke, a golden-ratio step a bird: drawn at random, half the geese at once sat at the stroke's foot and drew flat: BIRDS' measure of 02:37Z)
        if (sk === 'gull') { ds.bout = 0; ds.flap = 1; }   // (a flow gull beats on: its glide's long flat wing drew as a dash, 99 % flat: BIRDS' measure of 00:51Z)
        var t1 = Math.max(te, FL_TC) + flU(r, 0.1, 0.3), p1 = [pe[0] + w[0] * (t1 - te), pe[1] + w[1] * (t1 - te), pe[2] + w[2] * (t1 - te)], vA = Math.max(vcl + 1, vmx);
        var v1 = [hd[0] * vA + w[0] * 0.3, Math.max(w[1], 0.5), hd[2] * vA + w[2] * 0.3], v1l = Math.hypot(v1[0], v1[1], v1[2]) || 1; for (k = 0; k < 3; k++) v1[k] *= Math.min(21, vA) / v1l;
        flCubic(ds, p1, w, [p1[0] + (w[0] + v1[0]) * 0.4, p1[1] + (w[1] + v1[1]) * 0.4, p1[2] + (w[2] + v1[2]) * 0.4], v1, t1, t1 + 0.8);   // (past the cover it turns onto the eye's own heading, faster than the eye: it draws away, never nearer, as Back's ebb flies on)
        ds.pitch = 0; ds.sbank = 0;   // (no steady bank or pitch of its own: the bank the world's own turns give, the hub's 00:21Z; its way is straight to the cover)
        birds.push(ds); ns++;
      }
    }

    /* births and retirements: born 50 ms before its sphere first touches the view (never in it), retired 250 ms after it
       last leaves it */
    var tEnd = 9;
    for (i = 0; i < birds.length; i++) {
      var b = birds[i], sn = floodSeen(V, PL, b, 0.9 * b.span, tEnd, 0.05);
      b.birth = Math.max(0, sn[0] - 0.05);
      b.retire = sn[1] < 0 || sn[0] < 0.05 ? -1 : sn[1] + 0.25;   // (one in the view at the click is not flown: every bird comes in over an edge)
    }
    /* the cap, sure: a bird whose span on the window would be over the world's largest at any time it is in the view
       (the eye on at its own speed past the cover, as Back's ebb flies it) is not flown */
    var NFR = Math.round(FL_TC * 10) + 1, KP = /** @type {number[][]} */ ([]), MYK = [];
    for (i = 0; i < NFR; i++) KP.push([]);
    var FLA = {}, FLP0 = [0, 0, 0], kept = [], pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0], q = [0, 0, 0], B1 = new Float32Array(FL_NF), nF0 = nFlock;
    for (i = 0; i < birds.length; i++) {
      var bd2 = birds[i], ok2 = bd2.retire >= 0;
      floodPack(B1, 0, bd2);
      /* spacing (the hub, 03:25Z: no two flood birds drawn on each other; the count follows from it): every 100 ms to the
         cut, its centre on the window FL_SPACE x the larger span drawn (its span at its distance) from every bird kept */
      MYK.length = 0;
      for (var fr = 0; ok2 && fr < NFR; fr++) {
        var tf = fr / 10; if (tf < bd2.birth || tf > bd2.retire) continue;
        flPath(B1, 0, tf, pos, vel, acc); for (k = 0; k < 3; k++) q[k] = pos[k] - V.vc[k] * tf; flProj(V, q, FLP0);
        var sw = fpx * bd2.span / Math.max(0.5, Math.hypot(q[0], q[1], q[2]));
        if (FLP0[2] < 1 || FLP0[0] < -sw / 2 || FLP0[0] > V.W + sw / 2 || FLP0[1] < -sw / 2 || FLP0[1] > V.H + sw / 2) continue;
        for (var kk2 = 0; kk2 < KP[fr].length; kk2 += 3) if (Math.hypot(KP[fr][kk2] - FLP0[0], KP[fr][kk2 + 1] - FLP0[1]) < FL_SPACE * Math.max(sw, KP[fr][kk2 + 2])) { ok2 = false; break; }
        MYK.push(fr, FLP0[0], FLP0[1], sw);
      }
      /* (the 25 ms pass last: the spacing turns most away first, and it costs the most) */
      for (var t = bd2.birth, runA = 0; ok2 && t <= Math.min(bd2.retire, tEnd); t += 0.025) {
        flPath(B1, 0, t, pos, vel, acc);
        for (k = 0; k < 3; k++) q[k] = pos[k] - V.vc[k] * t;
        if (!flInView(V, PL, q, 0.9 * bd2.span)) { runA = 0; continue; }   // (its wings and its wander about its way: the births' sphere)
        var qd = Math.hypot(q[0], q[1], q[2]), qz = q[0] * V.f[0] + q[1] * V.f[1] + q[2] * V.f[2] - 0.6 * bd2.span;
        if (qz <= 0.05 || fpx * bd2.span * (qd + 0.6 * bd2.span) / (qz * qz) > wpx) ok2 = false;   // (a sphere of its span projected, from its nearest point: off the axis the window stretches it; its drawn length never past it)
        /* readable gulls (the hub, 2026-12-10 03:25Z): no bird drawn over FL_UPPX px with its span within 30 deg of upright,
           and no flow bird flying under 45 deg to the eye's ray (head-on or tail-on: an X, a zigzag) for over 50 ms; a flow
           bird never under FL_EL1 above the eye line to 1 s, seen from below, and in the last 400 ms the front comes down
           below the name toward the link, to FL_EL2 (the hub, 22:47Z and 00:16Z) */
        if (t <= FL_TC + 0.05) {
          flAttitude(B1, 0, t, t, pos, vel, acc, FLA);
          if (flUpright(V, q, FLA, bd2.span, bd2.kind) > FL_UPPX * V.dpr) ok2 = false;
          if (bd2.g >= FG.stream) {
            var cax = Math.abs(vel[0] * q[0] + vel[1] * q[1] + vel[2] * q[2]) / ((Math.hypot(vel[0], vel[1], vel[2]) * qd) || 1); runA = cax > FL_AXIS ? runA + 0.025 : 0; if (runA > 0.05) ok2 = false;
            if (q[1] < Math.sin(t <= 1 ? FL_EL1 : FL_EL2) * qd) ok2 = false;
          }
        }
      }
      if (ok2) { for (k = 0; k < MYK.length; k += 4) KP[MYK[k]].push(MYK[k + 1], MYK[k + 2], MYK[k + 3]); kept.push(bd2); } else if (i < nF0) nFlock--;
    }
    birds = kept;
    var B = new Float32Array(birds.length * FL_NF), far = [];
    for (i = 0; i < birds.length; i++) { floodPack(B, i, birds[i]); far.push(i); }
    /* back to front by its mean depth over the flood */
    var dep = far.map(function (j) { var pp = [0, 0, 0], vv = [0, 0, 0], aa = [0, 0, 0]; flPath(B, j * FL_NF, 1, pp, vv, aa); return (pp[0] - V.vc[0]) * hd[0] + (pp[2] - V.vc[2]) * hd[2]; });
    far = far.map(function (j, q2) { return [j, dep[q2]]; }).sort(function (a, b2) { return b2[1] - a[1]; }).map(function (x) { return x[0]; });
    return { B: B, n: birds.length, far: far, nFlock: nFlock, tc: FL_TC, side: side, dF: dF, wpx: wpx, cast: { flock: fk, other: ok, threads: NE, flow: ns } };
  }

