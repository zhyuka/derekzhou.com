  function skyFeed() {
    var seq = SKY.seq, i = SKY.i, out = [], k;
    if (!seq.length || i < 0) return null;
    for (k = i; k < seq.length; k++) out.push({ id: seq[k].id, at: seq[k].at, hold: seq[k].hold, move: seq[k].move, far: !!seq[k].far });
    var st = reduced() || STILLMODE, w = airHeard(CS.x, CS.z, Math.max(AIR_HEARD_Y, CS.y - groundAt(SIM.V, CS.x, CS.z)), SIM.t, SIM.V), v = st ? 0 : SIM.V.speed, s = Math.sin(CS.psi), c = Math.cos(CS.psi);
    var fx = CAM.f[0], fz = CAM.f[2];
    w.bear = Math.atan2(w.z * fx - w.x * fz, w.x * fx + w.z * fz);
    w.ax = w.x - (st ? 0 : s * v - c * CS.sv); w.az = w.z - (st ? 0 : c * v + s * CS.sv);
    return { t: SIM.t + SKY.dt, seq: out, wc: MAPS.w ? kitAt(CS.x, CS.z).wC : 0, air: airTable(), wind: w, still: st, seed: subseed(shown ? SEEDR : J.seed, 97) >>> 0 };
  }
