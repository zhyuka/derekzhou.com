(function () {
  var user = 'hello';
  var domain = 'derekzhou.com';
  var link = document.getElementById('email-link');
  if (link) {
    link.href = 'mailto:' + user + '@' + domain;
  }
})();

(function () {
  if (typeof navigator == 'object' && /Android/.test(navigator.userAgent || '')) document.documentElement.style.removeProperty('--clip');
})();

(function () {
  var v = document.querySelector('video');
  if (!v) return;
  var m = /"(\/assets\/clip\/(?:[0-9a-f]{8}\/)?[a-z]+-\d+-\d+x\d+)"/.exec(document.documentElement.style.getPropertyValue('--clip') || '');
  if (!m || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var url = m[1] + '.mp4', MS = (window).ManagedMediaSource, ua = navigator.userAgent || '', shown = false, failed = false;
  v.muted = true;
  function play() { var p = null; try { p = v.play(); } catch (e) { return; } if (p && p.catch) p.catch(function () {}); }
  var ou = '';
  function plain() { if (failed) return; failed = true; if (!shown && (!ou || v.getAttribute('src') == ou)) { v.setAttribute('src', url); play(); } }
  if (MS && window.fetch && MS.isTypeSupported && MS.isTypeSupported('video/mp4; codecs="avc1.42c032"') && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))) {
    try {
      var ms = new MS(), sb = null, buf = null, open = false; ou = URL.createObjectURL(ms);
      var go = function () {
        if (failed || !open || !buf || sb) return;
        var c = new Uint8Array(buf), t = '';
        for (var i = 4; i + 8 < c.length && i < 65536; i++) if (c[i] == 97 && c[i + 1] == 118 && c[i + 2] == 99 && c[i + 3] == 67) { t = 'video/mp4; codecs="avc1.' + [5, 6, 7].map(function (k) { return ('0' + c[i + k].toString(16)).slice(-2); }).join('') + '"'; break; }
        if (!t || !MS.isTypeSupported(t)) { plain(); return; }
        try {
          var d = new DataView(buf), at = 0, n = 0, rest = null;
          while (at + 8 <= buf.byteLength && n < 16) { var z = d.getUint32(at); if (z < 8) break; if (d.getUint32(at + 4) == 0x6d646174) n += 2; at += z; }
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
  requestAnimationFrame(function () {
    play();
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(function () { shown = true; if (v.getAttribute('src')) v.classList.add('on'); });
  });
})();

(function () {
  var rest = document.querySelector('.paper .rest'), at = null, last = 0, on = false, seen = null, anim = null, box = null, v = 0, em = 0;
  if (!rest || !rest.getAnimations) return;
  function goal() {
    var a = anim, p = a && a.effect ? a.effect.getComputedTiming().progress : null;
    return (seen = typeof p === 'number' ? p : a && on ? seen : null);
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
