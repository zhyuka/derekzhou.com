  function drawHalfDepth(V, u) {
    var MS = DFR.MS, W = DFR.W, H = DFR.H, w2 = DFR.w2, h2 = DFR.h2, P;
    useTarget(TG.lind, w2, h2);
    RES[0] = w2; RES[1] = h2;
    P = EP.depth; gl.useProgram(P.p); setFrameUniforms(P, V); gl.uniform2f(P.u.uScale, W - 1, H - 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, TG.scene.d); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
    gl.bindVertexArray(FULLVAO); dc(gl.TRIANGLES, 3);
    gl.depthFunc(gl.LESS);
    prof('depth');
  }
  var OCCO = new Float64Array(3);
  function drawClouds(V, u) {
    var w2 = DFR.w2, h2 = DFR.h2, CL = DFR.CL, P;
    useTarget(TG.cloud, w2, h2);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (CL && !NOOCC) {
      P = EP.occ; var occOn = false;
      for (var oi = 0; oi < CL.length; oi++) {
        var Co = CL[oi]; if (!Co.occ || Co.st < 4 || fadeCell(Co, Co.born) < 0.999) continue;
        var oo = cellOff(Co, cloudT(), OCCO);
        if (!inView(Co.bound[0] + oo[0], Co.bound[1] + oo[2], Co.bound[2] + oo[1], Co.bound[3])) continue;
        if (!occOn) { gl.useProgram(P.p); setFrameUniforms(P, V); gl.colorMask(false, false, false, false); gl.disable(gl.CULL_FACE); occOn = true; }
        gl.uniform3f(P.u.uOccOff, oo[0], oo[2], oo[1]);
        gl.bindVertexArray(Co.occ.vao); dc(gl.TRIANGLES, 60, Co.occ.n);
      }
      if (occOn) gl.colorMask(true, true, true, true);
    }
    gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, TG.lind.t); gl.activeTexture(gl.TEXTURE0);
    drawVolumes(V, u);
    gl.disable(gl.BLEND);
    prof('clouds');
    CLT = TG.cloud;
    if (SW.cacc > 0 && TG.ch) {
      var tA = SIM.t - (1 - SIM.alpha) * SIM_DT, dA = tA - CACC.t, src, dst, ca;
      if (CACC.ok && CACC.w === w2 && CACC.h === h2 && Math.abs(dA) <= 1e-4) {
        ca = CACC.ca; src = TG.ch[CACC.i ^ 1]; dst = TG.ch[CACC.i];
      } else {
        ca = CACC.ok && CACC.w === w2 && CACC.h === h2 && dA > 1e-4 && dA < 0.25 && CACC.tx === FR.tanX && CACC.ty === FR.tanY ? 1 - Math.pow(1 - Math.min(1, SW.cacc), dA * 60) : 1;
        src = TG.ch[CACC.i]; dst = TG.ch[CACC.i ^ 1];
        var pb = CACC.pb, M = (CACC.m), tx = FR.tanX, ty = FR.tanY, R0 = CAM.r, U0 = CAM.u, F0 = CAM.f;
        if (ca < 1) {
          M[0] = tx * (R0[0] * pb[0] + R0[1] * pb[1] + R0[2] * pb[2]) / tx; M[1] = tx * (R0[0] * pb[3] + R0[1] * pb[4] + R0[2] * pb[5]) / ty; M[2] = tx * (R0[0] * pb[6] + R0[1] * pb[7] + R0[2] * pb[8]);
          M[3] = ty * (U0[0] * pb[0] + U0[1] * pb[1] + U0[2] * pb[2]) / tx; M[4] = ty * (U0[0] * pb[3] + U0[1] * pb[4] + U0[2] * pb[5]) / ty; M[5] = ty * (U0[0] * pb[6] + U0[1] * pb[7] + U0[2] * pb[8]);
          M[6] = (F0[0] * pb[0] + F0[1] * pb[1] + F0[2] * pb[2]) / tx; M[7] = (F0[0] * pb[3] + F0[1] * pb[4] + F0[2] * pb[5]) / ty; M[8] = F0[0] * pb[6] + F0[1] * pb[7] + F0[2] * pb[8];
        } else { M[0] = 1; M[1] = 0; M[2] = 0; M[3] = 0; M[4] = 1; M[5] = 0; M[6] = 0; M[7] = 0; M[8] = 1; }
        var k60 = ca < 1 ? dA * 60 : 1;
        var mid = M[8] > 1e-4 ? Math.hypot(M[6] / M[8] * 0.5 * w2, M[7] / M[8] * 0.5 * h2) / k60 : 1e3;
        CACC.mid = Math.max(mid, CACC.mid * Math.pow(0.7, k60));
        var tgt = ca < 1 ? smooth(1, 3, CACC.mid) : CACC.turn;
        CACC.turn = tgt > CACC.turn ? tgt : Math.max(tgt, CACC.turn - 0.25 * k60);
        if (ca < 1) ca = ca + (1 - ca) * CACC.turn;
        pb[0] = R0[0]; pb[1] = R0[1]; pb[2] = R0[2]; pb[3] = U0[0]; pb[4] = U0[1]; pb[5] = U0[2]; pb[6] = F0[0]; pb[7] = F0[1]; pb[8] = F0[2];
        CACC.tx = tx; CACC.ty = ty;
      }
      useTarget(dst, w2, h2); P = EP.cacc; gl.useProgram(P.p);
      gl.uniform4f(P.u.uCA, ca, 0, w2, h2); gl.uniformMatrix3fv(P.u.uRM, false, CACC.m); gl.uniform2f(P.u.uHS, src.w, src.h);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, TG.cloud.t); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, TG.lind.t); gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(FULLVAO); dc(gl.TRIANGLES, 3);
      gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
      if (dst !== TG.ch[CACC.i]) { CACC.i ^= 1; CACC.t = tA; CACC.ca = ca; }
      CACC.ok = true; CACC.w = w2; CACC.h = h2; CACC.u = u; CLT = dst;
      prof('cacc');
    }
  }
