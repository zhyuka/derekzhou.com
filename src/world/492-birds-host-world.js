    cloudBetween3: function (ax, ay, az, P, out) {
      var V = SIM.V, L = V && V.cellList, i, k, q, h, n = 0;
      out[0] = out[1] = out[2] = 0;
      if (!L) return out;
      var pad = 0;
      for (q = 0; q < 9; q += 3) { var ex = P[q] - P[3], ey = P[q + 1] - P[4], ez = P[q + 2] - P[5]; pad = Math.max(pad, Math.sqrt(ex * ex + ey * ey + ez * ez)); }
      pad = pad * 1.001 + 0.01;
      cbSet(ax, ay, az, ax + P[3], ay + P[4], az + P[5]);
      for (i = 0; i < L.length; i++) {
        var C = L[i]; if (C.st < 3 || !C.soft || !C.softB) continue;
        var off = cellOff(C, cloudT(), CBO);
        for (k = 0; k < C.softB.length; k++) {
          var B = C.softB[k]; if (!cbChord(B[0] + off[0], B[1] + off[2], B[2] + off[1], B[3] + pad)) continue;
          if (n + 2 > CBH.length) { var G = new Int32Array(2 * CBH.length); G.set(CBH); CBH = G; }
          CBH[n++] = i; CBH[n++] = k;
        }
      }
      for (q = 0; q < 3; q++) {
        if (!n) break;
        cbSet(ax, ay, az, ax + P[3 * q], ay + P[3 * q + 1], az + P[3 * q + 2]);
        var tot = 0;
        for (h = 0; h < n; h += 2) {
          var C2 = L[CBH[h]], B2 = C2.softB[CBH[h + 1]], o2 = cellOff(C2, cloudT(), CBO); if (!cbChord(B2[0] + o2[0], B2[1] + o2[2], B2[2] + o2[1], B2[3])) continue;
          for (var l = B2[4]; l < B2[5]; l += 4) tot += cbChord(C2.soft[l] + o2[0], C2.soft[l + 1] + o2[2], C2.soft[l + 2] + o2[1], C2.soft[l + 3]);
        }
        out[q] = tot;
      }
      return out;
    },
    cover: function () { return Math.max(CAM.inCloud || 0, CAM.cover || 0); },
    ground: function (x, z) { var V = SIM.V; return V ? groundAt(V, x, z, false) : 0; },
    groundReach: function () { return GROUND.ok ? (GCN / 2 - 3) * GCCELL : 0; },
    seaAt: function (x, z, o) { if (!MAPS.w) { o.w = 0; o.lv = -1e9; return o; } var k = kitAt(x, z); o.w = k.wC; o.lv = SEA_LO + RISE * k.wC; return o; },
    places: function (r, out) {
      out.length = 0; var V = SIM.V, L = V && V.cellList; if (!L) return out;
      for (var i = 0; i < L.length; i++) {
        var C = L[i]; if (C.st < 2) continue;
        var fo = cellOff(C, cloudT(), CBO);
        for (var k = 0; k < C.flocks.length; k++) {
          var f = C.flocks[k]; if (f.kind !== 'bird' || !f.at) continue;
          var dx = f.at[0] + fo[0] - CS.x, dz = f.at[2] + fo[1] - CS.z; if (dx * dx + dz * dz > r * r) continue;
          out.push({ x: f.at[0] + fo[0], y: f.at[1] + fo[2], z: f.at[2] + fo[1], orbit: f.orbit || 40, wheel: f.wheel || 0.2, n: f.n || 8, size: f.size || 1.5, key: (C.ix * 73856093 ^ C.iz * 19349663 ^ k * 83492791 ^ C.sc * 2654435761) >>> 0 });
        }
      }
      return out;
    },
    night: function () {
      var V = SIM.V, L = PRE.on ? PRE.side.light : V && (V.L || V.light), E = PRE.on ? PRE.side.grade : LASTE; if (!L) return 0;
      var z = L.skyFlat || (L.sky && L.sky[0]), y = z && z.length >= 3 ? 0.2126 * z[0] + 0.7152 * z[1] + 0.0722 * z[2] : 1;
      y *= E ? E.exposure : 1;
      return 1 - smooth(0.04, 0.12, y);
    },
    rng: function (salt) { return splitmix32(subseed(AFTER ? SEEDR : J.seed, salt)); },
    reduced: function () { return reduced() && !STILLMODE; },
    dev: DEVMODE,
    count: function (draws, inst) { ST.draws += draws; ST.inst += inst; ST.tris += 2 * inst; }
  };
