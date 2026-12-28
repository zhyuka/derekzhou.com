  function frustumFor(aspect, out) {
    var tl = Math.tan(FOV_LONG * DEG / 2);
    if (aspect >= 1) { out.tanX = tl; out.tanY = tl / aspect; }
    else { out.tanX = Math.max(tl * aspect, Math.tan(21 * DEG)); out.tanY = Math.min(out.tanX / aspect, Math.tan(40 * DEG)); out.tanX = out.tanY * aspect; }
    return out;
  }
  function setFrustum(snap) {
    TALLK = smooth(0.95, 1.75, OUT.h / Math.max(OUT.w, 1));
    WIDEKT = wideWin() ? 1 : 0;
    frustumFor(OUT.w / Math.max(OUT.h, 1), FRT);
    if (snap) { FR.tanX = FRT.tanX; FR.tanY = FRT.tanY; WIDEK = WIDEKT; }
  }
  var SVTAU = 0.35, SV = { u: 0, tk: 0, wk: 0, cl: 0, ar: 1, tanX: 1, tanY: 1, done: false };
  function svInit() {
    try {
      var m = /-(\d+)x(\d+)\.avif/.exec(getComputedStyle(root).getPropertyValue('--still') || '');
      SV.done = true;
      if (!m) return;
      if (reduced()) return;
      var bw = +m[1], bh = +m[2];
      SV.ar = bw / bh; SV.tk = smooth(0.95, 1.75, bh / bw); SV.wk = SV.ar >= 1.2 ? 1 : 0; SV.cl = clamp(bh / bw - 1, 0, 1) * 0.9;
      frustumFor(SV.ar, SV); SV.u = 1;
    } catch (e) { SV.u = 0; SV.done = true; }
  }
  function svTanY() { var aw = OUT.w / Math.max(OUT.h, 1); return aw >= SV.ar ? SV.tanX / aw : SV.tanY; }
  function easeFrustum(dt) {
    if (!SV.done) svInit();
    if (SV.u > 0) {
      if (shown) { SV.u *= Math.exp(-dt / SVTAU); if (SV.u < 1e-3 || reduced()) SV.u = 0; }
      FR.tanY = lerp(FRT.tanY, svTanY(), SV.u); FR.tanX = FR.tanY * OUT.w / Math.max(OUT.h, 1); WIDEK = lerp(WIDEKT, SV.wk, SV.u);
      return;
    }
    var k = 1 - Math.exp(-dt / 0.35); FR.tanY += (FRT.tanY - FR.tanY) * k; FR.tanX = FR.tanY * OUT.w / Math.max(OUT.h, 1); WIDEK += (WIDEKT - WIDEK) * k;
  }
  function resize() {
    if (LOST) return false;
    var r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var dmax = SW.dpr1 ? 1 : 1.25, fmax = SW.dpr1 ? 1 : FULL_DPR;
    var area = Math.max(r.width * r.height, 1), dpr = worldDpr(r.width, r.height);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    var fdpr = Math.max(dpr, Math.min(window.devicePixelRatio || 1, fmax, Math.sqrt(FULL_PX / area)));
    var fw = Math.max(w, Math.round(r.width * fdpr)), fh = Math.max(h, Math.round(r.height * fdpr));
    if (DEVMODE && OPT.cvs) { var cvm = /^(\d+)x(\d+)$/.exec(OPT.cvs); if (cvm) { w = fw = +cvm[1]; h = fh = +cvm[2]; dpr = w / r.width; } }
    if (w === OUT.w && h === OUT.h && fw === FULL.w && fh === FULL.h && (TG || forced())) return false;
    var heightOnly = TG && w === OUT.w && Math.abs(h - OUT.h) < 0.15 * OUT.h;
    var qk = Math.min(1, baseDpr(r.width, r.height) / Math.max(dpr, 1e-6)), qab = TG && OUT.w ? RUNGS[RUNG] * OUT.dpr : 0;
    RUNGS = qLadder(qk); QK = qk;
    if (qab > 0) { var qb = Infinity; for (var qi = 0; qi < RUNGS.length; qi++) { var qe = Math.abs(Math.log(RUNGS[qi] * dpr / qab)); if (qe < qb - 1e-6) { qb = qe; RUNG = qi; } } } else RUNG = Math.min(RUNG, RUNGS.length - 1);
    if (!GS.done && !GS.tr.some(function (a) { return a.length; })) gsScales(qk);
    OUT.w = w; OUT.h = h; OUT.dpr = dpr; OUT.cssW = r.width; OUT.cssH = r.height;
    FULL.w = fw; FULL.h = fh; FULL.dpr = fw / Math.max(r.width, 1);
    DIRECT = fw === w && fh === h;
    CAMLIFT = clamp(h / w - 1, 0, 1) * 0.9;
    canvas.width = fw; canvas.height = fh;
    if (TG || !forced()) allocTargets();
    setFrustum(!heightOnly);
    if (!SV.done) easeFrustum(0);
    measureWords();
    moonResized(heightOnly);
    touchMode();
    return true;
  }

