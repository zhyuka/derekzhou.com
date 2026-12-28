(function () {
  'use strict';
  function clockNow() { return performance.now(); }
  var EVAL0 = clockNow();
  var root = document.documentElement;
  var SKYTOP = { dawn: '#173a63', day: '#173a63', rain: '#5f3d62', sunset: '#5f3d62', dusk: '#38396a', night: '#17234f' };
  var SKYTOPW = { dawn: '#173b65', day: '#173b65', rain: '#603e63', sunset: '#603e63', dusk: '#3b3a6c', night: '#1b2552' };
  function wideWin() { try { if (window.matchMedia) return window.matchMedia('(min-aspect-ratio: 6/5)').matches; } catch (e) { } return window.innerWidth * 5 >= window.innerHeight * 6; }
  function stillTop(g) { return (wideWin() ? SKYTOPW : SKYTOP)[g]; }
  var THEME0 = document.querySelector('meta[name="theme-color"]'), TOP0 = stillTop(root.getAttribute('data-sky'));
  if (THEME0 && TOP0 && document.querySelector('canvas.sky')) THEME0.setAttribute('content', TOP0);
  var canvas = (document.querySelector('canvas.sky'));
  if (!canvas || typeof WebGL2RenderingContext === 'undefined') return;

  function attr(n) { return root.getAttribute(n); }
  var OPT = { realm: null, seed: null, t: null, ss: null, still: false, dev: false, dur: null, nogov: false, dtmax: null, order: null,
    sw: null, cvs: null, skyScene: null, skyNext: null, skyDt: null };
  var HOUR = attr('data-sky') || 'day';

