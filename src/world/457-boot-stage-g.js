  var GS = { sc: [0.35, 0.5, 0.7, 1], i: 3, rt: [], tr: [[], [], [], []], med: [null, null, null, null], m: 2, done: false, pick: -1, P: 0, pinned: false, ms: null, rung: 0, px: new Uint8Array(4) };
  var GPIN = { desktop: 0, full: 0, low: 0, lowA: 0 };
  function gFloor() {
    if (GS.pick < 0 && GS.med[0] > 0.65 * 33.34) { bootMark('G floor not met: ' + GS.med[0] + ' ms at 0.35'); hold('stage G: the frame at scale 0.35 takes ' + GS.med[0] + ' ms (over 21.7)'); }
    return true;
  }
  function hTrial() {
    if (GS.hT || !GS.pinned || BOOT.restore || reduced() || DEVMODE || HELD) return true;
    if (phoneGpu()) { GS.hT = true; bootMark('G trial in H: none (a phone GPU: the governor decides in flight)'); return true; }
    GS.hT = true;
    var V = SIM.V, t0, ms, k, q;
    gl.bindFramebuffer(gl.FRAMEBUFFER, TG.win.f); gl.viewport(0, 0, 1, 1);
    for (k = 0; k < 2; k++) { t0 = clockNow(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, GS.px); GS.rt.push(clockNow() - t0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (k = 0; k < 2; k++) {
      TRIALSC = GS.sc[0]; TRIAL = true; t0 = clockNow();
      for (q = 0; q < GS.m; q++) drawFrame(V, SIM.u);
      gl.bindFramebuffer(gl.FRAMEBUFFER, TG.win.f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, GS.px);
      ms = (clockNow() - t0 - median(GS.rt)) / GS.m;
      TRIALSC = 0; TRIAL = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      GS.tr[0].push(+ms.toFixed(2));
      if (ms <= 0.65 * 33.34) break;
    }
    GS.med[0] = +Math.min.apply(null, GS.tr[0]).toFixed(2); GS.pick = GS.med[0] <= 0.65 * 33.34 ? 0 : -1;
    bootMark('G trial in H: ' + GS.med[0] + ' ms at ' + GS.sc[0]);
    return gFloor();
  }
  var TRIALSC = 0, TRIAL = false, G_TRIALS = 3;
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[b.length >> 1] : 0; }
  function bootPeriod() {
    var d = []; for (var i = 1; i < BOOT.ts.length; i++) { var x = BOOT.ts[i] - BOOT.ts[i - 1]; if (x > 4 && x < 200) d.push(x); }
    if (d.length < 4) return 1000 / 60;
    d.sort(function (a, b) { return a - b; });
    return clamp(d[Math.floor(d.length * 0.25)], 6.9, 34);
  }
  function stageG() {
    if (GS.done) return true;
    if (!SW.gtrial || (DEVMODE && SW.gtrial < 2)) { if (!DEVMODE) RUNG = Math.min(GPIN[memTier()] | 0, RUNGS.length - 1); GS.done = true; GS.pinned = true; GS.rung = RUNG; bootMark('G pinned (rung ' + RUNG + ')'); return true; }
    if (!GS.P) { GS.P = bootPeriod(); bootMark('G period ' + GS.P.toFixed(2) + ' ms'); }
    var V = SIM.V, t0, ms;
    gl.bindFramebuffer(gl.FRAMEBUFFER, TG.win.f); gl.viewport(0, 0, 1, 1);
    if (GS.rt.length < 3) {
      t0 = clockNow(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, GS.px); GS.rt.push(clockNow() - t0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return false;
    }
    var sc = GS.sc[GS.i];
    TRIALSC = sc; TRIAL = true;
    t0 = clockNow();
    for (var q = 0; q < GS.m; q++) drawFrame(V, SIM.u);
    gl.bindFramebuffer(gl.FRAMEBUFFER, TG.win.f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, GS.px);
    ms = (clockNow() - t0 - median(GS.rt)) / GS.m;
    TRIALSC = 0; TRIAL = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    GS.tr[GS.i].push(+ms.toFixed(2));
    if (GS.tr[GS.i].length < G_TRIALS && !(GS.i > 0 && GS.tr[GS.i].length >= 2 && Math.min(ms, GS.tr[GS.i][GS.tr[GS.i].length - 2]) > 2 * 0.65 * GS.P)) return false;
    var med = median(GS.tr[GS.i]); GS.med[GS.i] = +med.toFixed(2);
    if (med <= 0.65 * GS.P) GS.pick = GS.i;
    else if (GS.i > 0) { GS.i--; return false; }
    else GS.pick = -1;
    GS.done = true;
    if (!gFloor()) return false;
    if (HELD) { RUNG = 0; GS.rung = 0; return true; }
    var s = GS.pick < 0 ? GS.sc[0] : GS.sc[GS.pick], ru = RUNGS.length - 1;
    for (var k = 0; k < RUNGS.length; k++) if (RUNGS[k] <= s + 1e-6) { ru = k; break; }
    RUNG = ru; GS.rung = ru;
    bootMark('G measured: scale ' + s + ' (rung ' + ru + '), medians ' + GS.med.join('/') + ' ms, period ' + GS.P.toFixed(1));
    return true;
  }
