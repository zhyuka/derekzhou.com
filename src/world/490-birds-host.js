  var BIRDB = { ms: 1.5, spent: 0, at: 0, prep: 6 }, BHOLD = { on: false, x: 0, z: 0, t: 0 };
  var BIRDS = (null), LASTE = null, LASTU = 0, LASTBL = new Float32Array([0, 1, 1]), HW = { boxes: null, lines: null, kind: 'light', text: '#fdfcf7' }, BIRDPL = [];
  var CAMP = { pos: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], roll: 0, pitch: 0, inCloud: 0, arrive: 0, cover: 0, pmode: 0, hold: -1, open: -1, expo: 1, yaw: 0 };
  function birdsAhead(f0) {
    var left = BOOT_MS - (clockNow() - f0);
    if (!BIRDS || !BIRDS.ahead || shown || DEAD || left <= 0) return;
    BIRDB.spent = BIRDB.ms - left; BIRDB.at = clockNow(); BIRDS.ahead(); BIRDB.at = 0; BIRDB.spent = 0;
  }
  var HOST = {
    gl: null,
    glsl: { HEAD: HEAD, FRAME_U: FRAME_U, LIB: LIB, AIR: LIB_AIR },
    program: function (vs, fs, name) { var P = LATEB.on ? lateProg(vs, fs, 'birds:' + name) : compile(vs, fs, 'birds:' + name); BIRDPL.push(P); if (!LATEB.on && FRUN) fprog(P); return P; },
    linked: function (P) {
      if (gl.isContextLost()) return 'lost';
      if (P.st !== 3 && FRUN) fprog(P);
      return P.st === 3 ? P.ok && (FRUN || lateReady(P)) : false;
    },
    warm: function (e) { if (LATEB.on) LATEB.W.push(e); else WARMX.push(e); },
    frameUniforms: function (P) { if (PRE.on) preUniforms(P); else if (SIM.V) setFrameUniforms(P, SIM.V); },
    view: function (o) {
      var sc = RUNGS[RUNG], W = Math.max(1, Math.round((TG ? TG.W : OUT.w) * sc)), H = Math.max(1, Math.round((TG ? TG.H : OUT.h) * sc));
      if (!TG && o.sUx === undefined) { o.sUx = o.sUy = o.hUx = o.hUy = 1; }
      o.outW = FULL.w || OUT.w; o.outH = FULL.h || OUT.h; o.cssW = OUT.cssW || OUT.w; o.cssH = OUT.cssH || OUT.h; o.dpr = o.outW / Math.max(o.cssW, 1);
      o.bdpr = OUT.w / Math.max(o.cssW, 1);
      o.ddpr = window.devicePixelRatio || 1;
      o.bUx = LASTBL[1]; o.bUy = LASTBL[2]; o.bloom = LASTBL[0];
      o.tanX = FR.tanX; o.tanY = FR.tanY; o.near = NEAR; o.far = FAR;
      if (TG) { o.sUx = W / TG.W; o.sUy = H / TG.H; o.hUx = Math.max(1, Math.ceil(W / 2)) / TG.cloud.w; o.hUy = Math.max(1, Math.ceil(H / 2)) / TG.cloud.h; }
      if (PRE.on) o.sUx = o.sUy = o.hUx = o.hUy = 1;
      return o;
    },
    camera: function () { return PRE.on ? PRE.cam : CAM; },
    wind: function (o, y) { var H = BHOLD.on, a = windAt(H ? BHOLD.x : CS.x, H ? BHOLD.z : CS.z, y === undefined ? AIR_H.birds : y, H ? BHOLD.t : SIM.t, SIM.V); o[0] = a.x; o[1] = 0; o[2] = a.z; return o; },
    gust: function (x, z, y) { return gustAt(x, z, y === undefined ? AIR_H.birds : y, BHOLD.on ? BHOLD.t : SIM.t, SIM.V); },
    hold: function (k) { if (k === 1) { BHOLD.x = CS.x; BHOLD.z = CS.z; BHOLD.t = SIM.t; } BHOLD.on = k > 0; },
    gustPhase: function (x, z, y) { return gustPhase(x, z, y === undefined ? AIR_H.birds : y, SIM.t, SIM.V); },
    gustSigma: function (y) { return gustSigma(y === undefined ? AIR_H.birds : y, SIM.V); },
    cameraStep: function () { if (PRE.on) return PRE.cam; var V = SIM.V; if (!V) return null; camPose(V, SIM.u, 1, CAMP); return CAMP; },
    flight: function (o) {
      if (PRE.on) return preFlight(o);
      var V = SIM.V; o.ok = !!V; if (!V) return o;
      o.x = CS.x; o.y = CS.y; o.z = CS.z; o.psi = CS.psi; o.view = CS.yawV; o.speed = V.speed; o.vy = CS.vy;
      o.ground = groundAt(V, CS.x, CS.z, false); o.clear = V.clear; o.u = SIM.u; o.D = V.D; o.k = V.k; o.realm = V.id; o.alpha = SIM.alpha;
      return o;
    },
    time: function () { return SIM.t; },
    sky: function () { if (PRE.on) return PRE.side.sky || ''; return SKYI.k >= 0.5 && SKYI.next ? SKYI.next : (SKYI.sky || ''); },
    pointer: function (o) {
      if (DRAG.id !== -1 && DRAG.type === 'touch' && !DRAG.on && !DRAG.multi) { o.x = DRAG.x0; o.y = DRAG.y0 - HOLD_UP; o.n = HOVER.n; o.gone = inert() || FCOL.on || SIM.t - DRAG.t0 < HOLD_S; o.down = false; o.steer = false; o.touch = true; return o; }
      o.touch = false; o.x = HOVER.x; o.y = HOVER.y; o.n = HOVER.n; o.gone = HOVER.gone || inert() || FCOL.on; o.down = HOVER.down || DRAG.id !== -1; o.steer = DRAG.on; return o; },
    clicks: function (o) { o.length = 0; if (!inert()) for (var i = 0; i < CLICKQ.length; i++) o.push(CLICKQ[i]); CLICKQ.length = 0; return o; },
    alpha: function () { return PRE.on ? PRE.alpha : FRUN ? FALPHA : HELD && shown ? HALPHA : SIM.junction ? 1 : SIM.alpha; },
    forced: function () { return FCOL; },
    pre: function () { return PRE.on; },
    grade: function () { return PRE.on ? PRE.side.grade : LASTE; },
    light: function () { if (PRE.on) return PRE.side.light; var V = SIM.V; return V ? (V.L || V.light) : null; },
    words: function () { HW.kind = INK; HW.text = WORDSETS[HW.kind].text; return HW; },
    bindTextures: function () {
      if (PRE.on) return preBind();
      if (!TG) return false;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, NOISE3);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, TG.scene.d);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, (CLT || TG.cloud).t);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, TG.bu[0].t);
      gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, TG.win.t);
      gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, TG.hz);
      gl.activeTexture(gl.TEXTURE0);
      return true;
    },
    target: function () { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, FULL.w || OUT.w, FULL.h || OUT.h); },
    budget: function () { return BIRDB.ms - BIRDB.spent - (BIRDB.at ? clockNow() - BIRDB.at : 0); },
    under: function (B, n) {
      if (!DIRECT || !TG) return;
      var k = OUT.w / Math.max(OUT.cssW || OUT.w, 1), i, x0, y0, x1, y1;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, TG.win.f);
      for (i = 0; i < n; i++) {
        x0 = clamp(Math.floor(B[4 * i] * k) - 2, 0, OUT.w); x1 = clamp(Math.ceil(B[4 * i + 2] * k) + 2, 0, OUT.w);
        y0 = clamp(OUT.h - Math.ceil(B[4 * i + 3] * k) - 2, 0, OUT.h); y1 = clamp(OUT.h - Math.floor(B[4 * i + 1] * k) + 2, 0, OUT.h);
        if (x1 > x0 && y1 > y0) gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
