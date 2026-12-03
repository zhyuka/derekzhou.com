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
  var FL_TC = 1.4, FL_NF = 68, FL_NEAR = 64, FL_NMAX = 600;   // s the cover (a first flood); floats a bird; the near range's ids at most; birds at most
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
  var FL_FOLD = [0.27, 0.6];   // m: in the page's light a facet is held under the paper by its own step (2-10 %: its facet and its facing, darker only) from fold[1] in, none from fold[0] in, by its least depth along the view (a plan's own: the hold's reach and 15 mm beyond; this, the tools' default): a near wing keeps its folds, the hold is the paper; distance alone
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
  /* never edge-on (the hub, 2026-12-03 02:31Z): the least pitch (nose up 20 to down 30 deg) and steady bank (to +-ph deg)
     that turn a bird at p (by the eye) flying at vel so its up is at least tgt (0.62: its wings 38 deg or more off the
     line of sight) along the ray to it; flAttitude's own frame: l = Y x f, u = l x f, pitched about l, banked about f. Failing
     that, the most it can face. bankOnly: its pitch held level (the hero's is its flare's) */
  function flFace(p, vel, ph, bankOnly, tgt) {
    tgt = tgt || 0.62;
    var vl = Math.hypot(vel[0], vel[1], vel[2]) || 1, f = [vel[0] / vl, vel[1] / vl, vel[2] / vl], l = [-f[2], 0, f[0]], ll = Math.hypot(l[0], l[2]) || 1;
    l[0] /= ll; l[2] /= ll;
    var u = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]], pl = Math.hypot(p[0], p[1], p[2]) || 1, best = { pk: 0, phi: 0, face: -1, c: 1e9 };
    for (var a = 20; a >= -30; a -= 2.5) for (var bb = -ph; bb <= ph; bb += 2.5) {
      if (bankOnly && a !== 0) continue;
      var pk = a * DEG, b = bb * DEG, cp = Math.cos(pk), sp = Math.sin(pk), cb = Math.cos(b), sb = Math.sin(b), fc = 0;
      for (var k = 0; k < 3; k++) fc += ((u[k] * cp - f[k] * sp) * cb - l[k] * sb) * p[k];
      fc = Math.abs(fc) / pl;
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
  /* the third cubic after the second: on [ta, tb] (ta past the second's end, on its line) to p3 with velocity v1 */
  function flCubic3(d, ta, tb, p3, v1) {
    var t3 = d.t[3], D2 = d.t[3] - d.t[2], D = tb - ta, v0 = [], r0 = [], R = [], k;
    for (k = 0; k < 3; k++) { v0[k] = 3 * (d.Q[3][k] - d.Q[2][k]) / D2; r0[k] = d.Q[3][k] + v0[k] * (ta - t3); }
    R.push(r0, [], [], p3.slice());
    for (k = 0; k < 3; k++) { R[1][k] = r0[k] + v0[k] * D / 3; R[2][k] = p3[k] - v1[k] * D / 3; }
    d.R = R; d.tR = [ta, tb];
  }
  /* a relative path (in the eye's frame of motion: q = p - vc t) as a world path: a cubic's points each moved by the
     eye's place at its own third */
  function flWorld(d, vc) {
    var k, j;
    for (j = 0; j < 4; j++) for (k = 0; k < 3; k++) {
      d.P[j][k] += vc[k] * (d.t[0] + (d.t[1] - d.t[0]) * j / 3);
      if (d.t[2] < FL_FAR) d.Q[j][k] += vc[k] * (d.t[2] + (d.t[3] - d.t[2]) * j / 3);
      else d.Q[j][k] = d.P[j][k];
      if (d.R) d.R[j][k] += vc[k] * (d.tR[0] + (d.tR[1] - d.tR[0]) * j / 3);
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
    var bkw = b[o + 63] > 0 ? flSm(b[o + 38], b[o + 39], t) * (1 - flSm(b[o + 59], b[o + 63], t)) : 0;   // (the brake's weight)
    if (b[o + 47] >= 1) {   // (the hero, flared: its body held to its hold's heading, not its way: a braking bird's body is not along its velocity)
      var hw = flSm(b[o + 38], b[o + 39], t) * (1 - flSm(b[o + 42], b[o + 42] + 0.15, t));
      if (hw > 0) { flPath(b, o, b[o + 15], FLQ0, FLQ1, FLQ2); var hx = vel[0] + (FLQ1[0] - vel[0]) * hw, hy = vel[1] + (FLQ1[1] - vel[1]) * hw, hz = vel[2] + (FLQ1[2] - vel[2]) * hw, hl = Math.hypot(hx, hy, hz) || 1; f = [hx / hl, hy / hl, hz / hl]; }
    }
    /* the turn read off the way over +-0.15 s (its velocity's change): the bank continuous where a cubic meets a line */
    flPath(b, o, t + FL_BH, FLQ0, FLQ1, FLQ2); var ax = FLQ1[0], az = FLQ1[2]; flPath(b, o, t - FL_BH, FLQ0, FLQ1, FLQ2); ax = (ax - FLQ1[0]) / (2 * FL_BH); az = (az - FLQ1[2]) / (2 * FL_BH);
    var psiDot = vh2 > 1e-6 ? (vel[2] * ax - vel[0] * az) / vh2 : 0;
    var seed = b[o + 43], hero = b[o + 47] >= 1;
    var phi = Math.atan(Math.sqrt(vh2) * psiDot / G);
    phi = Math.max(-70 * DEG, Math.min(70 * DEG, phi)) + b[o + 44] * flTrim(seed, tw, 0.31, 0.77);
    var re = flRollEnv(b[o + 40], t); phi = (phi + (hero ? 0 : b[o + 67])) * (1 - re) + b[o + 41] * re;   // (its steady bank, its planform to the eye; the wave's roll, to the eye and never past it, in its place)
    if (!hero && b[o + 42] < FL_FAR && t > b[o + 42]) { var uw = Math.min(1, (t - b[o + 42]) / 0.7); phi += 160 * DEG * 0.5 * (1 - Math.cos(TAU * uw)); }
    var pk = b[o + 37] * flSm(b[o + 38], b[o + 39], t) * (hero ? 1 - flSm(b[o + 42], b[o + 42] + 0.15, t) : 1);
    if (hero) pk += b[o + 67] * (1 - flSm(b[o + 38], b[o + 39], t));   // (the hero's glide in: nose down, its belly to the eye below, till the flare)
    if (hero) phi *= 1 - flSm(b[o + 38], b[o + 39], t) * (1 - flSm(b[o + 42], b[o + 42] + 0.15, t));   // (its flare level: no bank in the hold)
    if (bkw > 0) {   // (braking, seen whole: yawed off the view and banked, as a real bird turns; none by the hold)
      var ya = b[o + 64] * bkw, cy = Math.cos(ya), sy = Math.sin(ya), fx = f[0] * cy + f[2] * sy, fz = -f[0] * sy + f[2] * cy; f = [fx, f[1], fz];
    }
    A.tw = b[o + 66] * bkw;
    /* left: f x Y; up: left x f; pitched up by pk about left; banked by phi about forward (+: the right wing down) */
    var l = [-f[2], 0, f[0]], ll = Math.hypot(l[0], l[2]) || 1; l[0] /= ll; l[2] /= ll;
    var u = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]];
    var cp = Math.cos(pk), sp = Math.sin(pk), cb = Math.cos(phi), sb = Math.sin(phi), k;
    var f2 = [], u2 = [];
    for (k = 0; k < 3; k++) { f2[k] = f[k] * cp + u[k] * sp; u2[k] = u[k] * cp - f[k] * sp; }
    A.f = f2; A.l = []; A.u = [];
    for (k = 0; k < 3; k++) { A.l[k] = l[k] * cb + u2[k] * sb; A.u[k] = u2[k] * cb - l[k] * sb; }
    var tb = b[o + 65] * bkw;
    if (tb !== 0) {   // (the bank of the brake: the whole bird rolled about its way (the level heading), so the nose-up body leans in the view)
      var ct = Math.cos(tb), st = Math.sin(tb);
      [A.f, A.l, A.u].forEach(function (v) { var d = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], cx = f[1] * v[2] - f[2] * v[1], cyy = f[2] * v[0] - f[0] * v[2], cz = f[0] * v[1] - f[1] * v[0];
        var r0 = v[0] * ct + cx * st + f[0] * d * (1 - ct), r1 = v[1] * ct + cyy * st + f[1] * d * (1 - ct), r2 = v[2] * ct + cz * st + f[2] * d * (1 - ct); v[0] = r0; v[1] = r1; v[2] = r2; });
    }
    /* the wing: the beat's phase (wall time), the glide's share (the bout's, the forced glide's, the roll's), the arm's
       trim, the flare */
    A.ph = ((b[o + 33] + b[o + 32] * tw) % 1 + 1) % 1;
    var g = 0, bp = b[o + 34];
    if (bp > 0) { var ub = ((tw / bp + seed * 7.1) % 1 + 1) % 1, fs = b[o + 35], rr = Math.min(0.3, 0.15 / bp); g = flSm(fs, fs + rr, ub) * (1 - flSm(1 - rr, 1, ub)); }
    g = Math.max(g, flSm(b[o + 36], b[o + 36] + 0.15, t));
    if (b[o + 40] < FL_FAR) g = Math.max(g, flSm(b[o + 40] - 0.15, b[o + 40], t) * (1 - flSm(b[o + 40] + 0.7, b[o + 40] + 0.85, t)));
    A.g = g; A.trim = b[o + 45] * flTrim(seed, tw, 0.53, 0.19);
    A.flr = b[o + 47] * flSm(b[o + 38], b[o + 39], t) * (hero ? 1 - flSm(b[o + 42], b[o + 42] + 0.15, t) : 1);
    A.bk = bkw;   // (the brake: with the flare, let go of from o+59 to o+63)
    return A;
  }
  /* the pose table: per kind 66 rows of 46 points (body frame: x forward, y left, z up; spans): 64 beat phases, the
     glide, the flare. Rows 0-63 the beat (LB.cycle at k 1), 64 the glide (the kind's own), 65 the flare (the glide's arm
     and hand brought level and a little forward: the wing spread flat, square to the air it brakes on) */
  var FL_ROWS = 67, FL_BRAKE = [16, 30, 0, 0, -20];   // (row 66, the brake: the glide's arm raised and swept forward, the hand bent down: cupped, seen whole while it brakes; deltas on pose 0, 1, 4 per side: dihedral, sweep, -, -, the wrist's bend)
  function floodPoseRow(kind, r, out, o) {
    var pose = LB.P.pose(), body = new Float64Array(3), v = new Float64Array(46 * 3), i;
    if (r < 64) LB.cycle(kind, r / 64, { k: 1, D: 0 }, pose, body);
    else {
      LB.P.glide(kind, 1, pose);
      if (r === 65) for (var s = 0; s < 2; s++) { var q = s * LB.P.NP; pose[q] -= 30; pose[q + 1] += 4; pose[q + 4] += 50; }
      if (r === 66) for (var s2 = 0; s2 < 2; s2++) { var q2 = s2 * LB.P.NP; pose[q2] += FL_BRAKE[0]; pose[q2 + 1] += FL_BRAKE[1]; pose[q2 + 4] += FL_BRAKE[4]; }   // (the flare: the arm level, a little forward, the hand level with it: the wing spread flat, braking)
    }
    LB.flexOf(kind, pose, v);
    for (i = 0; i < 46; i++) { out[o + 4 * i] = v[3 * i]; out[o + 4 * i + 1] = v[3 * i + 1]; out[o + 4 * i + 2] = v[3 * i + 2]; out[o + 4 * i + 3] = 0; }
  }
  function floodPoses(rows) {   // (rows: the next rows to bake, or all; the table's 330 rows x 46 x 4)
    var T = rows && rows.T || new Float32Array(FL_KINDS.length * FL_ROWS * 46 * 4), a = rows ? rows.a : 0, z = rows ? Math.min(rows.b, FL_KINDS.length * FL_ROWS) : FL_KINDS.length * FL_ROWS;
    for (var r = a; r < z; r++) floodPoseRow(FL_KINDS[(r / FL_ROWS) | 0], r % FL_ROWS, T, r * 46 * 4);
    return T;
  }
  /* ---- the near wing: feathers (the hub, 2026-12-02: "a wing at 0.17 m is not one plane: it is feathers") ----
     A bird nearer than about 2 m (the closers and the hero) draws the M and over it, per wing, rows of feathers as a
     real wing has them: 14 secondaries shingled along the arm's trailing half, over them 14 greater, 18 median and 22
     lesser coverts toward the leading edge, and on the hand 10 primaries fanning to the fingers and 6 primary coverts:
     84 quads a wing, each its own tapered plane lifted off the wing by its row's share of the M's thickness (so each
     has its own normal, and the page's light gives each its own off-white). Every corner is worked out from the M's
     posed points (its rings: the root, the elbow, the hand; the hand's outline to the tip), so the feathers follow the
     measured wing in every pose; a primary's tip widens with the flare (fl), the slots between the fingers closing as
     the hand spreads. vs-flood-2 has the same sums (featherCorner) */
  var FL_ARM = [[22, 0.6, 1.3, 0.75, 0.15, 0.25, 0.03, 0, 4], [26, 0.35, 0.95, 0.7, 0.5, 0.1, 0.02, 0.5, 2], [18, 0.12, 0.58, 0.7, 0.62, 0.08, 0.01, 0, 2], [22, -0.06, 0.3, 0.7, 0.72, 0.05, 0, 0.5, 2]];   // rows: n, chord from, to, half width (of the spacing), lift, its rise to the tip, the tip's sweep out, the row's offset, its pieces (a secondary in 4, bent toward the tip)
  var FL_NPRI = 10, FL_PSEG = 3, FL_NPC = 6, FL_QW = FL_ARM.reduce(function (a, r) { return a + r[0] * r[8]; }, 0) + FL_NPRI * FL_PSEG + FL_NPC, FL_NB = 36, FL_NQ = 2 * FL_QW + FL_NB;   // quads a wing; the body's (FL_NB); a near bird's
  var FL_RING = [[[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]], [[0, 1, 2, 3], [17, 18, 19, 20], [21, 22, 23, 24]]], FL_OL = [[16, 14, 15, 13, 10], [29, 27, 28, 26, 23]];   // per side: the rings (leading, up, trailing, down), the hand's outline from the tip
  /* the four corners of feather quad q (0 .. FL_NQ - 1) from the placed points X (3 a point), into o (12) */
  /* the body (the hub, 2026-12-02 19:18Z: a near bird whole: head, body, the fanned tail, feet down): its part b
     (0 .. FL_NB - 1) as 4 corners in the bird's own frame from its root's leading point, in root chords (x forward, y
     left, z up): the body a spindle (3 x 6 quads), the head a blunt cone (6: never a spire), the tail 10 feathers closed to
     a narrow wedge (+-4 deg: a sixth of the fanned tail's width), the feet (2) tucked (no area); only the hero fans its tail (to +-60 deg)
     and drops its feet, and only with its flare (the hub, 2026-12-03 06:20Z: a bird cruising past keeps its tail closed and its feet
     tucked). Far birds draw the first FL_NBF (no feet). The shader's bodyPart, line for line */
  var FLBA = [0, 0.35, 0.75, 1], FLBR = [0.7, 1, 0.8, 0.35];
  var FL_NBF = 34;   // (a far bird's body quads: no feet)
  function flBody(b, fl, o) {
    var R = 0.9, j, st, kk, P = [];
    fl = FLR.he ? fl : 0;   // (the tail's fan and the feet: the hero's flare alone)
    function pt(x, rr, ph) { return [x, rr * Math.cos(ph), rr * Math.sin(ph)]; }
    if (b < 18) { var sg = (b / 6) | 0, k = b % 6; P = [[sg, k], [sg, k + 1], [sg + 1, k + 1], [sg + 1, k]].map(function (a) { return pt(1.5 - 5.5 * FLBA[a[0]], R * FLBR[a[0]], a[1] * Math.PI / 3 + Math.PI / 6); }); }
    else if (b < 24) { var kh = b - 18; P = [[0, kh], [0, kh + 1], [1, kh + 1], [1, kh]].map(function (a) { return pt(a[0] ? 2.5 : 1.5, R * (a[0] ? 0.25 : 0.7), a[1] * Math.PI / 3 + Math.PI / 6); }); }
    else if (b < 34) {
      var it = b - 24, th = (4 + 56 * fl) * DEG, ps = -th + 2 * th * (it + 0.5) / 10, dx = -Math.cos(ps), dy = Math.sin(ps), px = Math.sin(ps), py = Math.cos(ps);
      var Bx = -4, By = 0.25 * ps, Bz = -0.1 * R, Tx = Bx + 3.2 * dx, Ty = By + 3.2 * dy, Tz = Bz - 3.2 * 0.17, wb = 0.2 + 0.08 * fl, wt = 0.3 + 0.1 * fl;
      P = [[Bx - wb * px, By - wb * py, Bz], [Bx + wb * px, By + wb * py, Bz], [Tx + wt * px, Ty + wt * py, Tz], [Tx - wt * px, Ty - wt * py, Tz]];
      var ct = Math.cos(FLR.tw), stw = Math.sin(FLR.tw); P = P.map(function (q) { return [q[0], q[1] * ct - q[2] * stw, q[1] * stw + q[2] * ct]; });   // (twisted with the turn)
    } else { var sgn = b === 34 ? 1 : -1, zt = -0.3 * R, zb = zt - 1.7 * fl; P = [[-2, sgn * 0.5 - 0.17, zt], [-2, sgn * 0.5 + 0.17, zt], [-2, sgn * 0.5 + 0.17, zb], [-2, sgn * 0.5 - 0.17, zb]]; }
    for (j = 0; j < 4; j++) for (st = 0; st < 3; st++) o[3 * j + st] = P[j][st];
    return o;
  }
  var FLBL = new Float64Array(12);
  function flFeather(q, X, fl, o) {
    var k, j;
    function P(i, m) { return X[3 * i + m]; }
    if (q >= 2 * FL_QW) {   // (the body: its frame from the root ring's points, placed: forward from trailing to leading, bup from down to bup)
      flBody(q - 2 * FL_QW, fl, FLBL);
      var bfw = [P(0, 0) - P(2, 0), P(0, 1) - P(2, 1), P(0, 2) - P(2, 2)], bcr = Math.hypot(bfw[0], bfw[1], bfw[2]) || 1, bup = [P(1, 0) - P(3, 0), P(1, 1) - P(3, 1), P(1, 2) - P(3, 2)], bul = Math.hypot(bup[0], bup[1], bup[2]) || 1;
      for (k = 0; k < 3; k++) { bfw[k] /= bcr; bup[k] /= bul; }
      var blf = [bup[1] * bfw[2] - bup[2] * bfw[1], bup[2] * bfw[0] - bup[0] * bfw[2], bup[0] * bfw[1] - bup[1] * bfw[0]];
      for (j = 0; j < 4; j++) for (k = 0; k < 3; k++) o[3 * j + k] = P(0, k) + bcr * (FLBL[3 * j] * bfw[k] + FLBL[3 * j + 1] * blf[k] + FLBL[3 * j + 2] * bup[k]);
      return o;
    }
    var sd = q >= FL_QW ? 1 : 0, f = q - sd * FL_QW, R = FL_RING[sd], OL = FL_OL[sd];
    function S(s, c, h, oi) {   // the arm's surface: s 0 the root .. 1 the hand's ring; c 0 leading .. 1 trailing; h of the ring's thickness
      var qq = Math.max(0, Math.min(1.999, s * 2)), kk = Math.floor(qq), u = qq - kk, A = R[kk], B2 = R[kk + 1];
      for (var m = 0; m < 3; m++) {
        var L = P(A[0], m) + (P(B2[0], m) - P(A[0], m)) * u, T = P(A[2], m) + (P(B2[2], m) - P(A[2], m)) * u, U = P(A[1], m) + (P(B2[1], m) - P(A[1], m)) * u, D = P(A[3], m) + (P(B2[3], m) - P(A[3], m)) * u;
        o[oi + m] = L + (T - L) * c + h * (U - D);
      }
    }
    var row = 0, base = 0;
    while (row < 4 && f >= base + FL_ARM[row][0] * FL_ARM[row][8]) { base += FL_ARM[row][0] * FL_ARM[row][8]; row++; }
    if (row < 4) {
      var Rw = FL_ARM[row], n = Rw[0], np = Rw[8], ip = f - base, pg = ip % np, i = (ip - pg) / np, gj1 = (i * 0.6180339) % 1, gj2 = (i * 0.7548777 + 0.3) % 1;
      /* the secondaries (never a comb: the hub, 2026-12-02 20:08Z): spaced by their own irregular widths (the place
         jittered 0.6 of a pitch by a golden sequence), each a length of its own (long and short in turn, 0.2 chord apart, and a golden 0.1 across: neighbours at least
         5 % apart), their tips rounded (wide until near the end) */
      var s0 = (i + 0.5 + Rw[7] + (row ? 0 : 0.6 * (gj1 - 0.5))) / (n + Rw[7]), hw = Rw[3] / (n + Rw[7]);
      var tpr = 0.02, ce = Rw[2] + (row ? 0 : 0.1 * (gj2 - 0.5) + 0.1 * ((i & 1) * 2 - 1));
      var cl = Rw[1] - (row === 3 ? 0.16 * Math.sin(Math.PI * Math.min(1, s0)) + 0.05 * (i & 1) : 0);   // (the lesser coverts bowed forward, every other a little more: the arm's leading edge a scalloped curve)
      /* piece pg of np along the feather (a 0 base .. 1 tip): its chord, its half width (tapering to tp), its sweep toward the tip and, in pieces, a bend */
      var A0 = pg / np, A1 = (pg + 1) / np, bn = !row && np > 1 ? 0.4 * hw : 0;
      A0 = 1 - (1 - A0) * (1 - A0); A1 = 1 - (1 - A1) * (1 - A1);   // (its pieces short toward its tip: the end rounded off to a point, never a square cut (the hub, 2026-12-03 04:50Z))
      function ch(a) { return cl + (ce - cl) * a; }
      function sw(a) { return Rw[6] * a + bn * a * a; }
      function hh(a) { return Rw[4] + Rw[5] * a; }
      function wd(a) { return hw * (tpr + (1 - tpr) * Math.sqrt(1 - a * a * a * a)); }   // (full width until near its end, then rounded off to a point: no straight tip edge over 8 px even on the cover's wing)
      S(s0 - wd(A0) + sw(A0), ch(A0), hh(A0), 0); S(s0 + wd(A0) + sw(A0), ch(A0), hh(A0), 3); S(s0 + wd(A1) + sw(A1), ch(A1), hh(A1), 6); S(s0 - wd(A1) + sw(A1), ch(A1), hh(A1), 9);
      return o;
    }
    f -= base;
    var R2 = R[2];
    if (f < FL_NPRI * FL_PSEG) {   // a primary, in FL_PSEG pieces: from the hand's ring to its outline, 8 % past it; tapered; curled back toward its tip; the tip by the flare
      var pg = f % FL_PSEG; f = (f - pg) / FL_PSEG;
      var qo = 0.95 * f / (FL_NPRI - 1) * (OL.length - 1), jj = Math.min(OL.length - 2, Math.floor(qo)), u2 = qo - jj, cb = 0.08 + 0.75 * f / (FL_NPRI - 1), hp = 0.55 - 0.04 * f, tw = 0.12 + 0.2 * fl, A0 = pg / FL_PSEG, A1 = (pg + 1) / FL_PSEG;
      for (k = 0; k < 3; k++) {
        var L2 = P(R2[0], k), T2 = P(R2[2], k), lf = P(R2[1], k) - P(R2[3], k), tp = P(OL[jj], k) + (P(OL[jj + 1], k) - P(OL[jj], k)) * u2, tg = P(OL[jj + 1], k) - P(OL[jj], k);
        var bs = L2 + (T2 - L2) * cb, ex = tp + (0.08 + 0.07 * (((f * 0.7548777) % 1) - 0.5)) * (tp - bs);   // (graded: each its own length)
        /* its shaft at a (0 base .. 1 tip), curled toward the trailing side by 0.25 of the chord at its tip; its half width
           from the base's 0.05 chord to the tip's tw, emarginated (0.6 of it) two thirds out */
        var c0 = bs + (ex - bs) * A0 + 0.25 * (T2 - L2) * A0 * A0 + (hp + 0.2 * A0) * lf, c1 = bs + (ex - bs) * A1 + 0.25 * (T2 - L2) * A1 * A1 + (hp + 0.2 * A1) * lf;
        var e0 = pg === 2 ? 0.6 : 1, e1 = pg === 1 ? 0.6 : pg === FL_PSEG - 1 ? 0.03 : 1, w0 = (0.05 * (T2 - L2) * (1 - A0) + tw * tg * A0) * e0, w1 = (0.05 * (T2 - L2) * (1 - A1) + tw * tg * A1) * e1;
        o[k] = c0 - w0; o[3 + k] = c0 + w0; o[6 + k] = c1 + w1; o[9 + k] = c1 - w1;
      }
      return o;
    }
    f -= FL_NPRI * FL_PSEG;   // a primary covert: from the hand's ring out along its leading edge toward the tip
    var a0 = f / FL_NPC, a1 = (f + 1.2) / FL_NPC, hc = 0.9 - 0.05 * f, sc = 0.04 * (f & 1);   // (bowed forward over the hand's own straight leading edge, every other a little more: a scalloped curve)
    var AC = [[a0, -0.05 - 0.14 * Math.sin(Math.PI * Math.min(1, a0)) - sc, hc], [a1, -0.05 - 0.14 * Math.sin(Math.PI * Math.min(1, a1)) - sc, hc], [(a0 + a1) / 2 + 0.004, 0.45, hc + 0.1], [(a0 + a1) / 2 - 0.004, 0.45, hc + 0.1]];   // (its tip a point)
    for (j = 0; j < 4; j++) for (k = 0; k < 3; k++) {
      var Lk = P(R2[0], k), Tk = P(R2[2], k), tipK = P(OL[0], k), olK = P(OL[2], k), c2 = AC[j][1], a = AC[j][0];
      o[3 * j + k] = (Lk + (Tk - Lk) * c2) + ((tipK + (olK - tipK) * c2) - (Lk + (Tk - Lk) * c2)) * a + AC[j][2] * (P(R2[1], k) - P(R2[3], k));
    }
    return o;
  }
  /* every feather's corners (4 a quad, 3 floats a corner) from a bird's 46 placed points X and its flare, into Y */
  var FLQ = new Float64Array(12);
  /* every feather's corners from a bird's 46 placed points X and its flare, into Y: 6 a feather (3 floats a corner),
     its quad a b c d, then its shaft's two ends (the midpoints of a b and of d c) raised off the quad by 0.12 of its
     width, so its two vanes lie at their own angles and take their own tones */
  function floodFeatherAt(X, fl, Y, q0) {   // (q0: from that quad on; 2 FL_QW, the body alone: a far bird's)
    for (var q = q0 || 0; q < FL_NQ; q++) {
      flFeather(q, X, fl, FLQ);
      var o = 18 * q, j, m, nx = 0, ny = 0, nz = 0, w = 0;
      for (j = 0; j < 12; j++) Y[o + j] = FLQ[j];
      var e = [FLQ[6] - FLQ[0], FLQ[7] - FLQ[1], FLQ[8] - FLQ[2]], g = [FLQ[9] - FLQ[3], FLQ[10] - FLQ[4], FLQ[11] - FLQ[5]];
      nx = e[1] * g[2] - e[2] * g[1]; ny = e[2] * g[0] - e[0] * g[2]; nz = e[0] * g[1] - e[1] * g[0];
      var nl = Math.hypot(nx, ny, nz) || 1;
      w = Math.hypot(FLQ[3] - FLQ[0], FLQ[4] - FLQ[1], FLQ[5] - FLQ[2]);
      for (m = 0; m < 3; m++) {
        var nm = [nx, ny, nz][m] / nl;
        Y[o + 12 + m] = 0.5 * (FLQ[m] + FLQ[3 + m]) + 0.12 * w * nm;
        Y[o + 15 + m] = 0.5 * (FLQ[9 + m] + FLQ[6 + m]) + 0.12 * Math.hypot(FLQ[6] - FLQ[9], FLQ[7] - FLQ[10], FLQ[8] - FLQ[11]) * nm;
      }
    }
    return 6 * FL_NQ;
  }
  /* the feathers as triangles (corner ids into floodFeatherAt's: a feather's corners a b c d and its shaft's ends e f;
     its two vanes a e f d and e b c f, 2 triangles each), their outline bits and facets (one a vane) */
  var FL_FEATHER = (function () { var T = [], O = [], F = [], BT = [], BO = [], BF = []; for (var q = 0; q < FL_NQ; q++) { var a = 6 * q; T.push(a, a + 4, a + 5, a, a + 5, a + 3, a + 4, a + 1, a + 2, a + 4, a + 2, a + 5); O.push(1, 6, 3, 2); F.push(30 + 2 * q, 30 + 2 * q, 31 + 2 * q, 31 + 2 * q);
    if (q >= 2 * FL_QW && q < 2 * FL_QW + FL_NBF) { BT.push(a, a + 1, a + 2, a, a + 2, a + 3); BO.push(3, 6); BF.push(30 + 2 * q, 31 + 2 * q); } }
    return { n: 6 * FL_NQ, T: T, O: O, F: F, BT: BT, BO: BO, BF: BF }; })();   // (BT: the body alone, 2 triangles a quad: a far bird's (the hub, 2026-12-03 02:31Z: a bare wing at a distance draws as a glyph))

  /* a bird's 46 points posed at t (L, m) into X; false before its birth or after it retires. PT the pose table */
  var FLR = { fl: 0, tw: 0, he: false };   // (the last bird floodAt posed: its flare, its twist, the hero or not, for its feathers)
  var FLA = {}, FLP = [0, 0, 0], FLV = [0, 0, 0], FLC = [0, 0, 0];
  function floodAt(B, i, t, tw, PT, X) {
    var o = i * FL_NF;
    if (t < B[o + 27] || t > B[o + 46]) return false;
    flPath(B, o, t, FLP, FLV, FLC);
    var A = flAttitude(B, o, t, tw, FLP, FLV, FLC, FLA), kr = B[o + 19] * FL_ROWS, sp = B[o + 23];
    FLR.fl = A.flr; FLR.tw = A.tw; FLR.he = B[o + 47] >= 1;
    if (B[o + 31] <= FG.other) { var sd = B[o + 43]; FLP[0] += 0.3 * sp * Math.sin(TAU * (0.13 * t + sd)); FLP[1] += 0.15 * sp * Math.sin(TAU * (0.17 * t + 2 * sd)); FLP[2] += 0.3 * sp * Math.sin(TAU * (0.11 * t + 3 * sd)); }   // (each flock bird's slow wander, +-0.3 span)
    var f = A.ph * 64, r0 = Math.floor(f), r1 = (r0 + 1) % 64, w = f - r0, tr = A.trim, rt = tr >= 0 ? 0 : 32, at = Math.abs(tr), j, k;
    for (j = 0; j < 46; j++) {
      var p = [0, 0, 0];
      for (k = 0; k < 3; k++) {
        var a0 = PT[((kr + r0) * 46 + j) * 4 + k], a1 = PT[((kr + r1) * 46 + j) * 4 + k], gl = PT[((kr + 64) * 46 + j) * 4 + k], ft = PT[((kr + 65) * 46 + j) * 4 + k], tb = PT[((kr + rt) * 46 + j) * 4 + k];
        var bt = a0 + (a1 - a0) * w, gt = gl + (tb - gl) * at, q = bt + (gt - bt) * A.g;
        p[k] = q + (ft - q) * A.flr;
        if (A.bk > 0) p[k] += (PT[((kr + 66) * 46 + j) * 4 + k] - p[k]) * A.bk;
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
  function floodTone(tone0, floor, facet, d, c, k, fold, z) {   // (z: the triangle's least depth along the view, the folds' measure; d when not given)
    fold = fold || FL_FOLD; if (z === undefined) z = d;
    var x = Math.max(tone0, floor) * (1 + 0.06 * (2 * ((facet * 0.618034) % 1) - 1)), G2 = (FL_PAGE_D / d) * (FL_PAGE_D / d) * c;
    return Math.min(flEnc(flLin(x) + G2 * flLin(FL_PAPER[k])), FL_PAPER[k] * (1 - 0.1 * (0.2 + 0.5 * ((facet * 0.618034) % 1) + 0.3 * (1 - c)) * flSm(fold[0], fold[1], z) * (1 - flSm(1.5, 3, d))));   // (the step a near wing's only: none from 3 m out, so a far bird is never held under its own light)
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
  /* the hold's reach: over the hold (the cover through 150 ms past it), the largest least depth (along the view) of the
     hero's triangles (its 58 and its feathers') that touch the window: the folds' own measure (floodTone's z), so inside
     it every triangle of the hold is exact paper */
  function flReach(V, B, i, kind, PT) {
    var tri = LB.flexKind(kind).tri, X = new Float64Array(138), Y = new Float64Array(18 * FL_NQ), q = [], s = [], pr = [0, 0, 0], mx = 0, t, j, k, n;
    for (t = FL_TC; t <= FL_TC + 0.15 + 1e-9; t += 0.075) {
      if (!floodAt(B, i, t, t, PT, X)) continue;
      floodFeatherAt(X, FLR.fl, Y);
      n = 46 + 6 * FL_NQ;
      for (j = 0; j < n; j++) {
        var src = j < 46 ? X : Y, o = j < 46 ? 3 * j : 3 * (j - 46), p = [src[o] - V.vc[0] * t, src[o + 1] - V.vc[1] * t, src[o + 2] - V.vc[2] * t];
        flProj(V, p, pr); q[j] = pr[2]; s[j] = [pr[0], pr[1], pr[2]];
      }
      var T = Array.prototype.slice.call(tri); for (k = 0; k < FL_FEATHER.T.length; k++) T.push(46 + FL_FEATHER.T[k]);
      for (k = 0; k < T.length; k += 3) {
        var a = s[T[k]], b = s[T[k + 1]], c = s[T[k + 2]];
        if (Math.max(a[2], b[2], c[2]) < FL_ZN) continue;
        if (Math.max(a[0], b[0], c[0]) < 0 || Math.min(a[0], b[0], c[0]) > V.W || Math.max(a[1], b[1], c[1]) < 0 || Math.min(a[1], b[1], c[1]) > V.H) continue;
        mx = Math.max(mx, Math.min(q[T[k]], q[T[k + 1]], q[T[k + 2]]));
      }
    }
    return mx;
  }
  function floodPlan(seed, V, cls, lk, PT) {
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
       along the click's side of the view on the level (from 18-24 m out to 42-50 m: a bird farther, face on, is a dash: its chord, 7.3 % of its span, under 2 px), flying across the view at 60-75 deg
       to the eye's heading; its rim over the click's side at 200-400 ms */
    var fk = flPick(r, C.flock), fs = B_SPAN * SORTS[fk].size * MODEL_K, vF = FL_V[fk] * flU(r, 0.95, 1.05), dF = hrot(hd, -side * flU(r, 60, 75) * DEG);   // (entering from the left it flies right; at 60-75 deg to the heading, the spec's: square across, a far bird's span lies along the view and draws as a scratch)
    var elev = flU(r, 16, 26) * DEG, dNear = flU(r, 14, 19), dFar = flU(r, 42, 50), eb = Math.atan(V.tanX) * 0.8, ax = hrot(hd, side * eb + flU(r, -8, 8) * DEG);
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
      var pt = [p0[0] + wF[0] * tw, p0[1], p0[2] + wF[2] * tw], qe = [pt[0] - V.vc[0] * tw, pt[1] - V.vc[1] * tw, pt[2] - V.vc[2] * tw];
      /* never edge-on (the hub, 2026-12-03 02:31Z): pitched and banked so the eye sees its planform; the wave's turn
         rolls it to the bank that faces the eye most, never past edge-on to it (where that faces the ray 0.62 or more;
         else it flies straight on); under 45 px by the cover it glides, its wings spread (a far beat's upstroke is
         edge-on) */
      var q12 = [p0[0] + (wF[0] - V.vc[0]) * 1.2, p0[1] - V.vc[1] * 1.2, p0[2] + (wF[2] - V.vc[2]) * 1.2];   // (where it is at 1.2 s, by the eye)
      var q12l = Math.max(1, Math.hypot(q12[0], q12[1], q12[2])), sp12 = fpx * d.span / q12l / V.dpr;
      if (sp12 < 45) { d.bout = 0; d.flap = 0; d.glide = -FL_FAR; }
      var fF = flFace(q12, wF, 35); d.pitch = fF.pk; d.pf = -2; d.pF = -1; d.sbank = fF.phi;
      var lft = [-dF[2], 0, dF[0]], sgn = -(qe[0] * lft[0] + qe[2] * lft[2]) > 0 ? 1 : -1;   // (the eye on its left: it turns right, away)
      var dH = sgn * flU(r, 30, 40) * DEG, rl = flU(r, 0, 1), bis = hrot(dF, dH / 2), d1 = hrot(dF, dH), rF = flFace(qe, [d1[0] * vF, 0, d1[2] * vF], 80, true);
      if (tw < 3.5 && rF.face >= 0.62) {
        var TT = 0.7, L = vF * TT, ch = L * Math.sin(Math.abs(dH) / 2) / (Math.abs(dH) / 2);
        var p3 = [pt[0] + bis[0] * ch, pt[1], pt[2] + bis[2] * ch];
        flCubic(d, pt, wF, p3, [d1[0] * vF, 0, d1[2] * vF], tw, tw + TT);
        d.rollT = tw; d.roll = rF.phi;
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
      var qO = oPt(oPts[i], cO); for (k = 0; k < 3; k++) qO[k] += (wO[k] - V.vc[k]) * 1.0;
      var fO = flFace(qO, wO, 35); d.pitch = fO.pk; d.pf = -2; d.pF = -1; d.sbank = fO.phi;   // (never edge-on: its planform to the eye)
      birds.push(d);
    }
    var nFar = birds.length;

    /* 3. the near birds: heralds and overtakers from behind the eye over the top and upper side edges, converging on the
       name's height (the focus of contraction: the vanishing point of their parallel ways), each at its kind's air
       speed (only kinds faster than the eye overtake: geese, gulls in a descending glide) */
    var focY = V.H * flU(r, 0.6, 0.66), ovK = flPick(r, C.over);
    function overtaker(g, tEnter, pxEnter, angLo, angHi, sMax, wide) {
      var kind = flPick(r, C.over), span = flSpan(kind, r), focX = V.W * (wide ? flU(r, 0.25, 0.75) : flU(r, 0.4, 0.6)), dir = flRay(V, focX, focY + (wide ? flU(r, -0.16, 0) : flU(r, -0.04, 0.04)) * V.H);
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
      /* its way runs near the line of sight (to the focus of contraction): pitched and banked so the eye sees its planform */
      var tr = Math.min(1.25, tEnter + 0.45), pr = [pe[0] + w[0] * (tr - tEnter) - V.vc[0] * tr, pe[1] + w[1] * (tr - tEnter) - V.vc[1] * tr, pe[2] + w[2] * (tr - tEnter) - V.vc[2] * tr];
      var fo = flFace(pr, w, 40); d.pitch = fo.pk; d.pf = -2; d.pF = -1; d.sbank = fo.phi;
      d.birth = Math.max(0, tEnter - 0.05);
      return d;
    }
    /* the heralds (the hub, 2026-12-02 23:06Z: birds passing, never a stroke along the top): two gliders crossing the
       upper view from opposite sides, one after the other, each at its own height and size (its span 14-32 % of the
       width), moving across at 0.4-0.6 of the width a second in a glide down of 4-6 deg, nose down some 25 deg in
       all, so the eye below and behind sees their planform, never edge-on */
    var hs0 = r() < 0.5 ? 1 : -1;
    for (i = 0; i < 2; i++) {
      var hk2 = flPick(r, C.over), hsp = flSpan(hk2, r), d = base(hk2, FG.herald, hsp, r), sg = i ? -hs0 : hs0;
      var tEh = i ? flU(r, 0.55, 0.75) : flU(r, 0.28, 0.42), spx = V.W * (i ? flU(r, 0.14, 0.2) : flU(r, 0.24, 0.32)), yh = V.H * (i ? flU(r, 0.72, 0.78) : flU(r, 0.8, 0.86));
      var zh = fpx * hsp / spx, ux = V.W * flU(r, 0.4, 0.6), vl = sg * ux * zh / fpx, gam = flU(r, 4, 6) * DEG;
      var rayH = flRay(V, sg > 0 ? -0.6 * spx : V.W + 0.6 * spx, yh), rzH = rayH[0] * V.f[0] + rayH[1] * V.f[1] + rayH[2] * V.f[2];
      var qh = [], wh = [], vhz = Math.hypot(V.vc[0] + vl * V.r[0], V.vc[2] + vl * V.r[2]);
      for (k = 0; k < 3; k++) { qh[k] = rayH[k] * zh / rzH + V.vc[k] * tEh; wh[k] = V.vc[k] + vl * V.r[k]; }
      wh[1] -= vhz * Math.tan(gam);   // (a glide down at gam: the eye below and behind sees its underside)
      flLine(d, qh, wh, tEh);
      d.bout = 0; d.flap = 0; d.glide = -FL_FAR; d.pitch = -flU(r, 18, 22) * DEG; d.pf = -2; d.pF = -1; d.sbank = -sg * flU(r, 12, 18) * DEG;   // (banked toward the side it enters from, where the eye is beside it)   // (gliding, its nose a further 18-22 deg down from the first: some 25 deg in all)
      birds.push(d);
    }
    var nO = ph > 0.5 ? 10 : 6, pxO = ph > 0.5 ? [200, 1000] : [100, 500];
    /* never a border of same-size Ms along the top (the hub, 2026-12-02 20:08Z): their sizes log-spread over the whole
       range (the largest first), their entries spread in time, their headings each toward its own point about the name's height */
    var szO = []; for (i = 0; i < nO; i++) szO.push(nO - 1 - i);   // (the nearest, largest, first: a far small one moves slowly in the image, so it enters late, never seen at the click)
    for (i = 0; i < nO; i++) {
      var a0 = i % 2 ? [-0.12, 0] : [1, 1.12];   // (in over the side edges about the focus's height: the top edge is the heralds' alone, never more than 3 there at once)
      var pxL = Math.max(pxO[0], 0.25 * pxO[1]), pxi = pxL * Math.pow(pxO[1] / pxL, (szO[i] + flU(r, 0, 0.6)) / nO), tEi = 0.3 + 0.8 * (i + flU(r, 0.15, 0.85)) / nO;
      var bO = null;
      for (var tr0 = 0; tr0 < 5; tr0++, tEi += 0.12) {   // (never seen at the click: a later entry until it is out of view then)
        bO = overtaker(FG.over, tEi, pxi, a0[0] * Math.PI, a0[1] * Math.PI, 6, true);
        var sO = floodSeen(V, PL, bO, 0.55 * bO.span, 9, 0.01);
        if (sO[0] < 0 || sO[0] > 0.05) break;
      }
      birds.push(bO);
    }

    /* 4. the closers (the hub, 2026-12-02 19:18Z and 2026-12-03 02:31Z: whole birds passing near at the sides, never a
       plank from the top edge, never wider than 52 % of the window): 2-3 of different kinds, 80-140 ms apart, come in from
       beside the eye at the depth where each one's image is 40-52 % of the window's width, out from beyond the side
       edge at about the name's height, and settle with its centre 25-31 % in from that side (its outer wingtip may
       pass the edge); then on ahead, slowly, receding behind the hero. Pitched and banked so the eye sees its planform.
       At most 22 m/s through the air */
    var nC = ph > 0.5 ? 3 : 2, ck = C.close.slice(), tC = flU(r, 1.1, 1.18), sideC = r() < 0.5 ? -1 : 1;
    function toL(q) { return [q[0] * V.r[0] + q[1] * V.u[0] + q[2] * V.f[0], q[0] * V.r[1] + q[1] * V.u[1] + q[2] * V.f[1], q[0] * V.r[2] + q[1] * V.u[2] + q[2] * V.f[2]]; }
    for (i = 0; i < nC; i++) {
      var kind = ck.splice(Math.floor(r() * ck.length), 1)[0] || 'gull', span = flSpan(kind, r), d = base(kind, FG.close, span, r);
      var sx = (i % 2 ? -sideC : sideC), Dc = Math.max(3, Math.min(14, 0.88 * span / (2 * V.tanX * flU(r, 0.4, 0.52))));
      var xs = sx * flU(r, 0.38, 0.5) * Dc * V.tanX, ys = flU(r, 0.0, 0.15) * Dc * V.tanY, tD = tC + i * flU(r, 0.08, 0.14);
      var Tc = flU(r, 0.65, 0.8), ta = Math.max(0.05, tD - Tc), xo = sx * (Dc * V.tanX + 0.8 * span), dl = Math.abs(xo - xs);
      var q0 = [xo, ys, Dc], v0 = [-sx * 1.2 * dl / Tc, 0, 0.5], qD = [xs, ys, Dc], vD = [-0.06 * sx * Dc, 0, 1.5];
      flCubic(d, toL(q0), toL(v0), toL(qD), toL(vD), ta, tD);
      flWorld(d, V.vc);
      var vDw = toL(vD); for (k = 0; k < 3; k++) vDw[k] += V.vc[k];
      var fc = flFace(toL(qD), vDw, 40);
      d.bout = 0; d.flap = 0; d.glide = -FL_FAR; d.pitch = fc.pk; d.pf = -2; d.pF = -1; d.sbank = fc.phi; d.flare = 0.3;
      d.birth = Math.max(0, ta - 0.3);
      birds.push(d);
    }

    /* 5. the hero, seen whole, then on (the hub, 2026-12-02 19:18Z): over the shoulder from above and behind the eye, it
       glides ahead and brakes to one whole bird near the window's centre at Dw (1.5-3 m: its span about 72 % of the
       window's width), flared, seen from behind and below, drifting in at 2 m/s while whole (0.95-1.10 s); then the
       eye comes on to it and its underwing fills the window, braking onto its hold at d_c by FL_TC (left of centre on
       70 % of seeds); held through FL_TC + 150 ms; then the let-go (Back). Its speed through the air stays forward */
    var hk = flPick(r, C.hero), hs = flSpan(hk, r), d = base(hk, FG.hero, hs, r), core = floodCoreD(V, hk, hs), dc = core[0];
    var tA = FL_TC, hE = tA - 1.3, hW = tA - 0.45, tB = tA - 0.3, wing = r() < 0.7 ? 1 : -1;   // (wing 1: its right wing holds the window, its body left of centre)
    var vp = Math.asin(Math.max(-1, Math.min(1, V.f[1]))), pH = (90 - 8) * DEG + vp;   // its hold attitude: nose up, the wing square to the centre ray within 8 deg
    /* its frame in the hold (flAttitude's, at the eye's velocity, pitched pH, level): forward, left */
    var hf = V.vc.slice(), hn = Math.hypot(hf[0], hf[1], hf[2]); hf = [hf[0] / hn, hf[1] / hn, hf[2] / hn];
    var hL = [-hf[2], 0, hf[0]], hll = Math.hypot(hL[0], hL[2]); hL = [hL[0] / hll, 0, hL[2] / hll];
    var hu = [hL[1] * hf[2] - hL[2] * hf[1], hL[2] * hf[0] - hL[0] * hf[2], hL[0] * hf[1] - hL[1] * hf[0]], HA = { f: [], l: hL };
    for (k = 0; k < 3; k++) HA.f[k] = hf[k] * Math.cos(pH) + hu[k] * Math.sin(pH);
    var qc = [], qs = [], vs = [], qw = [], vw = [];
    for (k = 0; k < 3; k++) qc[k] = V.f[k] * dc - hs * (core[2] * HA.f[k] - wing * core[1] * HA.l[k]);
    /* whole: its image flU(0.62, 0.74) of the window's width (the brake row reaches about +-0.3 of the span: the model's
       span is the bird's own length scale, a gull's about 4 m, so this is 4-7 m off, not the 1.5-3 m of a real gull) */
    var fW = Math.min(flU(r, 0.5, 0.58), 0.76 * (V.H / V.W) / 0.93);   // (and its height, 0.93 of its width with the head and the fanned tail, at most 0.8 of the window's)
    /* never an emblem (the hub, 2026-12-02 20:08Z): its body in the left or right third (15.5-18 % of the width off the
       centre, the side drawn), yawed 20-35 deg off the view, banked 10-20 deg, the tail twisted with the turn */
    var sB = -wing, fOff = flU(r, 0.155, 0.18);   // (its side its hold's: the body stays on it as it comes on)
    d.yaw = sB * flU(r, 20, 35) * DEG; d.bank = sB * flU(r, 10, 20) * DEG; d.twist = sB * flU(r, 15, 30) * DEG;
    var Dw = Math.max(1.5, Math.min(6, 0.61 * hs / (2 * V.tanX * fW)));
    for (k = 0; k < 3; k++) {
      qs[k] = -0.3 * V.f[k] + 1.0 * V.u[k] + 1.4 * wing * V.r[k]; vs[k] = 6 * V.f[k] - 1.5 * V.u[k] - 3 * wing * V.r[k];   // (born above, behind and beside the eye, away from its hold's side, out of view)
      qw[k] = Dw * V.f[k] + (V.W > V.H ? -0.01 : 0.04) * Dw * V.u[k] + sB * fOff * 2 * Dw * V.tanX * V.r[k]; vw[k] = -2 * V.f[k];
    }
    flCubic(d, qs, vs, qw, vw, hE, hW);
    var qB = qw.map(function (x, j) { return x + vw[j] * (tB - hW); }), dq = Math.hypot(qB[0] - qc[0], qB[1] - qc[1], qB[2] - qc[2]) || 1, vE = 0.15;
    flCubic2(d, tB, tA, qc, V.f.map(function (x) { return -x * vE; }));   // (on to the hold, braking: at the hold 0.15 m/s still, straight at the eye)
    /* the let-go (Back): its nose drops and it dives ahead and down, its image off the bottom (the top uncovers first) */
    var tL = FL_TC + 0.15, tL2 = tL + 0.7, qe2 = [], ve2 = [];
    for (k = 0; k < 3; k++) { qe2[k] = qc[k] + 2.2 * V.f[k] - 2.4 * V.u[k]; ve2[k] = 5 * V.f[k] - 3 * V.u[k]; }
    flCubic3(d, tL, tL2, qe2, ve2);
    flWorld(d, V.vc);
    d.bout = 0; d.flap = 0; d.glide = -FL_FAR; d.trimB = 0.5 * DEG; d.trimA = 0.02;
    d.pitch = pH; d.pF = hW + (V.W > V.H ? 0.2 : 0.05); d.pf = d.pF - 0.25; d.sbank = -30 * DEG; d.flare = 1; d.whiff = tL; d.bk = [tB, tA - 0.08];   // (flared and square to the eye from before it is whole: braking, seen from behind and below)
    d.birth = Math.max(0, hE - 0.25);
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
    /* the folds' edge fo: the hold's own reach. Without the pose table, d_c along the window's diagonal, 1.12 of it (the
       in-view triangles' nearest corners come to at most 1.10 of that over test/unit/flood.mjs's 672 holds); with it
       (PT: the pass's, baked before a flood starts), 2 % past the reach itself (flReach). Inside fo exact paper, a steep
       4 cm out: the hero closes from about twice it over its last 150 ms, so its feathers keep their steps until then */
    var fo = 1.12 * dc * Math.sqrt(1 + V.tanX * V.tanX + V.tanY * V.tanY);
    var B = new Float32Array(birds.length * FL_NF), far = [], near = [];
    for (i = 0; i < birds.length; i++) { floodPack(B, i, birds[i]); if (i < nFar) far.push(i); else near.push(i); }
    if (PT) { var rc = flReach(V, B, hero, hk, PT); if (rc > 0) fo = 1.02 * rc; }
    /* the far range back to front by its mean depth over the flood */
    var dep = far.map(function (j) { var b = birds[j], pp = [0, 0, 0], vv = [0, 0, 0], aa = [0, 0, 0]; flPath(B, j * FL_NF, 1, pp, vv, aa); return (pp[0] - V.vc[0]) * hd[0] + (pp[2] - V.vc[2]) * hd[2]; });
    far = far.map(function (j, q) { return [j, dep[q]]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; });
    return { B: B, n: birds.length, far: far, near: near, hero: hero, nFlock: nFlock, tc: FL_TC, dc: dc, side: side, dF: dF, fold: [fo, fo + 0.015],   // (the folds held to the hero's own hold: exact paper only from fo in)
      cast: { flock: fk, other: ok, hero: hk, over: ovK } };
  }
  /* the hero's hold: the M has no body, its chord pinching to nothing at the root, so the window is held by the broadest
     part of one wing, the arm by the wrist. FL_CORE[kind] (the heroes' kinds, gull and goose): for 12 window shapes
     (aspect w / h, log-spaced 0.3 to 3.5)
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
    gull: [[0.3, 0.0226, 0.0756, 0.2337, 0.0112], [0.3714, 0.0276, 0.0743, 0.2337, 0.0112], [0.4599, 0.0336, 0.0731, 0.2288, 0.01], [0.5694, 0.0405, 0.0712, 0.23, 0.01], [0.7051, 0.0493, 0.0699, 0.2187, 0.0075], [0.873, 0.0589, 0.0674, 0.2188, 0.0075], [1.0809, 0.0702, 0.0649, 0.2125, 0.0062], [1.3383, 0.0828, 0.0618, 0.2113, 0.0062], [1.6571, 0.0973, 0.0587, 0.2013, 0.0037], [2.0517, 0.1128, 0.0549, 0.2, 0.0037], [2.5404, 0.1301, 0.0512, 0.1887, 0.0012], [3.1454, 0.1494, 0.0474, 0.1688, -0.0038], [3.5, 0.1574, 0.0449, 0.1825, 0]],
    goose: [[0.3, 0.0239, 0.0799, 0.2375, 0.015], [0.3714, 0.0292, 0.0787, 0.2375, 0.015], [0.4599, 0.0353, 0.0768, 0.2363, 0.015], [0.5694, 0.043, 0.0756, 0.2262, 0.0125], [0.7051, 0.0515, 0.0731, 0.2263, 0.0125], [0.873, 0.0616, 0.0706, 0.2213, 0.0112], [1.0809, 0.0736, 0.0681, 0.2113, 0.0087], [1.3383, 0.0861, 0.0643, 0.21, 0.0087], [1.6571, 0.1014, 0.0612, 0.1925, 0.0037], [2.0517, 0.1166, 0.0568, 0.195, 0.005], [2.5404, 0.1349, 0.0531, 0.1763, 0], [3.1454, 0.1513, 0.0481, 0.18, 0.0012], [3.5, 0.1618, 0.0462, 0.1675, -0.0025]]
  };

