  /* ---------------- the perched bird: its own wings folded round its breast, its head above them ---------------- */

  /* (the hub's reviews of #727, 2026-12-26, on the owner's photo of blackbirds on wires and his "should be more like
     this": folded wings alone read at true size as a post with a bar on top, a closed umbrella, for folded wings have no
     head and no breast; a body drawn over them "swaps our bird for another one at the touch"; so, from the owner's
     question, "one bird. The perched bird is OUR flying bird with its wings folded ... The photo gives the pose and the
     proportions, not a new body") its own two wings, folded, make most of what is seen: its back, its sides and its
     tail; a body fills only what they can't, its round head with its beak and its breast between them. In the air
     nothing changes. Its long axis 51-88 deg from level (median 71: 25 birds of the first photo, the hub's measure). Its
     proportions are the owner's photos, 2026-12-26 (pigeons on wires: "Ur birds on wire looks off. Idk the proportions
     and shapes or something. And ur heads look huge"): on 8 of their birds (the hub's measure) the width over the length
     in twenty equal parts from the crown to the tail's end, median, .13 .16 .17 .22 .31 .35 .37 .36 .36 .35 .33 .33 .32
     .30 .25 .21 .21 .22 .22 .22 (the 12th and 13th read without the wire before them): a small head, a neck sloping
     into the shoulders, widest from 30 to 55 %, a waist at 75 %, then a long square tail of even width. The first
     photo's outline (#727) had a head .244 of the length across, the hub's own number: "huge".

     The outline (the hub drew it beside the photo until it read as a bird at 75 px and at 25 px), in shares of its length
     from the crown, toward the breast: a head of its own (a sphere, round from any side), eight spheres down it close
     enough that the hull of their discs reads as a curve at 3x (no straight sides), a tail, and a stout beak, a wedge from
     inside the head to a point, level in the air. Its folded wings are laid on it (wingWrap): the wrists its shoulders,
     the arms down its sides, the hands crossed and closing as its tail, the two overlapping down its back; its own facets
     and planes, its own light. Its head turns off its body (headAt): in the photo nearly every bird looks to one side, so
     its beak shows from behind and before too. In the bird's own frame (x forward: up its body when perched; y left; z
     up: its back), spans: the crown BODY.xc over the shoulder (the wings' root, vertex 0), the tail's end BODY.xt below
     it, the axis BODY.zax toward the breast. Seen as near flat as the perched bird is drawn (230 placeAt's flattening),
     the pass (fs-paper-2) draws its head and breast exact and antialiased from fourteen points a bird (no mesh: a closed
     mesh's every edge is shared, so the pass would draw its outline hard, stepped, and the night's halo would find no
     outline), under each facet of its wings on the eye's side of it and over those past it (wingNear), its light
     changing smoothly round it (bodyLight's six sides' light, blended between their middles). Each section an ellipse:
     the wings' BODY.kap as broad as deep, the breast's BODY.kapB (inside the wings' edges seen from before); the head and
     the beak round. One number, the fold (bodyGrow): how far its wings are folded, so the wings lie round it and the
     breast and head come out from between them as they close, and go back in as they open on the leap: its size only,
     never its opacity, no clock of its own. Its feet stay FOOT_K of the way from the shoulder to the wings' tips (230
     footOf): part of it hangs below where it lands */
  /* (the owner's photos, 2026-12-26; the hub tuned it in tools/birds/strip.mjs beside them) its crown further over its
     shoulder (xc .125, .075 before), so its neck slopes into its shoulders; the wings' sections a little rounder (kap
     .96) and the breast as broad as deep (kapB 1, 0.8 before), so it rounds the outline between the wings' points */
  var BODY = { xc: 0.125, xt: -0.37, zax: -0.035, kap: 0.96, kapB: 1.0,
    head: [0.074, 0.04, 0.074],   // (its place down the axis from the crown, toward the breast, its radius: shares of its length; .148 across, the photos' .13-.17: a small head, .122 before)
    st: [[0.14, 0.032, 0.072], [0.19, 0.024, 0.086], [0.245, 0.014, 0.122], [0.31, 0.004, 0.162], [0.39, 0, 0.18], [0.5, -0.004, 0.177], [0.6, -0.012, 0.16], [0.69, -0.02, 0.13]],   // (the outline's spheres, so: the wings lie over them, the breast is them, kapB as broad; the neck .14-.245 sloping into the shoulders, fullest .36 across at .39-.5)
    tail: [[0.7, -0.022, 0.12], [0.8, -0.028, 0.104], [1.0, -0.034, 0.11]],   // (the outline's tail, half widths: the wings' hands crossed down it; its waist .21 across at .8, then even to its end, .22)
    tk: [[0, 1], [0.9, 0.95], [0.05, 1]],   // (the breast's root under its hands: along the outline's tail from its root to its waist, half widths of the root's; its end past its hands' tips by .05 of the outline, as broad and deep as their own section there: one square tail end, their pen's caps on it)
    beak: [0.03, 0.004, 0.027, 0.114, 0.022, 0.006],   // (from the head's centre: its root along its way, down, its half width; its tip so: stout, a wedge, small as its head)
    kinds: { crow: { k: 1.06 }, swallow: { slim: 0.94, tail: 0.07 } } };   // (the crow larger; the swallow slimmer, its hands longer)
  /* the folded wings laid over it (wingWrap): each wing point at its own share of its chord, from the leading edge (le, deg
     about the axis from its side toward its back, by its place down the axis) to the trailing edge (te: past the spine, so
     the two wings overlap down its back), on the outline's section OUT over the breast; down the axis so the hands' tips reach TIP of the
     outline. Past TU of it the section closes to END of itself at the tail's end, and the leading edge turns a little under
     it: the hands crossed and closing round as its tail, with depth from the side (side on a flat tail read as a stick).
     Past TQ its hands' tips turn to its sides, level with its axis, and are drawn TZ of the way together (the hub's review
     of 3fd80e4c, 11:33Z: the two tips ended apart, "the tail reads as two legs with a gap ... Bring them together into one
     squared tail"; the crow's crossed at its back, "a small round ball after a pinch"): over its breast's root's square
     end, one tail of even width. (The owner's photos, 2026-12-26, the hub's tuning) the wings just inside the breast
     (OUT .95, 1.02 before), so the breast rounds the outline between their points; the wrists a little lower (le's first
     two stations at .22 and .36 of the outline, .17 and .3 before), level with the shoulders' widest; the hands turned
     less under toward the tail's end (-14 and -20 deg, -20 and -30 before), the section closing only to END .92 of
     itself past TU .84 (to half past .8 before): the tail as wide at its end as at its waist; the tips turned to the
     sides past TQ .9 and drawn TZ .35 together (.88 and .5 before) */
  var WRAP = { le: [[0.22, -5], [0.36, -15], [0.5, -10], [0.62, -5], [0.75, -10], [0.88, -14], [1.0, -20]], te: 106, out: 0.95, tip: 0.95, tu: 0.84, end: 0.92, tq: 0.9, tz: 0.35 };
  var G_MIN = 0.002, BDEF = {}, BDEFR = {}, SQ3 = new Float64Array(3), WO3 = new Float64Array(3);
  /* the pen along its leading edge (230 projectBird's floorPx: device px, so a larger share of a small bird) laid inside the
     outline by its own half width, its outer edge the outline: its line's points (the chain, CH_L and CH_R) drawn in by
     PEN_IN, the half width in its own units at its distance (230 placeAt, from the last frame's pen). Laid on the
     outline, its turn at the wrists stood out of a finch's and a swallow's shoulders, seen from before or behind, a
     gull's not (the hub, 2026-12-26 21:33Z: "the wrists stand out as small corners at the shoulders. Lay them flush as the
     gull's"; drawn without the pen, the finch's outline the gull's) */
  var PEN_IN = 0, PEN_MIN = 0.6;
  /* (the hub, 2026-12-26 21:33Z: "A bird down for a while draws its neck in, fluffs up and sits still, its beak tucked";
     and its review of #736, 2026-12-27 05:19Z: "with the head gone, the page shows a pale bullet, not a bird. Use this,
     which I drew for the gull and the crow and shot on the page; it reads as a hunched bird with a small tucked head and
     beak") its body roosting: the crown lower (xc .10), a small head (.16 across, the awake one's .148) sunk to the
     shoulders, a short neck swelling into a breast fluffed out to .43 across, the tail the awake one's, the beak out of
     the head at the awake one's slope (its tip 11 deg under its way, the awake one's 12); the wings' sections rounder
     (kap .97). (The hub, 2026-12-27 07:43Z) its tip first drawn down into the breast (.045 down, 20 deg) lay on it, and
     the chin between them closed a device pixel of sky (960x600 seed 3 at yaw 80; the standing fold's gull at yaw 150):
     .03, the awake slope, closes none, and drawn for the gull and the crow it looks the same. A bird's body is one number between the two (s.roY, 264 roNow: 0 awake, 1 roosting), each of its
     numbers between theirs (bodyNow) */
  var ROOST = { xc: 0.1, kap: 0.97, head: [0.078, 0.036, 0.08],
    st: [[0.135, 0.026, 0.083], [0.18, 0.018, 0.118], [0.24, 0.008, 0.17], [0.32, 0, 0.206], [0.43, 0, 0.214], [0.53, -0.004, 0.203], [0.61, -0.012, 0.173], [0.69, -0.02, 0.13]],
    beak: [0.03, 0.012, 0.028, 0.122, 0.03, 0.007] };
  /* a kind's body in its own frame (spans): its nine spheres (x, z, radius: the head first), the tail's three stations
     (x, z, half width), the beak's (its root and tip along its way and down, their half widths), its length; and each
     wing point's side (+1 left, -1 right, 0 the body's own) and share of its chord in the fold (0 its leading edge) */
  function bodyDef(kind, ro) {
    var d = ro ? BDEFR[kind] : BDEF[kind]; if (d) return d;
    var Q = ro ? ROOST : BODY, o = BODY.kinds[kind] || {}, K = o.k || 1, sl = o.slim || 1, L = (Q.xc - BODY.xt) * K, xc = Q.xc * K, i, T = BODY.tail, st;
    d = bodyBlank(); d.L = L; d.xc = xc; d.xt = xc - L * (1 + (o.tail || 0)); d.kap = Q.kap; if (ro) BDEFR[kind] = d; else BDEF[kind] = d;
    for (i = 0; i < 9; i++) { st = i ? Q.st[i - 1] : Q.head; d.S[3 * i] = xc - L * st[0]; d.S[3 * i + 1] = BODY.zax - st[1] * L; d.S[3 * i + 2] = st[2] * L * (i ? sl : 1); }
    for (i = 0; i < 3; i++) { st = T[i]; d.T[3 * i] = xc - L * (st[0] + (i === 2 ? o.tail || 0 : 0)); d.T[3 * i + 1] = BODY.zax - st[1] * L; d.T[3 * i + 2] = st[2] * L * sl; }
    for (i = 0; i < 6; i++) d.K[i] = Q.beak[i] * L;
    var xe = xc - (WRAP.tip + BODY.tk[2][0]) * (xc - d.xt), ue = (xc - xe) / L; d.tkE = (d.T[0] - xe) / (d.T[0] - d.T[3]);   // (its breast's root's end: along its tail, and its half width, its hands' own section there (wingWrap's))
    shellAt(d, xe); d.tkR = BODY.tk[2][1] * SQ3[1] * WRAP.out * (1 - (1 - WRAP.end) * ease(clamp((ue - WRAP.tu) / (1 - WRAP.tu), 0, 1)));
    if (ro) { var A = bodyDef(kind); d.ws = A.ws; d.wd = A.wd; d.ch = A.ch; } else chordShares(kind, d);   // (its wings' shares of their chords: its kind's fold's, the one for both bodies)
    var G = touchGeom(kind); d.ax = (xc - WRAP.tip * (xc - d.xt)) / Math.min(G[3 * 16], G[3 * 29]);   // (down the axis so its hands' tips reach WRAP.tip of its outline: a crow's fold lays them shorter, a swallow's longer)
    return d;
  }
  function bodyBlank() { return { L: 0, xc: 0, xt: 0, ax: 1, kap: 0, tkE: 0, tkR: 0, S: new Float64Array(27), T: new Float64Array(9), K: new Float64Array(6), ws: new Float64Array(NV), wd: new Int8Array(NV), ch: new Uint8Array(NV) }; }
  /* a bird's body now: its kind's awake one, its roosting one, or each number between them by its roost's share (s.roY) */
  function bodyNow(s) {
    var r = s.roY || 0, A = bodyDef(s.kind); if (!(r > 0)) return A;
    var Z = bodyDef(s.kind, 1); if (r >= 1) return Z;
    var d = s.BDF || (s.BDF = bodyBlank()), i;
    d.L = A.L + (Z.L - A.L) * r; d.xc = A.xc + (Z.xc - A.xc) * r; d.xt = A.xt + (Z.xt - A.xt) * r; d.ax = A.ax + (Z.ax - A.ax) * r; d.kap = A.kap + (Z.kap - A.kap) * r; d.tkE = A.tkE + (Z.tkE - A.tkE) * r; d.tkR = A.tkR + (Z.tkR - A.tkR) * r;
    for (i = 0; i < 27; i++) d.S[i] = A.S[i] + (Z.S[i] - A.S[i]) * r;
    for (i = 0; i < 9; i++) d.T[i] = A.T[i] + (Z.T[i] - A.T[i]) * r;
    for (i = 0; i < 6; i++) d.K[i] = A.K[i] + (Z.K[i] - A.K[i]) * r;
    d.ws = A.ws; d.wd = A.wd; d.ch = A.ch;
    return d;
  }
  /* each wing point's share of its chord in its kind's fold (its touch pose): its depth below its leading edge (the M's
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
    for (i = 0; i < 4; i++) d.ch[CH_L[i]] = d.ch[CH_R[i]] = i ? 1 : 0;
    for (i = 0; i < NV; i++) {
      if (!d.wd[i]) continue;
      top = chainZ(G, d.wd[i] > 0 ? CH_L : CH_R, G[3 * i]); cm = top;   // (its leading edge's height there, or its wing's highest there if higher: a crow's fold dips its edge to its tip under its hand)
      for (j = 0; j < NV; j++) if (d.wd[j] === d.wd[i] && Math.abs(G[3 * j] - G[3 * i]) < CH_X) { top = Math.max(top, G[3 * j + 2]); cm = Math.min(cm, G[3 * j + 2]); }
      d.ws[i] = clamp((top - G[3 * i + 2]) / Math.max(top - cm, 1e-3), 0, 1);
    }
  }
  /* each facet of its wings on the eye's side of its body (1: drawn over it) or past it (0: its body over it, the pass):
     the mean of its points' offsets from the body's axis along the view (s.SV, placeAt) */
  var FACV = {};
  function wingNear(s) {
    var L = FACV[s.kind], i, j;
    if (!L) {
      var K = LB.flexKind(s.kind), T = K.tri, tf = K.tf, m = []; for (i = 0; i < NFAC; i++) m.push([]);
      for (i = 0; i < tf.length; i++) for (j = 0; j < 3; j++) if (m[tf[i]].indexOf(T[3 * i + j]) < 0) m[tf[i]].push(T[3 * i + j]);
      L = FACV[s.kind] = m;
    }
    for (i = 0; i < NFAC; i++) { var a = 0; for (j = 0; j < L[i].length; j++) a += s.SV[L[i][j]]; s.NEAR[i] = a < 0 ? 1 : 0; }
  }
  /* how far its wings are folded, 0 to 1: its hands' tips (16, 29) drawn in toward its midline, from where its flare
     holds them to where its fold lays them, eased; in a landing, perched, and in a leap's first LVT s (never growing again
     in the air); 0 in the air else. One number, read off its own wings: their wrap and the body's size both */
  var TIPY = {}, TG3 = new Float64Array(3 * NV);
  function tipY(G) { return 0.5 * (Math.abs(G[3 * 16 + 1]) + Math.abs(G[3 * 29 + 1])); }
  function bodyGrow(b, s) {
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
  /* the outline's section at x (its frame): its axis (z) and radius, into SQ3 [z, r] */
  function shellAt(d, x) {
    var S = d.S, T = d.T, xs = Math.min(x, S[0]), i, u;
    if (xs >= S[24]) {
      for (i = 0; i < 7 && xs < S[3 * i + 3]; i++);
      u = (S[3 * i] - xs) / (S[3 * i] - S[3 * i + 3]); SQ3[0] = S[3 * i + 1] + (S[3 * i + 4] - S[3 * i + 1]) * u; SQ3[1] = S[3 * i + 2] + (S[3 * i + 5] - S[3 * i + 2]) * u;
    } else { i = xs >= T[3] ? 0 : 3; u = clamp((T[i] - xs) / (T[i] - T[i + 3]), 0, 1); SQ3[0] = T[i + 1] + (T[i + 4] - T[i + 1]) * u; SQ3[1] = T[i + 2] + (T[i + 5] - T[i + 2]) * u; }
  }
  function leAt(u) { var L = WRAP.le, k; if (u <= L[0][0]) return L[0][1]; for (k = 1; k < L.length; k++) if (u <= L[k][0]) return L[k - 1][1] + (L[k][1] - L[k - 1][1]) * ease((u - L[k - 1][0]) / (L[k][0] - L[k - 1][0])); return L[L.length - 1][1]; }
  /* a point of its wings (vertex i, its frame, spans) laid w of the way over the outline: down the axis by AX, about it
     at its share of its chord between the leading edge's angle there and the trailing edge's */
  var WW = new Float64Array(3);
  function wingWrap(d, i, x, y, z, w, o) {
    var sd = d.wd[i]; o[0] = x; o[1] = y; o[2] = z;
    if (!sd) { if (i === 0) { shellAt(d, x); o[1] = y - y * w; o[2] = z + (SQ3[0] - z) * w; } return o; }   // (its wings' root, 0, the pen's turn: on the axis in its neck as they fold, not behind its head, "a second bump on the nape" (11:33Z))
    var xs = x * d.ax; shellAt(d, xs);
    var u = (d.xc - xs) / d.L, a0 = leAt(u), tk = ease(clamp((u - WRAP.tq) / (WRAP.tip - WRAP.tq), 0, 1)), th = (a0 + (WRAP.te - a0) * d.ws[i]) * (1 - tk) * DEG, R = SQ3[1] * WRAP.out * (1 - (1 - WRAP.end) * ease(clamp((u - WRAP.tu) / (1 - WRAP.tu), 0, 1)));
    if (d.ch[i]) R = Math.max(R - PEN_IN, PEN_MIN * R);   // (its pen's line: inside by the pen's half width)
    WW[0] = xs; WW[1] = sd * d.kap * R * Math.cos(th) * (1 - WRAP.tz * tk); WW[2] = SQ3[0] + R * Math.sin(th);
    o[0] = x + (WW[0] - x) * w; o[1] = y + (WW[1] - y) * w; o[2] = z + (WW[2] - z) * w;
    return o;
  }
  /* its head's turn (deg, about the up: its beak's way off its body's, left of it positive) drawn now: a perched bird's
     from its perch (264 headStep), held as last drawn into the leap */
  function headAt(b, s) {
    var P = b.P;
    if (P && (b.st === 'perch' || b.st === 'land')) s.headY = P.hd0 + (P.hd1 - P.hd0) * ease(P.hdD > 0 ? (TD - P.hdT) / P.hdD : 1);
    return s.headY;
  }
  /* its body on the window (device px, y up), fourteen points: its nine spheres (x, y, radius), the pass's three tail stations
     (x, y, half width; their w 0: tucked inside its last sphere, its wings' hands its tail), the beak's root and tip
     (x, y, half width): its form grown about the wings' root (s.V0), placed and flattened as its wings (230 placeAt); the
     sections' radius on the window by the eye's way round its axis; into s.BT, and the sides' turn on the window
     (s.bodyPhi, s.bodySgn) */
  var BW3 = new Float64Array(3), BD = new Float64Array(6);   // (BD: the drawn body's growth, flattening, size and its axes along the view: bodyWin's)
  /* a point of its frame grown, placed and flattened as its wings are, on the window: its radius there */
  function bodyWin(s, C, x, y, z, rad, j) {
    var B = s.B, V0 = s.V0, g = BD[0], q = BD[1], sp = BD[2], d0 = BD[3], d1 = BD[4], d2 = BD[5];
    var vx = V0[0] + (x - V0[0]) * g, vy = V0[1] + (y - V0[1]) * g, vz = V0[2] + (z - V0[2]) * g;
    var e = q * ((vx - V0[0]) * d0 + (vy - V0[1]) * d1 + (vz - V0[2]) * d2) * sp, X = vx * sp - e * d0, Y = vy * sp - e * d1, Z = vz * sp - e * d2;
    for (var c = 0; c < 3; c++) BW3[c] = s.body[c] + X * B[c] + Y * B[3 + c] + Z * B[6 + c];
    var zc = winAt(C, BW3[0], BW3[1], BW3[2], s.BT, 4 * j); if (!(zc > 0.5)) return false;
    s.BT[4 * j + 2] = rad / zc; s.BT[4 * j + 3] = 0; return true;
  }
  function bodyDraw(b, s, C) {
    var g = s.bodyG; if (!(g > G_MIN)) return false;   // (below it, its body less than a hundredth of a pixel: none)
    var d = bodyNow(s), B = s.B, sp = b.sz, k = (VW.outW / 2) / VW.tanX, gk = g * sp * k, i;
    var ex = -s.body[0], ey = -s.body[1], ez = -s.body[2], eY = ex * B[3] + ey * B[4] + ez * B[5], eZ = ex * B[6] + ey * B[7] + ez * B[8], en = Math.sqrt(eY * eY + eZ * eZ);
    var cy = en > 1e-9 ? eY / en : Math.SQRT1_2, cz = en > 1e-9 ? eZ / en : Math.SQRT1_2, rk = Math.sqrt(BODY.kapB * BODY.kapB * cz * cz + cy * cy) * gk, rkE = Math.sqrt(d.kap * d.kap * cz * cz + cy * cy) * gk;
    BD[0] = g; BD[1] = s.flat || 0; BD[2] = sp;
    BD[3] = B[0] * C.f[0] + B[1] * C.f[1] + B[2] * C.f[2]; BD[4] = B[3] * C.f[0] + B[4] * C.f[1] + B[5] * C.f[2]; BD[5] = B[6] * C.f[0] + B[7] * C.f[1] + B[8] * C.f[2];
    for (i = 0; i < 9; i++) if (!bodyWin(s, C, d.S[3 * i], 0, d.S[3 * i + 1], d.S[3 * i + 2] * (i ? rk : gk), i)) return false;
    for (i = 0; i < 3; i++) { var tq = i < 2 ? BODY.tk[i][0] : d.tkE; if (!bodyWin(s, C, d.T[0] + (d.T[3] - d.T[0]) * tq, 0, d.T[1] + (d.T[4] - d.T[1]) * tq, i < 2 ? BODY.tk[i][1] * d.T[2] * rk : d.tkR * rkE, 9 + i)) return false; }   // (no tail of its own: its wings' hands are its tail; the breast's root narrowing down under them, so no slit of sky shows between its two hands there)
    /* its beak: from the head's centre along its way (level in the air: its pitch turned back, and its head's turn off its
       body's way) and down */
    var p = s.ptY * DEG, cp = Math.cos(p), spp = Math.sin(p), hy = headAt(b, s) * DEG, ch = Math.cos(hy), sh = Math.sin(hy), K = d.K;
    var wx = ch * cp, wy = sh, wz = -ch * spp, hx = d.S[0], hz = d.S[1];
    if (!bodyWin(s, C, hx + K[0] * wx - K[1] * spp, K[0] * wy, hz + K[0] * wz - K[1] * cp, K[2] * gk, 12)) return false;
    if (!bodyWin(s, C, hx + K[3] * wx - K[4] * spp, K[3] * wy, hz + K[3] * wz - K[4] * cp, K[5] * gk, 13)) return false;
    /* the sides: the eye's angle about its axis (from its left toward its back), and which way that angle turns across
       the axis on the window (the pass's offset across it, right of the axis from the crown down) */
    var ph = Math.atan2(eZ, eY), ax = s.BT[44] - s.BT[0], ay = s.BT[45] - s.BT[1], al = Math.sqrt(ax * ax + ay * ay) || 1;
    var tx = -Math.sin(ph) * B[3] + Math.cos(ph) * B[6], ty = -Math.sin(ph) * B[4] + Math.cos(ph) * B[7], tz = -Math.sin(ph) * B[5] + Math.cos(ph) * B[8];
    var tr = tx * C.r[0] + ty * C.r[1] + tz * C.r[2], tu = tx * C.u[0] + ty * C.u[1] + tz * C.u[2];
    s.bodyPhi = ph; s.bodySgn = tr * (-ay / al) + tu * (ax / al) >= 0 ? 1 : -1;
    return true;
  }
  /* its six sides' light (linear, before the grade), as the wings' facets are lit (facetpose's light, its constants
     LT): each side's normal (about its axis, from its left, 60 deg a side), in facetpose's axes (y and z swapped); the
     pass blends between them round it, so each its own normal's light, never flipped to face the eye (a side past the
     outline its rim's) */
  function bodyLight(s) {
    var LT = FP2.LT, sd = LZ.sunDir, sv = LZ.sunVis, sc = LZ.sunC, au = LZ.ambU, ad = LZ.ambD, cl = LZ.clLit, eye = EYEZ, B = s.B, kk, c;
    var back = Math.max(0, -(eye[0] * sd[0] + eye[1] * sd[1] + eye[2] * sd[2]));
    for (kk = 0; kk < 6; kk++) {
      var a = (90 + 60 * kk) * DEG, ca = Math.cos(a), sa = Math.sin(a);
      var nx = ca * B[3] + sa * B[6], nz = ca * B[4] + sa * B[7], ny = ca * B[5] + sa * B[8], ne = nx * eye[0] + ny * eye[1] + nz * eye[2];
      ne = Math.max(ne, 0);
      var dS = nx * sd[0] + ny * sd[1] + nz * sd[2], direct = sv * clamp((dS + LT.WRAP) / (1 + LT.WRAP), 0, 1), through = sv * LT.TRANS * Math.max(-dS, 0);
      var wsky = LT.SKYT + (1 - LT.SKYT) * (0.5 + 0.5 * nz), bnc = LT.BOUNCE * Math.max(-nz, 0) * LZ.seaLit, rim = sv * LT.RIM * Math.pow(1 - ne, LT.RIM_P) * (0.4 + 0.6 * back);
      for (c = 0; c < 3; c++) s.BFE[3 * kk + c] = LT.GAIN * LT.PAPER[c] * (LT.SUN_K * sc[c] * (direct + through + rim) + ad[c] + (au[c] - ad[c]) * wsky + bnc * cl[c]);
    }
  }
