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
  if (typeof navigator == 'object' && /Android/.test(navigator.userAgent || '')) document.documentElement.style.removeProperty('--clip');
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
  var url = m[1] + '.mp4', MS = /** @type {any} */ (window).ManagedMediaSource, ua = navigator.userAgent || '', shown = false, failed = false;
  v.muted = true;
  function play() { var p = null; try { p = v.play(); } catch (e) { return; } if (p && p.catch) p.catch(function () {}); }   // (no autoplay: the still stays; world.js finds the video not playing)
  var ou = '';
  function plain() { if (failed) return; failed = true; if (!shown && (!ou || v.getAttribute('src') == ou)) { v.setAttribute('src', url); play(); } }   // (never once world.js has dropped the clip: it took the source away)
  /* (the iOS Simulator's clip check, 2026-12-26) the codec asked before the source is attached: a fall back to the plain
     address after world.js has asked the video to play aborts that ask, and world.js then drops the clip as never shown */
  if (MS && window.fetch && MS.isTypeSupported && MS.isTypeSupported('video/mp4; codecs="avc1.42c032"') && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))) {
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
          sb.addEventListener('updateend', function () { try { if (rest) { var r = rest; rest = null; sb.appendBuffer(r); } else if (ms.readyState == 'open') ms.endOfStream(); } catch (e) { plain(); } });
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

/* /work's ink follows the scroll with some weight (the owner, 2026-12-23: "should keep going a bit when the page stops
   scrolling depending how fast/strong u scrolled"). The stylesheet's sweep gives the place the scroll asks for; the
   ink closes in on it at its own pace, so the faster the page went the farther it still has to run when the page stops:
   gently over the last stretch, and never over 45 of its letters' em a second (about 4 lines on a phone: 36 was
   "too fast overall" mended a little far, "slightly faster", 2026-12-24). It never leaves the window's middle, and once there the stylesheet's own value holds. Where the sweep does
   not run (reduced motion, no scroll timelines) there is no animation, and this does nothing. docs/js.md
   (2026-12-28, the page lane) What a step reads of the page (the animation, the prose's box, the window's height, the
   type) it reads in the scroll's own event, which comes before the frame's animations move the sweep, so the style is
   still clean and the reads cost nothing; read in the frame's callback, after the sweep had moved, they made the browser
   work the page's style out a second time every frame (390x844 at 3x, the CPU slowed 4x: a slow drag at 30 fps, 60
   without). The page holds still between its scroll events, so the values are the frame's own: equal to reads made in
   the step, every frame of 1,290 at three windows (test/unit/work.mjs keeps the step free of them). */
(function () {
  var rest = document.querySelector('.paper .rest'), at = null, last = 0, on = false, seen = null, anim = null, box = null, v = 0, em = 0;
  if (!rest || !rest.getAnimations) return;
  function goal() {
    var a = anim, p = a && a.effect ? a.effect.getComputedTiming().progress : null;
    return (seen = typeof p === 'number' ? p : a && on ? seen : null);   /* (WebKit has none for a frame as the page leaves its end) */
  }
  function read() {
    anim = rest.getAnimations()[0]; box = rest.getBoundingClientRect(); v = innerHeight; em = parseFloat(getComputedStyle(rest).fontSize);
  }
  function step(t) {
    var g = goal(), h = box.height, dt = last ? Math.min(t - last, 100) : 16, gap;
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
  requestAnimationFrame(function () { requestAnimationFrame(function () { if (at === null) { anim = rest.getAnimations()[0]; at = goal(); } }); });
  addEventListener('scroll', function () {
    read();
    if (!on) { on = true; last = 0; requestAnimationFrame(step); }
  }, { passive: true });
})();
