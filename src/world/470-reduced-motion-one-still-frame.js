  var MQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(MQ && MQ.matches); }
  function onMotionPref() {
    hoverSync();
    if (STILLMODE || LOST || DEAD) return;
    if (forced()) { if (reduced()) { if (DRAG.id !== -1) endDrag(false); } else if (!FRUN) { DOMQ.fc = true; domNext(); } return; }
    if (reduced()) { if (DRAG.id !== -1) endDrag(false); if (READY && shown) { stop(); STILLTS = -1; NEEDSIZE = true; stillNext(); } else start(); } else start();
  }
  var FC = window.matchMedia ? window.matchMedia('(forced-colors: active)') : null;
  var FCQ = window.matchMedia ? window.matchMedia('(forced-colors: active)') : null;
  function forced() { return !!(FCQ && FCQ.matches); }
  function onForced() {
    hoverSync();
    if (!forced()) fstop();
    if (LOST || DEAD) return;
    if (forced()) { stop(); shown = false; STILLTS = -1; DOMQ.hide = true; DOMQ.fc = true; domNext(); }
    else { if (shown) { shown = false; DOMQ.hide = true; } if (BIRDS) BIRDS.visit(-1); NEEDSIZE = true; start(); }
  }
  function onPalette() { if (forced() && !FRUN && !LOST && !DEAD) { DOMQ.fc = true; domNext(); } }
  var FCW = 0, FCW_MS = 1000;
  function fcWatch() { if (!FCW && forced()) FCW = setTimeout(function () { FCW = 0; requestAnimationFrame(fcCheck); }, FCW_MS); }
  function fcCheck() {
    if (!forced() || FRUN || !shown || LOST || DEAD) return;
    var cs = window.getComputedStyle(canvas), ink = systemColour(cs.color, FCOL.ink.slice()), paper = systemColour(cs.backgroundColor, FCOL.paper.slice());
    if (ink.join() !== FCOL.ink.join() || paper.join() !== FCOL.paper.join()) { DOMQ.fc = true; domNext(); } else fcWatch();
  }
  var FRUN = false, FRAF = 0, FCLK = -1, FACC = 0, FALPHA = 1, FCOL = { on: false, ink: [0, 0, 0], paper: [1, 1, 1] };
  function systemColour(c, out) {
    var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(c || ''); if (!m) return out;
    out[0] = +m[1] / 255; out[1] = +m[2] / 255; out[2] = +m[3] / 255; return out;
  }
  function forcedColours() {
    FCOL.on = forced();
    if (FCOL.on) { var cs = window.getComputedStyle(canvas); systemColour(cs.color, FCOL.ink); systemColour(cs.backgroundColor, FCOL.paper); }
    return FCOL;
  }
  function fstart() {
    if (FRUN || LOST || !(BIRDS || BIRDL || BIRDF)) return;
    forcedColours(); FRUN = true; FCLK = -1; FACC = 0; FRAF = requestAnimationFrame(fframe);
  }
  function fstop() { FRUN = false; FCOL.on = false; if (FRAF) cancelAnimationFrame(FRAF); FRAF = 0; }
  function fprog(P) {
    if (gl.isContextLost()) return;
    var own = LATEB.P.indexOf(P) >= 0, c0 = PROGX.compiled, l0 = PROGX.linked, tf, r;
    if (P.st === 0) { progIssue(P); if (own) { PROGX.compiled = c0; PROGX.linked = l0; } gl.flush(); }
    if (P.st !== 2) return;
    tf = clockNow(); r = own ? finish(P) : progDone(P);
    if (r === LOSTP) return;
    if (own) { P.fms = +(clockNow() - tf).toFixed(2); P.doneAt = +clockNow().toFixed(1); P.doneF = FRAMEN; LATEB.fin = FRAMEN; }
    if (!r) { LATEB.dead = true; if (own) { BIRDL = null; INKWAIT = false; } recMark('ink birds: ' + P.name + ' will not link here (forced colours)'); }
  }
  function fframe(ts) {
    FRAF = 0;
    if (!FRUN) return;
    if (LOST) { FRUN = false; return; }
    if (!BIRDS && !BIRDL && !LATEB.dead) makeBirds();
    var M = LATEB.dead ? null : BIRDS || BIRDL;
    if (!M) { FRUN = false; return; }
    var still = reduced() && !STILLMODE;
    FRAF = requestAnimationFrame(fframe);
    if (!forced()) return;
    var dt = FCLK < 0 ? 0 : Math.min(ts - FCLK, 100) / 1000; FCLK = ts;
    if (NEEDSIZE || !(TG || OUT.w)) { NEEDSIZE = false; resize(); }
    if (!(TG || OUT.w) || gl.isContextLost()) return;
    FACC += dt; var n = 0;
    BIRDB.spent = 0;
    while (FACC >= SIM_DT && n < NMAX) { BIRDB.at = clockNow(); M.step(SIM_DT); BIRDB.spent += clockNow() - BIRDB.at; BIRDB.at = 0; FACC -= SIM_DT; n++; }
    if (n >= NMAX) FACC = 0;
    FALPHA = clamp(FACC / SIM_DT, 0, 1);
    forcedColours();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, FULL.w, FULL.h); gl.colorMask(true, true, true, true);
    gl.clearColor(FCOL.paper[0], FCOL.paper[1], FCOL.paper[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    M.draw(); gl.bindVertexArray(null);
    if (LATEB.dead) { FRUN = false; cancelAnimationFrame(FRAF); FRAF = 0; return; }
    if (!shown) { shown = true; canvas.classList.add('on'); root.style.setProperty('--still', 'none'); }
    if (still) { FRUN = false; cancelAnimationFrame(FRAF); FRAF = 0; fcWatch(); }
  }

