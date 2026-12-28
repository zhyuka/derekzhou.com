  canvas.addEventListener('webglcontextlost', onLost);
  function onLost(e) {
    e.preventDefault(); if (!gl) return;
    LOST = true; MEMN.lost++; stop(); FRUN = false; if (FRAF) cancelAnimationFrame(FRAF); FRAF = 0; shown = false; STILLTS = -1; DOMQ.hide = true; domNext(); recMark('context lost');
    BOOT.hOk = false;
    if (RESTORERAF) { cancelAnimationFrame(RESTORERAF); RESTORERAF = 0; }
  }
  var RESTORERAF = 0;
  canvas.addEventListener('webglcontextrestored', function () {
    if (!RESTORERAF) RESTORERAF = requestAnimationFrame(function () { RESTORERAF = 0; restoreNow(); });
  });
  function restoreNow() {
    if (!gl || !LOST || gl.isContextLost()) return;
    GROUND.rd = 0; GROUND.ok = false; GROUND.got = 0; probeDropAll(); rbForget(); FREEQ.length = 0; poolReset();
    LOST = false; FBOK = {}; initExtensions();
    PROGS.length = 0; TG = null; PROBE_T = null; HPT = null; PROBE_PTS = []; GCT = null; GCCT = null; CSH.T = null; CSH.ok = false; BAKEFB = null; OUT.w = 0; GCK[0] = -1; ENG.st = 0; READY = false;
    NOISE.done = false; NOISE.t = null; WARM.list = null; WARM.done = false; WARMX.length = 0; BOOT.thumb = null;
    ORDER.forEach(function (id) { REALMS[id].P = null; });
    J.visits.forEach(forgetVisit); kwForget();
    if (BIRDL && forced()) { BIRDS = BIRDL; BIRDL = null; recMark('ink birds: the boot\'s after a restore (forced colours)'); }
    BIRDPL.length = 0; if (BIRDS) BIRDS.lost();
    if (!GAVEUP) DEAD = false;
    if (BIRDS && BIRDS.visit) BIRDS.visit(-1);
    MEMN.restored++; recMark('context restored');
    bootReset(true);
    resize();
    if (forced() && !STILLMODE) { DOMQ.fc = true; domNext(); return; }
    start();
  }
