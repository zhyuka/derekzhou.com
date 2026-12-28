  var DEST_D = [7000, 8000], DEST_S = -260, DEST = null;
  function destOf() {
    if (DEST && DEST.seed === J.seed) return DEST;
    var a = airHeading0(), d = RNG(subseed(J.seed, 91)).r(DEST_D[0], DEST_D[1]);
    return (DEST = { x: Math.sin(a) * d + Math.cos(a) * DEST_S, z: Math.cos(a) * d - Math.sin(a) * DEST_S, d: d, bearing: a, seed: J.seed });
  }
  function destKind(D) { if (!D.kind) D.kind = kitAt(D.x, D.z).wC > 0.5 ? 'isle' : 'rock'; return D; }
  var FIRST = { 0: 'isle', 1: 'rock', 2: 'rock', 11: 'isle', 13: 'rock' }, FIRST_D = 290, FIRST_DI = 350, FIRST_S = 145, FIRSTP = null;
  function firstOf(V) {
    if (FIRSTP && FIRSTP.seed === J.seed) return FIRSTP.kind ? FIRSTP : null;
    var k = -1, i; for (i = 0; i < 16; i++) if (((11 + i * 0x9e3779b9) >>> 0) === J.seed) k = i;
    if (!FIRST[k] || !V || !V.light) { FIRSTP = { seed: J.seed, kind: null }; return null; }
    var a = airHeading0(), side0 = Math.sin(V.light.sunAz * DEG - a) > 0 ? -1 : 1, isle = FIRST[k] === 'isle', c, o = { x: 0, z: 0 };
    var CAND = [[0, 0], [30, 0], [-30, 0], [60, 0], [0, -20], [30, -20], [-30, -20]];
    for (c = 0; c < CAND.length * 2; c++) {
      var sd = c < CAND.length ? side0 : -side0, q = CAND[c % CAND.length], d = (FIRST[k] === 'isle' ? FIRST_DI : FIRST_D) + q[0], s2 = (FIRST_S + q[1]) * sd;
      o.x = Math.sin(a) * d + Math.cos(a) * s2; o.z = Math.cos(a) * d - Math.sin(a) * s2;
      if (pickOf(o, isle ? 0x5bd1e995 : 0x27d4eb2d, 0, 0) < (isle ? densA(o.x, o.z) : densD(o.x, o.z))) break;
    }
    FIRSTP = c < CAND.length * 2 ? { seed: J.seed, kind: FIRST[k], x: o.x, z: o.z, side: sd, s: subseed(J.seed, 93) >>> 0 } : { seed: J.seed, kind: null };
    return FIRSTP.kind ? FIRSTP : null;
  }
