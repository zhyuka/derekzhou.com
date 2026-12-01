// footer.mjs: the home page's footer laid out (2026-11-30, the owner: "add a \"Work\" text link thing to left of Email";
// the sound icon at the line's right end, #561), measured in Chromium on the build, as tools/checks/51-footer.sh runs it.
//   node tools/footer.mjs [SITE]          SITE: the build (default build/site); exit 1 on any failure
//   node tools/footer.mjs [SITE] --json   print every window's numbers as JSON too
// On each window: the sound icon shown and hidden move nothing (the links' and the footer's boxes the same to 0 px:
// its slot is always kept); no sideways scroll; every target (the links' ::after, the icon's padding) at least 44 x 44,
// none overlapping, all inside the window; below 600 px wide the first link's left edge and the speaker's right edge on
// the stack's edges (main's inset) within 0.5 px; the speaker centred on the links' line within 0.5 px. A layout only:
// the page's scripts are not run (the sound icon's hidden attribute is set here as sound.js sets it), and the noscript
// address is not shown (the scripted page never has it). Needs playwright-core and a Chromium (PW_CORE, CHROME_PATH).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../.github/ci/serve.mjs';
import { loadPlaywright } from '../.github/ci/harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), SITE = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(ROOT, 'build', 'site'));
export const WINDOWS = [[280, 653, true], [320, 568, true], [390, 844, true], [844, 390, true], [768, 1024, true], [1440, 900, false]];
const TOL = 0.5;

async function measure(b, url, w, h, mob, shown) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 3 : 1, isMobile: mob, hasTouch: mob, javaScriptEnabled: false, locale: 'en-US' });
  const page = await ctx.newPage();
  await ctx.route(/\.css(\?.*)?$/, async (route) => { const r = await route.fetch(); route.fulfill({ response: r, body: (await r.text()).replace(/font-display:\s*optional/g, 'font-display: block') + '\nnoscript{display:none}' }); });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const out = await page.evaluate((shown) => {
    const s = document.getElementById('sound'); if (shown) s.removeAttribute('hidden'); else s.setAttribute('hidden', '');
    const R = (q) => ({ l: q.left, t: q.top, r: q.right, b: q.bottom });
    const links = [...document.querySelectorAll('footer a')], main = document.querySelector('main'), ms = getComputedStyle(main), mr = main.getBoundingClientRect();
    const tgt = links.map((a) => { const q = a.getBoundingClientRect(), c = getComputedStyle(a, '::after'); return { l: q.left - -parseFloat(c.left), t: q.top - -parseFloat(c.top), r: q.right + -parseFloat(c.right), b: q.bottom + -parseFloat(c.bottom) }; });
    tgt.push(R(s.getBoundingClientRect()));
    return {
      names: links.map((a) => a.textContent), links: links.map((a) => R(a.getBoundingClientRect())), footer: R(document.querySelector('footer').getBoundingClientRect()),
      speaker: R(s.querySelector('svg').getBoundingClientRect()), targets: tgt, vis: getComputedStyle(s).visibility,
      stack: { l: mr.left + parseFloat(ms.paddingLeft), r: mr.right - parseFloat(ms.paddingRight) },
      scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth], W: innerWidth, H: innerHeight,
    };
  }, shown);
  await ctx.close();
  return out;
}

const srv = await serve(SITE), b = await loadPlaywright().chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const bad = [], all = {}, f1 = (v) => Math.round(v * 10) / 10;
try {
  for (const [w, h, mob] of WINDOWS) {
    const key = w + 'x' + h, A = await measure(b, srv.url, w, h, mob, true), B = await measure(b, srv.url, w, h, mob, false), no = (s) => bad.push(key + ': ' + s);
    all[key] = { links: A.links.map((q) => [f1(q.l), f1(q.r)]), footer: f1(A.footer.b - A.footer.t), speaker: [f1(A.speaker.l), f1(A.speaker.r)], stack: [f1(A.stack.l), f1(A.stack.r)] };
    if (A.names.join() !== 'Work,Email,LinkedIn') no('the links are ' + A.names.join(', '));
    const same = (p, q) => ['l', 't', 'r', 'b'].every((k) => p[k] === q[k]);
    A.links.forEach((q, i) => { if (!same(q, B.links[i])) no(`${A.names[i]} moves when the sound icon shows`); });
    if (!same(A.footer, B.footer)) no('the footer moves when the sound icon shows');
    if (B.vis !== 'hidden' || A.vis !== 'visible') no(`the icon hidden is ${B.vis}, shown ${A.vis}`);
    for (const M of [A, B]) if (M.scroll[0] !== M.scroll[1]) no(`scrolls sideways (${M.scroll[0]} > ${M.scroll[1]})`);
    A.targets.forEach((q, i) => {
      const n = A.names[i] || 'the sound icon';
      if (q.r - q.l < 44 - 1e-6 || q.b - q.t < 44 - 1e-6) no(`${n}'s target is ${f1(q.r - q.l)} x ${f1(q.b - q.t)}`);
      if (q.l < 0 || q.t < 0 || q.r > A.W || q.b > A.H) no(`${n}'s target leaves the window`);
      for (let j = i + 1; j < A.targets.length; j++) { const p = A.targets[j]; if (q.l < p.r && p.l < q.r && q.t < p.b && p.t < q.b) no(`${n}'s target overlaps ${A.names[j] || 'the sound icon'}'s`); }
    });
    if (w < 600) {
      if (Math.abs(A.links[0].l - A.stack.l) > TOL) no(`the first link's left edge ${f1(A.links[0].l)}, the stack's ${f1(A.stack.l)}`);
      if (Math.abs(A.speaker.r - A.stack.r) > TOL) no(`the speaker's right edge ${f1(A.speaker.r)}, the stack's ${f1(A.stack.r)}`);
    }
    const lc = (A.links[0].t + A.links[0].b) / 2, sc = (A.speaker.t + A.speaker.b) / 2;
    all[key].centre = f1(sc - lc);
    if (A.speaker.t < A.links[0].b && Math.abs(sc - lc) > TOL) no(`the speaker's centre ${f1(sc)}, the links' line's ${f1(lc)}`);
  }
} finally { await b.close(); srv.close(); }
if (args.includes('--json')) console.log(JSON.stringify(all, null, 1));
for (const [k, v] of Object.entries(all)) console.log(`${k.padEnd(10)} links ${v.links.map((x) => x.join('-')).join(' ')}  speaker ${v.speaker.join('-')}  stack ${v.stack.join('-')}  footer ${v.footer} px  centre ${v.centre}`);
if (bad.length) { console.error('footer: ' + bad.length + ' failures:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log(`footer: ${WINDOWS.length} windows, the icon shown and hidden alike, every target 44 px and clear`);
