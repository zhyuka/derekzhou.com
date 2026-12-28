  /* ---------------- the sky's clock (the engine's fixed steps; no clock is read) ---------------- */

  var t = 0, STEPS = 0, STEP_DT = 1 / 60, STILL_T = 24, STILL_Q = 2400, STILL_DT = 0.1;   // (the still: flown forward in 0.1 s steps, done within the page's few frames of redraws)
  function measureIf() { if (dirty || changed()) relayout(); }
  /* one fixed step: every bird of the world, and the perches */
  function step(dt) {
    STEP_DT = dt;
    forcedCheck();
    var C = camStep(); if (!C) return;   // (no camera: no flight yet)
    measureIf();
    STEPS++;
    if (HOST.reduced()) return;
    t += dt;
    pointerStep(dt, C);   // (the pointer read first: a bird on its tip stands where the tip is this frame, no lag)
    roostWake();   // (the sky's change read before any bird steps: a roost wakes as one)
    birdsStep(C, dt);
    perchesStep(C, dt);
  }
  /* forced colours came or went: the other view, the same visit's sky begun again in it */
  function forcedCheck() {
    var f = !!(HOST.forced && HOST.forced().on);
    if (f === FORCED) return;
    FORCED = f; dirty = true; clearAll();
  }
  /* the window changed shape, or the words moved: measured again (the birds are the world's: nothing about them moves) */
  function relayout() { remeasure(); PW.ledges = null; }
  function remeasure() { measure(); if (FORCED) forcedCam(); }
  /* the sky begins again (a visit, a reset) */
  function clearAll() { birdsClear(); STILL.done = false; STILL.t = 0; }
  var AHU = null, AHI = 0, AHE = { m: 2, n: 1.5, l: 4 }, AHN_C = 4, AHM = null, AHV = {}, AHL = null, AHG = null, AHNG = null, AHK = new Float64Array(62), AHN = new Float64Array(62);
  function ahead() {
    forcedCheck(); if (FORCED || HOST.reduced() || !HOST.budget) return;
    if (!AHU) { AHU = []; for (var k in KINDS) if (FP.kinds[k] && LB.W.kinds[k]) AHU.push(k); AHM = new Float64Array(2 * NP); }
    for (;;) {
      var u = AHI < AHU.length ? 'm' : !NAME_LEDGES ? 'n' : 'l', b0 = HOST.budget();
      if (b0 <= AHE[u]) return;
      if (u === 'm') LB.W.mean(AHU[AHI++], AHM);
      else if (u === 'n') nameLedgesTo(AHN_C);
      else { HOST.view(AHV); if (AHL && aheadSame(AHV)) return; var V0 = VW, W0 = W, H0 = H, v0 = view, M0 = MPU, L0 = PW.ledges, G0 = PW.glyphs, N0 = PW.nameG; VW = AHV; measureAt(AHV); PW.ledges = null; ledges(); VW = V0; W = W0; H = H0; view = v0; MPU = M0; PW.ledges = L0; PW.glyphs = G0; PW.nameG = N0; }
      AHE[u] = Math.max(0.3, b0 - HOST.budget(), AHE[u] / 2);
    }
  }
  function aheadKey(o, V) {
    var w = HOST.words(), b = w.boxes, v = w.nvb, l = w.lines, i;
    for (i = 0; i < 24; i++) o[i] = b ? b[i] : -1e9;
    for (i = 0; i < 3; i++) o[24 + i] = v ? v[i] : -1e9;
    for (i = 0; i < 32; i++) o[27 + i] = l ? l[i] : -1e9;
    o[59] = 1 / (V.bdpr || V.dpr || 1); o[60] = V.cssW; o[61] = V.cssH; return o;
  }
  function aheadSame(V) { aheadKey(AHN, V); for (var i = 0; i < 62; i++) if (AHN[i] !== AHK[i]) return false; return true; }
  /* reduced motion: one still frame, the world's own birds as they are a little way into the visit: the same visit
     flown forward STILL_T s from its start (a share a call: the engine asks prepare() each frame while its still sky
     shows), then held */
  var STILL = { done: false, t: 0 };
  function stillStep(quota) {
    if (STILL.done) return true;
    forcedCheck(); remeasure();
    var C = camStep(); if (!C) return false;
    var dt = STILL_DT, n = 0;
    while (STILL.t < STILL_T && n * Math.max(1, BIRDS.length) < quota) { t += dt; STILL.t += dt; STEPS++; birdsStep(C, dt); n++; if (HOST.budget && HOST.budget() <= 0) break; }
    if (STILL.t >= STILL_T) STILL.done = true;
    return STILL.done;
  }
  function stillSky() { for (var g = 0; g < 400 && !stillStep(1e9); g++); }
