  /* ---------------------------------------------------------------- the clip and its cut */
  /* (SPEED, 2026-12-23; the owner: "Ok go instant everywhere pls") the world's own first seconds, baked at build time as
     a clip (tools/gpu/bake-clips.js: the opening's first shown frame on, no ink birds), play over the still while the
     world boots: the page's one <video class="clip">, muted, its address the hour's script's --clip (the opening's master
     shape; none under reduced motion, Save-Data or print, or for an opening with no clip). It is set and started here, once
     world.js is in (it never delays the still, the words or this script), and shows from its first presented frame,
     which is the still. Once the world is ready (stage H passed) it catches up with the clip: each pass the frame's own
     work without a draw (the streaming, the probes and the ground's grid, the flight: a CPU-only jump of the flight
     ends metres off, as it follows the ground streamed each frame), at most CLIP_MS (8 ms, the hub's slice) a frame while the clip plays on, to
     the clip's time; then that frame is drawn and shown, and the clip goes in the same frame (a cut). Before the cut
     no drag steers (the clip cannot be steered: a press holds the clip, clipDrag, and steers from the cut) and PRE's ink birds stay off; the visit's own randomness (AFTER) and
     the ink birds begin at the cut. A clip that ends first holds its last frame, and the world opens there; a clip
     not yet presented when the world is ready is dropped (the world shows over the still as before). The catch-up is
     the shown world's own course, as the bake flew it: each pass a frame's own budgets (WORK), its read-backs two
     passes on (240: no fence signals inside the one task), the air's cells streamed as far as shown (236 streamR).
     Without them the cut stepped (SPEED, 2026-12-24, the hub's sweep of 64 openings: 10 stepped, land 15 by +7.4
     levels, its camera 2.2 m over the clip's and 25 air cells short; with them +0.8, the clip's own coding) */
  var CLIP = { v: null, on: false, seen: false, drag: false, t0: -1, k: 0, passes: 0, catchMs: 0, at: -1 }, CLIP_MS = 8, CLIP_LEAD = 1 / 60;
  function clipInit() {
    var v = /** @type {HTMLVideoElement | null} */ (document.querySelector('video.clip')), m = /"(\/assets\/clip\/[a-z]+-\d+-\d+x\d+)"/.exec(getComputedStyle(root).getPropertyValue('--clip') || '');
    if (!v || !m || reduced()) return;
    CLIP.v = v; CLIP.on = true; v.muted = true;
    v.setAttribute('src', m[1] + '.mp4'); clipPlay(v);   // (H.264 at a fixed QP: one file every browser plays; the hub, 2026-12-23)
  }
  function clipPlay(v) {
    var p = null;
    try { p = v.play(); } catch (e) { clipEnd(); return; }
    if (p && p.catch) p.catch(function () { if (!CLIP.seen) clipEnd(); });   // (no autoplay: the still, as before)
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(clipSeen);
  }
  /* (SPEED, 2026-12-24; the hub) on Android the boot waits for the clip's first presented frame, CLIP_WAIT at most:
     there the world's programs compile on the GPU process's main thread (real Chrome on the Galaxy A15 has no
     KHR_parallel_shader_compile), and a clip asked for beside them waited for the whole batch (its first frame 6.85 s,
     the world 10.86 s). So the context and the programs come once the clip is on screen, and motion starts right after
     the still. true: the boot's rest (go) is called later */
  var CLIP_WAIT = 2000;
  function clipWait(go) {
    var v = CLIP.on ? CLIP.v : document.querySelector('video.labclip');   // (SCRATCH: the probe's own clip, as the preview has no set)
    if (!CLIP.on && v) CLIP.lab = true;   // (SCRATCH)
    if (!v || !/Android/.test(navigator.userAgent || '')) return false;
    var done = false, tm = 0;
    function on(why) { if (done) return; done = true; clearTimeout(tm); bootMark('clip: boot after ' + why); go(); }
    tm = setTimeout(function () { on('the wait (' + CLIP_WAIT + ' ms)'); }, CLIP_WAIT);
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(function () { requestAnimationFrame(function () { on('the first frame'); }); });
    else requestAnimationFrame(function look() { if (!done) { if (v.currentTime > 0) on('its time moving'); else requestAnimationFrame(look); } });   // (no requestVideoFrameCallback: no listener, its time read each frame)
    return true;
  }
  function clipSeen() { if (!CLIP.on || CLIP.seen) return; CLIP.seen = true; CLIP.v.classList.add('on'); bootMark('clip: first frame'); }
  function clipEnd() {   // (the clip gone: cut, or never shown)
    var v = CLIP.v; CLIP.on = false; if (!v) return;
    v.classList.remove('on');
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
  }
  /* a press before the cut (the hub, 2026-12-23: a drag must not feel dead for seconds): it is the world's from the
     cut on (onDown keeps it; the catch-up runs no input, so the flight it reaches is the clip's), and it ends the clip's
     claim on time: once the world is catching up the clip holds where it is (pause: no fade, it stays on that frame), so
     the catch-up's target stops moving and the cut comes as soon as the flight is there; pressed earlier, while the
     world still boots, the clip plays on until the catch-up starts (a held clip there would be a dead picture) */
  function clipDrag() { CLIP.drag = true; if (CLIP.t0 >= 0) clipHold(); }
  function clipHold() { try { CLIP.v.pause(); } catch (e) {} }
  function clipTime() {   // (the clip's time this frame: its last frame once it has ended)
    var v = CLIP.v, d = v.duration;
    if (v.ended || v.paused || (d > 0 && v.currentTime >= d - 1e-3)) return Math.min(v.currentTime, d > 0 ? d : 1e9);
    return v.currentTime + CLIP_LEAD;
  }
  /* true once the flight is at the clip's time (this frame draws and cuts); false while it catches up */
  function clipCatch() {
    if (!CLIP.seen && CLIP.v && !CLIP.v.paused && CLIP.v.currentTime > 0) clipSeen();   // (no requestVideoFrameCallback)
    if (!CLIP.seen || reduced()) { clipEnd(); return true; }   // (not yet presented: the show as before)
    if (CLIP.t0 < 0) { CLIP.t0 = SIM.t; if (CLIP.drag) clipHold(); CLIP.at = clockNow(); bootMark('clip: catch-up from ' + CLIP.v.currentTime.toFixed(2) + ' s'); }
    var t0 = clockNow(), dl = t0 + CLIP_MS, done = false;
    for (;;) {
      var tgt = CLIP.t0 + clipTime();
      if (SIM.t >= tgt - SIM_DT / 2) { done = true; break; }
      if (clockNow() > dl) break;
      if (CLIP.k % 4 === 0) { WORK.verts = WORK.layers = WORK.layouts = WORK.uploads = WORK.resolves = 0; RB.catching = true; RB.pass++; rbPoll(); rbFence(); gpuJobs(); }   // (a frame's own work every 4 steps, as a 15 fps frame would, with a frame's own budgets and its read-backs two passes on (240); the deadline read between steps)
      if (!simStepOnce()) { done = true; break; }   // (a step the flight declines: cut where it is)
      CLIP.k++;
      if (CLIP.k % 4 === 0) { CLK[0] = SIM.t; gl.flush(); cpuSlice(); CLIP.passes++; }
    }
    RB.catching = false; CLIP.catchMs += clockNow() - t0;
    if (done) { SIM.acc = 0; SIM.alpha = 1; bootMark('clip: cut at ' + (SIM.t - CLIP.t0).toFixed(2) + ' s, ' + CLIP.passes + ' passes, ' + Math.round(CLIP.catchMs) + ' ms'); }
    return done;
  }
