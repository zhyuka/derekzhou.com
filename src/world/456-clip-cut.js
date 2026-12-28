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
  var CLIP = { v: null, on: false, seen: false, drag: false, t0: -1, k: 0, passes: 0, catchMs: 0, at: -1, go: null }, CLIP_MS = 8, CLIP_LEAD = 1 / 60, CLIP_WAIT = 600;
  /* (the owner, 2026-12-28, on cutting the wait before the opening moves: "Yes") the clip first, then the world: the boot (f) waits for
     the clip's first frame on screen (two frames on: a boot in the task that shows it would hold that very paint). On a
     real iPhone (SE 3, cold, 2026-12-28) stage B's filter probe held the page from 382 to 680 ms, its link and first
     draw on the GPU process, and the clip's bytes, in since then, waited behind it to 770: its first frame at 926.
     The world cuts in later by as much as it waited, under a clip of 16 s. No clip, one refused or failed, or none
     within CLIP_WAIT ms: the boot goes on */
  function clipFirst(f) {
    CLIP.go = f; clipInit();
    if (CLIP.on) setTimeout(clipGo, CLIP_WAIT); else clipGo();
  }
  function clipGo() { var f = CLIP.go; CLIP.go = null; if (f) f(); }
  function clipInit() {
    if (CLIP.v) return;   // (asked for already, by clipFirst)
    var v = /** @type {HTMLVideoElement | null} */ (document.querySelector('video.clip')), m = /"(\/assets\/clip\/[a-z]+-\d+-\d+x\d+)"/.exec(getComputedStyle(root).getPropertyValue('--clip') || '');
    if (!v || !m || reduced()) return;
    CLIP.v = v; CLIP.on = true; v.muted = true;
    /* (SPEED, 2026-12-26) site.js starts the clip as the body is parsed (outside the clips' key): the playing video is
       taken over: on already, or asked to play again here (a play() refused there, or not yet run, is not the end: iOS
       WebKit refused one made before layout), and dropped as before if this one is refused too */
    if (v.getAttribute('src')) { if (v.classList.contains('on')) clipSeen(); else clipPlay(v); return; }
    v.setAttribute('src', m[1] + '.mp4'); clipPlay(v);   // (H.264 at a fixed QP: one file every browser plays; the hub, 2026-12-23)
  }
  function clipPlay(v) {
    var p = null;
    try { p = v.play(); } catch (e) { clipEnd(); return; }
    if (p && p.catch) p.catch(function () { if (!CLIP.seen) clipEnd(); });   // (no autoplay: the still, as before)
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(clipSeen);
  }
  function clipSeen() { if (!CLIP.on || CLIP.seen) return; CLIP.seen = true; CLIP.v.classList.add('on'); bootMark('clip: first frame'); if (CLIP.go) requestAnimationFrame(function () { requestAnimationFrame(clipGo); }); }
  function clipEnd() {   // (the clip gone: cut, or never shown)
    var v = CLIP.v; CLIP.on = false; if (!v) return;
    v.classList.remove('on');
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
    clipGo();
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
