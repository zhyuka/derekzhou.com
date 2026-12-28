  function layoutChanged() {
    DOMQ.words = true; if (!running) domNext();
  }
  var SLOW_GPU = /Adreno \(TM\) 619\b/;
  function cpuGL() { return !DEVMODE && /SwiftShader|llvmpipe|Software/i.test(EXT.renderer); }
  function boot() {
    bootMark('start: run');
    clipInit();
    if (!ORDER.length) { fail('no realms'); return; }
    if (!gl) {
      recMark('boot: context');
      if (!getGL()) { DEAD = true; markStill(); fail('no WebGL2 context'); return; }
      recWrap(); devGL(); recMark('boot: context made'); bootMark('start: context');
      deviceHints();
    }
    makeBirds();
    if (OPT.realm && !REALMS[OPT.realm]) fail('unknown realm ' + OPT.realm);
    if (OPT.ss) SS = Math.max(1, Math.min(4, +OPT.ss | 0));
    var V0 = worldAt(0).V;
    SKYMARK = SKYTOP[HOUR] ? HOUR : 'day';
    if (cpuGL()) { DEAD = true; return; }
    preFetch();
    if (!DEVMODE && SLOW_GPU.test(EXT.renderer)) hold('a GPU measured too slow (' + EXT.renderer + ')');
    var tz = clockNow(); resize(); BOOT.resize0 = clockNow() - tz;
    if (typeof ResizeObserver !== 'undefined') { var ro = new ResizeObserver(layoutChanged); ro.observe(document.querySelector('main')); var ft = document.querySelector('footer'); if (ft) ro.observe(ft); ro.observe(canvas); }
    window.addEventListener('resize', function () { NEEDSIZE = true; if (!(running || FRUN || !READY || LOST)) stillNext(); if (!FRUN && forced()) { DOMQ.fc = true; domNext(); } });
    window.addEventListener('scroll', layoutChanged, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutChanged);
    if (MQ) { if (MQ.addEventListener) MQ.addEventListener('change', onMotionPref); else if (MQ.addListener) MQ.addListener(onMotionPref); }
    if (FC) { if (FC.addEventListener) FC.addEventListener('change', onForced); else if (FC.addListener) FC.addListener(onForced); }
    if (window.matchMedia) ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'].forEach(function (q) { var m = window.matchMedia(q); if (m.addEventListener) m.addEventListener('change', onPalette); else if (m.addListener) m.addListener(onPalette); });
    inputInit();
    if (forced()) { bootReset(false); fstart(); return; }
    if (DEVMODE && SW.rbfix) RB.fix = true;
    bootReset(false);
    start();
  }
  var booted = false, bootRaf = 0;
  function bootOnce() {
    bootRaf = 0;
    if (booted) return;
    booted = true; BOOT.startAt = clockNow();
    recMark('boot start');
    boot();
  }
  function bootSoon() {
    if (booted || bootRaf) return;
    if (!DEVMODE && document.readyState === 'loading' && holdLink()) { holdRun(); return; }
    bootRaf = requestAnimationFrame(function () { afterPaint(function () { STILLHOLD = true; afterStill(function () { STILLHOLD = false; }); clipFirst(bootOnce); }); });
  }
  var PAINT_WAIT = 1000;
  var STILL_WAIT = 1000, STILL_SHOW = 150;
  var STILLHOLD = false;
  function afterStill(f) {
    var l = (document.querySelector('link.still')), u = l && l.href;
    if (!u) { f(); return; }
    var done = false, seen = false, obs = [], go = function () { if (done) return; done = true; obs.forEach(function (o) { o.disconnect(); }); f(); };
    var shown = function () { if (seen) return; seen = true; setTimeout(function () { requestAnimationFrame(function () { requestAnimationFrame(go); }); }, STILL_SHOW); };
    var watch = function (type, then) {
      var o = new PerformanceObserver(function (list) { if (list.getEntries().some(function (e) { return e.name === u || e.url === u; })) then(); });
      o.observe({ type: type, buffered: true }); obs.push(o);
    };
    try {
      if (performance.getEntriesByName(u).length) shown();
      else watch('resource', shown);
      watch('largest-contentful-paint', go);
    } catch (e) { go(); return; }
    setTimeout(go, STILL_WAIT);
  }
  function afterPaint(f) {
    var done = false, po = null, go = function () { if (done) return; done = true; if (po) po.disconnect(); f(); };
    try {
      if (performance.getEntriesByType('paint').length) { go(); return; }
      po = new PerformanceObserver(go); po.observe({ type: 'paint' });
    } catch (e) { go(); return; }
    setTimeout(go, PAINT_WAIT);
  }
  var HOLD_P = 68267 / 4096, HOLD = { on: false, ms: 0, why: '', n: 0, took: -1, shown: false };
  var HOLD_KA = 38, HOLD_CA = -150, HOLD_K = 24, HOLD_C = 425, HOLD_WORLD = 1000, HOLD_A_CUT = 1.3;
  function holdLink() { return document.querySelector('link[rel="expect"][blocking="render"]'); }
  function holdOff(why) { HOLD.why = why; var l = holdLink(); if (l) l.remove(); bootMark('hold: off (' + why + ')'); }
  var HOLD_WK = 1000;
  function phoneGpu() {
    var ua = navigator.userAgent || '';
    return /Mali|Adreno|PowerVR|Immortalis|Xclipse|Apple GPU/.test(EXT.renderer || '') && (!/Macintosh/.test(ua) || (navigator.maxTouchPoints || 0) > 1);
  }
  function holdMs() {
    var cores = navigator.hardwareConcurrency || 0;
    if (!EXT.par) { HOLD.why = 'no parallel compiles'; return 0; }
    if (phoneGpu()) { HOLD.why = 'a phone GPU'; return 0; }
    if (cores <= 4) { HOLD.why = cores + ' cores'; return 0; }
    if (!EXT.parAll && !EXT.wkMac) { HOLD.why = 'links one at a time'; return 0; }
    if (EXT.wkMac) return HOLD_WK;
    return cores >= 8 ? 2000 : 1500;
  }
  function holdRun() {
    var t0 = clockNow();
    bootOnce();
    if (!gl || DEAD || !running || reduced() || forced() || document.visibilityState === 'hidden') { holdOff(!gl || DEAD ? 'no world here' : 'not running'); return; }
    var ms = holdMs(); if (!ms) { holdOff(HOLD.why); return; }
    HOLD.a = +(clockNow() - t0).toFixed(1);
    HOLD.rz = +(BOOT.resize0 || 0).toFixed(1); HOLD.ac = Math.max(0, HOLD.a - HOLD.rz);
    if (t0 + HOLD.rz + HOLD_KA * HOLD.ac + HOLD_CA > HOLD_A_CUT * HOLD_WORLD) { holdOff('a slow CPU: stage A ' + HOLD.a + ' ms'); return; }
    HOLD.ms = ms; bootMark('hold: on (' + ms + ' ms)');
    var ts = 0, n = 0, f0; HOLD.on = true;
    while (running && !shown && !DEAD && !LOST && n < 1e6 && clockNow() - t0 < ms) {
      ts += HOLD_P; n++; f0 = clockNow();
      domFlush(); if (BIRDF && !BIRDS && !LATEB.dead) birdsLate();
      frameBody(ts);
      if (n === 1) {
        HOLD.f1 = +(clockNow() - f0).toFixed(1); HOLD.pf = +(BOOT.probe0 || 0).toFixed(1); HOLD.f1c = Math.max(0, HOLD.f1 - HOLD.pf);
        if (t0 + HOLD.pf + HOLD_K * HOLD.f1c + HOLD_C > HOLD_WORLD) { HOLD.on = false; CLK[1] = -2; holdOff('a slow CPU: the first hold frame ' + HOLD.f1 + ' ms'); return; }
        if (PW.st === 1) planWaitOff();
      }
    }
    HOLD.on = false; CLK[1] = -2; HOLD.n = n; HOLD.took = +(clockNow() - t0).toFixed(1); HOLD.shown = shown;
    bootMark('hold: ' + (shown ? 'shown' : 'deadline') + ' after ' + n + ' frames, ' + HOLD.took + ' ms');
    if (!shown) holdOff('deadline');
  }
  var DEVHINT = null;
  function deviceHints() {
    try {
      var nav = navigator, sc = (window.screen || {});
      DEVHINT = { renderer: EXT.renderer, screen: [sc.width || 0, sc.height || 0], dpr: window.devicePixelRatio || 1, touch: nav.maxTouchPoints || 0, ipadMac: /Macintosh/.test(nav.userAgent) && (nav.maxTouchPoints || 0) > 1,
        gpu: !!nav.gpu, cores: nav.hardwareConcurrency || null, mem: nav.deviceMemory || null, drawBuffers: gl.getParameter(gl.MAX_DRAW_BUFFERS), par: !!EXT.par, f32: FLOAT32_RT };
    } catch (e) { DEVHINT = { error: String(e) }; }
  }
  preWant();
  if (!DEVMODE && document.readyState === 'loading' && holdLink()) { try { canvas.getContext('webgl2', { antialias: false, alpha: PRE.want, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default' }); } catch (e) { } }
  planWorker();
  if (REC) recMark('world.js eval end');
  function loaded() { if (!BIRDF) INKWAIT = false; bootSoon(); }
  if (document.readyState === 'complete') loaded();
  else window.addEventListener('load', loaded);
})();
