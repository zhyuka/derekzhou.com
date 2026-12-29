  var CLIP = { v: null, on: false, seen: false, drag: false, t0: -1, k: 0, passes: 0, catchMs: 0, at: -1, go: null }, CLIP_MS = 8, CLIP_LEAD = 1 / 60, CLIP_WAIT = 600;
  function clipFirst(f) {
    CLIP.go = f; clipInit();
    if (CLIP.on) setTimeout(clipGo, CLIP_WAIT); else clipGo();
  }
  function clipGo() { var f = CLIP.go; CLIP.go = null; if (f) f(); }
  function clipInit() {
    if (CLIP.v) return;
    var v = (document.querySelector('video.clip')), m = /"(\/assets\/clip\/[a-z]+-\d+-\d+x\d+)"/.exec(getComputedStyle(root).getPropertyValue('--clip') || '');
    if (!v || !m || reduced()) return;
    CLIP.v = v; CLIP.on = true; v.muted = true;
    if (v.getAttribute('src')) { if (v.classList.contains('on')) clipSeen(); else clipPlay(v); return; }
    v.setAttribute('src', m[1] + '.mp4'); clipPlay(v);
  }
  function clipPlay(v) {
    var p = null;
    try { p = v.play(); } catch (e) { clipEnd(); return; }
    if (p && p.catch) p.catch(function () { if (!CLIP.seen) clipEnd(); });
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(clipSeen);
  }
  function clipSeen() { if (!CLIP.on || CLIP.seen) return; CLIP.seen = true; CLIP.v.classList.add('on'); bootMark('clip: first frame'); if (CLIP.go) requestAnimationFrame(function () { requestAnimationFrame(clipGo); }); }
  function clipEnd() {
    var v = CLIP.v; CLIP.on = false; if (!v) return;
    v.classList.remove('on');
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
    clipGo();
  }
  function clipDrag() { CLIP.drag = true; if (CLIP.t0 >= 0) clipHold(); }
  function clipHold() { try { CLIP.v.pause(); } catch (e) {} }
  function clipTime() {
    var v = CLIP.v, d = v.duration;
    if (v.ended || v.paused || (d > 0 && v.currentTime >= d - 1e-3)) return Math.min(v.currentTime, d > 0 ? d : 1e9);
    return v.currentTime + CLIP_LEAD;
  }
  function clipCatch() {
    if (!CLIP.seen && CLIP.v && !CLIP.v.paused && CLIP.v.currentTime > 0) clipSeen();
    if (!CLIP.seen || reduced()) { clipEnd(); return true; }
    if (CLIP.t0 < 0) { CLIP.t0 = SIM.t; if (CLIP.drag) clipHold(); CLIP.at = clockNow(); bootMark('clip: catch-up from ' + CLIP.v.currentTime.toFixed(2) + ' s'); }
    var t0 = clockNow(), dl = t0 + CLIP_MS, done = false;
    for (;;) {
      var tgt = CLIP.t0 + clipTime();
      if (SIM.t >= tgt - SIM_DT / 2) { done = true; break; }
      if (clockNow() > dl) break;
      if (CLIP.k % 4 === 0) { WORK.verts = WORK.layers = WORK.layouts = WORK.uploads = WORK.resolves = 0; RB.catching = true; RB.pass++; rbPoll(); rbFence(); gpuJobs(); }
      if (!simStepOnce()) { done = true; break; }
      CLIP.k++;
      if (CLIP.k % 4 === 0) { CLK[0] = SIM.t; gl.flush(); cpuSlice(); CLIP.passes++; }
    }
    RB.catching = false; CLIP.catchMs += clockNow() - t0;
    if (done) { SIM.acc = 0; SIM.alpha = 1; bootMark('clip: cut at ' + (SIM.t - CLIP.t0).toFixed(2) + ' s, ' + CLIP.passes + ' passes, ' + Math.round(CLIP.catchMs) + ' ms'); }
    return done;
  }
