  /* ---------------------------------------------------------------- the clip and its cut */
  /* (SPEED, 2026-12-23; the owner: "Ok go instant everywhere pls") the world's own first seconds, baked at build time as
     a clip (tools/gpu/bake-clips.js: the opening's first shown frame on, no ink birds), play over the still while the
     world boots: the page's one <video class="clip">, muted, its address the hour's script's --clip (the opening's master
     shape; none under reduced motion, Save-Data or print, or for an opening with no clip). It is set and started here, once
     world.js is in (it never delays the still, the words or this script), and shows from its first presented frame,
     which is the still. Once the world is ready (stage H passed) it catches up with the clip: each pass the frame's own
     work without a draw (the streaming, the probes and the ground's grid, the flight: a CPU-only jump of the flight
     ends metres off, as it follows the ground streamed each frame), at most CLIP_MS a frame while the clip plays on, to
     the clip's time; then that frame is drawn and shown, and the clip goes in the same frame (a cut). Before the cut
     no drag steers (the clip cannot be steered) and PRE's ink birds stay off; the visit's own randomness (AFTER) and
     the ink birds begin at the cut. A clip that ends first holds its last frame, and the world opens there; a clip
     not yet presented when the world is ready is dropped (the world shows over the still as before) */
  var CLIP = { v: null, on: false, seen: false, t0: -1, passes: 0, catchMs: 0, at: -1 }, CLIP_MS = 10, CLIP_LEAD = 1 / 60;
  function clipInit() {
    var v = /** @type {HTMLVideoElement | null} */ (document.querySelector('video.clip')), m = /"(\/assets\/clip\/[a-z]+-\d+-\d+x\d+\.mp4)"/.exec(getComputedStyle(root).getPropertyValue('--clip') || '');
    if (!v || !m || reduced()) return;
    CLIP.v = v; CLIP.on = true; v.muted = true; v.setAttribute('src', m[1]);
    var p = null;
    try { p = v.play(); } catch (e) { clipEnd(); return; }
    if (p && p.catch) p.catch(function () { if (!CLIP.seen) clipEnd(); });   // (no autoplay: the still, as before)
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(clipSeen);
  }
  function clipSeen() { if (!CLIP.on || CLIP.seen) return; CLIP.seen = true; CLIP.v.classList.add('on'); bootMark('clip: first frame'); }
  function clipEnd() {   // (the clip gone: cut, or never shown)
    var v = CLIP.v; CLIP.on = false; if (!v) return;
    v.classList.remove('on');
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
  }
  function clipTime() {   // (the clip's time this frame: its last frame once it has ended)
    var v = CLIP.v, d = v.duration;
    if (v.ended || (d > 0 && v.currentTime >= d - 1e-3)) return d;
    return v.currentTime + CLIP_LEAD;
  }
  /* true once the flight is at the clip's time (this frame draws and cuts); false while it catches up */
  function clipCatch() {
    if (!CLIP.seen && CLIP.v && !CLIP.v.paused && CLIP.v.currentTime > 0) clipSeen();   // (no requestVideoFrameCallback)
    if (!CLIP.seen || reduced()) { clipEnd(); return true; }   // (not yet presented: the show as before)
    if (CLIP.t0 < 0) { CLIP.t0 = SIM.t; CLIP.at = clockNow(); bootMark('clip: catch-up from ' + CLIP.v.currentTime.toFixed(2) + ' s'); }
    var t0 = clockNow(), dl = t0 + CLIP_MS, done = false;
    for (;;) {
      var tgt = CLIP.t0 + clipTime();
      if (SIM.t >= tgt - SIM_DT / 2) { done = true; break; }
      if (clockNow() > dl) break;
      rbPoll(); rbFence(); gpuJobs();
      for (var n = 0; n < 4 && SIM.t < tgt - SIM_DT / 2; n++) if (!simStepOnce()) break;
      CLK[0] = SIM.t; gl.flush(); cpuSlice(); CLIP.passes++;
    }
    CLIP.catchMs += clockNow() - t0;
    if (done) { SIM.acc = 0; SIM.alpha = 1; bootMark('clip: cut at ' + (SIM.t - CLIP.t0).toFixed(2) + ' s, ' + CLIP.passes + ' passes, ' + Math.round(CLIP.catchMs) + ' ms'); }
    return done;
  }
