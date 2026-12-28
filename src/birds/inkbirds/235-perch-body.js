  /* ---------------- the perched bird: its own wings folded into one upright stroke ---------------- */

  /* (the owner, 2026-12-28, on #736 live: "pls stop making the birds look so real when they perch - it loses the
     artistic style if u get what i mean"; the hub's brief the same day: in flight a bird is one ink stroke, an angular M
     with soft thick-and-thin ends, nothing anatomical, and perched it was a smooth outline with a head, a beak and a
     breast: two drawings) a perched bird is the same ink mark, put down: its own two wings folded into one brush stroke
     stood upright, swelling once and tapering to a point at its tail, its top the stroke's own rounded end, bent a little
     toward its breast, which reads as a head only by where it is. Nothing else is drawn: its wings' own facets, their
     light and their pen are all of it, as in the air, so the flying stroke is seen to fold into this one (picked from
     strokes drawn at 75 and 25 px beside the flying bird, tools/birds/strip.mjs, and on the page at 402x874 at 3x; its
     top kept narrow, its first two stations: wider, .09 and .11, it read on the page as a square end, a bar).
     It hangs from its feet, where they were (230 footOf), two fifths of it below them on the name (strokeAnchor): part of
     it hangs below where it lands.

     The stroke in the bird's own frame (x forward: up its body when perched; y left; z up: its back), in shares of its
     length L (spans) from its top, level with its wings' root in the fold: its stations (ST: down it, the axis's offset
     toward its breast, its half width). Folded, its points rest on a few rings (its root at RU, its arms and wrists at
     .16-.18, its hand's base near .5, its hand on down to its tips at TIP), so the stroke as drawn is straight runs
     between them: one swell, widest from its wrists to its hand's base, then a point at its end (the stations between
     the rings shape it only while its wings fold). Each point of its wings in its kind's fold (its touch pose, 230 touchGeom) is
     laid w of the way onto it (wingWrap): down the axis, its wrists at UW of its length and its hands' tips at TIP (so
     every kind's stroke is the one shape, its long hands or short ones whatever they are: a swallow's, laid by their
     length alone, put its wrists at its top and drew a round-ended bat); about the axis
     at its share of its chord (chordShares) from the leading edge, LE deg from its side toward its breast, to the trailing
     edge, TE deg past its back, so the two wings overlap down its back (the share to the power WP: most of each wing on
     its back half; at TE 106 their back halves met only edge to edge, and a slit of sky showed down a gull seen from
     before or behind); past TQ the hands' tips drawn in to the axis
     together, the point; its wings' root, and the body's three other points, on the axis RU down it. A kind differs from
     the gull only by its size (K) and how slender its stroke is (SLIM) */
  var STROKE = { L: 0.52, ru: 0.1, uw: 0.18, le: -45, te: 120, wp: 0.3, tip: 0.95, tq: 0.88,
    st: [[0.12, 0.058, 0.05], [0.19, 0.05, 0.08], [0.27, 0.044, 0.124], [0.36, 0.038, 0.124], [0.46, 0.038, 0.114], [0.56, 0.038, 0.095], [0.66, 0.038, 0.071], [0.82, 0.038, 0.04], [1.0, 0.038, 0.008]],
    kinds: { crow: { k: 1.06, slim: 1.08 }, swallow: { slim: 0.86 }, finch: { slim: 1.04 } } };
  /* (the hub, 2026-12-26 21:33Z: "A bird down for a while draws its neck in, fluffs up and sits still"; 2026-12-28: "some
     roosting (a shorter, rounder stroke, its top sunk, no other detail)") its stroke roosting: shorter, fuller, its top
     drawn down. A bird's stroke is one number between the two (s.roY, 264 roNow: 0 awake, 1 roosting), each of its
     numbers between theirs (strokeNow) */
  var ROOST = { L: 0.44, ru: 0.1,
    st: [[0.12, 0.05, 0.06], [0.19, 0.044, 0.1], [0.27, 0.038, 0.145], [0.36, 0.032, 0.155], [0.46, 0.03, 0.15], [0.56, 0.03, 0.13], [0.66, 0.03, 0.1], [0.82, 0.03, 0.055], [1.0, 0.03, 0.01]] };
  var NST = STROKE.st.length, SDEF = {}, SDEFR = {}, WSG = null, SQ3 = new Float64Array(2), WO3 = new Float64Array(3);
  /* a kind's stroke (its length, its root's place, its fold's wrists' place and scale down its axis (u = UW + (x - X0) *
     XS); each station's place, axis and half width,
     spans), and each wing point's side (+1 left, -1 right, 0 the body's own) and share of its chord in the fold: the
     gull's for every kind (one mesh: a crow's fold dips its leading edge under its hand, and laid by its own shares its
     hand's front lay open) */
  function strokeDef(kind, ro) {
    var M = ro ? SDEFR : SDEF, d = M[kind]; if (d) return d;
    var Q = ro ? ROOST : STROKE, o = STROKE.kinds[kind] || {}, L = Q.L * (o.k || 1), sl = o.slim || 1, i;
    d = M[kind] = strokeBlank(); d.L = L; d.ru = Q.ru;
    for (i = 0; i < NST; i++) { d.S[3 * i] = Q.st[i][0]; d.S[3 * i + 1] = -Q.st[i][1] * L; d.S[3 * i + 2] = Q.st[i][2] * L * sl; }
    var G = touchGeom(kind); d.x0 = 0.5 * (G[3 * 4] + G[3 * 17]); d.xs = (STROKE.tip - STROKE.uw) / (Math.min(G[3 * 16], G[3 * 29]) - d.x0);
    if (!WSG) { WSG = strokeBlank(); chordShares('gull', WSG); }
    d.ws = WSG.ws; d.wd = WSG.wd;
    return d;
  }
  function strokeBlank() { return { L: 0, ru: 0, x0: 0, xs: 1, S: new Float64Array(3 * NST), ws: new Float64Array(NV), wd: new Int8Array(NV) }; }
  /* the place down its axis (its frame's x) of the share u down a stroke: up its length from its point, at T (a roost,
     shorter, keeps its point there and sinks its top) */
  function strokeX(d, u, T) { return T + (STROKE.tip - u) * d.L; }
  /* where a kind's stroke hangs (T: its point's x in its frame): from its feet, its perch's share fk of the way down its
     fold (230 footOf, so where it rests and when it lands are as they were) and the same share down its awake stroke from
     its wings' root, at most its point: FOOT_K on the name and the pointer (two fifths of it below them), its point on
     the small text (260 FOOT_TOP, past it). Laid from its fold's own root, its point fell a third of it below the old
     tail's end (two thirds of it below its feet) */
  function strokeAnchor(kind, fk) {
    var d = strokeDef(kind); if (fk === undefined) fk = FOOT_K;
    return footOf(kind, fk)[0] - (1 - Math.min(fk, 1)) * (STROKE.tip - d.ru) * d.L;
  }
  /* a bird's stroke now: its kind's awake one, its roosting one, or each number between them by its roost's share */
  function strokeNow(s) {
    var r = s.roY || 0, A = strokeDef(s.kind); if (!(r > 0)) return A;
    var Z = strokeDef(s.kind, 1); if (r >= 1) return Z;
    var d = s.SDF || (s.SDF = strokeBlank()), i;
    d.L = A.L + (Z.L - A.L) * r; d.ru = A.ru + (Z.ru - A.ru) * r; d.x0 = A.x0; d.xs = A.xs;
    for (i = 0; i < 3 * NST; i++) d.S[i] = A.S[i] + (Z.S[i] - A.S[i]) * r;
    d.ws = A.ws; d.wd = A.wd;
    return d;
  }
  /* each wing point's share of its chord in a kind's fold (its touch pose): its depth below its leading edge (the M's
     chain, 0-4-8-16 and 0-17-21-29) over the deepest of its wing's points within CH_X of it down the axis */
  var CH_L = [0, 4, 8, 16], CH_R = [0, 17, 21, 29], CH_X = 0.035;
  function wingSide(i) { return (i >= 4 && i <= 16) || (i >= 30 && i <= 37) ? 1 : (i >= 17 && i <= 29) || i >= 38 ? -1 : 0; }
  function chainZ(G, ch, x) {
    for (var k = 0; k < 3; k++) { var a = ch[k], c = ch[k + 1]; if (x >= G[3 * c] || k === 2) { var u = clamp((G[3 * a] - x) / ((G[3 * a] - G[3 * c]) || 1e-9), 0, 1); return G[3 * a + 2] + (G[3 * c + 2] - G[3 * a + 2]) * u; } }
    return 0;
  }
  function chordShares(kind, d) {
    var G = touchGeom(kind), i, j, cm, top;
    for (i = 0; i < NV; i++) d.wd[i] = wingSide(i);
    for (i = 0; i < NV; i++) {
      if (!d.wd[i]) continue;
      top = chainZ(G, d.wd[i] > 0 ? CH_L : CH_R, G[3 * i]); cm = top;   // (its leading edge's height there, or its wing's highest there if higher)
      for (j = 0; j < NV; j++) if (d.wd[j] === d.wd[i] && Math.abs(G[3 * j] - G[3 * i]) < CH_X) { top = Math.max(top, G[3 * j + 2]); cm = Math.min(cm, G[3 * j + 2]); }
      d.ws[i] = clamp((top - G[3 * i + 2]) / Math.max(top - cm, 1e-3), 0, 1);
    }
  }
  /* how far its wings are folded, 0 to 1: its hands' tips (16, 29) drawn in toward its midline, from where its flare
     holds them to where its fold lays them, eased; in a landing, perched, and in a leap's first LVT s (never growing again
     in the air); 0 in the air else. One number, read off its own wings: how far they are laid onto the stroke */
  var TIPY = {}, TG3 = new Float64Array(3 * NV);
  function tipY(G) { return 0.5 * (Math.abs(G[3 * 16 + 1]) + Math.abs(G[3 * 29 + 1])); }
  function foldGrow(b, s) {
    if (!s || !s.F46) return b.st === 'perch' ? 1 : 0;
    var k = 0;
    if (b.st === 'perch') k = 1;
    else if (b.st === 'land' || ((b.st === 'fly' || b.st === 'appr') && TD - b.lvT < LVT)) {
      var R = TIPY[s.kind]; if (!R) { LB.geom(s.kind, PERCH.poses.flare, ZERO3, TG3, 'this'); R = TIPY[s.kind] = [tipY(TG3), tipY(touchGeom(s.kind))]; }
      k = ease(clamp((R[0] - tipY(s.F46)) / (R[0] - R[1]), 0, 1));
      if (b.st === 'land') k = flareAt(b) > PFOLD ? Math.max(k, s.foldL || 0) : Math.min(k, s.foldL || 0);   // (landing, growing only once its wings fold (the flare's last 0.3 s: 260 PFOLD), never going back; before it never growing: the approach's beats hold its tips in nearer than its flare does now and then, and a landing begun inside a leap lets the leap's fold go as its drawn wings open, never at a step (in 1/144 s, a perched gull sent in again 3 frames off its perch: 2.36x the form bound))
      else k = Math.min(k, s.foldL || 0, s.xT0 >= 0 ? 1 - ease(clamp((TD - s.xT0) / XF_T, 0, 1)) : 0);   // (on the leap, never growing again, and no more than the fold's share left in its drawn wings (230 wingXF): a finch's beats never spread its tips as wide as its flare)
    }
    s.foldL = k; return k;
  }
  /* the stroke's section u of its length down it: its axis (z) and half width, into SQ3 */
  function sectionAt(d, u) {
    var S = d.S, i, f;
    if (u <= S[0]) { SQ3[0] = S[1]; SQ3[1] = S[2]; return; }
    for (i = 1; i < NST - 1 && u > S[3 * i]; i++);
    f = clamp((u - S[3 * i - 3]) / (S[3 * i] - S[3 * i - 3]), 0, 1); SQ3[0] = S[3 * i - 2] + (S[3 * i + 1] - S[3 * i - 2]) * f; SQ3[1] = S[3 * i - 1] + (S[3 * i + 2] - S[3 * i - 1]) * f;
  }
  /* a point of its wings (vertex i of its geometry V, its frame, spans) laid w of the way onto the stroke. A slotted hand's
     fingers close as they fold: each slot's points (SLOT: 34-37, 42-45) laid where the points they close onto are (as a
     gull's hand, whose own coincide), so the folded fingers leave no slot of sky; folded wholly, its slotted mesh is the
     closed one (240 packBird draws it so) */
  var SLOT = [34, 14, 35, 15, 36, 31, 37, 32, 42, 27, 43, 28, 44, 39, 45, 40], ONTO = (function () { var o = new Int8Array(NV), i; for (i = 0; i < NV; i++) o[i] = i; for (i = 0; i < SLOT.length; i += 2) o[SLOT[i]] = SLOT[i + 1]; return o; })();
  function wingWrap(d, i, V, w, o, T) {
    var j = ONTO[i], sd = d.wd[j], X, Y, Z, u, tk, th, R;
    if (!sd) { X = strokeX(d, d.ru, T); sectionAt(d, d.ru); Y = 0; Z = SQ3[0]; }   // (its wings' root, the pen's turn, and the body's own points: on the axis, the stroke's top)
    else {
      u = STROKE.uw + (V[3 * j] - d.x0) * d.xs; X = strokeX(d, u, T); sectionAt(d, u); R = SQ3[1];
      tk = ease(clamp((u - STROKE.tq) / (STROKE.tip - STROKE.tq), 0, 1)); th = (STROKE.le + (STROKE.te - STROKE.le) * Math.pow(d.ws[j], STROKE.wp)) * (1 - tk) * DEG;
      Y = sd * R * Math.cos(th) * (1 - tk); Z = SQ3[0] + R * Math.sin(th);
    }
    o[0] = V[3 * i] + (X - V[3 * i]) * w; o[1] = V[3 * i + 1] + (Y - V[3 * i + 1]) * w; o[2] = V[3 * i + 2] + (Z - V[3 * i + 2]) * w;
    return o;
  }
