'use strict';
// bake-page.js (tools/gpu): what the stills' bake (bake-stills.js) and the clips' (bake-clips.js) share, so a clip's first
// frame is the still's own: the page's init script (the clock faked and frozen in a frame, requestAnimationFrame driven
// at a fixed interval, the opening's entropy, the GPU's name, fences and parallel compiles reported done, the drawing
// buffer preserved) and the headed llvmpipe launch (--mesa). Moved here word for word from bake-stills.js.
function init(j, SETTLE, SKYH) {
  const [, , , , mem, gpu] = j.W, h = SKYH[j.sky], epoch = Date.UTC(2026, 9, 29, 0, 0, 0) + Math.round(h * 3600000);
  return `(() => {
  const EPOCH = ${epoch}, ENT = ${j.k}, GPUNAME = ${JSON.stringify(gpu)};
  window.__SETTLE = ${JSON.stringify(SETTLE)};
  Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => ${mem} });
  Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) });   // (no clip in any bake: hour.js asks for the window's own still, 456)
  new MutationObserver((m, ob) => { const l = document.querySelector('link[rel="expect"][blocking="render"]'); if (l) { l.remove(); ob.disconnect(); } }).observe(document, { childList: true, subtree: true });
  let NOW = 0; const Q = []; let QID = 0;
  crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) a[i] = (ENT + i * 0x9e3779b9) >>> 0; return a; };
  const RD = Date;
  function FD(...a) { if (!new.target) return new RD(EPOCH + NOW).toString(); return a.length ? new RD(...a) : new RD(EPOCH + NOW); }
  FD.prototype = RD.prototype; FD.now = () => EPOCH + NOW; FD.parse = RD.parse; FD.UTC = RD.UTC; window.Date = FD;
  const pnow = () => NOW; Performance.prototype.now = pnow; try { performance.now = pnow; } catch (e) {}
  const realRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { Q.push([++QID, cb]); return QID; };
  window.cancelAnimationFrame = (id) => { for (let i = 0; i < Q.length; i++) if (Q[i][0] === id) { Q.splice(i, 1); return; } };
  const G = WebGL2RenderingContext.prototype, gp = G.getParameter, gpp = G.getProgramParameter, gsp = G.getShaderParameter;
  G.getParameter = function (p) { if (GPUNAME && p === 0x9246) return GPUNAME; if (p === 0x9246 || p === 0x1F01) return 'Harness GPU'; return gp.call(this, p); };
  G.clientWaitSync = function () { return 0x911A; };
  const gsy = G.getSyncParameter; G.getSyncParameter = function (s, p) { return p === 0x9114 ? 0x9119 : gsy.call(this, s, p); };
  G.getProgramParameter = function (pr, p) { return p === 0x91B1 ? true : gpp.call(this, pr, p); };
  G.getShaderParameter = function (sh, p) { return p === 0x91B1 ? true : gsp.call(this, sh, p); };
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) { if (t === 'webgl2') o = Object.assign({}, o || {}, { preserveDrawingBuffer: true }); return gc.call(this, t, o); };
  window.__B = {
    until: async (maxf, dt) => {
      const c = document.querySelector('canvas.sky');
      for (let f = 0; f < maxf; f++) {
        if (c.classList.contains('on')) return f;
        NOW += dt; const cur = Q.splice(0, Q.length);
        for (const [, cb] of cur) { try { cb(NOW); } catch (e) { console.error('frame: ' + (e && e.stack || e)); } }
        await new Promise((r) => realRAF(() => r()));
      }
      return -1;
    },
    step: async (n, dt) => {   // (--side: frames on past the show, the picture already taken)
      for (let f = 0; f < n; f++) { NOW += dt; const cur = Q.splice(0, Q.length); for (const [, cb] of cur) { try { cb(NOW); } catch (e) { console.error('frame: ' + (e && e.stack || e)); } } await new Promise((r) => realRAF(() => r())); }
    },
    shot: () => { const c = document.querySelector('canvas.sky'), r = document.documentElement;
      return { png: c.toDataURL('image/png'), cw: c.width, ch: c.height, sky: r.getAttribute('data-sky'), seed: r.getAttribute('data-seed') }; }
  };
})();`;
}


// --mesa: a headed Chromium on the virtual display, ANGLE on Mesa's llvmpipe (the gates' own flags but the backend's
// three), and its renderer read on a blank page before any still: anything but llvmpipe stops the bake
async function launchMesa(tag) {
  if (!process.env.DISPLAY) throw new Error('--mesa: no DISPLAY (stills.yml runs it under xvfb-run)');
  const H = await import('../../.github/ci/harness.mjs'), pw = H.loadPlaywright(), env = Object.assign({}, process.env, { LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe' });
  const o = { headless: false, args: ['--use-gl=angle', '--use-angle=gl'].concat(H.SWIFTSHADER.slice(3)), env };
  if (process.env.CHROME_PATH) o.executablePath = process.env.CHROME_PATH;
  const b = await pw.chromium.launch(o), p = await b.newPage();
  const r = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'no WebGL2'; });
  await p.close();
  if (!/llvmpipe/.test(r)) { await b.close(); throw new Error('--mesa: the renderer is ' + r + ' (want Mesa llvmpipe)'); }
  console.log((tag || 'bake-stills') + ': the renderer ' + r);
  return b;
}


module.exports = { init, launchMesa };
