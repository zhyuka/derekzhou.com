/* Email obfuscation */
(function () {
  var user = 'hello';
  var domain = 'derekzhou.com';
  var link = document.getElementById('email-link');
  if (link) {
    link.href = 'mailto:' + user + '@' + domain;
  }
})();

/* /work's ink follows the scroll with some weight (the owner, 2026-12-23: "should keep going a bit when the page stops
   scrolling depending how fast/strong u scrolled"). The stylesheet's sweep gives the place the scroll asks for; the
   ink closes in on it, half a second behind, so the faster the page went the farther it still has to run when the page
   stops. It never leaves the window's middle, and once there the stylesheet's own value holds. Where the sweep does
   not run (reduced motion, no scroll timelines) there is no animation, and this does nothing. docs/js.md */
(function () {
  var rest = document.querySelector('.paper .rest'), at = null, last = 0, on = false;
  if (!rest || !rest.getAnimations) return;
  function goal() {
    var a = rest.getAnimations()[0], p = a && a.effect ? a.effect.getComputedTiming().progress : null;
    return typeof p === 'number' ? p : null;
  }
  function step(t) {
    var g = goal(), box = rest.getBoundingClientRect(), h = box.height, v = innerHeight;
    if (g !== null && at !== null) {
      at = g + (at - g) * Math.exp((last ? Math.max(last - t, -100) : -16) / 500);
      at = Math.max(Math.min(g, (v * .22 - box.top) / h), Math.min(at, Math.max(g, (v * .78 - box.top) / h)));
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
