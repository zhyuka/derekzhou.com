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
   the set is kept. docs/world.md, THE CLIP */
(function () {
  var v = document.querySelector('video');
  if (!v) return;
  var m = /"(\/assets\/clip\/(?:[0-9a-f]{8}\/)?[a-z]+-\d+-\d+x\d+)"/.exec(document.documentElement.style.getPropertyValue('--clip') || '');
  if (!m || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  v.muted = true; v.setAttribute('src', m[1] + '.mp4');
  /* play from the first frame, once the page is laid out (iOS WebKit refused a play() at parse time, before layout: the
     iOS Simulator's clip check, 2026-12-26); world.js asks again if this one was refused */
  requestAnimationFrame(function () {
    var p = null; try { p = v.play(); } catch (e) { return; }
    if (p && p.catch) p.catch(function () {});   // (no autoplay: the still stays; world.js finds the video not playing)
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(function () { if (v.getAttribute('src')) v.classList.add('on'); });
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
