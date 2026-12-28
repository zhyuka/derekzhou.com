(function () {
  'use strict';

  var button = document.getElementById('sound');
  if (!button || !window.AudioContext || !window.Promise || !window.fetch) return;

  var SHEET = '/assets/sound/notes-4.mp3';
  var ON_FADE = 4;
  var OFF_FADE = 1.5;
  var BPS = 12000;
  var ctx = null, level = null, loading = null, first = null, sc = null, score = null, on = false, timer = 0;

  button.hidden = false;
  button.addEventListener('click', function () { if (on) stop(); else start(); });

  function start() {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      var opt = ({ latencyHint: 'playback', sampleRate: 24000 });
      for (var k = 0; k < 2 && !ctx; k++) { try { ctx = new AudioContext(opt); } catch (e) { delete opt.sampleRate; } }
      if (!ctx) return;
      level = ctx.createGain(); level.gain.value = 0; level.connect(ctx.destination);
    }
    if (!loading) {
      if (!sc && window.SCORE) painted(function () { if (!sc && window.SCORE) sc = window.SCORE.play(ctx, level, null, true); });
      var got = (null); first = new Promise(function (ok) { got = ok; });
      loading = load(function (b, up) { if (!sc) { if (!window.SCORE) throw new Error('no score'); sc = window.SCORE.play(ctx, level, null, true); } sc.more(b, up); got(); });
      loading.catch(function () { loading = null; });
    }
    on = true; mark();
    clearTimeout(timer);
    var late = setTimeout(off, 3000);
    ctx.resume().then(function () { clearTimeout(late); }, off);
    loading.catch(off);
    Promise.race([first, loading]).then(function () {
      if (!score) {
        var s = sc;
        score = s.ready.then(function () {
          s.tick(ctx.currentTime);
          setInterval(function () { s.tick(ctx.currentTime); }, 500);
        });
        score.catch(function () { score = null; });
      }
      return score;
    }).then(function () { if (on) ramp(1, ON_FADE); }).catch(off);
  }
  function load(give) {
    return fetch(SHEET).then(function (r) {
      if (!r.ok) throw new Error((r.status));
      var cuts = window.SCORE ? window.SCORE.cuts.map(function (t) { return Math.ceil((t + 0.5) * BPS) + 2048; }) : [], rd = r.body && r.body.getReader && cuts.length ? r.body.getReader() : null;
      if (!rd) return r.arrayBuffer().then(decode).then(function (b) { give(b); });
      var parts = ([]), n = 0, k = 0;
      function join() { var a = new Uint8Array(n), o = 0; parts.forEach(function (p) { a.set(p, o); o += p.length; }); parts = [a]; return a; }
      function next() {
        return rd.read().then(function (x) {
          if (x.done) return decode(join().buffer).then(function (b) { give(b); });
          parts.push(x.value); n += x.value.length;
          for (; k < cuts.length && n >= cuts[k]; k++) decode(join().slice().buffer).then(function (b) { give(b, b.duration - 0.5); }, function () { });
          return next();
        });
      }
      return next();
    });
  }
  function painted(f) { requestAnimationFrame(function () { setTimeout(f, 0); }); }
  function decode(a) { return new Promise(function (ok, no) { ctx.decodeAudioData(a, ok, no); }); }
  function stop() {
    on = false; mark();
    ramp(0, OFF_FADE);
    clearTimeout(timer);
    timer = setTimeout(function () { if (!on && ctx) ctx.suspend(); }, OFF_FADE * 1000 + 100);
  }
  function off() { if (on) stop(); }
  function ramp(to, s) {
    var p = level.gain, t = ctx.currentTime;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
    p.linearRampToValueAtTime(to, t + s);
  }
  function mark() { button.setAttribute('aria-pressed', on ? 'true' : 'false'); }
})();
