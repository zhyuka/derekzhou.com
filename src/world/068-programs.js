  var PROGS = [];
  var PROGX = { compiled: 0, linked: 0, finished: 0, broken: 0, cur: null };
  function compile(vs, fs, name) {
    if (shown && !STILLMODE) { fail('program ' + name + ' asked for after the world showed (S1)'); if (DEVMODE) throw new Error('S1: program ' + name + ' after show'); }
    var P = { p: null, name: name, u: null, ok: false, vs: vs, fs: fs, v: null, f: null, st: 0 };
    PROGS.push(P);
    return P;
  }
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
    if (EXT.parAll || EXT.parWK) {
      var h = [], r = [], all = a.concat(b, c);
      for (i = 0; i < all.length; i++) (/\.(probe|surface0|hp\.\w+)$/.test(all[i].name) ? h : r).push(all[i]);
      h.sort(function (x, y) { return (/probe$/.test(y.name)) - (/probe$/.test(x.name)); });
      var lt = [], rr = [];
      for (i = 0; i < r.length; i++) (LATE_ALWAYS.indexOf(r[i].name) >= 0 ? lt : rr).push(r[i]);
      return h.concat(rr, lt);
    }
    return a.concat(b, c);
  }
  var PREPX = { n: 0, ms: 0, max: 0 };
  function progPrep(P, which) {
    if (P.vs === null) return;
    var dx = DEFS + defsA();
    if (which === 'v' && !P.pv) { foldIssue(P); P.vs = glslPrune(P.vs, dx); P.pv = true; }
    else if (which === 'f' && !P.pf) { if (!P.pv) progPrep(P, 'v'); P.fs = glslPrune(P.fs, dx); P.pf = true; }
  }
  function progPrepSlice(deadline) {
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
    progPrep(P, 'v'); progPrep(P, 'f');
    P.kb = Math.round((P.vs.length + P.fs.length) / 1024);
    P.p = gl.createProgram();
    P.v = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(P.v, P.vs.replace('#version 300 es\n', '#version 300 es\n' + DEFS + defsA())); gl.compileShader(P.v);
    P.f = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(P.f, P.fs.replace('#version 300 es\n', '#version 300 es\n' + DEFS + defsA())); gl.compileShader(P.f);
    P.vs = P.fs = null; P.st = 1; PROGX.compiled++;
    P.cms = +(clockNow() - tc).toFixed(2);
    var tl = clockNow(); gl.attachShader(P.p, P.v); gl.attachShader(P.p, P.f); gl.linkProgram(P.p); P.st = 2; PROGX.linked++; P.lms = +(clockNow() - tl).toFixed(2);
    P.issAt = +tc.toFixed(1); P.issF = FRAMEN; P.polls = 0; P.qms = 0;
  }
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
  function progDone(P) {
    var tf = clockNow(), r = finish(P);
    if (r === LOSTP) return LOSTP;
    P.fms = +(clockNow() - tf).toFixed(2); P.doneAt = +clockNow().toFixed(1); P.doneF = FRAMEN;
    PROGX.finished++; if (!r) PROGX.broken++;
    return r;
  }
  var PFENCE = null, PFENCE_F = 0, PFENCE_G = -1, PFENCE_MAX = 600;
  function progFence() { if (HOLD.on) return; if (PFENCE && PFENCE_G === MEMN.restored) gl.deleteSync(PFENCE); PFENCE = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); PFENCE_F = FRAMEN; PFENCE_G = MEMN.restored; }
  function progFenced() {
    if (PFENCE && PFENCE_G !== MEMN.restored) PFENCE = null;
    if (!PFENCE) return true;
    if (gl.getSyncParameter(PFENCE, gl.SYNC_STATUS) !== gl.SIGNALED && FRAMEN - PFENCE_F < PFENCE_MAX) return false;
    gl.deleteSync(PFENCE); PFENCE = null; return true;
  }
