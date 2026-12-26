  /* ---------------------------------------------------------------- programs */
  /* (E1, design-v5 8.4) every program the page will ever draw with is registered before the world shows, and the boot's
     stage C makes them, one at a time (Fix 2: progStep). After the world shows nothing is compiled, linked or asked (S1, S3;
     fast500 step 9: with the parallel compile the late ones, issued with the rest, have their completion asked after it: lateStep):
     compile() then fails loudly (dev: throws), and the programs' uniforms are the ones read once at the link.
     A context lost under a query is reported as such (LOSTP), never as a broken program. */
  var PROGS = [];   // (every program, in the order registered)
  var PROGX = { compiled: 0, linked: 0, finished: 0, broken: 0, cur: null };   // (stage C's progress, for the boot's timeline; cur: the program in flight, Fix 2)
  function compile(vs, fs, name) {
    if (shown && !STILLMODE) { fail('program ' + name + ' asked for after the world showed (S1)'); if (DEVMODE) throw new Error('S1: program ' + name + ' after show'); }
    var P = { p: null, name: name, u: null, ok: false, vs: vs, fs: fs, v: null, f: null, st: 0 };   // st: 0 registered, 1 compiled, 2 linked (status not asked), 3 finished
    PROGS.push(P);
    return P;
  }
  /* stage C (Fix 2 of round E1: one program at a time). Round E1 first compiled every shader and linked every program
     in as few slices as the calls allowed and then asked their status a frame at a time; but a deadline cannot split a
     call, and where the calls are messages to a GPU process (WebKit, iOS) that was all of them at once: the owner's
     first iPhone record shows one boot frame of 20,442 ms and fifteen programs stamped done within 3 ms of each other
     (round E0's batch). Now one program is in flight at a time: its two shaders given and compiled and the program
     linked, one flush; then nothing else synchronous is asked while it is outstanding (the boot's read-back waits for
     stage E) but its own completion, once a frame (with KHR_parallel_shader_compile a query that never waits for the
     link; without it the link status itself, a frame after the link went out: a wait for that one program alone); the
     next is issued only once it has reported done, in the next frame (Fix 3). The order: the volume programs (vdens, vlight,
     vbody), then the realms' surfaces and landmarks, then the rest as registered. Each program keeps when it was issued
     and when it was found done (clock and frame), its completion queries and their time, so the record can say which
     program is slow (rec.bootStages.programs.one). sync (the harness's stills, a context restored under them): every
     program at once, as before. Returns true once every program is finished, false while not yet, LOSTP if the
     context went; a broken program (its link failed) is finished with ok false and named in fail() */
  var PORDER = null, VOLP = ['engine.vdens', 'engine.vlight', 'engine.vbody'];
  function progOrder() {
    var a = [], b = [], c = [], i, n;
    for (i = 0; i < PROGS.length; i++) {
      n = PROGS[i].name;
      if (VOLP.indexOf(n) >= 0) a.push(PROGS[i]);
      else if (n.indexOf('engine.') !== 0 && n.indexOf('birds:') !== 0 && /\.(surface\d+|landmark)$/.test(n)) b.push(PROGS[i]);
      else c.push(PROGS[i]);
    }
    a.sort(function (x, y) { return VOLP.indexOf(x.name) - VOLP.indexOf(y.name); });
    if (EXT.parAll || EXT.parWK) {   // (speed E2: all at once, the heaviest first: the probe and the land's first surface; WebKit too)
      var h = [], r = [], all = a.concat(b, c);
      for (i = 0; i < all.length; i++) (/\.(probe|surface0|hp\.\w+)$/.test(all[i].name) ? h : r).push(all[i]);
      h.sort(function (x, y) { return /** @type {any} */ (/probe$/.test(y.name)) - /** @type {any} */ (/probe$/.test(x.name)); });
      /* (load-perf, 2026-11-15) the programs the show never waits for (LATE_ALWAYS: 073) last: a GPU that compiles the
         batch one program after another (the lab's phones) has the show's done that much sooner */
      var lt = [], rr = [];
      for (i = 0; i < r.length; i++) (LATE_ALWAYS.indexOf(r[i].name) >= 0 ? lt : rr).push(r[i]);
      return h.concat(rr, lt);
    }
    return a.concat(b, c);
  }
  /* (SPEED, row 37, 2026-12-23: the hub's option B) a program's text made ready for its issue, a shader at a time: the
     folds and the vertex shader's prune (which = 'v'), the fragment shader's prune ('f'). The prune is about 160 ms of
     main thread at CPU 4x over the boot's 40 programs (the probe's phone, both paths), all of it in the one frame that
     issues them; so while that frame waits for the opening's still (STILLHOLD) the boot does it a shader a frame
     (progPrepSlice), and progIssue does whatever is left, as before. The text given is the same, byte for byte */
  var PREPX = { n: 0, ms: 0, max: 0 };
  /* (SPEED, 2026-12-26: the iPhone's compile bench, the hub's ask) on WebKit a program's compile stops the GPU process,
     the clip's frames with it; with PLAIN_LOOPS (050) Metal's compiler may unroll every loop of constant bound. For these
     four, rolled loops (UZ = uZ, as every other browser has them) cut compile + first draw on the A15: the final pass
     304 -> 57 ms, the cloud's body 226 -> 52, a realm's landmarks 390 -> 78, its sand veils 208 -> 47. The rest kept
     plain: the sea, the sky, the land and the probe did not move (tools/ios/device/bench) */
  var WK_ROLLED = /^(engine\.(comp|vbody)|[a-z0-9]+\.(landmark|ribbon))$/;
  function progDefs(P) { var d = DEFS + defsA(); return WK_ROLLED.test(P.name) ? d.replace('#define PLAIN_LOOPS\n', '') : d; }
  function progPrep(P, which) {
    if (P.vs === null) return;
    var dx = progDefs(P);
    if (which === 'v' && !P.pv) { foldIssue(P); P.vs = glslPrune(P.vs, dx); P.pv = true; }   // (fast500 lane E: the folds, before the text is given; load-perf: the functions main never reaches left out: 071)
    else if (which === 'f' && !P.pf) { if (!P.pv) progPrep(P, 'v'); P.fs = glslPrune(P.fs, dx); P.pf = true; }
  }
  function progPrepSlice(deadline) {   // (STILLHOLD) one shader at least, then more while the frame's slice lasts
    var i, P, k, t, d, did = false;
    for (i = 0; i < PROGS.length; i++) {
      P = PROGS[i]; if (P.st !== 0 || P.vs === null) continue;
      for (k = 0; k < 2; k++) {
        if (k === 0 ? P.pv : P.pf) continue;
        if (did && clockNow() > deadline) return;
        t = clockNow(); progPrep(P, k === 0 ? 'v' : 'f'); d = clockNow() - t;
        PREPX.n++; PREPX.ms += d; if (d > PREPX.max) PREPX.max = d; did = true;
      }
    }
  }
  function progIssue(P) {
    var tc = clockNow();
    progPrep(P, 'v'); progPrep(P, 'f');   // (what the wait for the still did not do: progPrepSlice)
    P.kb = Math.round((P.vs.length + P.fs.length) / 1024);
    P.p = gl.createProgram();
    P.v = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(P.v, P.vs.replace('#version 300 es\n', '#version 300 es\n' + progDefs(P))); gl.compileShader(P.v);
    P.f = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(P.f, P.fs.replace('#version 300 es\n', '#version 300 es\n' + progDefs(P))); gl.compileShader(P.f);
    P.vs = P.fs = null; P.st = 1; PROGX.compiled++;
    P.cms = +(clockNow() - tc).toFixed(2);   // (the main thread's share of its compile)
    var tl = clockNow(); gl.attachShader(P.p, P.v); gl.attachShader(P.p, P.f); gl.linkProgram(P.p); P.st = 2; PROGX.linked++; P.lms = +(clockNow() - tl).toFixed(2);
    P.issAt = +tc.toFixed(1); P.issF = FRAMEN; P.polls = 0; P.qms = 0;
  }
  /* (fast500 lane E, class A: e8.py E8z) the page's constant modes as defines, computed once from its own data at the
     first issue and given after DEFS to every program the boot issues (never set by hand; negative, so a program
     compiled without them keeps today's text): NO_TWILIGHT (no two skies' words differ; every sky's words are light, so
     the twilight's low mist in lib-air.glsl, and uTwM, are compiled out: their text stays so that no vertex shader's
     changes). CLA.dev marks real dev use (DBG, SS > 1 or the dev switch dbg at load;
     never DEVMODE alone, so the audits compile the shipped text): without it uDbg is folded to 0 (foldFixed).
     Restores reuse them (the same text) */
  var CLA = null;
  function claCompute() {
    var c = { twilight: false, dev: false }, id, ws = {}, nw = 0;
    for (id in WSKY) { var S = WSKY[id]; if (!ws[S.w]) { ws[S.w] = 1; nw++; } }
    c.twilight = nw > 1;
    c.dev = !!DEVMODE && (DBG !== 0 || SS > 1 || /(^|[\s,;])dbg(=|[\s,;]|$)/.test(String(OPT.sw || '')));
    return c;
  }
  function defsA() {
    if (!CLA) { CLA = claCompute(); CLA.defs = CLA.twilight ? '' : '#define NO_TWILIGHT\n'; }
    return CLA.defs;
  }
  function progDone(P) {   // its status read (and its uniforms): true linked, false broken, LOSTP
    var tf = clockNow(), r = finish(P);
    if (r === LOSTP) return LOSTP;
    P.fms = +(clockNow() - tf).toFixed(2); P.doneAt = +clockNow().toFixed(1); P.doneF = FRAMEN;
    PROGX.finished++; if (!r) PROGX.broken++;
    return r;
  }
  /* (load-perf, the audit's boot-fence-gated-poll, 2026-11-14) a fence behind the batch, and no status asked of any
     program until it signals. A program's first status read (COMPLETION_STATUS_KHR, or LINK_STATUS without the
     extension) waits in the renderer for the GPU process to have run the batch; where a driver compiles the batch
     serially, that is the whole batch (the lab's phones: the main thread frozen 2.4-2.7 s in one read, no frame, no
     tap). The fence's status is the GPU process's answer, read without waiting, so the frames go on while the batch
     compiles and the first read comes once there is nothing left to wait for. Not under the hold (its frames run in one
     task, where no fence can signal: bootFence's rule), nor past PFENCE_MAX frames (a fence that never answers never
     holds the boot) */
  var PFENCE = null, PFENCE_F = 0, PFENCE_G = -1, PFENCE_MAX = 600;   // (PFENCE_G: the context it was made in; a restored context's boot never reads the lost one's)
  /* (the hub's review, 2026-11-14) every later issue (a program unheld after the batch, the late ink birds') puts a new
     fence behind it in place of one still pending, and every status read waits for it: the late birds' too (birdsLate) */
  function progFence() { if (HOLD.on) return; if (PFENCE && PFENCE_G === MEMN.restored) gl.deleteSync(PFENCE); PFENCE = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); PFENCE_F = FRAMEN; PFENCE_G = MEMN.restored; }
  function progFenced() {
    if (PFENCE && PFENCE_G !== MEMN.restored) PFENCE = null;
    if (!PFENCE) return true;
    if (gl.getSyncParameter(PFENCE, gl.SYNC_STATUS) !== gl.SIGNALED && FRAMEN - PFENCE_F < PFENCE_MAX) return false;
    gl.deleteSync(PFENCE); PFENCE = null; return true;
  }
