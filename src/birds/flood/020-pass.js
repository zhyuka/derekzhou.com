  /* ---------------- the flood: its pass (one instanced draw a range) ---------------- */

  /* the two topologies (one surface: gull; slotted fingers: goose, crow, ibis, heron), each triangle's corners, which
     of its edges are the outline, its facet: written into the vertex shader */
  var FL_TOPO = (function () {
    function topo(kind, n) {
      var F = LB.flexKind(kind), T = F.tri, nT = T.length / 3, E = {}, i, j, bnd = [];
      function key(a, b) { return a < b ? a + '_' + b : b + '_' + a; }
      for (i = 0; i < nT; i++) for (j = 0; j < 3; j++) { var k = key(T[3 * i + j], T[3 * i + (j + 1) % 3]); E[k] = (E[k] || 0) + 1; }
      for (i = 0; i < nT; i++) { var o = 0; for (j = 0; j < 3; j++) if (E[key(T[3 * i + j], T[3 * i + (j + 1) % 3])] === 1) o |= 1 << j; bnd.push(o); }
      return 'const int FL_TRI' + n + '[' + T.length + '] = int[' + T.length + '](' + Array.prototype.join.call(T, ', ') + ');\nconst int FL_BND' + n + '[' + nT + '] = int[' + nT + '](' + bnd.join(', ') + ');\nconst int FL_TF' + n + '[' + nT + '] = int[' + nT + '](' + F.tf.join(', ') + ');\n';
    }
    function ints(a) { return a.join(', '); }
    var R = [], O = []; FL_RING.forEach(function (sd) { sd.forEach(function (r) { R.push.apply(R, r); }); }); FL_OL.forEach(function (o) { O.push.apply(O, o); });
    var A = []; FL_ARM.forEach(function (r) { r.forEach(function (x) { A.push(x.toFixed(4)); }); });
    return topo('gull', 0) + topo('goose', 1) + 'const int FL_NT = ' + LB.flexKind('gull').tri.length / 3 + ', FL_QW = ' + FL_QW + ', FL_NPRI = ' + FL_NPRI + ', FL_PSEG = ' + FL_PSEG + ', FL_NPC = ' + FL_NPC + ';\n' +
      'const int FL_RING[24] = int[24](' + ints(R) + ');\nconst int FL_OL[10] = int[10](' + ints(O) + ');\nconst float FL_ARM[36] = float[36](' + A.join(', ') + ');\n';
  })();
  var FL_NT = LB.flexKind('gull').tri.length / 3, FL_NTF = FL_NT + 4 * FL_NQ, FL_NTB = FL_NT + 2 * FL_NBF;   // (triangles: a near one's with its feathers, 4 a feather; any other's with its body, 2 a quad, no feet)
  var VS_FLOOD = HOST.glsl.HEAD + HOST.glsl.FRAME_U + (HOST.glsl.AIR || HOST.glsl.LIB) + `@glsl vs-flood` + FL_TOPO + GRADE_GLSL + `@glsl vs-flood-2`, FS_FLOOD = HOST.glsl.HEAD + `@glsl fs-flood`;
  var FL_UNIT = [7, 8];   // the pose table's unit, the plan's
  /* two plan slots (an ebbing flood's tail and a new one); each: its table, its far ids (static, back to front) and its
     near ids (sorted each frame), its view */
  var FLD = { prog: null, broken: false, posed: 0, tex: null, PT: null, samp: false, slots: [null, null], vk: null, on: false, warm: false };
  function floodProgram() { if (!FLD.prog && !FLD.broken) FLD.prog = HOST.program(VS_FLOOD, FS_FLOOD, 'flood'); }
  function flSlot() {
    var s = { tex: gl.createTexture(), vf: gl.createVertexArray(), vn: gl.createVertexArray(), bf: gl.createBuffer(), bn: gl.createBuffer(), P: null, on: false, nf: 0, ids: new Uint16Array(FL_NEAR), V: null };
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[1]); gl.bindTexture(GL_TEXTURE_2D, s.tex);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    gl.texStorage2D(GL_TEXTURE_2D, 1, GL_RGBA32F, 17, FL_NMAX);
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    [[s.vf, s.bf, FL_NMAX], [s.vn, s.bn, FL_NEAR]].forEach(function (a) {
      gl.bindVertexArray(a[0]); gl.bindBuffer(GL_ARRAY_BUFFER, a[1]); gl.bufferData(GL_ARRAY_BUFFER, 2 * a[2], GL_DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, 5123, 2, 0); gl.vertexAttribDivisor(0, 1);   // (5123: UNSIGNED_SHORT)
    });
    gl.bindVertexArray(null); gl.bindBuffer(GL_ARRAY_BUFFER, null);
    return s;
  }
  function floodBoot() {
    if (FLD.tex) return;
    FLD.tex = gl.createTexture(); gl.activeTexture(GL_TEXTURE0 + FL_UNIT[0]); gl.bindTexture(GL_TEXTURE_2D, FLD.tex);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); gl.texParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    gl.texStorage2D(GL_TEXTURE_2D, 1, GL_RGBA32F, 46, FL_KINDS.length * FL_ROWS);   // (baked in chunks after the show: floodReady)
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    FLD.slots[0] = flSlot(); FLD.slots[1] = flSlot(); FLD.vk = gl.createVertexArray();   // (vk: no arrays, the bird's id a constant)
    if (HOST.warm && FLD.prog) HOST.warm({ n: 'birds.flood', p: FLD.prog, vao: FLD.slots[0].vf, mode: 4, cnt: 3 * FL_NT, inst: 1, bl: [GL_ONE, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE] });   // (a bird of row 0 at a zeroed table: born at 0, retired at 0, drawn as none)
  }
  /* ready: linked and warmed (never compiled in the click's frame: the host's lateReady) and its pose table baked, 8
     rows a frame after the show (335 rows: the five kinds' 67) */
  function floodReady() {
    if (FLD.broken || H.forced() || HOST.reduced()) return false;
    floodProgram();
    var r = HOST.linked(FLD.prog);
    if (r !== true) { if (r === false && FLD.prog.u && !FLD.prog.ok) FLD.broken = true; return false; }
    if (!FLD.tex) floodBoot();
    var NR = FL_KINDS.length * FL_ROWS;
    if (FLD.posed < NR) {
      if (!FLD.PT) FLD.PT = new Float32Array(NR * 46 * 4);
      var a = FLD.posed, b = Math.min(NR, a + 8);
      floodPoses({ T: FLD.PT, a: a, b: b });
      gl.activeTexture(GL_TEXTURE0 + FL_UNIT[0]); gl.bindTexture(GL_TEXTURE_2D, FLD.tex);
      gl.texSubImage2D(GL_TEXTURE_2D, 0, 0, a, 46, b - a, GL_RGBA, GL_FLOAT, FLD.PT, a * 46 * 4);
      gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
      FLD.posed = b;
      return false;
    }
    return true;
  }
  /* the flood's level frame L at the click: the eye's place (world), its axes (x right, y up, z the view's heading on
     the level) and the eye's basis and velocity in it */
  function flFrame(C, o) {
    var fx = C.f[0], fz = C.f[2], l = Math.hypot(fx, fz) || 1, z = [fx / l, 0, fz / l], rx = C.r[0], rz = C.r[2], lr = Math.hypot(rx, rz) || 1, x = [rx / lr, 0, rz / lr], y = [0, 1, 0];   // (x the eye's own right on the level)
    function toL(v) { return [v[0] * x[0] + v[1] * x[1] + v[2] * x[2], v[1], v[0] * z[0] + v[1] * z[1] + v[2] * z[2]]; }
    o.pos = [C.pos[0], C.pos[1], C.pos[2]]; o.ax = [x, y, z]; o.toL = toL;
    o.r = toL(C.r); o.u = toL(C.u); o.f = toL(C.f);
    return o;
  }
  var FLF = {}, FLFL = { ok: false };
  /* the click: the plan (seed: the flood's substream; lk the link's centre, CSS px; rate its story's rate) built and
     its table uploaded once; returns the plan (its cover time and its hold), or null (a cut) */
  function floodStart(seed, lk, key) {
    if (!floodReady()) return null;
    var si = !FLD.slots[0].on ? 0 : !FLD.slots[1].on ? 1 : -1;
    if (si < 0) return null;   // (a third concurrent flood: a cut)
    HOST.view(VW);
    var C = HOST.camera(), F = flFrame(C, {}), fl = HOST.flight(FLFL), k = VW.outW / Math.max(1, H.W());
    var vw = fl.ok ? [Math.sin(fl.psi) * fl.speed, fl.vy || 0, Math.cos(fl.psi) * fl.speed] : [C.f[0] * 12, 0, C.f[2] * 12];
    var V = { W: VW.outW, H: VW.outH, dpr: VW.dpr, tanX: VW.tanX, tanY: VW.tanY, r: F.r, u: F.u, f: F.f, vc: F.toL(vw), ground: fl.ok ? fl.ground - C.pos[1] : -1e3 };
    var P = floodPlan(seed, V, skyCls(), lk ? { x: lk.x * k, y: lk.y * k } : null, FLD.PT);
    if (!P || P.n > FL_NMAX) return null;
    var s = FLD.slots[si];
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[1]); gl.bindTexture(GL_TEXTURE_2D, s.tex);
    gl.texSubImage2D(GL_TEXTURE_2D, 0, 0, 0, 17, P.n, GL_RGBA, GL_FLOAT, P.B, 0);
    gl.bindTexture(GL_TEXTURE_2D, null); gl.activeTexture(GL_TEXTURE0);
    gl.bindBuffer(GL_ARRAY_BUFFER, s.bf); gl.bufferSubData(GL_ARRAY_BUFFER, 0, new Uint16Array(P.far)); gl.bindBuffer(GL_ARRAY_BUFFER, null);
    s.P = P; s.V = V; s.F = F; s.on = true; s.nf = P.far.length; s.T = 0; s.ebb = null;
    FLD.on = true;
    var ax = F.ax, dw = [P.dF[0] * ax[0][0] + P.dF[2] * ax[2][0], 0, P.dF[0] * ax[0][2] + P.dF[2] * ax[2][2]];   // (the flock's bearing in the world: B)
    if (lk) H.call(lk, key, C, Math.atan2(dw[0], dw[2]));   // (the bird on "Work" lets go, and its call: 264)
    return { slot: si, tc: P.tc, n: P.n };
  }
  /* the eye in L at story time T: during the flood the frame's own (c(t) = vc t, its basis held); from the ebb, the live
     camera's moves since the ebb's first frame laid on the cover's view (so the first ebb frame is the cover frame, and
     after it the birds stay where they are in the world) */
  function flEye(s, T, o) {
    var V = s.V, k;
    if (!s.ebb) { for (k = 0; k < 3; k++) { o.r[k] = V.r[k]; o.u[k] = V.u[k]; o.f[k] = V.f[k]; o.e[k] = V.vc[k] * T; } return o; }
    var C = HOST.camera(), E = s.ebb, d = [C.pos[0] - E.pos[0], C.pos[1] - E.pos[1], C.pos[2] - E.pos[2]];
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var M = [[dot(C.r, E.r), dot(C.r, E.u), dot(C.r, E.f)], [dot(C.u, E.r), dot(C.u, E.u), dot(C.u, E.f)], [dot(C.f, E.r), dot(C.f, E.u), dot(C.f, E.f)]];   // (the live basis in the ebb's first)
    var dl = [dot(d, E.r), dot(d, E.u), dot(d, E.f)];
    for (k = 0; k < 3; k++) {
      o.r[k] = M[0][0] * V.r[k] + M[0][1] * V.u[k] + M[0][2] * V.f[k]; o.u[k] = M[1][0] * V.r[k] + M[1][1] * V.u[k] + M[1][2] * V.f[k]; o.f[k] = M[2][0] * V.r[k] + M[2][1] * V.u[k] + M[2][2] * V.f[k];
      o.e[k] = V.vc[k] * E.T + dl[0] * V.r[k] + dl[1] * V.u[k] + dl[2] * V.f[k];
    }
    return o;
  }
  var FLE = { r: [0, 0, 0], u: [0, 0, 0], f: [0, 0, 0], e: [0, 0, 0] }, FLX = new Float64Array(46 * 3), FLNS = [], FLLW = new Float32Array(9);
  /* a frame of a slot at story T and wall time Tw (s): the near ids sorted by depth (back to front), 2 draws */
  function floodDraw1(s, T, Tw) {
    var P = s.P, u = FLD.prog.u, E = flEye(s, T, FLE), i, n = 0, k;
    FLNS.length = 0;
    for (i = 0; i < P.near.length; i++) {
      var id = P.near[i], o = id * FL_NF;
      if (T < P.B[o + 27] || T > P.B[o + 46]) continue;
      flPath(P.B, o, T, FLP, FLV, FLC);
      FLNS.push([id, (FLP[0] - E.e[0]) * E.f[0] + (FLP[1] - E.e[1]) * E.f[1] + (FLP[2] - E.e[2]) * E.f[2]]);
    }
    FLNS.sort(function (a, b) { return b[1] - a[1]; });
    for (i = 0; i < FLNS.length && i < FL_NEAR; i++) s.ids[n++] = FLNS[i][0];
    gl.uniform3fv(u.uCr, E.r); gl.uniform3fv(u.uCu, E.u); gl.uniform3fv(u.uCf, E.f); gl.uniform3fv(u.uEye, E.e);
    for (k = 0; k < 3; k++) { FLLW[k] = s.F.ax[0][k]; FLLW[3 + k] = s.F.ax[1][k]; FLLW[6 + k] = s.F.ax[2][k]; }
    gl.uniformMatrix3fv(u.uLW, false, FLLW);
    gl.uniform2f(u.uFT, T, Tw);
    gl.uniform2f(u.uFold, P.fold[0], P.fold[1]);
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[1]); gl.bindTexture(GL_TEXTURE_2D, s.tex); gl.activeTexture(GL_TEXTURE0);
    gl.bindVertexArray(s.vf); gl.drawArraysInstanced(4, 0, 3 * FL_NTB, s.nf);
    var dr = 1, j = 0, j0;
    if (n) { gl.bindBuffer(GL_ARRAY_BUFFER, s.bn); gl.bufferSubData(GL_ARRAY_BUFFER, 0, s.ids, 0, n); }
    while (j < n) {   // (back to front: a run of near birds in one instanced draw; a close one, with its feathers, alone)
      if (P.B[s.ids[j] * FL_NF + 31] >= FG.close) { gl.bindVertexArray(FLD.vk); gl.vertexAttribI4ui(0, s.ids[j], 0, 0, 0); gl.drawArrays(4, 0, 3 * FL_NTF); j++; dr++; continue; }
      j0 = j; while (j < n && P.B[s.ids[j] * FL_NF + 31] < FG.close) j++;
      gl.bindVertexArray(s.vn); gl.vertexAttribIPointer(0, 1, 5123, 2, 2 * j0); gl.drawArraysInstanced(4, 0, 3 * FL_NTB, j - j0); dr++;
    }
    gl.bindBuffer(GL_ARRAY_BUFFER, null);
    HOST.count(dr, s.nf + n);
  }
  /* a frame: each slot on, at its story time (346: HOST.floodT(slot)) */
  var FLUGR = new Float32Array(4), FLLT = new Float32Array(4);
  function floodDraw() {
    if (!FLD.on) return;
    var P = FLD.prog, u = P.u, E = HOST.grade(), N = HOST.night ? HOST.night() : 0, any = false, i;
    HOST.target();
    gl.useProgram(P.p); HOST.frameUniforms(P);
    if (!FLD.samp) { gl.uniform1i(u.uPose, FL_UNIT[0]); gl.uniform1i(u.uBird, FL_UNIT[1]); FLD.samp = true; }
    FLUGR[0] = E ? E.exposure : 1; FLUGR[1] = E ? E.sat : 1; FLUGR[2] = 0; FLUGR[3] = 1;
    var am = LZ.ambD, au = LZ.ambU; FLLT[0] = 0.5 * (am[0] + au[0]); FLLT[1] = 0.5 * (am[1] + au[1]); FLLT[2] = 0.5 * (am[2] + au[2]); FLLT[3] = GLOW_ENC * N;
    gl.uniform2f(u.uOut, VW.outW, VW.outH); gl.uniform2f(u.uTan, VW.tanX, VW.tanY);
    gl.uniform4fv(u.uGr, FLUGR); gl.uniform3fv(u.uLift, E ? E.lift : LIFT0); gl.uniform3fv(u.uGain, E ? E.gain : GAIN0); gl.uniform4fv(u.uLt, FLLT);
    gl.activeTexture(GL_TEXTURE0 + FL_UNIT[0]); gl.bindTexture(GL_TEXTURE_2D, FLD.tex); gl.activeTexture(GL_TEXTURE0);
    gl.disable(GL_DEPTH_TEST); gl.disable(GL_CULL_FACE); gl.depthMask(false);
    gl.enable(GL_BLEND); gl.blendFuncSeparate(GL_ONE, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE);
    for (i = 0; i < 2; i++) { var s = FLD.slots[i]; if (s && s.on) { var T = HOST.floodT(i); if (T) { floodDraw1(s, T[0], T[1]); any = true; } } }
    gl.disable(GL_BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
    for (i = 0; i < 2; i++) { gl.activeTexture(GL_TEXTURE0 + FL_UNIT[i]); gl.bindTexture(GL_TEXTURE_2D, null); }
    gl.activeTexture(GL_TEXTURE0);
    return any;
  }
  /* the ebb's first frame (Back): the live camera noted, the story from T (346) */
  function floodEbb(si, T) { var s = FLD.slots[si], C = HOST.camera(); if (!s || !s.on) return; s.ebb = { pos: C.pos.slice(), r: C.r.slice(), u: C.u.slice(), f: C.f.slice(), T: T }; }
  /* a slot's birds all retired at T (its tail done) */
  function floodDone(si, T) { var s = FLD.slots[si]; if (!s || !s.on) return true; var B = s.P.B; for (var i = 0; i < s.P.n; i++) if (B[i * FL_NF + 46] > T) return false; return true; }
  function floodEnd(si) { var s = FLD.slots[si]; if (s) { s.on = false; s.P = null; } FLD.on = !!(FLD.slots[0] && FLD.slots[0].on) || !!(FLD.slots[1] && FLD.slots[1].on); }
  function floodLost() { FLD.prog = null; FLD.tex = null; FLD.PT = FLD.PT; FLD.posed = 0; FLD.slots = [null, null]; FLD.vk = null; FLD.on = false; FLD.broken = false; FLD.samp = false; floodProgram(); }
