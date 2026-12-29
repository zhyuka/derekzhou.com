  var WDL = 0;
  var FBAKE = { n: 24, lagged: 0, halvings: 0, late: 0 };
  function bakeLearn(polled, dtMs) {
    var late = dtMs > 1.5 * GOVN[13] && dtMs < 1000;
    if (!polled && !late) return;
    if ((polled && RB.lagged) || late) { if (polled && RB.lagged) FBAKE.lagged++; if (late) FBAKE.late++; if (FBAKE.n > 4) { FBAKE.n = Math.max(4, FBAKE.n >> 1); FBAKE.halvings++; } }
    else FBAKE.n = Math.min(VOL_LAYERS, FBAKE.n + 4);
  }
  function gpuJobs() {
    freeDrain();
    var V = SIM.V; if (!V) return;
    BAKE.left = READY && shown ? FBAKE.n : BUD.bake;
    kwUpload();
    if (SW.stream) {
      cellWork(V, false, 0, 4, 'gpu'); prof('cells.gpu');
    }
    groundRead(); groundCache(V, CS.x, CS.z, false);
    probeFlush(shown ? PROBE_FRAME : PROBE_BOOT); prof('probe');
    if (REC) REC.fr.layers = WORK.layers;
  }
  function cpuSlice() {
    var V = SIM.V; if (!V || !SW.stream) return;
    streamCells(V, CS.x, CS.z, Math.sin(CS.psi), Math.cos(CS.psi), false);
    cellWork(V, false, 0, 4, 'cpu'); prof('cells.cpu');
    kwFollow(CS.x, CS.z, false); prof('weights');
  }
  function budgets(boot) {
    BUD.layouts = boot ? 16 * LAYOUT_BUDGET : LAYOUT_BUDGET; BUD.resolves = boot ? 16 * RESOLVE_BUDGET : RESOLVE_BUDGET; BUD.verts = boot ? 16 * VERT_BUDGET : VERT_BUDGET;
    BUD.uploads = boot ? 16 : 1; BUD.bake = boot ? BOOT.bake : VOL_LAYERS;
  }

