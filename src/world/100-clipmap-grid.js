  var GN = 96;
  var GBR = 8, GBN = GN / GBR, GBS = GN / 16 * GBN;
  function ringCell(g, a) { return Math.floor(CAM.pos[a] / (2 * g)) * 2 - GN / 2; }
  function makeGrid() {
    var G = { vao: gl.createVertexArray(), ib: [] }, n = GN + 1, v = new Float32Array(n * n * 2), i, j;
    for (j = 0; j < n; j++) for (i = 0; i < n; i++) { v[(j * n + i) * 2] = i; v[(j * n + i) * 2 + 1] = j; }
    gl.bindVertexArray(G.vao);
    G.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (var set = 0; set < 5; set++) {
      var idx = [], ox = (set - 1) & 1, oy = ((set - 1) >> 1) & 1, q4 = GN / 4, h0x = q4 + ox, h0y = q4 + oy, blk = new Int32Array(GBS * 2);
      for (var s0 = 0; s0 < GN; s0 += 16) for (j = 0; j < GN; j++) for (i = s0; i < Math.min(s0 + 16, GN); i++) {
        if (i === s0 && j % GBR === 0) { var bq = ((s0 >> 4) * GBN + j / GBR) * 2; blk[bq] = idx.length; if (bq) blk[bq - 1] = idx.length - blk[bq - 2]; }
        if (set > 0 && i >= h0x && i < h0x + GN / 2 && j >= h0y && j < h0y + GN / 2) continue;
        var a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        if (((i + j) & 1) === 0) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
      }
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      blk[GBS * 2 - 1] = idx.length - blk[GBS * 2 - 2];
      G.ib.push({ b: ib, n: idx.length, blk: blk });
    }
    gl.bindVertexArray(null);
    return G;
  }

