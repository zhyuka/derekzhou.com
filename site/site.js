/* Email obfuscation */
(function () {
  var user = 'hello';
  var domain = 'derekzhou.com';
  var link = document.getElementById('email-link');
  if (link) {
    link.href = 'mailto:' + user + '@' + domain;
  }
})();

/* (SPEED, 2026-12-24; the hub) where the clip plays: iOS, iPadOS and desktops (Macs, Windows, Linux, ChromeOS), and no
   Android phone or tablet until real Chrome on Android is measured with one (on the Galaxy A15's WebView the clip
   waited for the whole compile). hour.js has asked for it (--clip) on the high tier; here, between hour.js and world.js,
   an Android browser's ask is taken back, so world.js never starts it and the still stays, as before. The rule lives
   here, not in hour.js or world.js, because those two are in the clips' key (tools/clips.mjs): opening Android later is
   this line alone, and keeps the set. docs/world.md, THE CLIP */
(function () {
  if (/#none/.test(location.hash)) document.documentElement.style.removeProperty('--clip');   // (BENCH, never to land: Android keeps the clip; #none takes it back, as main does on Android)
})();

/* BENCH (never to land): the video's events and every play()'s answer, from before its source is set */
(function () {
  var v = document.querySelector('video'), ev = window.__ev = [], t0 = function () { return Math.round(performance.now()); };
  if (!v) return;
  'loadstart loadedmetadata loadeddata canplay canplaythrough playing pause waiting stalled suspend error emptied abort ended'.split(' ').forEach(function (n) {
    v.addEventListener(n, function () { if (ev.length < 40) ev.push(t0() + ' ' + n + (n == 'error' && v.error ? '(' + v.error.code + ': ' + (v.error.message || '').slice(0, 60) + ')' : '')); });
  });
  var play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    var at = t0(), p = play.apply(this, arguments);
    if (p && p.then) p.then(function () { ev.push(at + ' play() ok'); }, function (e) { ev.push(at + ' play() refused: ' + (e && e.name) + ' ' + String(e && e.message).slice(0, 70)); });
    return p;
  };
})();

/* (SPEED, 2026-12-26; the owner: "make truly instant") the clip started here, as soon as the page's body is parsed: its
   fetch and play no longer wait for world.js's bytes and its parse. Its first presented frame marks it on (it stands over
   the still, which is its own first frame); world.js then takes over the playing video (456 clipInit: the catch-up and
   the cut). The address is hour.js's --clip, in its set's folder where the build placed one (tools/build.mjs). None under
   reduced motion (one still frame), and none where the line above took the ask back. Here, outside the clips' key, so
   the set is kept. docs/world.md, THE CLIP.
   On iOS and iPadOS (SPEED, 2026-12-26; the hub): a clip played from its address stops while the GPU process compiles the
   world's programs (stands of 100-560 ms by the clip's own clock); fed through ManagedMediaSource it plays through them
   (the delivery bench, tools/ios/device/bench). So there the clip, a fragmented MP4 (the build's, tools/clips.mjs fragment(): the
   same samples), is fetched once and appended as its bytes arrive; the video keeps an address (the source's, revoked once
   open), which world.js takes over as before. Anything that fails before the first frame falls back, once, to the plain
   address; every other browser has only that */
(function () {
  var v = document.querySelector('video');
  if (!v) return;
  var m = /"(\/assets\/clip\/(?:[0-9a-f]{8}\/)?[a-z]+-\d+-\d+x\d+)"/.exec(document.documentElement.style.getPropertyValue('--clip') || '');
  if (!m || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var url = m[1] + '.mp4', MS = /** @type {any} */ (window).ManagedMediaSource || /** @type {any} */ (window).MediaSource, ua = navigator.userAgent || '', shown = false, failed = false;
  var MODE = /#mse/.test(location.hash) ? 'mse' : 'src'; window.__cp = MODE;   // (BENCH: #mse the media source on any browser, #src the plain address)
  v.muted = true;
  function play() { var p = null; try { p = v.play(); } catch (e) { return; } if (p && p.catch) p.catch(function () {}); }   // (no autoplay: the still stays; world.js finds the video not playing)
  var ou = '';
  function plain() { if (failed) return; window.__cp = MODE + ': fell back to the address'; failed = true; if (!shown && (!ou || v.getAttribute('src') == ou)) { v.setAttribute('src', url); play(); } }   // (never once world.js has dropped the clip: it took the source away)
  /* (the iOS Simulator's clip check, 2026-12-26) the codec asked before the source is attached: a fall back to the plain
     address after world.js has asked the video to play aborts that ask, and world.js then drops the clip as never shown */
  if (MS && window.fetch && MS.isTypeSupported && MS.isTypeSupported('video/mp4; codecs="avc1.42c032"') && MODE == 'mse') {   // (BENCH: no browser test)
    try {
      /* the fetch starts at once, beside the source's opening, and the clip is taken whole: one task on the main thread,
         not one a chunk (read chunk by chunk while the world booted, its 300 KB came in over 10 s on the Simulator and the
         first frame 8 s after live's; the bytes themselves were in after 0.5 s). It waits for the source to be open */
      var ms = new MS(), sb = null, buf = null, open = false; ou = URL.createObjectURL(ms);
      var go = function () {
        if (failed || !open || !buf || sb) return;
        var c = new Uint8Array(buf), t = '';   // (the codec from the clip's own avcC, in its moov at the front)
        for (var i = 4; i + 8 < c.length && i < 65536; i++) if (c[i] == 97 && c[i + 1] == 118 && c[i + 2] == 99 && c[i + 3] == 67) { t = 'video/mp4; codecs="avc1.' + [5, 6, 7].map(function (k) { return ('0' + c[i + k].toString(16)).slice(-2); }).join('') + '"'; break; }
        if (!t || !MS.isTypeSupported(t)) { plain(); return; }
        try {
          /* the head first (the moov, the index and the fragments of the first second, about 20 KB: what the first frame
             needs), the rest once it is in: WebKit took 4 s to take in the whole 300 KB while the world booted */
          var d = new DataView(buf), at = 0, n = 0, rest = null;
          while (at + 8 <= buf.byteLength && n < 16) { var z = d.getUint32(at); if (z < 8) break; if (d.getUint32(at + 4) == 0x6d646174) n += 2; at += z; }   // (8 moof + mdat pairs: 32 samples)
          rest = at < buf.byteLength ? buf.slice(at) : null;
          sb = ms.addSourceBuffer(t);
          sb.addEventListener('updateend', function () { try { if (rest) { var r = rest; rest = null; sb.appendBuffer(r); window.__cp = 'mse: head in'; } else if (ms.readyState == 'open') { ms.endOfStream(); window.__cp = 'mse: whole (' + (window.ManagedMediaSource ? 'Managed' : '') + 'MediaSource)'; } } catch (e) { plain(); } });
          sb.addEventListener('error', plain);
          sb.appendBuffer(buf.slice(0, at));
        } catch (e) { plain(); }
      };
      ms.addEventListener('sourceopen', function () { open = true; URL.revokeObjectURL(ou); go(); });
      fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (b) { if (!b) { plain(); return; } buf = b; go(); }, plain);
      v.disableRemotePlayback = true; v.setAttribute('src', ou);
    } catch (e) { failed = false; ou = ''; plain(); }
  } else v.setAttribute('src', url);
  /* play from the first frame, once the page is laid out (iOS WebKit refused a play() at parse time, before layout: the
     iOS Simulator's clip check, 2026-12-26); world.js asks again if this one was refused */
  requestAnimationFrame(function () {
    play();
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(function () { shown = true; if (v.getAttribute('src')) v.classList.add('on'); });
  });
})();

/* BENCH (never to land; the Android lane, 2026-12-28): a readout, the last pre in the body (the lab's WebView reads it)
   and on screen (Chrome's accessibility, or the screenshots): the browser, the context's extensions (the world's mark),
   the clip's first presented frame, and before the world shows: its longest gaps between presented frames (what the
   visitor sees stand), its stands by its own clock (each gap less its mediaTime advance), the page's long tasks */
(function () {
  var v = document.querySelector('video.clip'), c = document.querySelector('canvas.sky');
  if (!v || !document.body) return;
  var pre = document.createElement('pre'); pre.setAttribute('aria-hidden', 'false');
  pre.style.cssText = 'position:fixed;left:0;top:0;z-index:99;margin:0;padding:2px 4px;font:9px/1.2 monospace;color:#fff;background:#000;white-space:pre-wrap;word-break:break-all;max-width:100vw;box-sizing:border-box;pointer-events:none';
  document.body.appendChild(pre);
  var ua = navigator.userAgent || '', br = (ua.match(/(?:Chrome|SamsungBrowser|Firefox|Version|Edg)\/[\d.]+/g) || []).join(' ') + (/; wv\)/.test(ua) ? ' (WebView)' : '');
  /* each callback: the frames presented since the last (presentedFrames) over the time between their presentations
     (presentationTime, the compositor's, not this callback's: a long task on the page delays the callback, not the
     video), so a gap is a frame that stood on screen; a stand is a gap less the clip's own advance over it */
  var first = -1, lastT = -1, lastP = 0, lastF = 0, lastM = 0, n = 0, shown = -1, gaps = [], cbg = { max: 0, at: 0 }, B = { lag: 0, lagMax: 0, lagAt: 0 }, lt = { max: 0, sum: 0, n: 0 };
  function cb(now, md) {
    var pt = md.presentationTime || now, pf = md.presentedFrames || 0;
    if (first < 0) first = now;   /* (the callback's own clock: Safari's presentationTime through ManagedMediaSource came negative on the Intel Mac runner, 52291219639, and every frame was taken for the first) */
    else if (shown < 0) {
      var dn = Math.max(1, pf - lastF), gap = (pt - lastP) / dn, st = (pt - lastP) - (md.mediaTime - lastM) * 1000;
      if (gap > 100) gaps.push([Math.round(gap), Math.round(lastP), dn]);
      if (st > 50) { B.lag += st; if (st > B.lagMax) { B.lagMax = st; B.lagAt = lastP; } }
      if (now - lastT > cbg.max) { cbg.max = now - lastT; cbg.at = lastT; }
    }
    lastT = now; lastP = pt; lastF = pf; lastM = md.mediaTime; n++;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(cb);
  }
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(cb);
  else (function look() { var ct = v.currentTime; if (ct !== lastM || first < 0 && ct > 0) cb(performance.now(), { mediaTime: ct, presentedFrames: n + 1 }); requestAnimationFrame(look); })();   // (no rVFC: the clip's time read each frame, main-thread bound)
  var raf = { last: 0, max: 0, at: 0, n100: 0 };
  (function tick(t) { if (raf.last && (shown < 0 || raf.last < shown)) { /* (the gap the show ends counts too: the show's own long task, 52276245290) */ var d = t - raf.last; if (d > raf.max) { raf.max = d; raf.at = raf.last; } if (d > 100) raf.n100++; } raf.last = t; if (shown < 0) requestAnimationFrame(tick); })(0);
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (shown >= 0 && e.startTime > shown) return; lt.n++; lt.sum += e.duration; if (e.duration > lt.max) { lt.max = e.duration; lt.at = e.startTime; } }); }).observe({ type: 'longtask', buffered: true }); } catch (e) { lt.n = -1; }
  if (c) new MutationObserver(function () { if (shown < 0 && c.classList.contains('on')) { shown = performance.now(); draw(); } }).observe(c, { attributes: true, attributeFilter: ['class'] });
  var R = Math.round;
  function draw() {
    var m = window.__bm || [], q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null, i, top = gaps.slice().sort(function (a, b) { return b[0] - a[0]; });
    var sum = 0; for (i = 0; i < gaps.length; i++) sum += gaps[i][0];
    var t = 'PREVIEW android-clip bench, clip ' + (window.__cp || '-') + '\n' + br + ', memory ' + (navigator.deviceMemory || '?') + ' GB, ' + (navigator.hardwareConcurrency || '?') + ' cores, ' + innerWidth + 'x' + innerHeight + '\n';
    for (i = 0; i < m.length; i++) if (/^ext:/.test(m[i][0])) t += m[i][0] + '\n';
    t += 'clip first frame ' + (first < 0 ? '-' : R(first)) + ' ms, frames ' + n + (q ? ' (decoded ' + q.totalVideoFrames + ', dropped ' + q.droppedVideoFrames + ')' : '') + '\n';
    t += 'before the show: longest gap ' + (top[0] ? top[0][0] + ' ms at ' + top[0][1] : '-') + '; gaps over 100 ms: ' + gaps.length + ', ' + R(sum) + ' ms\n';
    t += 'gaps (ms@at, frames): ' + top.slice(0, 6).map(function (g) { return g[0] + '@' + g[1] + (g[2] > 1 ? '/' + g[2] : ''); }).join(' ') + '\n';
    t += 'callbacks\' longest gap ' + R(cbg.max) + ' at ' + R(cbg.at) + '\n';
    t += 'stands by the clip\'s clock: ' + R(B.lag) + ' ms, longest ' + R(B.lagMax) + ' at ' + R(B.lagAt) + '\n';
    t += 'frames (rAF) before the show: longest gap ' + R(raf.max) + ' at ' + R(raf.at) + ', ' + raf.n100 + ' over 100 ms\n';
    t += 'long tasks before the show: ' + (lt.n < 0 ? 'not observed' : lt.n + ', ' + R(lt.sum) + ' ms, longest ' + R(lt.max) + (lt.at ? ' at ' + R(lt.at) : '')) + '\n';
    t += (shown < 0 ? 'world not shown' : 'WORLD SHOWN ' + R(shown) + ' ms') + '\n';
    t += 'video: ready ' + v.readyState + ', network ' + v.networkState + ', paused ' + v.paused + ', src ' + (v.getAttribute('src') ? 'set' : 'none') + (v.error ? ', error ' + v.error.code : '') + '\nE ' + (window.__ev || []).join('\nE ') + '\n';
    for (i = 0; i < m.length; i++) if (!/^ext:/.test(m[i][0])) t += 'M ' + R(m[i][1]) + ' ' + m[i][0] + '\n';
    pre.textContent = t;
  }
  setInterval(draw, 500); draw();
})();

/* /work's ink follows the scroll with some weight (the owner, 2026-12-23: "should keep going a bit when the page stops
   scrolling depending how fast/strong u scrolled"). The stylesheet's sweep gives the place the scroll asks for; the
   ink closes in on it at its own pace, so the faster the page went the farther it still has to run when the page stops:
   gently over the last stretch, and never over 45 of its letters' em a second (about 4 lines on a phone: 36 was
   "too fast overall" mended a little far, "slightly faster", 2026-12-24). It never leaves the window's middle, and once there the stylesheet's own value holds. Where the sweep does
   not run (reduced motion, no scroll timelines) there is no animation, and this does nothing. docs/js.md */
(function () {
  var rest = document.querySelector('.paper .rest'), at = null, last = 0, on = false, seen = null;
  if (!rest || !rest.getAnimations) return;
  function goal() {
    var a = rest.getAnimations()[0], p = a && a.effect ? a.effect.getComputedTiming().progress : null;
    return (seen = typeof p === 'number' ? p : a && on ? seen : null);   /* (WebKit has none for a frame as the page leaves its end) */
  }
  function step(t) {
    var g = goal(), box = rest.getBoundingClientRect(), h = box.height, v = innerHeight;
    var em = parseFloat(getComputedStyle(rest).fontSize), dt = last ? Math.min(t - last, 100) : 16, gap;
    if (g !== null && at !== null) {
      gap = g - at;
      at += gap * Math.min(1, dt / (360 + Math.abs(gap) * h * box.width * 1000 / (45 * em * em)));
      at = Math.max(Math.min(g, (v * .34 - box.top) / h), Math.min(at, Math.max(g, (v * .66 - box.top) / h)));
    } else at = g;
    last = t;
    on = g !== null && at !== null && Math.abs(at - g) * h > .15;
    if (on) {
      rest.style.setProperty('--work-p', String(at), 'important');
      requestAnimationFrame(step);
    } else {
      at = g;
      rest.style.removeProperty('--work-p');
    }
  }
  requestAnimationFrame(function () { requestAnimationFrame(function () { if (at === null) at = goal(); }); });
  addEventListener('scroll', function () {
    if (!on) { on = true; last = 0; requestAnimationFrame(step); }
  }, { passive: true });
})();
