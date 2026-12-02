  /* ---------------------------------------------------------------- the Work link's flood (work-flood)
     The world's own click listener (onClick, capture) holds a plain primary click or Enter on #work-link while the world
     runs, and the ink birds flood the window (inkbirds 245: the plan built and uploaded once, one instanced draw a
     frame, timed by the frame's own clock from the click). At FL_COVER_MS every device pixel is the paper (#fdfcf7, the
     words' own light); in that frame's task the page sets data-white (the words and the canvas hidden, the ground the
     paper), the theme colour is the paper, the loop stops, and the link's own click() follows its href (FLOOD.pass:
     onClick lets that one through). A modified or middle click, the still, reduced motion, forced colours, a lost
     context and a program not yet linked and warmed all fall through to the browser: a cut to /work. A resize or a lost
     context mid-flood cuts to the paper and follows the link; a backstop does at FL_BACKSTOP_MS. Back (the page from the
     back-forward cache, persisted only): the paper taken away and the world shown again (a cut). */
  var FL_COVER_MS = 1400, FL_BACKSTOP_MS = 2400, FL_ALIVE_MS = 5000, FL_PAPER = '#fdfcf7';
  var FLOOD = { on: false, pass: false, t0: -1, T: 0, link: null, stop: 0, alive: 0, hold: 1e9, acc: 0, white: false, ebb: false, nm: { x: 0, y: 0 }, R: 0 };
  var FL_EBB_MS = 800, FL_GONE_MS = 3000;
  function floodCan() {
    return running && shown && !inert() && !forced() && !!gl && !gl.isContextLost() && !!BIRDS && !!BIRDS.flood && BIRDS.flood.ready();
  }
  /* onClick's first question: true when the click is the flood's (held, or the link's own click() let through) */
  function floodClick(e) {
    var a = e.target && e.target.closest ? e.target.closest('#work-link') : null;
    if (FLOOD.on) { if (FLOOD.pass && a) { FLOOD.pass = false; return true; } e.preventDefault(); e.stopPropagation(); return true; }
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !floodCan()) return false;
    var nmEl = document.querySelector('h1.name'), nr = nmEl ? nmEl.getBoundingClientRect() : null, lr = a.getBoundingClientRect();
    var nm = nr ? { x: nr.left + nr.width / 2, y: nr.top + nr.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    var P = BIRDS.flood.start(subseed(SEEDR, 0xF100D), nm, { x: lr.left + lr.width / 2, y: lr.top + lr.height / 2 });
    if (!P) return false;
    /* the world held from 35 % paper (the plan's hold); at once if the governor's median frame is already over 1.15 of
       the pace (the device dropping frames: the flood is then drawn over a still world from its first frame) */
    FLOOD.hold = GOVN[2] > 1.15 * GOVN[13] ? 0 : P.hold; FLOOD.acc = 0;
    e.preventDefault(); e.stopPropagation();
    root.setAttribute('data-flood', '');   // (the dimmed ink the paper's colour, a cut: style.css)
    FLOOD.on = true; FLOOD.t0 = -1; FLOOD.T = 0; FLOOD.link = a; FLOOD.nm = nm; FLOOD.ebb = false;
    var fx = Math.max(nm.x, window.innerWidth - nm.x), fy = Math.max(nm.y, window.innerHeight - nm.y); FLOOD.R = 1.15 * Math.sqrt(fx * fx + fy * fy);   // (the ebb's reach: the farthest corner and 15 %)
    FLOOD.stop = setTimeout(floodCut, FL_BACKSTOP_MS);
    if (window.SOUND_LETGO) window.SOUND_LETGO();   // (the score lets go by the paper, if it plays; it starts no note: sound.js)
    return true;
  }
  /* the frame's clock: ms since the flood's first frame (read by the birds' draw through HOST.floodT) */
  function floodFrame(ts) { if (FLOOD.t0 < 0) FLOOD.t0 = ts; FLOOD.T = ts - FLOOD.t0; }
  /* a held frame: the world's last composite put up again (represent), the ink birds stepped and drawn over it, the
     flood over them; drawn whole only if the targets changed (a resize cuts to the paper anyway) */
  function floodHeldFrame(dt) {
    if (BIRDS && SW.birds && !SW.noanim) {
      FLOOD.acc += Math.min(dt, 100) / 1000; var n = 0;
      while (FLOOD.acc >= SIM_DT && n < NMAX) { BIRDS.step(SIM_DT); FLOOD.acc -= SIM_DT; n++; }
      if (n >= NMAX) FLOOD.acc = 0;
    }
    if (!represent()) render();
    gl.flush();
  }
  /* after the frame is drawn: the cover frame's hand-off, in its own task */
  function floodAfter() {
    if (!FLOOD.ebb) { if (FLOOD.T >= FL_COVER_MS) floodPaper(); return; }
    if (FLOOD.white) { FLOOD.white = false; root.removeAttribute('data-white'); root.removeAttribute('data-flood'); floodTheme(''); }   // (the ebb's first frame, drawn whole covered: the page's paper away in its task)
    if (FLOOD.T >= FL_GONE_MS) floodEnd();
  }
  /* the ebb's hole: its radius (CSS px) at T ms of the ebb, the curve through (0.22, 0.61) and (0.36, 1) to the reach
     at FL_EBB_MS, then out on past every edge by FL_GONE_MS (only growing) */
  function floodEbbR(T) {
    if (T >= FL_EBB_MS) { var q = (T - FL_EBB_MS) / (FL_GONE_MS - FL_EBB_MS); return FLOOD.R * (1 + 6 * q * q); }
    var x = T / FL_EBB_MS, a = 0, b = 1, u = x;
    for (var i = 0; i < 30; i++) { u = (a + b) / 2; var bx = 3 * (1 - u) * (1 - u) * u * 0.22 + 3 * (1 - u) * u * u * 0.36 + u * u * u; if (bx < x) a = u; else b = u; }
    return FLOOD.R * (3 * (1 - u) * (1 - u) * u * 0.61 + 3 * (1 - u) * u * u + u * u * u);
  }
  function floodEnd() {
    FLOOD.on = false; FLOOD.ebb = false; FLOOD.pass = false; FLOOD.T = 0; FLOOD.t0 = -1; FLOOD.hold = 1e9;
    if (BIRDS && BIRDS.flood && BIRDS.flood.end) BIRDS.flood.end();
  }
  function floodTheme(c) {   // (228's meta: the paper's colour, then the sky's again as 228 last set it)
    if (THEME.meta === null) THEME.meta = document.querySelector('meta[name="theme-color"]') || false;
    if (THEME.meta && (c || THEME.hex)) THEME.meta.setAttribute('content', c || THEME.hex);
  }
  function floodPaper() {
    if (!FLOOD.on || FLOOD.pass) return;
    root.setAttribute('data-white', ''); FLOOD.white = true;
    floodTheme(FL_PAPER);
    stop();
    clearTimeout(FLOOD.stop); FLOOD.stop = 0;
    FLOOD.pass = true;
    FLOOD.alive = setTimeout(floodBack, FL_ALIVE_MS);   // (still here: the navigation did not happen)
    FLOOD.link.click();
  }
  /* a resize, a lost context, the backstop: the paper at once, then the link */
  function floodCut() { if (FLOOD.on && !FLOOD.pass) floodPaper(); }
  /* the page again, from the back-forward cache (persisted only): the flock ebbs from the name, by geometry. Its first
     frame is drawn whole covered, and in that frame's task the page's paper goes (data-white, the theme colour); a
     hole opens at the name and every bird is pushed out of it, gone by FL_GONE_MS. A navigation that never came (the
     page still here FL_ALIVE_MS after the click) ebbs the same way. A context lost in the cache: the world, a cut */
  function floodBack() {
    if (!FLOOD.on) return;
    clearTimeout(FLOOD.stop); clearTimeout(FLOOD.alive); FLOOD.stop = FLOOD.alive = 0;
    if (LOST || DEAD || !gl || gl.isContextLost()) { floodEnd(); FLOOD.white = false; root.removeAttribute('data-white'); root.removeAttribute('data-flood'); floodTheme(''); if (!LOST && !DEAD) start(); return; }
    FLOOD.pass = false; FLOOD.ebb = true; FLOOD.t0 = -1; FLOOD.T = 0; FLOOD.hold = 1e9;
    start();
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) floodBack(); });
