  var CALM_PITCH = 1.6, PF_EASE = 1.5, PF_K = 0.3;
  function pitchLook(V, S, dt) {
    var look = V.def.look || 90, yaw = S.yawV, ga = groundAt(V, S.x + Math.sin(yaw) * look, S.z + Math.cos(yaw) * look, false), gh = groundAt(V, S.x, S.z, false);
    S.pfT = Math.atan2(ga - gh, look) * pfK(V);
    if (GROUND.V === V && GROUND.ok && S.gV !== V) { S.gV = V; if (S.pf === S.pf) S.pfE = PF_EASE; }
    var kk = S.pfE > 0 ? PF_K * Math.min(1, S.pfE / 0.5) : 0; if (S.pfE > 0) S.pfE -= dt;
    var pf0 = S.pf;
    if (!(S.pf === S.pf) || kk <= 0) S.pf = S.pfT;
    else S.pf += (S.pfT - S.pf) * (1 - Math.exp(-dt / (CALM_PITCH * kk)));
    if (pf0 === pf0) S.pf = pf0 + clamp(S.pf - pf0, -PF_RATE * dt, PF_RATE * dt);
  }
  var PF_RATE = 1.5 * DEG;
