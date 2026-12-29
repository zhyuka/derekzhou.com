  var t = 0, STEPS = 0, STEP_DT = 1 / 60, STILL_T = 24, STILL_Q = 2400, STILL_DT = 0.1;
  function measureIf() { if (dirty || changed()) relayout(); }
  function step(dt) {
    STEP_DT = dt;
    forcedCheck();
    var C = camStep(); if (!C) return;
    measureIf();
    STEPS++;
    if (HOST.reduced()) return;
    t += dt;
    pointerStep(dt, C);
    if (SEEDI < SEEDQ.length && skyCls() !== POP.cls) while (SEEDI < SEEDQ.length) seedMore();
    roostWake();
    birdsStep(C, dt);
    perchesStep(C, dt);
  }
  function forcedCheck() {
    var f = !!(HOST.forced && HOST.forced().on);
    if (f === FORCED) return;
    FORCED = f; dirty = true; clearAll();
  }
  function relayout() { remeasure(); PW.ledges = null; }
  function remeasure() { measure(); if (FORCED) forcedCam(); }
  function clearAll() { birdsClear(); STILL.done = false; STILL.t = 0; }
  var AHU = null, AHI = 0, AHE = { m: 1.5, n: 1.5, w: 4 }, AHE_MAX = 4, AHN_C = 1, AHM_N = 45, AHM = null;
  function ahead() {
    forcedCheck(); if (FORCED || HOST.reduced() || !HOST.budget) return;
    if (!AHU) { AHU = []; for (var k in KINDS) if (FP.kinds[k] && LB.W.kinds[k]) AHU.push(k); AHM = new Float64Array(2 * NP); }
    for (;;) {
      var u = AHI < AHU.length ? 'm' : !NAME_LEDGES ? 'n' : !warmDone() ? 'w' : null; if (!u) return;
      var b0 = HOST.budget(); if (b0 <= AHE[u]) return;
      if (u === 'm') { if (LB.W.mean(AHU[AHI], AHM, AHM_N)) AHI++; }
      else if (u === 'n') nameLedgesTo(AHN_C);
      else warmStep();
      AHE[u] = Math.min(AHE_MAX, Math.max(AHE[u], b0 - HOST.budget()));
    }
  }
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

