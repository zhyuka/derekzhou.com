  var MAPS = { w: null, D: null, ox: 0, oz: 0, t: 0, lastTick: -1e9, lastSee: -1e9, mc: {}, pc: {}, kw: {}, look: null };
  var TICK_PRE = { S: 15650 };
  function mapsInit(seed, inj) {
    var K = CW.K, w = new CW.M.World(seed >>> 0, K, null, inj && inj.W), D = new CW.D.Director(w, K, seed >>> 0, inj && inj.D);
    MAPS.w = w; MAPS.D = D; MAPS.ox = D.land0[0]; MAPS.oz = D.land0[1]; MAPS.look = new Float64Array(D.NF);
    MAPS.lastTick = -1e9; MAPS.lastSee = -1e9;
    if (inj) D.importState(inj.D); else D.tick([MAPS.ox, MAPS.oz], 0, TICK_PRE);
  }
  function kitAt(x, z) {
    var w = MAPS.w, X = x + MAPS.ox, Z = z + MAPS.oz;
    w.macro(X, Z, MAPS.mc); w.place(X, Z, MAPS.pc, MAPS.mc);
    return w.kit(MAPS.mc, MAPS.pc, MAPS.kw);
  }
  var DIR_DT = 0.5, DIR_SEE = 5, SEERING = [[0, 0]];
  (function () { for (var r = 120; r <= 250; r += 130) for (var k = 0; k < 6; k++) { var a = (k + (r > 200 ? 0.5 : 0)) * Math.PI / 3; SEERING.push([r * Math.sin(a), r * Math.cos(a)]); } })();
  function directorStep(t) {
    var D = MAPS.D; if (!D) return;
    if (t - MAPS.lastTick >= DIR_DT) { MAPS.lastTick = t; D.tick([CS.x + MAPS.ox, CS.z + MAPS.oz], t); }
    if (t - MAPS.lastSee >= DIR_SEE) {
      MAPS.lastSee = t;
      var L = MAPS.look, lk = new Float64Array(D.NF), w = MAPS.w, i, c; L.fill(0);
      for (i = 0; i < SEERING.length; i++) { var X = CS.x + MAPS.ox + SEERING[i][0], Z = CS.z + MAPS.oz + SEERING[i][1]; w.macro(X, Z, MAPS.mc); w.place(X, Z, MAPS.pc, MAPS.mc); D.lookOf(MAPS.mc, MAPS.pc, lk); for (c = 0; c < D.NF; c++) L[c] += lk[c] / SEERING.length; }
      D.see(t, L);
    }
  }

