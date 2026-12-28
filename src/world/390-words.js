  var WORDS = new Float32Array(24), WORDCOL = null;
  var WLINES = new Float32Array(32);
  var wordEls = { name: document.querySelector('h1'), bio: document.querySelector('.words'), credit: document.querySelector('.credit'), links: document.querySelectorAll('footer a') };
  var nameSvg = wordEls.name ? wordEls.name.querySelector('svg') : null, namePath = nameSvg ? nameSvg.querySelector('path') : null, NAMEBB = null;
  function nameInk(cr, k) {
    try {
      var vb = nameSvg.viewBox && nameSvg.viewBox.baseVal, r = nameSvg.getBoundingClientRect();
      if (!vb || !vb.width || !vb.height || r.width < 1 || r.height < 1) return false;
      if (!NAMEBB) { var b = namePath.getBBox(); if (!b || !b.width) return false; NAMEBB = [b.x, b.y, b.width, b.height]; }
      var s = Math.min(r.width / vb.width, r.height / vb.height), ox = r.left + (r.width - vb.width * s) / 2, oy = r.top + (r.height - vb.height * s) / 2;
      WORDS[0] = (ox + (NAMEBB[0] - vb.x) * s - cr.left) * k; WORDS[1] = (oy + (NAMEBB[1] - vb.y) * s - cr.top) * k;
      WORDS[2] = (ox + (NAMEBB[0] + NAMEBB[2] - vb.x) * s - cr.left) * k; WORDS[3] = (oy + (NAMEBB[1] + NAMEBB[3] - vb.y) * s - cr.top) * k;
      HW.nvb = [(ox - vb.x * s - cr.left) * k, (oy - vb.y * s - cr.top) * k, s * k];
      return true;
    } catch (e) { return false; }
  }
  function measureWords() {
    var cr = canvas.getBoundingClientRect(), k = OUT.w / Math.max(cr.width, 1);
    WORDSIH = window.innerHeight;
    function box(el, i) {
      if (!el) { WORDS[i * 4] = 0; WORDS[i * 4 + 1] = 0; WORDS[i * 4 + 2] = 0; WORDS[i * 4 + 3] = 0; return; }
      var b = el.getBoundingClientRect();
      WORDS[i * 4] = (b.left - cr.left) * k; WORDS[i * 4 + 1] = (b.top - cr.top) * k; WORDS[i * 4 + 2] = (b.right - cr.left) * k; WORDS[i * 4 + 3] = (b.bottom - cr.top) * k;
    }
    if (!(namePath && nameInk(cr, k))) box(wordEls.name, 0);
    box(wordEls.bio, 1); box(wordEls.credit, 2); box(wordEls.links[0], 3); box(wordEls.links[1], 4); box(wordEls.links[2], 5);
    var ls = wordEls.bio && wordEls.bio.firstElementChild, LR = ls ? ls.getClientRects() : [], i;
    for (i = 0; i < 8; i++) { var q = i < LR.length ? LR[i] : null; WLINES[4 * i] = q ? (q.left - cr.left) * k : 0; WLINES[4 * i + 1] = q ? (q.top - cr.top) * k : 0; WLINES[4 * i + 2] = q ? (q.right - cr.left) * k : 0; WLINES[4 * i + 3] = q ? (q.bottom - cr.top) * k : 0; }
  }
  var WORDSETS = { light: { text: '#fdfcf7', dimmed: '#ebeffa', focus: '#f4e2b0', selection: '#3b3f55' } }, INK = 'light';
  function agL2s(c) { return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function setWords(kind) {
    if (WORDCOL === kind) return;
    if (REC && WORDCOL !== null) { REC.flips.push([+SIM.t.toFixed(2), WORDCOL + '>' + kind, 'root', SKYI.id]); if (REC.firstFlip === null && REC.dissolveEnd > 0) REC.firstFlip = +((clockNow() - REC.dissolveEnd) / 1000).toFixed(2); }
    WORDCOL = kind;
    var W = WORDSETS[kind], s = root.style;
    s.setProperty('--color-text', W.text); s.setProperty('--color-selection', W.selection);
    s.setProperty('--color-dimmed', W.dimmed); s.setProperty('--color-focus', W.focus);
  }
  function clearWords() { WORDCOL = null; ['--color-text', '--color-dimmed', '--color-focus', '--color-selection'].forEach(function (p) { root.style.removeProperty(p); }); }

