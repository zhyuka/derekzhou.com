  var DEVTRACE = false, TRACE = [], POSE = null;
  function devTrace(V) {
    if (SIM.steps % 6) return;
    TRACE.push([+SIM.t.toFixed(3), V.k, +CS.x.toFixed(2), +CS.y.toFixed(2), +CS.z.toFixed(2), +(CS.psi / DEG).toFixed(2), +(CS.yawV / DEG).toFixed(2), +CS.c.toFixed(1), +CS.auto.toFixed(2), null, SIM.fixG, SIM.fixO, 0, +SIM.u.toFixed(2), +CS.sv.toFixed(3), V.speed, SIM.reseat || 0]);
    if (DEVKEEP) { var c = devClearance(); if (c) { DEVWORST.n++; if (c.vert < DEVWORST.vert) DEVWORST.vert = c.vert; if (c.solid < DEVWORST.solid) DEVWORST.solid = c.solid; if (c.core < DEVWORST.core) DEVWORST.core = c.core; } }
    if (TRACE.length > 40000) TRACE.splice(0, 10000);
  }

