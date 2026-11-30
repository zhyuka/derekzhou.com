  /* ---------------- the flood: the window fills with paper birds on the Work click (the planner) ---------------- */

  /* floodPlan(seed, w, h, cam): a pure function of the seed, the window (CSS px) and the camera's wind (cam.wind, the
     bearing on the window the birds come from, radians; cam.ox, cam.oy the Work link's centre). No clock, no DOM, no
     state: the same three give the same birds, number for number (test/unit/flood.mjs).
     Every bird ends as its paper opened flat: a disc of radius R about its rest point (the sheet unfolded; the gull's
     last pose). The rest points are a hexagonal lattice, turned with the wind, of spacing FL_D * R * sqrt(3), each moved
     by at most FL_J * R: any point of the plane is within (FL_D + FL_J) R = 0.9 R of a rest point, so the opened sheets
     leave no hole, with 0.1 R to spare, and the lattice reaches R past every edge of the window. Each bird comes in from
     beyond the upwind edge (wholly off the window, never made on it), on the wind give or take FL_WANDER, the upwind
     birds first, so the paper drifts across the window like snow banking; it lands at L and opens over FL_OPEN ms,
     fully open at O. O follows the curve C(t) (0 before FL_T0, smoothstep to 1 at FL_COVER) by the bird's rank, so the
     window's coverage follows it; the world is held from C = 0.35 (hold), the link's own click() at FL_COVER (cover),
     the page white at FL_WHITE (white). No bird moves faster than FL_VMAX window diagonals a second. */
  var FL_D = 0.8, FL_J = 0.1, FL_T0 = 360, FL_OPEN = 160, FL_COVER = 1100, FL_WHITE = 1400, FL_VMAX = 2.2, FL_NMAX = 420,
    FL_NAIM = 240, FL_RMIN = 60, FL_WANDER = 0.21, FL_EASE = 0.6;
  function floodCurve(t) {   // the share of the window covered by opened paper at t ms after the click
    var u = (t - FL_T0) / (FL_COVER - FL_T0);
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    return u * u * (3 - 2 * u);
  }
  function floodCurveAt(c) {   // the time the curve reaches c (bisection: the curve is monotone)
    var a = FL_T0, b = FL_COVER, i;
    for (i = 0; i < 40; i++) { var m = (a + b) / 2; if (floodCurve(m) < c) a = m; else b = m; }
    return (a + b) / 2;
  }
  function floodEase(s) {   // a bird's way along its flight: even, then slowing over the last FL_EASE to rest (peak 1/(1-FL_EASE/2) of the mean)
    var k = 1 / (1 - FL_EASE / 2), e = 1 - FL_EASE;
    if (s <= e) return k * s;
    var x = (s - e) / FL_EASE;
    return k * (e + FL_EASE * (x - x * x / 2));
  }
  function floodPlan(seed, w, h, cam) {
    var st = seed >>> 0;
    function rnd() {   // its own stream: the flood reads nothing of the sky's
      st = (st + 0x6D2B79F5) >>> 0;
      var z = st;
      z = Math.imul(z ^ (z >>> 15), z | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    }
    var R = Math.max(FL_RMIN, Math.sqrt(w * h / (FL_NAIM * FL_D * FL_D * 1.5 * Math.sqrt(3))));
    var d = FL_D * R * Math.sqrt(3), diag = Math.sqrt(w * w + h * h), vmax = FL_VMAX * diag / 1000;
    var wind = cam && isFinite(cam.wind) ? cam.wind : 0, wx = Math.cos(wind), wy = Math.sin(wind);
    var ox = rnd() * d, oy = rnd() * d, ca = Math.cos(wind), sa = Math.sin(wind);
    /* the lattice, in the wind's frame (a along the wind, b across it), every point whose disc can touch the window */
    var reach = Math.sqrt((w / 2 + R) * (w / 2 + R) + (h / 2 + R) * (h / 2 + R)) + d, cx = w / 2, cy = h / 2;
    var rows = Math.ceil(reach / (d * Math.sqrt(3) / 2)) + 1, cols = Math.ceil(reach / d) + 1, pts = [], i, j;
    for (j = -rows; j <= rows; j++) for (i = -cols; i <= cols; i++) {
      var la = i * d + (j & 1 ? d / 2 : 0) + ox - d, lb = j * d * Math.sqrt(3) / 2 + oy - d;
      var x = cx + la * ca - lb * sa, y = cy + la * sa + lb * ca;
      var jr = FL_J * R * Math.sqrt(rnd()), jt = rnd() * 2 * Math.PI;
      x += jr * Math.cos(jt); y += jr * Math.sin(jt);
      if (x < -R || x > w + R || y < -R || y > h + R) continue;   // (its disc misses the window: no bird)
      pts.push({ x: x, y: y, key: (x - cx) * wx + (y - cy) * wy + (rnd() - 0.5) * 2.4 * R });
    }
    pts.sort(function (p, q) { return p.key - q.key; });
    if (pts.length > FL_NMAX) throw new Error('flood: ' + pts.length + ' birds, over FL_NMAX');
    /* the share of the window the first i sheets cover, on a grid of R/3: bird i is open when the curve reaches it */
    var g = R / 3, gw = Math.ceil(w / g), gh = Math.ceil(h / g), cov = new Uint8Array(gw * gh), got = 0, n = pts.length, birds = [];
    for (i = 0; i < n; i++) {
      var p = pts[i], u0 = Math.max(0, Math.floor((p.x - R) / g)), u1 = Math.min(gw - 1, Math.floor((p.x + R) / g)), u, v;
      for (v = Math.max(0, Math.floor((p.y - R) / g)); v <= Math.min(gh - 1, Math.floor((p.y + R) / g)); v++) for (u = u0; u <= u1; u++) {
        var ex = (u + 0.5) * g - p.x, ey = (v + 0.5) * g - p.y;
        if (!cov[u + gw * v] && ex * ex + ey * ey <= R * R) { cov[u + gw * v] = 1; got++; }
      }
      var O = Math.min(FL_COVER, floodCurveAt(Math.min(got / (gw * gh), 1 - 1e-9)) + FL_OPEN / 2);   // (half open as the curve reaches it)
      /* its way in: from beyond the upwind edge, on the wind turned by up to FL_WANDER */
      var th = wind + (rnd() * 2 - 1) * FL_WANDER, dx = Math.cos(th), dy = Math.sin(th), E = Infinity;
      if (dx > 1e-9) E = Math.min(E, (p.x + 2 * R) / dx); else if (dx < -1e-9) E = Math.min(E, (w + 2 * R - p.x) / -dx);
      if (dy > 1e-9) E = Math.min(E, (p.y + 2 * R) / dy); else if (dy < -1e-9) E = Math.min(E, (h + 2 * R - p.y) / -dy);
      var D = E / (1 - FL_EASE / 2) / (0.92 * vmax), L = Math.min(O, Math.max(O - FL_OPEN, D));   // (a long way in: it opens quicker)
      if (D > L) throw new Error('flood: a bird cannot come in in time');
      birds.push({ x: p.x, y: p.y, sx: p.x - dx * E, sy: p.y - dy * E, rel: L - D, land: L, open: O, turn: th, wob: rnd() });
    }
    return { R: R, n: n, birds: birds, hold: floodCurveAt(0.35), cover: FL_COVER, white: FL_WHITE, vmax: vmax };
  }
  /* where a bird of the plan is at t ms: its centre, the radius its paper covers (0 until it lands: in flight it is a
     gull, its wings' cover not counted), and its heading */
  function floodAt(b, R, t) {
    if (t <= b.rel) return null;
    if (t < b.land) {
      var s = floodEase((t - b.rel) / (b.land - b.rel));
      return { x: b.sx + (b.x - b.sx) * s, y: b.sy + (b.y - b.sy) * s, r: 0, turn: b.turn };
    }
    var k = b.open > b.land ? Math.min(1, (t - b.land) / (b.open - b.land)) : 1;
    return { x: b.x, y: b.y, r: R * (0.3 + 0.7 * k * k * (3 - 2 * k)), turn: b.turn };
  }
