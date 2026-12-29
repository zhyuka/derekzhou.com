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
      var ms = new MS(), sb = null, c = new Uint8Array(0), n = 0, end = 0, cut = 0, head = 0, frags = 0, put = 0, fa = 0, len = 0, done = false, open = false; ou = URL.createObjectURL(ms);
      var take = function (b) {
        if (n + b.length > c.length) { var g = new Uint8Array(Math.max(2 * c.length, n + b.length)); g.set(c.subarray(0, n)); c = g; }
        c.set(b, n); n += b.length;
        for (var z; end + 8 <= n && (z = (c[end] << 24 | c[end + 1] << 16 | c[end + 2] << 8 | c[end + 3]) >>> 0) >= 8 && end + z <= n;) {
          var b0 = end; end += z;
          if (c[b0 + 4] == 109 && c[b0 + 5] == 100 && c[b0 + 6] == 97 && c[b0 + 7] == 116) { cut = end; if (++frags == 8) head = end; }
          else if (c[b0 + 4] == 115 && c[b0 + 5] == 105 && c[b0 + 6] == 100 && c[b0 + 7] == 120 && z >= 52) { var d = new DataView(c.buffer, c.byteOffset + b0, z), k = c[b0 + 8] ? 40 : 32, w = 0; for (var j = d.getUint16(k - 2); j--;) w += d.getUint32(k + 12 * j + 4); len = w / d.getUint32(16); }
        }
      };
      var go = function () {
        if (failed || !open || (sb && sb.updating) || (!head && !done)) return;
        try {
          if (!sb) {
            var t = '';
            for (var i = 4; i + 8 < n && i < 65536; i++) if (c[i] == 97 && c[i + 1] == 118 && c[i + 2] == 99 && c[i + 3] == 67) { t = 'video/mp4; codecs="avc1.' + [5, 6, 7].map(function (k) { return ('0' + c[i + k].toString(16)).slice(-2); }).join('') + '"'; break; }
            if (!t || !MS.isTypeSupported(t)) { plain(); return; }
            sb = ms.addSourceBuffer(t);
            if (len > 0) try { ms.duration = len; } catch (e) {}
            sb.addEventListener('updateend', go);
            sb.addEventListener('error', plain);
          }
          var to = !put ? head || n : done ? n : frags - fa >= 8 && sb.buffered.length && sb.buffered.end(sb.buffered.length - 1) - v.currentTime < .7 ? cut : put;
          if (to > put) { sb.appendBuffer(c.subarray(put, to)); fa = to == head ? 8 : frags; put = to; } else if (done && ms.readyState == 'open') ms.endOfStream();
        } catch (e) { plain(); }
      };
      ms.addEventListener('sourceopen', function () { open = true; URL.revokeObjectURL(ou); go(); });
      fetch(url).then(function (r) {
        if (!r.ok) { plain(); return; }
        var rd = r.body && r.body.getReader ? r.body.getReader() : null;
        if (!rd) return r.arrayBuffer().then(function (b) { take(new Uint8Array(b)); done = true; go(); });
        c = new Uint8Array(+r.headers.get('content-length') || 0);
        return (function next() { return rd.read().then(function (x) { if (failed) { rd.cancel(); return; } if (x.done) done = true; else take(x.value); go(); return x.done || next(); }); })();
      }).then(null, plain);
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
