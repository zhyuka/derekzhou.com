// SCRATCH (the clip probe, never shipped): the clip fetched whole and played from a blob: URL, since the *.pages.dev
// preview answers a Range request with 200 (derekzhou.com answers 206), and iOS Safari will not play a video without
// byte ranges
(function () {
  var v = document.querySelector('video.labclip');
  if (!v) return;
  fetch(v.getAttribute('data-src')).then(function (r) { return r.blob(); }).then(function (b) {
    v.src = URL.createObjectURL(b); v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {});
  });
})();
