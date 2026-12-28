  function simStepOnce() {
    copyState(CS, CSP); SIM.junction = false;
    var ok = simStep();
    if (ok) {
      var V = SIM.V, v = V.speed;
      if (BIRDS && SW.birds && (STILLMODE || (SHOWNT >= 0 && SIM.t >= SHOWNT && lateBirds()))) { BIRDB.at = clockNow(); BIRDS.step(SIM_DT); BIRDB.spent += clockNow() - BIRDB.at; BIRDB.at = 0; }
    }
    return ok;
  }
  var DTMAX = DEVMODE && OPT.dtmax && +OPT.dtmax > 0 ? Math.min(+OPT.dtmax, 2) : 0.1, NMAX = Math.ceil(DTMAX / SIM_DT) + 2;
  var TSCALE = 1;
  function simAdvance(dt) {
    inputFrame(dt);
    SIM.acc += Math.min(dt, DTMAX);
    var n = 0;
    while (SIM.acc >= SIM_DT && n < NMAX) { if (!simStepOnce()) { SIM.acc = 0; break; } SIM.acc -= SIM_DT; n++; }
    if (n >= NMAX) SIM.acc = 0;
    SIM.alpha = clamp(SIM.acc / SIM_DT, 0, 1);
  }
  function visitBuilt(V) { return V.st >= VSTAGES.length; }
