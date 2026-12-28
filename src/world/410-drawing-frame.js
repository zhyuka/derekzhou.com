  function viewProj(c) {
    var A = (FAR + NEAR) / (NEAR - FAR), Bq = 2 * FAR * NEAR / (NEAR - FAR), sx = 1 / FR.tanX, sy = 1 / FR.tanY;
    VP[0] = c.r[0] * sx; VP[4] = c.r[1] * sx; VP[8] = c.r[2] * sx; VP[12] = 0;
    VP[1] = c.u[0] * sy; VP[5] = c.u[1] * sy; VP[9] = c.u[2] * sy; VP[13] = 0;
    VP[2] = -A * c.f[0]; VP[6] = -A * c.f[1]; VP[10] = -A * c.f[2]; VP[14] = Bq;
    VP[3] = c.f[0]; VP[7] = c.f[1]; VP[11] = c.f[2]; VP[15] = 0;
    CPOS[0] = c.pos[0]; CPOS[1] = c.pos[1]; CPOS[2] = c.pos[2];
    CAML[0] = c.pos[0] - CPOS[0]; CAML[1] = c.pos[1] - CPOS[1]; CAML[2] = c.pos[2] - CPOS[2];
    CR[0] = c.r[0]; CR[1] = c.r[1]; CR[2] = c.r[2]; CU[0] = c.u[0]; CU[1] = c.u[1]; CU[2] = c.u[2]; CF[0] = c.f[0]; CF[1] = c.f[1]; CF[2] = c.f[2];
    PROJ[0] = FR.tanX; PROJ[1] = FR.tanY; PROJ[2] = NEAR; PROJ[3] = FAR;
  }
  var RR = { st: new Int32Array(GBS), n: new Int32Array(GBS) }, RPL = new Float64Array(24);
  function ringPlanes() {
    for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++) {
      var w = VP[c * 4 + 3], a = VP[c * 4 + r];
      RPL[r * 8 + c] = w + a; RPL[r * 8 + 4 + c] = w - a;
    }
  }
  function ringDraw(I, ox, oz, g, yb) {
    var B = I.blk, k = 0, pe = -1, ey = CAM.pos[1], y0 = yb[0] - ey, y1 = yb[1] - ey;
    for (var bi = 0; bi < GBS; bi++) {
      var cnt = B[bi * 2 + 1]; if (!cnt) continue;
      var i0 = ((bi / GBN) | 0) * 16, j0 = (bi % GBN) * GBR;
      var x0 = ox + (i0 - 1) * g - CAM.pos[0], x1 = ox + (i0 + 16) * g - CAM.pos[0], z0 = oz + (j0 - 1) * g - CAM.pos[2], z1 = oz + (j0 + GBR) * g - CAM.pos[2], out = false;
      for (var q = 0; q < 6 && !out; q++) {
        var a = RPL[q * 4], b = RPL[q * 4 + 1], c = RPL[q * 4 + 2], d = RPL[q * 4 + 3];
        var v = (a > 0 ? a * x1 : a * x0) + (b > 0 ? b * y1 : b * y0) + (c > 0 ? c * z1 : c * z0) + d;
        var m = Math.abs(a) * Math.max(-x0, x1) + Math.abs(b) * Math.max(-y0, y1) + Math.abs(c) * Math.max(-z0, z1) + Math.abs(d);
        if (v < -1e-4 * m) out = true;
      }
      if (out) continue;
      var st = B[bi * 2];
      if (k && st === pe) RR.n[k - 1] += cnt; else { RR.st[k] = st; RR.n[k] = cnt; k++; }
      pe = st + cnt;
    }
    for (var e = 0; e < k; e++) { ST.ringIdx += RR.n[e]; ST.draws++; ST.tris += RR.n[e] / 3; gl.drawElements(gl.TRIANGLES, RR.n[e], gl.UNSIGNED_SHORT, RR.st[e] * 2); }
  }
  function inView(x, y, z, R) {
    var dx = x - CAM.pos[0], dy = y - CAM.pos[1], dz = z - CAM.pos[2];
    var zc = dx * CAM.f[0] + dy * CAM.f[1] + dz * CAM.f[2];
    if (zc < -R || zc > FAR + R) return false;
    var xc = dx * CAM.r[0] + dy * CAM.r[1] + dz * CAM.r[2], yc = dx * CAM.u[0] + dy * CAM.u[1] + dz * CAM.u[2];
    if (Math.abs(xc) > zc * FR.tanX + R * Math.sqrt(1 + FR.tanX * FR.tanX)) return false;
    if (Math.abs(yc) > zc * FR.tanY + R * Math.sqrt(1 + FR.tanY * FR.tanY)) return false;
    return true;
  }
  function fadeOf(born) { return 1; }
  function fadeCell(C, born) { return cellDistFade(C); }
  var VPOS = new Float64Array(3), VOLS = [], VKEY = new Float32Array(512), VORD = new Int32Array(512), FLK = [], UF = new Float32Array(1);
  function pushVol(B) {
    var n = VOLS.length; if (n >= 512) return;
    var dx = B.c[0] - CAM.pos[0], dy = B.c[1] - CAM.pos[1], dz = B.c[2] - CAM.pos[2], d = dx * dx + dy * dy + dz * dz;
    if (d > (32000 + B.r) * (32000 + B.r) || !inView(B.c[0], B.c[1], B.c[2], B.r)) return;
    VOLS.push(B); VKEY[n] = d; VORD[n] = n;
  }
  function drawVolumes(V, u) {
    var n, i, j; MISTMAX = 0;
    VOLS.length = 0;
    var push = pushVol;
    var L = V.cellList;
    var tv = cloudT();
    if (L) for (i = 0; i < L.length; i++) { var C = L[i]; if (C.st < 3) continue; for (j = 0; j < C.vols.length; j++) { var o = C.vols[j].out; if (o.w) { cloudPos(o, tv, VPOS); o.c[0] = VPOS[0]; o.c[1] = VPOS[1]; o.c[2] = VPOS[2]; } if (o.ready) { o.fade = volDistFade(o) * fadeOf(o.born); if (o.fade > 0) push(o); } } }
    n = VOLS.length;
    for (i = 1; i < n; i++) { var vv = VORD[i], kv = VKEY[vv]; j = i - 1; while (j >= 0 && VKEY[VORD[j]] < kv) { VORD[j + 1] = VORD[j]; j--; } VORD[j + 1] = vv; }
    var P = EP.vbody; gl.useProgram(P.p); setFrameUniforms(P, V);
    var VSTEPS = LOOKD ? 48 : 32;
    var CRISP = LOOKD;
    gl.uniform2f(P.u.uVK, CRISP ? 48 : 1, CRISP ? 1 : 0);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(VCUBE.vao);
    var m = 0;
    for (i = 0; i < n; i++) {
      var B = VOLS[VORD[i]], d = Math.sqrt(VKEY[VORD[i]]), c2 = B.c;
      if (B.vg && !(EP.virga && EP.virga.ok) && B.fade > 0) B.vg = null;
      if (B.vg && EP.virga && EP.virga.ok) { drawVirga(B, EP.virga, V); gl.useProgram(P.p); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.bindVertexArray(VCUBE.vao); }
      var steps = VSTEPS + (48 - VSTEPS) * (1 - smooth(B.r * 1.3, B.r * 1.7, d));
      var mk = mistK(B); if (mk > MISTMAX) MISTMAX = mk;
      var ceil = 1e5;
      B.u4a[0] = VSIGMA; B.u4a[1] = steps; B.u4a[2] = B.det[0] * (CRISP ? 4 : 1); B.u4a[3] = B.det[1] * (CRISP ? 3 : 1); if (B.flow) { B.u4a[2] = B.det[0]; B.u4a[3] = B.det[1] * 0.25; }
      B.u4b[0] = B.range; B.u4b[1] = B.band; B.u4b[2] = ceil; B.u4b[3] = B.kind ? V.speed * 4 : 0;
      B.u4c[0] = B.reach; B.u4c[1] = B.fade; B.u4c[2] = mk; B.u4c[3] = B.base !== undefined ? B.base : -1e5;
      var bc = B.c, bh = B.h; if (B.life) { var ls = cloudLife(B, tv); LIFEC[0] = bc[0]; LIFEC[1] = bc[1] + bh[1] * (ls - 1); LIFEC[2] = bc[2]; LIFEH[0] = bh[0]; LIFEH[1] = bh[1] * ls; LIFEH[2] = bh[2]; bc = LIFEC; bh = LIFEH; }
      gl.uniform3fv(P.u.uVC, bc); gl.uniform3fv(P.u.uVH, bh); gl.uniform2fv(P.u.uVY, B.yaw); gl.uniform4fv(P.u.uVR, B.u4a); gl.uniform4fv(P.u.uVS, B.u4b); gl.uniform4fv(P.u.uVR2, B.u4c); gl.uniform1f(P.u.uVVox, B.vox);
      var c0 = B.c0 || B.c, nS = B.u4a[2]; if (!B.nO) B.nO = new Float32Array(3);
      var fl = B.flow, tf = fl ? cloudT() : 0;
      for (var k3 = 0; k3 < 3; k3++) { var q3 = (c0[k3] - (fl ? fl[k3] * tf : 0)) / nS; B.nO[k3] = q3 - Math.floor(q3); }
      gl.uniform3fv(P.u.uVO, B.nO);
      gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_3D, B.t); gl.activeTexture(gl.TEXTURE0);
      dc(gl.TRIANGLES, 36); m++;
    }
    gl.disable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    ST.vols = m;
  }
  var LIFEC = new Float32Array(3), LIFEH = new Float32Array(3);
  var MIST_IN = 20, MIST_OUT = 80, MISTMAX = 0, MISTO = new Float64Array(3);
  function mistK(B) {
    var sb = B.soft; if (!sb || !B.cell || !B.cell.soft) return 0;
    var off = cellOff(B.cell, cloudT(), MISTO), S = B.cell.soft, x = CAM.pos[0] - off[0], y = CAM.pos[1] - off[2], z = CAM.pos[2] - off[1];
    var bx = sb[0] - x, by = sb[1] - y, bz = sb[2] - z;
    if (Math.sqrt(bx * bx + by * by + bz * bz) - sb[3] > MIST_OUT) return 0;
    var dm = 1e9;
    for (var i = sb[4]; i < sb[5]; i += 4) { var dx = S[i] - x, dy = S[i + 1] - y, dz = S[i + 2] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - S[i + 3]; if (d < dm) dm = d; }
    return 1 - smooth(MIST_IN, MIST_OUT, dm);
  }
  var FLKD = new Float32Array(64), FLKO = new Int32Array(64), FLK_IN = 1150, FLK_FAR = 1600;
  function drawCreatures(V) {
    FLK.length = 0;
    var L = V.cellList, i, k, n = 0;
    if (L) for (i = 0; i < L.length; i++) { var C = L[i]; if (C.st < 2) continue; for (k = 0; k < C.flocks.length; k++) { var f = C.flocks[k].set; if (f.kind === 1 && (!WORLD_FLYERS || inkAside(f))) continue; var dx = f.a[0] - CAM.pos[0], dz = f.a[2] - CAM.pos[2], d2 = dx * dx + dz * dz; if (d2 < FLK_FAR * FLK_FAR && inView(f.a[0], f.a[1], f.a[2], f.b[2] + 60)) { f.fd = 1 - smooth(FLK_IN, FLK_FAR, Math.sqrt(d2)); FLK.push(f); } } }
    ST.flocks = FLK.length;
    if (!FLK.length) return;
    n = Math.min(FLK.length, 64);
    for (i = 0; i < n; i++) { var F0 = FLK[i], ex = F0.a[0] - CAM.pos[0], ey = F0.a[1] - CAM.pos[1], ez = F0.a[2] - CAM.pos[2]; FLKD[i] = ex * ex + ey * ey + ez * ez; FLKO[i] = i; }
    if (n > 8) for (i = 1; i < n; i++) { var oi = FLKO[i], dv = FLKD[oi]; k = i - 1; while (k >= 0 && FLKD[FLKO[k]] > dv) { FLKO[k + 1] = FLKO[k]; k--; } FLKO[k + 1] = oi; }
    if (!lateReady(EP.creature)) { lateMissIf(EP.creature, true); return; }
    var P = EP.creature; gl.useProgram(P.p); setFrameUniforms(P, V);
    gl.bindVertexArray(CREATURE.vao);
    var m8 = Math.min(n, 8), adds = 0;
    for (var pass = 0; pass < 2; pass++) {
      if (pass === 1) { if (!adds) break; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); }
      for (i = 0; i < m8; i++) {
        var F = FLK[n > 8 ? FLKO[i] : i];
        if ((F.kind === 4) !== (pass === 1)) { if (F.kind === 4) adds++; continue; }
        var m = F.kind === 2 ? CREATURE.ray : F.kind === 3 ? CREATURE.moth : F.kind === 4 ? CREATURE.jelly : F.kind === 5 ? CREATURE.cap : CREATURE.bird;
        if (P.u.uCrF) gl.uniform1f(P.u.uCrF, F.fd === undefined ? 1 : F.fd);
        gl.uniform4fv(P.u.uFa, F.a); gl.uniform4fv(P.u.uFb, F.b); gl.uniform4fv(P.u.uFc, F.c); var Fc = skyFlock(F); gl.uniform3fv(P.u.uCrL, Fc.lit); gl.uniform3fv(P.u.uCrS, Fc.shade);
        if (P.u.uFd) gl.uniform4fv(P.u.uFd, F.d); if (P.u.uFe) gl.uniform4fv(P.u.uFe, F.e); if (P.u.uCrE) gl.uniform3fv(P.u.uCrE, F.glow); if (P.u.uCrA) gl.uniform1f(P.u.uCrA, pass);
        ST.draws++; ST.tris += m[1] / 3 * F.n; ST.inst += F.n;
        gl.drawArraysInstanced(gl.TRIANGLES, m[0], m[1], F.n);
      }
    }
    if (adds) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }
