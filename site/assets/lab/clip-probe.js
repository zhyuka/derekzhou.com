// SCRATCH (the clip probe, never shipped): the clip fetched whole and played from a blob: URL, since the *.pages.dev
// preview answers a Range request with 200 (derekzhou.com answers 206), and iOS Safari will not play a video without
// byte ranges; elsewhere (Chrome on Android) straight from its URL, so its first frame is not held up by the fetch.
// (2026-12-24, the hub: real Chrome on the A15, read from the screen) a readout printed on the page, which the lab reads
// from the screen: KHR_parallel_shader_compile, the clip's first frame, its longest gap between presented frames before
// and after the world shows, and when it shows (canvas.sky.on).
(function () {
  var v = document.querySelector('video.labclip');
  if (!v) return;
  var t0 = performance.timeOrigin ? 0 : 0, first = -1, last = -1, n = 0, gapBoot = 0, gapAfter = 0, shown = -1, khr = '?';
  try { var g = document.createElement('canvas').getContext('webgl2'); khr = g ? (g.getExtension('KHR_parallel_shader_compile') ? 'yes' : 'no') : 'no webgl2'; } catch (e) { khr = 'error'; }
  var box = document.createElement('div');
  box.style.position = 'fixed'; box.style.left = '4px'; box.style.top = '4px'; box.style.zIndex = '9'; box.style.font = '9px monospace';
  box.style.color = '#fff'; box.style.background = '#000'; box.style.padding = '2px 4px'; box.style.whiteSpace = 'pre';
  document.body.appendChild(box);
  function boot() {   // (the world's boot in and about the longest gap: its marks, and its slices over 40 ms or in the gap)
    var a = gapAt - 50, b = gapAt + gapBoot + 50, out = '', m = window.__bm || [], sl = window.__bs || [], i, n = 0;
    for (i = 0; i < m.length; i++) out += '\nM ' + Math.round(m[i][1]) + ' ' + m[i][0];
    for (i = 0; i < sl.length && n < 14; i++) if (sl[i][1] > 40 || (sl[i][0] + sl[i][1] > a && sl[i][0] < b)) { out += '\nS ' + sl[i][0] + ' +' + sl[i][1] + ' ' + sl[i][2]; n++; }
    return out;
  }
  function draw() {
    box.textContent = 'PREVIEW clip probe\nKHR_parallel_shader_compile ' + khr + '\nclip first frame ' + (first < 0 ? '-' : Math.round(first)) +
      ' ms, frames ' + n + '\nlongest gap before the show ' + Math.round(gapBoot) + ' ms, after ' + Math.round(gapAfter) + ' ms\n' +
      (shown < 0 ? 'world not shown' : 'WORLD SHOWN ' + Math.round(shown) + ' ms') + '\nthe gap from ' + Math.round(gapAt) + ' ms' + boot();
  }
  var gapAt = 0;
  function frame(now) {
    if (first < 0) first = now; else { var gp = now - last; if (shown < 0) { if (gp > gapBoot) gapAt = last; gapBoot = Math.max(gapBoot, gp); } else gapAfter = Math.max(gapAfter, gp); }
    last = now; n++;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(frame);
  }
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(frame);
  setInterval(function () { var c = document.querySelector('canvas.sky'); if (shown < 0 && c && c.classList.contains('on')) shown = performance.now(); draw(); }, 100);
  draw();
  var play = function () { v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); };
  if (/Android/.test(navigator.userAgent)) { v.src = v.getAttribute('data-src'); play(); return; }
  fetch(v.getAttribute('data-src')).then(function (r) { return r.blob(); }).then(function (b) { v.src = URL.createObjectURL(b); play(); });
})();
