// stills-same.mjs: do two plain builds draw the same first frames? (2026-11-30, the hub: "a change the stills cannot
// see should reach live minutes after its gate"; the owner: "why do u need to do all that ... if its just changes to
// birds"). stills.yml asks it when a tip's world has no set: same, and the base build's set goes up again as the tip's
// (stills-release.mjs --reuse) instead of a bake.
//   node tools/stills-same.mjs BASE_BUILD HEAD_BUILD     prints its answer; 0: the same first frames, 1: not (bake), 2: usage
// The same when (tools/stills.mjs seenDiff) no file of the canvas's own differs (world.js, the realms, plan.js,
// hour.js, index.html, _headers, anything unnamed), and, if a page file differs (the stylesheet, a font, sound.js,
// score.js, site.js), every DOM value the world reads is the same in both builds in every window and hour the bake
// draws: each build served as the bake serves it (tools/gpu/cfserve.js), the page opened in that window (bake-stills.js's
// own windows and hours, read from it) with the world's scripts and the ink birds held back (what they read is the
// page's, not theirs), the words' fonts loaded, then read: the canvas's box, the name's drawing (its box, viewBox and
// the path's bounds), the line's, the credit's and every footer link's boxes, main's and the footer's (520 re-measures
// the words when they resize), --svh, --still and the still's link, <html>'s attributes, the window and the fonts' faces. The ink birds and files the page never loads differ freely (seenDiff). Node
// built-ins and the gates' Playwright (PW_CORE).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { seenDiff, BIRD_FILES } from './stills.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [base, head] = process.argv.slice(2);
if (!base || !head || !fs.existsSync(path.join(base, 'index.html')) || !fs.existsSync(path.join(head, 'index.html'))) { console.error('usage: node tools/stills-same.mjs BASE_BUILD HEAD_BUILD'); process.exit(2); }

const d = seenDiff(base, head), list = (a) => (a.length ? a.join(', ') : 'none');
console.log(`stills-same: the canvas's own files that differ: ${list(d.canvas)}; page files: ${list(d.page)}; the ink birds': ${list(d.birds)}; unseen: ${list(d.unseen)}`);
if (d.canvas.length) { console.log('stills-same: not the same (the canvas\'s own code differs): bake'); process.exit(1); }
if (!d.page.length) { console.log('stills-same: the same first frames (no file a still can see differs)'); process.exit(0); }

// bake-stills.js's windows and hours, from its own source (so this probes exactly what it bakes)
const BS = fs.readFileSync(path.join(ROOT, 'tools/gpu/bake-stills.js'), 'utf8');
const grab = (re, what) => { const m = re.exec(BS); if (!m) { console.error('stills-same: ' + what + ' not found in bake-stills.js'); process.exit(2); } return m[0]; };
const ALL = new Function(grab(/const ALL = \[[^\]]*\];/, 'ALL') + '\nreturn ALL;')();
const win = new Function(grab(/function win\(shape, tier\) \{[\s\S]*?\n\}/, 'win()') + '\nreturn win;')();
const DAYR = new Function(grab(/const DAYR = \{[^}]*\};/, 'DAYR') + '\nreturn DAYR;')();
const HELD = new RegExp('/(' + ['world', 'realm-[a-z]+', 'plan'].concat(BIRD_FILES.map((f) => f.replace(/\.js$/, ''))).join('|') + ')\\.js(\\?|$)');

const req = (await import('node:module')).createRequire(import.meta.url);
const pw = (() => { for (const t of [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean)) { try { return req(t); } catch {} } console.error('stills-same: no playwright-core (PW_CORE)'); process.exit(2); })();

function serve(dir, port) {
  const p = spawn(process.execPath, [path.join(ROOT, 'tools/gpu/cfserve.js'), dir, String(port)], { stdio: 'ignore' });
  return p;
}
async function up(url) { for (let i = 0; i < 100; i++) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); } throw new Error('no server at ' + url); }

function init(h, mem) {
  const epoch = Date.UTC(2026, 9, 29, 0, 0, 0) + Math.round(h * 3600000);
  return `(() => {
  Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => ${mem} });
  new MutationObserver((m, ob) => { const l = document.querySelector('link[rel="expect"][blocking="render"]'); if (l) { l.remove(); ob.disconnect(); } }).observe(document, { childList: true, subtree: true });
  crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) a[i] = (i * 0x9e3779b9) >>> 0; return a; };
  const RD = Date; function FD(...a) { if (!new.target) return new RD(${epoch}).toString(); return a.length ? new RD(...a) : new RD(${epoch}); }
  FD.prototype = RD.prototype; FD.now = () => ${epoch}; FD.parse = RD.parse; FD.UTC = RD.UTC; window.Date = FD;
})();`;
}
const READ = () => {
  const r = document.documentElement, cs = getComputedStyle(r), q = (s) => document.querySelector(s);
  const box = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((v) => +v.toFixed(3)); };
  const h1 = q('h1'), svg = h1 && h1.querySelector('svg'), p = svg && svg.querySelector('path'); let bb = null, vb = null;
  try { if (p) { const b = p.getBBox(); bb = [b.x, b.y, b.width, b.height]; } } catch (e) { bb = 'error'; }
  try { if (svg && svg.viewBox && svg.viewBox.baseVal) { const v = svg.viewBox.baseVal; vb = [v.x, v.y, v.width, v.height]; } } catch (e) { vb = 'error'; }
  return {
    window: [innerWidth, innerHeight, devicePixelRatio], canvas: box(q('canvas.sky')), svh: cs.getPropertyValue('--svh').trim(), still: cs.getPropertyValue('--still').trim(),
    html: [...r.attributes].map((a) => a.name + '=' + a.value).sort(), name: box(h1), svg: box(svg), viewBox: vb, path: bb,
    line: box(q('.words')), credit: box(q('.credit')), links: [...document.querySelectorAll('footer a')].map(box),
    main: box(q('main')), footer: box(q('footer')), stillLink: (q('link.still') || {}).href || null,   // (520 watches main's and the footer's sizes: a change there re-measures the words)
    fonts: [...document.fonts].map((f) => f.family + ' ' + f.weight + ' ' + f.style + ' ' + f.status).sort(),
  };
};

const sb = serve(path.resolve(base), 9781), sh = serve(path.resolve(head), 9782);
let browser, code = 0;
try {
  await up('http://127.0.0.1:9781/'); await up('http://127.0.0.1:9782/');
  browser = await pw.chromium.launch({ headless: true });
  let n = 0;
  outer: for (const tier of ['hi', 'lo']) for (const shape of ALL) {
    const [w, h, dpr, mobile, mem] = win(shape, tier);
    const ctx = await browser.newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, timezoneId: 'UTC' }, mobile ? { isMobile: true, hasTouch: true } : {}));
    await ctx.route(HELD, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
    for (const sky of Object.keys(DAYR)) {
      const hr = (DAYR[sky][0] + DAYR[sky][1]) / 2, got = [];
      for (const port of [9781, 9782]) {
        const p = await ctx.newPage();
        await p.addInitScript(init(hr, mem));
        await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 120000 });
        await p.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
        got.push(JSON.stringify(await p.evaluate(READ)));
        await p.close();
      }
      n++;
      if (got[0] !== got[1]) {
        const a = JSON.parse(got[0]), b = JSON.parse(got[1]), keys = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
        console.log(`stills-same: not the same: ${sky} ${tier} ${shape}: ${keys.map((k) => k + ' ' + JSON.stringify(a[k]) + ' -> ' + JSON.stringify(b[k])).join('; ')}`);
        code = 1; await ctx.close(); break outer;
      }
    }
    await ctx.close();
  }
  if (!code) console.log(`stills-same: the same first frames: the page files differ (${list(d.page)}) but every DOM value the world reads is the same in all ${n} windows and hours`);
  else console.log('stills-same: bake');
} catch (e) { console.error('stills-same: ' + (e && e.stack || e)); code = 2; }
finally { if (browser) await browser.close(); sb.kill(); sh.kill(); }
process.exit(code);
