// tools/birds/flood-pose.js (dev only, never shipped): the flood's pose mirror, read by tools/birds/flood-lib.mjs into the
// plan's own scope (after src/birds/flood/010-plan.js): the kinds' pose table and floodAt, each bird posed from it as the
// flood's own pass once drew it (the bare M, 58 triangles). Since the flood's birds are drawn by the ink birds' own pass
// (FLH.extra, 246: the hub, 2026-12-09, route B) this is the proofs' stand-in for that drawing (test/unit/flood.mjs: the
// sliver, the edge-on, the M level; the gate's world's scale), the plan's attitude and beat posed on the wing model's own
// rows; BIRDS' own tests judge its drawing (every span under flWorldPx).
  /* the pose table: per kind 66 rows of 46 points (body frame: x forward, y left, z up; spans): 64 beat phases, the
     glide, the flare. Rows 0-63 the beat (LB.cycle at k 1), 64 the glide (the kind's own), 65 the flare (the glide's arm
     and hand brought level and a little forward: the wing spread flat, square to the air it brakes on) */
  var FL_ROWS = 67, FL_BRAKE = [16, 30, 0, 0, -20];   // (row 66, the brake: the glide's arm raised and swept forward, the hand bent down: cupped, seen whole while it brakes; deltas on pose 0, 1, 4 per side: dihedral, sweep, -, -, the wrist's bend)
  function floodPoseRow(kind, r, out, o) {
    var pose = LB.P.pose(), body = new Float64Array(3), v = new Float64Array(46 * 3), i;
    if (r < 64) LB.cycle(kind, r / 64, { k: 1, D: 0 }, pose, body);
    else {
      LB.P.glide(kind, 1, pose);
      if (r === 65) for (var s = 0; s < 2; s++) { var q = s * LB.P.NP; pose[q] -= 30; pose[q + 1] += 4; pose[q + 4] += 50; }
      if (r === 66) for (var s2 = 0; s2 < 2; s2++) { var q2 = s2 * LB.P.NP; pose[q2] += FL_BRAKE[0]; pose[q2 + 1] += FL_BRAKE[1]; pose[q2 + 4] += FL_BRAKE[4]; }   // (the flare: the arm level, a little forward, the hand level with it: the wing spread flat, braking)
    }
    LB.flexOf(kind, pose, v);
    for (i = 0; i < 46; i++) { out[o + 4 * i] = v[3 * i]; out[o + 4 * i + 1] = v[3 * i + 1]; out[o + 4 * i + 2] = v[3 * i + 2]; out[o + 4 * i + 3] = 0; }
  }
  function floodPoses(rows) {   // (rows: the next rows to bake, or all; the table's 330 rows x 46 x 4)
    var T = rows && rows.T || new Float32Array(FL_KINDS.length * FL_ROWS * 46 * 4), a = rows ? rows.a : 0, z = rows ? Math.min(rows.b, FL_KINDS.length * FL_ROWS) : FL_KINDS.length * FL_ROWS;
    for (var r = a; r < z; r++) floodPoseRow(FL_KINDS[(r / FL_ROWS) | 0], r % FL_ROWS, T, r * 46 * 4);
    return T;
  }
  var FLA = {}, FLP = [0, 0, 0], FLV = [0, 0, 0], FLC = [0, 0, 0];
  function floodAt(B, i, t, tw, PT, X) {
    var o = i * FL_NF;
    if (t < B[o + 27] || t > B[o + 46]) return false;
    flPath(B, o, t, FLP, FLV, FLC);
    var A = flAttitude(B, o, t, tw, FLP, FLV, FLC, FLA), kr = B[o + 19] * FL_ROWS, sp = B[o + 23];
    if (B[o + 31] <= FG.other) { var sd = B[o + 43]; FLP[0] += 0.3 * sp * Math.sin(TAU * (0.13 * t + sd)); FLP[1] += 0.15 * sp * Math.sin(TAU * (0.17 * t + 2 * sd)); FLP[2] += 0.3 * sp * Math.sin(TAU * (0.11 * t + 3 * sd)); }   // (each flock bird's slow wander, +-0.3 span)
    var f = A.ph * 64, r0 = Math.floor(f), r1 = (r0 + 1) % 64, w = f - r0, tr = A.trim, rt = tr >= 0 ? 0 : 32, at = Math.abs(tr), j, k;
    for (j = 0; j < 46; j++) {
      var p = [0, 0, 0];
      for (k = 0; k < 3; k++) {
        var a0 = PT[((kr + r0) * 46 + j) * 4 + k], a1 = PT[((kr + r1) * 46 + j) * 4 + k], gl = PT[((kr + 64) * 46 + j) * 4 + k], tb = PT[((kr + rt) * 46 + j) * 4 + k];
        var bt = a0 + (a1 - a0) * w, gt = gl + (tb - gl) * at;
        p[k] = bt + (gt - bt) * A.g;
      }
      for (k = 0; k < 3; k++) X[3 * j + k] = FLP[k] + sp * (p[0] * A.f[k] + p[1] * A.l[k] + p[2] * A.u[k]);
    }
    return true;
  }
  /* a facet's tone (as encoded, 0-1): the ink birds' (their graded light under the night's floor, the facet's +-6 %
     step; the shader's birdTone path, for the tools: tone0 the graded light). No light of the page's: a flood bird is
     lit as the world's are */
  function floodTone(tone0, floor, facet) { return Math.max(tone0, floor) * (1 + 0.06 * (2 * ((facet * 0.618034) % 1) - 1)); }
