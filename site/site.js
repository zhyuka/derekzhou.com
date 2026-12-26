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
  function plain() { if (failed) return; failed = true; if (!shown) { v.setAttribute('src', url); play(); } }
  /* (the iOS Simulator's clip check, 2026-12-26) the codec asked before the source is attached: a fall back to the plain
     address after world.js has asked the video to play aborts that ask, and world.js then drops the clip as never shown */
  if (MS && window.fetch && MS.isTypeSupported && MS.isTypeSupported('video/mp4; codecs="avc1.42c032"') && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))) {
    try {
      /* the fetch starts at once, beside the source's opening (a fetch begun only once it opened came 4 s after live's
         first frame on the Simulator); its bytes wait in q until the source is open and the codec read */
      var ms = new MS(), ou = URL.createObjectURL(ms), sb = null, q = [], end = false, open = false, type = '', head = null;
      var pump = function () {
        if (failed) return;
        if (!sb && open && type) { try { sb = ms.addSourceBuffer(type); sb.addEventListener('updateend', pump); sb.addEventListener('error', plain); } catch (e) { plain(); return; } }
        if (!sb || sb.updating) return;
        if (q.length) { try { sb.appendBuffer(q.shift()); } catch (e) { plain(); } } else if (end && ms.readyState == 'open') { try { ms.endOfStream(); } catch (e) {} }
      };
      setTimeout(function () { if (!open) plain(); }, 2000);   // (a source that never opens: the plain address)
      ms.addEventListener('sourceopen', function () { open = true; URL.revokeObjectURL(ou); pump(); });
      fetch(url).then(function (r) {
        if (!r.ok || !r.body) { plain(); return; }
        var rd = r.body.getReader();
        (function next() {
          rd.read().then(function (x) {
            if (failed) { rd.cancel(); return; }
            if (x.done) { end = true; pump(); return; }
            var c = x.value;
            if (!type) {   // (the codec from the clip's own avcC, in its moov at the front)
              if (head) { var j = new Uint8Array(head.length + c.length); j.set(head); j.set(c, head.length); head = j; } else head = c;
              for (var i = 4; i + 8 < head.length; i++) if (head[i] == 97 && head[i + 1] == 118 && head[i + 2] == 99 && head[i + 3] == 67) { type = 'video/mp4; codecs="avc1.' + [5, 6, 7].map(function (k) { return ('0' + head[i + k].toString(16)).slice(-2); }).join('') + '"'; break; }
              if (!type && head.length >= 65536) { plain(); return; }
              if (type && !MS.isTypeSupported(type)) { plain(); return; }
            }
            q.push(c); pump(); next();
          }, plain);
        })();
      }, plain);
      v.disableRemotePlayback = true; v.setAttribute('src', ou);
    } catch (e) { failed = false; plain(); }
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
