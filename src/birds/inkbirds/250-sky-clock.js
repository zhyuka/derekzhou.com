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
    if (SEEDI < SEEDQ.length && skyCls() !== POP.cls) while (SEEDI < SEEDQ.length) seedMore();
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
  var AHU = null, AHI = 0, AHE = { m: 1.5, n: 1.5 }, AHE_MAX = 4, AHN_C = 1, AHM_N = 45, AHM = null;
  function ahead() {
    forcedCheck(); if (FORCED || HOST.reduced() || !HOST.budget) return;
    if (!AHU) { AHU = []; for (var k in KINDS) if (FP.kinds[k] && LB.W.kinds[k]) AHU.push(k); AHM = new Float64Array(2 * NP); }
    for (;;) {
      var u = AHI < AHU.length ? 'm' : !NAME_LEDGES ? 'n' : null; if (!u) return;
      var b0 = HOST.budget(); if (b0 <= AHE[u]) return;
      if (u === 'm') { if (LB.W.mean(AHU[AHI], AHM, AHM_N)) AHI++; }
      else nameLedgesTo(AHN_C);
      AHE[u] = Math.min(AHE_MAX, Math.max(AHE[u], b0 - HOST.budget()));
    }
  }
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
