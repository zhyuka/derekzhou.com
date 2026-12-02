  /* ---------------------------------------------------------------- the Work link's flood (work-flood)
     The world's own click listener (onClick, capture) holds a plain primary click or Enter on #work-link while the world
     runs, and the world's own birds come over the shoulder (inkbirds 245: the plan built and uploaded once at the click,
     two instanced draws a frame). Each flood is a slot with its own story clock (ms from the click): it runs off the
     frames' timestamps at its rate (1 on a page's first flood, FL_RATE_LATER after), a frame gap over FL_GAP_MS counted
     as one frame (the story pauses, never jumps); a second click re-times the rest (rate = max(rate, (cover - T) /
     FL_HURRY_MS): a monotone warp, no restart). The world is held from FL_HOLD_MS before the cover (at once on a device
     already over its pace). At the cover every device pixel is the paper (#fdfcf7, the hero's wing in the page's light);
     in that frame's task the page sets data-white (the words and the canvas hidden, the ground the paper), the theme
     colour is the paper, the loop stops, and the link's own click() follows its href (FLOOD.pass: onClick lets that one
     through). A modified or middle click, the still, reduced motion, forced colours, a lost context and a program not
     yet ready all fall through to the browser: a cut to /work. A resize or a lost context mid-flood cuts to the paper
     and follows the link; a backstop does at FL_BACKSTOP_MS. Back (the page from the back-forward cache, persisted
     only): the plan's own future from the cover, never run backwards (its first frame all paper, the paper's attributes
     away in that task; the hero lets go, the flock flies on, each bird retired out of view) */
  var FL_COVER_MS = 1400, FL_HOLD_MS = 200, FL_GAP_MS = 100, FL_HURRY_MS = 350, FL_RATE_LATER = 1.556, FL_LETGO_MS = 150, FL_BACKSTOP_MS = 2400, FL_ALIVE_MS = 5000, FL_PAPER = '#fdfcf7';
  var FLOOD = { on: false, pass: false, link: null, stop: 0, alive: 0, white: false, n: 0, cur: -1, held: false, acc: 0, slow: false,
    slots: [{ on: false, T: 0, Tw: 0, last: -1, rate: 1, ebb: false }, { on: false, T: 0, Tw: 0, last: -1, rate: 1, ebb: false }] };
  function floodCan() {
    return running && shown && !inert() && !forced() && !!gl && !gl.isContextLost() && !!BIRDS && !!BIRDS.flood && BIRDS.flood.ready();
  }
  function floodTail() { return FLOOD.slots[0].on || FLOOD.slots[1].on; }
  /* onClick's first question: true when the click is the flood's (held, hurried, or the link's own click() let through) */
  function floodClick(e) {
    var a = e.target && e.target.closest ? e.target.closest('#work-link') : null;
    if (FLOOD.on) {
      if (FLOOD.pass && a) { FLOOD.pass = false; return true; }
      e.preventDefault(); e.stopPropagation();
      if (a && !FLOOD.pass) { var s = FLOOD.slots[FLOOD.cur]; s.rate = Math.max(s.rate, (FL_COVER_MS - s.T) / FL_HURRY_MS); }   // (a second tap: the rest in at most FL_HURRY_MS)
      return true;
    }
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !floodCan()) return false;
    var lr = a.getBoundingClientRect(), n = FLOOD.n;
    var P = BIRDS.flood.start(subseed(SEEDR, 0xF100D + n), { x: lr.left + lr.width / 2, y: lr.top + lr.height / 2, w: lr.width, h: lr.height }, e.detail === 0);
    if (!P) return false;
    e.preventDefault(); e.stopPropagation();
    root.setAttribute('data-flood', '');   // (the dimmed ink the paper's colour, a cut: style.css)
    var s2 = FLOOD.slots[P.slot];
    s2.on = true; s2.T = 0; s2.Tw = 0; s2.last = -1; s2.rate = n ? FL_RATE_LATER : 1; s2.ebb = false;
    FLOOD.on = true; FLOOD.cur = P.slot; FLOOD.n = n + 1; FLOOD.link = a; FLOOD.acc = 0;
    /* held from the frame's first if the governor's median frame is already over 1.15 of the pace (the device dropping
       frames: the flood drawn over a still world) */
    FLOOD.slow = GOVN[2] > 1.15 * GOVN[13]; FLOOD.held = FLOOD.slow;
    FLOOD.stop = setTimeout(floodCut, FL_BACKSTOP_MS);
    if (window.SOUND_LETGO) window.SOUND_LETGO((FL_COVER_MS / s2.rate - 100) / 1000);   // (the score lets go by the paper, if it plays; it starts no note: sound.js)
    return true;
  }
  /* a press on the link (onDown, 340): its birds crouch, nothing committed (a drag, a cancel or no click in 400 ms
     and they settle by their own idle) */
  function floodPress(e) {
    var a = e.target && e.target.closest ? e.target.closest('#work-link') : null;
    if (!a || FLOOD.on || !BIRDS || !BIRDS.flood || !BIRDS.flood.press) return;
    var lr = a.getBoundingClientRect(); BIRDS.flood.press({ x: lr.left + lr.width / 2, y: lr.top + lr.height / 2, w: lr.width, h: lr.height });
  }
  /* the frame's clocks: each slot's story ms (its rate; a gap over FL_GAP_MS a frame's worth) and wall ms (the beat) */
  function floodFrame(ts) {
    for (var i = 0; i < 2; i++) {
      var s = FLOOD.slots[i];
      if (!s.on) continue;
      if (s.last < 0) { s.last = ts; continue; }
      var dt = ts - s.last; s.last = ts;
      if (dt > FL_GAP_MS || dt < 0) dt = 1000 / 60;
      s.T += dt * s.rate; s.Tw += dt;
      if (!s.ebb && i === FLOOD.cur && FLOOD.on && s.T >= FL_COVER_MS - FL_HOLD_MS) FLOOD.held = true;
    }
  }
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
  /* after the frame is drawn: the cover frame's hand-off, in its own task; an ebb's first frame's; a tail's end */
  function floodAfter() {
    if (FLOOD.on && !FLOOD.pass && FLOOD.slots[FLOOD.cur].T >= FL_COVER_MS) floodPaper();
    if (FLOOD.white && !FLOOD.on) { FLOOD.white = false; root.removeAttribute('data-white'); root.removeAttribute('data-flood'); floodTheme(''); }   // (the ebb's first frame, drawn whole covered: the page's paper away in its task)
    for (var i = 0; i < 2; i++) { var s = FLOOD.slots[i]; if (s.on && s.ebb && BIRDS.flood.done(i, s.T / 1000)) { s.on = false; BIRDS.flood.end(i); } }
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
  function floodOff() {
    FLOOD.on = false; FLOOD.pass = false; FLOOD.held = false;
    for (var i = 0; i < 2; i++) if (FLOOD.slots[i].on) { FLOOD.slots[i].on = false; if (BIRDS && BIRDS.flood) BIRDS.flood.end(i); }
  }
  /* the page again, from the back-forward cache (persisted only), or a navigation that never came (FL_ALIVE_MS after the
     cover): the plan's own future from the cover's end (the hero's hold, FL_LETGO_MS past it); its first frame is all
     paper, and in that frame's task the page's paper goes. A context lost in the cache: the world, a cut */
  function floodBack() {
    if (!FLOOD.on) return;
    clearTimeout(FLOOD.stop); clearTimeout(FLOOD.alive); FLOOD.stop = FLOOD.alive = 0;
    if (LOST || DEAD || !gl || gl.isContextLost() || !BIRDS || !BIRDS.flood) { floodOff(); FLOOD.white = false; root.removeAttribute('data-white'); root.removeAttribute('data-flood'); floodTheme(''); if (!LOST && !DEAD) start(); return; }
    var s = FLOOD.slots[FLOOD.cur];
    FLOOD.on = false; FLOOD.pass = false; FLOOD.held = false;
    s.ebb = true; s.T = FL_COVER_MS + FL_LETGO_MS; s.last = -1; s.rate = 1;
    BIRDS.flood.ebb(FLOOD.cur, s.T / 1000);
    start();
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) floodBack(); });
