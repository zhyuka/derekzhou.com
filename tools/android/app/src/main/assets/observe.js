/* tools/android: the boot observer, injected by the lab's WebView app (LabActivity) as each page starts. It only watches:
   the site is unchanged and calls nothing here. window.__dz holds, in ms from navigation:
   - t: words (first contentful paint), still (the still's last byte), pre (canvas.sky takes "pre": the ink birds over
     the still), shown (canvas.sky takes "on"), moving (the first frame after the show);
   - gpu: per stage (boot = before PRE, or before the show without PRE; pre = PRE to the show; move = the show to the
     first moving frame), the ms the page's thread waited in synchronous GL calls (read-backs to memory,
     getBufferSubData, clientWaitSync with a timeout, finish): the GPU-side share, against the stage's length;
   - fence: per stage, the ms the page's own fences took from being set to being seen signalled, overlaps merged: the
     GPU-bound time a page waits out by polling, which blocks no call;
   - jank: per stage, the ms over 50 of each frame gap; gmax: per stage, the longest frame gap (a bird held mid-air);
   - n: before the show, programs linked, (program, target) pairs first drawn, synchronous read-backs;
   - p: one entry a program, in link order: l (linkProgram called), c (first seen complete, by KHR_parallel_shader_compile's
     COMPLETION_STATUS polled every 10 ms, only when the page itself enabled the extension, so no query can raise a GL
     error the page would see), d (its first draw), v and f (vertex and fragment source lengths), h (an FNV-1a hash of
     the fragment source, matched to a shader's name off the phone). */
(function () {
  if (window.__dz) return;
  var P = performance, D = window.__dz = { sync: [], v: 1, t: {}, gpu: { boot: 0, pre: 0, move: 0 }, fence: { boot: 0, pre: 0, move: 0 }, jank: { boot: 0, pre: 0, move: 0 }, gmax: { boot: 0, pre: 0, move: 0 }, n: { links: 0, pipes: 0, rb: 0 }, p: [], gl: '' };
  function now() { return P.now(); }
  function stage() { return D.t.shown ? (D.t.moving ? null : 'move') : (D.t.pre ? 'pre' : 'boot'); }
  try {
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.name === 'first-contentful-paint') D.t.words = Math.round(e.startTime); }); }).observe({ type: 'paint', buffered: true });
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (/\/assets\/still\//.test(e.name) && /\.avif/.test(e.name)) D.t.still = Math.round(e.responseEnd); }); }).observe({ type: 'resource', buffered: true });
  } catch (e) {}
  function classes() {
    var c = document.querySelector('canvas.sky'); if (!c) return;
    if (!D.t.pre && c.classList.contains('pre')) D.t.pre = Math.round(now());
    if (!D.t.shown && c.classList.contains('on')) D.t.shown = Math.round(now());
  }
  new MutationObserver(classes).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  /* (SPEED, 2026-12-25; the owner: "fix the jumpiness") the clip's pacing: D.clip = { on (video.clip takes "on"), first
     (its first presented frame, requestVideoFrameCallback), cut (it loses "on"), n (presented frames seen), drop (frames
     the presented count skipped), gaps ([ms from navigation, gap] for every gap over 50 ms between presented frames,
     the first 60; and how far the video's own time moved across the gap, ms: about the gap when the report was only
     late, about nought when the picture stood still), after ([ms, gap] for every animation-frame gap over 50 ms in the
     10 s after the cut, the first 60) } */
  var C = D.clip = { on: 0, first: 0, cut: 0, n: 0, drop: 0, gaps: [], after: [] }, cv = null, cl = 0, cp = -1, cm = -1;
  /* (the hub, 2026-12-27) C.q: the video's own count, getVideoPlaybackQuality(), sampled each animation frame and each
     video frame until the cut, a row when the dropped count moves, else at most one each 100 ms: [ms, totalVideoFrames, droppedVideoFrames, the video's time in ms].
     A gap whose dropped count does not move was a late report, not a lost picture. */
  C.q = [];
  function qual() {
    if (!cv || C.cut || !cv.getVideoPlaybackQuality || C.q.length >= 400) return;
    var q = cv.getVideoPlaybackQuality(), r = C.q[C.q.length - 1];
    if (!r || r[2] !== q.droppedVideoFrames || (r[1] !== q.totalVideoFrames && now() - r[0] >= 100)) C.q.push([Math.round(now()), q.totalVideoFrames, q.droppedVideoFrames, Math.round(cv.currentTime * 1000)]);
  }
  function vframe(t, m) {
    if (!cv || C.cut) return;
    if (!C.first) C.first = Math.round(t); qual();
    if (cl && t - cl > 50 && C.gaps.length < 60) C.gaps.push([Math.round(t), Math.round(t - cl), m && cm >= 0 ? Math.round((m.mediaTime - cm) * 1000) : -1]);
    if (m) cm = m.mediaTime;
    if (cp >= 0 && m && m.presentedFrames > cp + 1) C.drop += m.presentedFrames - cp - 1;
    if (m && C.gaps.length && C.gaps[C.gaps.length - 1][0] === Math.round(t) && cp >= 0) C.gaps[C.gaps.length - 1].push(m.presentedFrames - cp);   // (2026-12-27) frames presented across the gap
    if (m) cp = m.presentedFrames; cl = t; C.n++;
    cv.requestVideoFrameCallback(vframe);
  }
  function clipWatch() {
    var v = document.querySelector('video.clip'); if (!v) return;
    if (v !== cv && v.requestVideoFrameCallback) { cv = v; v.requestVideoFrameCallback(vframe); }
    if (!C.on && v.classList.contains('on')) C.on = Math.round(now());
    if (C.on && !C.cut && !v.classList.contains('on')) C.cut = Math.round(now());
  }
  new MutationObserver(clipWatch).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  var last = 0;
  function frame() {
    var t = now(), s = stage();
    if (last && s && t - last > 50) D.jank[s] += Math.round(t - last - 50);
    if (last && s && t - last > D.gmax[s]) D.gmax[s] = Math.round(t - last);
    if (D.t.shown && !D.t.moving && t > D.t.shown) D.t.moving = Math.round(t);
    if (C.cut && last && t - C.cut < 10000 && t - last > 50 && C.after.length < 60) C.after.push([Math.round(t), Math.round(t - last)]);
    qual();
    if (D.flyPump) D.flyPump();
    last = t; requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  /* (the hub, 2026-12-26) window.__dzFly = N (set before this script by the lab): at most N programs compiling at once.
     compileShader is held until its program's link is let go; linkProgram queues; a queued program answers
     COMPLETION_STATUS false; a program asked anything else (LINK_STATUS, useProgram) is let go at once. Each animation
     frame, and each completion seen, lets the next go. D.fly = N (D.p's l stays the page's own call) */
  var FLY = +window.__dzFly || 0;
  function flyWrap(G) {
    if (!FLY || G.__dzFly) return; G.__dzFly = true; D.fly = FLY;
    var cs = G.compileShader, at = G.attachShader, lk = G.linkProgram, gp = G.getProgramParameter, gs = G.getShaderParameter, up = G.useProgram;
    var heldS = new Set(), att = new WeakMap(), queue = [], fly = new Set(), ctx = null;
    function go(gl, p) {
      var i = queue.indexOf(p); if (i < 0) return; queue.splice(i, 1);
      (att.get(p) || []).forEach(function (sh) { if (heldS.has(sh)) { heldS.delete(sh); cs.call(gl, sh); } });
      lk.call(gl, p); fly.add(p);
    }
    function pump(gl) { while (queue.length && fly.size < FLY) go(gl, queue[0]); }
    G.compileShader = function (sh) { ctx = this; heldS.add(sh); };
    G.attachShader = function (p, sh) { var a = att.get(p) || []; a.push(sh); att.set(p, a); return at.apply(this, arguments); };
    G.linkProgram = function (p) { ctx = this; queue.push(p); pump(this); };
    G.getProgramParameter = function (p, q) {
      if (q === 0x91B1 && queue.indexOf(p) >= 0) return false;
      if (queue.indexOf(p) >= 0) go(this, p);
      var r = gp.apply(this, arguments);
      if (fly.has(p) && (q !== 0x91B1 || r)) { fly.delete(p); pump(this); }
      return r;
    };
    G.getShaderParameter = function (sh) { if (heldS.has(sh)) { heldS.delete(sh); cs.call(this, sh); } return gs.apply(this, arguments); };
    G.useProgram = function (p) { if (p && queue.indexOf(p) >= 0) go(this, p); return up.apply(this, arguments); };
    D.flyPump = function () { if (ctx) pump(ctx); };
  }
  function wrap(G, name, sync) {
    var o = G[name]; if (!o) return;
    G[name] = function () {
      var s = stage(), a = arguments, t = sync(a) ? now() : 0, r = o.apply(this, a);
      if (t && s) { D.gpu[s] += now() - t; if (!D.t.shown && /Pixels|SubData/.test(name)) D.n.rb++; }
      if (t && D.sync.length < 120 && now() - t >= 2) D.sync.push([Math.round(t), Math.round(now() - t), name]);   // (the hub, 2026-12-27) each synchronous wait of 2 ms or more: [start, ms, call]
      return r;
    };
  }
  [window.WebGL2RenderingContext, window.WebGLRenderingContext].forEach(function (C) {
    if (!C) return; var G = C.prototype; flyWrap(G);
    wrap(G, 'readPixels', function (a) { return a.length >= 7 && typeof a[6] === 'object' && a[6] !== null; });   // (to memory; into a pixel-pack buffer it does not wait)
    wrap(G, 'getBufferSubData', function () { return true; });
    wrap(G, 'clientWaitSync', function (a) { return a[2] > 0; });
    wrap(G, 'finish', function () { return true; });
    var made = new WeakMap(), lastEnd = 0, fs = G.fenceSync, gs = G.getSyncParameter;
    if (fs) G.fenceSync = function () { var f = fs.apply(this, arguments); if (f) made.set(f, now()); return f; };
    if (gs) G.getSyncParameter = function (f, p) {
      var r = gs.apply(this, arguments), t0 = made.get(f), s = stage();
      if (p === 0x9114 && r === 0x9119 && t0 !== undefined) { made.delete(f); var t = now(); if (s) D.fence[s] += Math.max(0, t - Math.max(t0, lastEnd)); lastEnd = Math.max(lastEnd, t); }
      return r;
    };
    var ids = new WeakMap(), k = 0, pid = 0, fid = 0, seen = {}, cur = null;
    function id(x) { if (!x) return 0; if (!ids.has(x)) ids.set(x, ++k); return ids.get(x); }
    function fnv(t) { var h = 0x811c9dc5; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
    var src = new WeakMap(), att = new WeakMap(), rec = new WeakMap(), par = new WeakSet(), pend = [], gpp = G.getProgramParameter;
    var typ = new WeakMap(), cs = G.createShader; G.createShader = function (t) { var sh = cs.apply(this, arguments); if (sh) typ.set(sh, t); return sh; };   // (the type from the page's own call: a query here would wait for the GPU process, and did, on the A15)
    var ssrc = G.shaderSource; G.shaderSource = function (sh, t) { src.set(sh, { n: String(t).length, h: fnv(String(t)), f: typ.get(sh) === 0x8B30 }); return ssrc.apply(this, arguments); };
    var ats = G.attachShader; G.attachShader = function (p, sh) { var a = att.get(p) || []; a.push(sh); att.set(p, a); return ats.apply(this, arguments); };
    var gx = G.getExtension; G.getExtension = function (n) { var r = gx.apply(this, arguments); if (r && n === 'KHR_parallel_shader_compile') par.add(this); return r; };
    var lp = G.linkProgram; G.linkProgram = function (p) {
      if (!D.t.shown) D.n.links++;
      var r = lp.apply(this, arguments), e = { l: Math.round(now()), c: 0, d: 0, v: 0, f: 0, h: '' };
      (att.get(p) || []).forEach(function (sh) { var x = src.get(sh); if (!x) return; if (x.f) { e.f = x.n; e.h = x.h; } else e.v = x.n; });
      D.p.push(e); rec.set(p, e); pend.push([this, p, e]);
      return r;
    };
    var poll = setInterval(function () {
      for (var i = pend.length - 1; i >= 0; i--) {
        var q = pend[i];
        if (!par.has(q[0])) { if (q[2].d) pend.splice(i, 1); continue; }
        if (gpp.call(q[0], q[1], 0x91B1)) { q[2].c = Math.round(now()); pend.splice(i, 1); }
      }
      if (D.t.moving && now() > D.t.moving + 5000) clearInterval(poll);
    }, 10);
    var up = G.useProgram; G.useProgram = function (p) { pid = id(p); cur = rec.get(p) || null; return up.apply(this, arguments); };
    var bf = G.bindFramebuffer; G.bindFramebuffer = function (t, f) { if (t !== 0x8CA8) fid = id(f); return bf.apply(this, arguments); };
    ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'].forEach(function (n) {
      var o = G[n]; if (!o) return;
      G[n] = function () { if (cur && !cur.d) cur.d = Math.round(now()); if (!D.t.shown) { var key = pid + ':' + fid; if (!seen[key]) { seen[key] = 1; D.n.pipes++; } } return o.apply(this, arguments); };
    });
  });
  setTimeout(function () { try { var g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'); D.gl = g.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (e) {} }, 20000);
})();
