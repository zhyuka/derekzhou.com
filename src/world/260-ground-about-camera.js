  var GCN = 160, GCCELL = 4, GCT = null, GCCT = null, GCU = new Float32Array(4), GCK = new Float64Array([-1, 0, 0, 0]);
  var GROUND = { V: null, x0: 0, z0: 0, cell: GCCELL, n: GCN, h: new Float32Array(GCN * GCN), e: new Float32Array(GCN * GCN), ok: false, rd: 0, gen: 0, got: 0, P: { V: null, x0: 0, z0: 0, gen: 0 }, nx: 0, nz: 0, nV: null };
  var GPX = new Uint8Array(GCN * GCN * 4), GHALF = GCN / 2;
  function groundCache(V, cx, cz, sync) {
    if (!V.def.P || V.def.P.st !== 2 || !NOISE.done || !V.paramsFlat || !KW.tex) return;
    if (!sync && GROUND.rd > 0) return;
    var x0 = Math.floor(cx / 16) * 16 - GCN / 2 * GCCELL, z0 = Math.floor(cz / 16) * 16 - GCN / 2 * GCCELL;
    if (GCK[0] === V.k && GCK[1] === x0 && GCK[2] === z0 && GCK[3] === J.seed) return;
    GCK[0] = V.k; GCK[1] = x0; GCK[2] = z0; GCK[3] = J.seed;
    if (!GCT) {
      GCT = ({ f: gl.createFramebuffer() }); gl.activeTexture(gl.TEXTURE11); GCT.t = tex2d(GCN, GCN, FLOAT32_RT ? gl.R32F : gl.RGBA8, FLOAT32_RT ? gl.RED : gl.RGBA, FLOAT32_RT ? gl.FLOAT : gl.UNSIGNED_BYTE, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, GCT.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, GCT.t, 0);
      GCCT = target(GCN, GCN, 'rgba8');
    }
    GCU[0] = x0; GCU[1] = z0; GCU[2] = GCCELL; GCU[3] = GCN;
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, NOISE3);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); gl.bindVertexArray(FULLVAO);
    if (V.def.P.hp) hpRun(V, 2, GCN, GCN, null, x0, z0, GCCELL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, GCT.f); gl.viewport(0, 0, GCN, GCN); probeProg(V, 2, x0, z0, GCCELL); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, GCCT.f); gl.viewport(0, 0, GCN, GCN); probeProg(V, 3, x0, z0, GCCELL); gl.drawArrays(gl.TRIANGLES, 0, 3);
    ST.gc++;
    if (sync) {
      var px = new Uint8Array(GCN * GCN * 4); gl.readPixels(0, 0, GCN, GCN, gl.RGBA, gl.UNSIGNED_BYTE, px);
      groundLand(px, V, x0, z0);
    } else {
      GROUND.gen++; GROUND.P.V = V; GROUND.P.x0 = x0; GROUND.P.z0 = z0; GROUND.P.gen = GROUND.gen; GROUND.got = 0; GROUND.rd = 1;
      groundRead();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function groundRead() {
    if (GROUND.rd <= 0 || !GCCT) return;
    var S = rbSlot(GCN * GHALF * 4); if (!S) return;
    var half = GROUND.rd - 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, GCCT.f);
    rbRead(S, 0, half * GHALF, GCN, GHALF, { k: 'ground', half: half, gen: GROUND.P.gen, V: GROUND.P.V, x0: GROUND.P.x0, z0: GROUND.P.z0 });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    GROUND.rd = half === 0 ? 2 : 0;
  }
  function groundHalf(e) {
    if (e.gen !== GROUND.P.gen) return;
    GPX.set(RB.buf.subarray(e.off, e.off + e.bytes), e.half * GCN * GHALF * 4);
    GROUND.got |= 1 << e.half;
    if (GROUND.got === 3) { GROUND.got = 0; groundLand(GPX, e.V, e.x0, e.z0); }
  }
  function groundLand(px, V, x0, z0) {
    var h = GROUND.h, n = GCN * GCN;
    for (var i = 0; i < n; i++) { var b = i * 4; h[i] = ((px[b] / 255 + px[b + 1] / 65025 + px[b + 2] / 16581375 + px[b + 3] / 4228250625) * 8192) - 4096; }
    groundEnv(h, GROUND.e);
    GROUND.V = V; GROUND.x0 = x0; GROUND.z0 = z0; GROUND.ok = true; GROUND.gen2 = (GROUND.gen2 || 0) + 1;
  }
  var ENV_K = 0.18, ENV_S = ENV_K * GCCELL, ENV_D = ENV_K * GCCELL * Math.SQRT2;
  function groundEnv(h, e) {
    var N = GCN, i, j, q, v;
    for (i = 0; i < N * N; i++) e[i] = h[i];
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      q = j * N + i; v = e[q];
      if (i > 0 && e[q - 1] - ENV_S > v) v = e[q - 1] - ENV_S;
      if (j > 0) { if (e[q - N] - ENV_S > v) v = e[q - N] - ENV_S; if (i > 0 && e[q - N - 1] - ENV_D > v) v = e[q - N - 1] - ENV_D; if (i < N - 1 && e[q - N + 1] - ENV_D > v) v = e[q - N + 1] - ENV_D; }
      e[q] = v;
    }
    for (j = N - 1; j >= 0; j--) for (i = N - 1; i >= 0; i--) {
      q = j * N + i; v = e[q];
      if (i < N - 1 && e[q + 1] - ENV_S > v) v = e[q + 1] - ENV_S;
      if (j < N - 1) { if (e[q + N] - ENV_S > v) v = e[q + N] - ENV_S; if (i < N - 1 && e[q + N + 1] - ENV_D > v) v = e[q + N + 1] - ENV_D; if (i > 0 && e[q + N - 1] - ENV_D > v) v = e[q + N - 1] - ENV_D; }
      e[q] = v;
    }
  }
  var SOL_M = 10, SOL_R = 1700, ENV_SOL = [];
  function envSolids(V, x, z) {
    ENV_SOL.length = 0; var L = V.cellList; if (!L) return;
    for (var i = 0; i < L.length; i++) {
      var C = L[i]; if (C.st < 2 || !C.obst.length) continue;
      var dx = C.bound[0] - x, dz = C.bound[2] - z, R = SOL_R + C.bound[3];
      if (dx * dx + dz * dz > R * R) continue;
      for (var k = 0; k < C.obst.length; k++) { var o = C.obst[k]; if (o.c && !o.cloud) ENV_SOL.push(o); }
    }
  }
  function solidEnv(x, z, v) {
    for (var i = 0; i < ENV_SOL.length; i++) { var o = ENV_SOL[i], dx = x - o.x, dz = z - o.z, d = Math.sqrt(dx * dx + dz * dz) - o.r, e = o.y1 + SOL_M - ENV_K * Math.max(d, 0); if (e > v) v = e; }
    return v;
  }
  function groundAt(V, x, z, cons, raw) {
    var G = GROUND;
    if (G.V !== V || !G.ok) return V.g0max !== undefined ? V.g0max : 0;
    var fx = (x - G.x0) / G.cell - 0.5, fz = (z - G.z0) / G.cell - 0.5, n = G.n;
    fx = clamp(fx, 1, n - 3); fz = clamp(fz, 1, n - 3);
    var ix = Math.floor(fx), iz = Math.floor(fz), h = raw ? G.h : G.e;
    if (cons) {
      var m = -1e9;
      for (var j = iz - 1; j <= iz + 2; j++) for (var i = ix - 1; i <= ix + 2; i++) { var v = h[j * n + i]; if (v > m) m = v; }
      return raw ? m : solidEnv(x, z, m);
    }
    var wx = fx - ix, wz = fz - iz, a = h[iz * n + ix], b = h[iz * n + ix + 1], c = h[(iz + 1) * n + ix], d = h[(iz + 1) * n + ix + 1];
    var bl = (a * (1 - wx) + b * wx) * (1 - wz) + (c * (1 - wx) + d * wx) * wz;
    return raw ? bl : solidEnv(x, z, bl);
  }

