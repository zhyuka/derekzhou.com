  /* ---------------------------------------------------------------- the ink birds over the still (PRE) */
  /* (SPEED, 2026-12-09: the owner's "Make it instant", then "Yes" to the one fetch) until the world shows, the ink birds
     fly over the opening's still. The canvas, transparent (alpha: true only where PRE may run), shows the birds alone
     over the stylesheet's still under it; the world's show then cuts to the same picture moving, the birds flying on
     (no clearAll at the visit's start: 270). The still's sidecar (tools/gpu/bake-stills.js --side: its first frame's
     camera and where it is sky) is fetched once, before the show, its literal path under /assets/still/ (RULES.json
     absence-network-sound-cursor). The birds draw with that camera held (HOST.flight's speed 0), the sidecar's land as
     their depth (units 2 and 14: a bird behind a hill is hidden by it), no cloud and no bloom, and in the opening's own
     light, grade, sky and air as the world gave them on its first shown frame (the sidecar's light, grade, sky, uni). Never under reduced
     motion or forced colours, never before the warm table is through (no bird held mid-air by a long frame), never once
     the world shows; without a sidecar (a build with no stills, a failed fetch)
     nothing changes: the still alone until the show, as before */
  var PRE_SIDE = '/assets/still/';
  var PRE = { req: false, want: false, name: '', asked: false, wf: null, wd: false, side: null, on: false, ran: false, keep: false, cam: null, dT: null, cT: null, acc: 0, clk: -1, alpha: 0, yaw: 0 };
  function preWant() {   // (once, at the world script's end, before the context: the still's own name, as hour.js set it in --still; alpha only where PRE may run)
    if (PRE.req) return; PRE.req = true;
    if (STILLMODE || reduced() || forced() || typeof fetch !== 'function') return;
    var m = /\/assets\/still\/([a-z]+-\d+-(?:hi|lo)-\d+x\d+)\.avif/.exec(root.style.getPropertyValue('--still') || '');
    PRE.name = m ? m[1] : ''; if (PRE.name) PRE.want = true;
  }
  /* the sidecar asked for in the boot, once the renderer is known: boot() calls it only past its CPU renderer test
     (cpuGL, 520: there the world keeps the still sky for good, so no bird may fly over it either; the hub, 2026-12-10) */
  function preFetch() {
    var name = PRE.name;
    if (!PRE.want || PRE.asked || !name) return; PRE.asked = true;
    fetch(PRE_SIDE + name + '.side.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
      if (s && s.v === 1 && s.cam && s.rle && s.w > 0 && s.h > 0 && s.rle.length === s.h && s.light && s.grade && s.uni && !shown) PRE.side = s;   // (no light, no PRE: never a bird unlit)
    }).catch(function () { /* no sidecar: the still alone until the show */ });
  }
  function preSetup() {   // the held camera and the sidecar's land as a depth texture (sky 1: never in front; land 0)
    var s = PRE.side, c = s.cam, w = s.w, h = s.h, d = new Uint32Array(w * h), x, y, i, r, run, land;
    PRE.cam = { pos: c.pos.slice(), f: c.f.slice(), r: c.r.slice(), u: c.u.slice(), roll: c.roll || 0, pitch: c.pitch || 0, inCloud: 0, arrive: 0, cover: 0, pmode: 0, hold: -1, open: -1, expo: 1 };
    PRE.yaw = Math.atan2(c.f[0], c.f[2]);
    for (y = 0; y < h; y++) {   // (rows from the top, runs from sky; the texture's rows from the bottom)
      r = s.rle[h - 1 - y]; x = 0; land = false;
      for (i = 0; i < r.length; i++) { for (run = 0; run < r[i] && x < w; run++, x++) d[y * w + x] = land ? 0 : 0xFFFFFFFF; land = !land; }
      for (; x < w; x++) d[y * w + x] = 0xFFFFFFFF;
    }
    PRE.dT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, PRE.dT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, d);
    PRE.cT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, PRE.cT);   // (the clouds' alpha and the bloom: none)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  /* the bird programs' plain uniforms as the world set them at the show (camera, projection, air, sky: setFrameUniforms),
     from the sidecar: the birds over the still in the opening's own light and air, as they are on its first shown frame */
  var PRE_SET = { f1: 'uniform1fv', f2: 'uniform2fv', f3: 'uniform3fv', f4: 'uniform4fv', i1: 'uniform1iv', i2: 'uniform2iv', i3: 'uniform3iv', i4: 'uniform4iv', u1: 'uniform1uiv', u2: 'uniform2uiv', u3: 'uniform3uiv', u4: 'uniform4uiv' };
  function preUniforms(P) {
    var U = PRE.side.uni[P.name], k, e, l;
    if (!U) return;
    if (!P.preL) P.preL = {};
    for (k in U) {
      e = U[k]; l = P.preL[k]; if (l === undefined) l = P.preL[k] = gl.getUniformLocation(P.p, k);
      if (!l) continue;
      if (e[0].charAt(0) === 'm') gl['uniformMatrix' + e[0].charAt(1) + 'fv'](l, false, e.slice(1));
      else if (PRE_SET[e[0]]) gl[PRE_SET[e[0]]](l, e.slice(1));
    }
  }
  function preFree() {
    if (PRE.dT) gl.deleteTexture(PRE.dT); if (PRE.cT) gl.deleteTexture(PRE.cT);
    if (PRE.wf && !gl.isContextLost()) gl.deleteSync(PRE.wf);
    PRE.dT = PRE.cT = PRE.wf = null; PRE.side = null; canvas.classList.remove('pre');
  }
  function preBind() {   // (HOST.bindTextures in PRE: the units the ink birds sample)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, PRE.dT);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, PRE.cT);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, PRE.cT);
    gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, PRE.cT);
    gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, PRE.dT);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  function preFlight(o) {   // (HOST.flight in PRE: the eye held at the still's camera, speed 0)
    var p = PRE.cam.pos;
    o.ok = true; o.x = p[0]; o.y = p[1]; o.z = p[2]; o.psi = PRE.yaw; o.view = PRE.yaw; o.speed = 0; o.camk = CAMK; o.vy = 0;
    o.ground = p[1] - 30; o.clear = 30; o.u = 0; o.D = 0; o.k = 0; o.realm = ''; o.alpha = PRE.alpha;
    return o;
  }
  /* each frame before the show, after the boot's own work (460's frame): the birds stepped and drawn alone */
  function preFrame(ts) {
    if (shown || DEAD) { if (PRE.dT || PRE.side) preFree(); return; }
    var M = BIRDS;
    if (!PRE.side || !M || reduced() || forced() || FRUN || LOST || !gl || gl.isContextLost() || !TG || !(FULL.w || OUT.w)) return;
    /* (the hub, 2026-12-10: a bird stopped mid-air reads as broken) not before the warm table is through: its first draws
       build pipelines a whole frame long (one entry 1.75 s on SwiftShader, 0.5-3.5 s on a cold WebKit), and no draw can
       be split, so the birds only begin once the boot's frames are short (D, G, H) */
    if (!WARM.done && !WARM.bd && !LATEB.P.length) return;   // (the ink birds' own warm entry drawn: the table's first; or their module made late, warmed before BIRDS is set: 495)
    /* (the hub, 2026-12-10) nor before the warm table's draws have run on the GPU: a fence set once it is issued, read
       (never waited on) each frame. The canvas made visible over work still queued made SwiftShader run all of it before
       the next frame could be shown: the birds held 3.4-4.2 s just after they began */
    if (!PRE.wd) {
      if (!PRE.wf) { PRE.wf = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
      if (!PRE.wf || gl.getSyncParameter(PRE.wf, gl.SYNC_STATUS) !== gl.SIGNALED) return;
      gl.deleteSync(PRE.wf); PRE.wf = null; PRE.wd = true;
    }
    if (!PRE.cam) preSetup();
    var dt = PRE.clk < 0 ? 0 : Math.min(ts - PRE.clk, 100) / 1000, n = 0; PRE.clk = ts;
    PRE.on = true; PRE.ran = true; PRE.keep = true;
    PRE.acc += dt; BIRDB.spent = 0;
    while (PRE.acc >= SIM_DT && n < NMAX) { BIRDB.at = clockNow(); M.step(SIM_DT); BIRDB.spent += clockNow() - BIRDB.at; BIRDB.at = 0; PRE.acc -= SIM_DT; n++; }
    if (n >= NMAX) PRE.acc = 0;
    PRE.alpha = clamp(PRE.acc / SIM_DT, 0, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, FULL.w || OUT.w, FULL.h || OUT.h); gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    M.draw(); gl.bindVertexArray(null);
    PRE.on = false;
    if (!canvas.classList.contains('pre')) canvas.classList.add('pre');
  }
