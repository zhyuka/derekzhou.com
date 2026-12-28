// tools/bench/desk.mjs SITE OUT (BENCH, never to land; the Android lane, 2026-12-28): the bench page in each desktop
// browser of a macOS runner (Apple silicon: a GPU, unlike GitHub's Linux and Windows runners), served as Cloudflare
// serves it (tools/gpu/cfserve.js: byte ranges answered 206, which Safari's plain address needs). Each visit is a new
// WebDriver session (W3C, over fetch: safaridriver, chromedriver, msedgedriver, geckodriver), a 1440x900 window, the
// page with #src (the clip by its address) or #mse (through a media source), until the world shows (and 4 s more) or
// 60 s; the page's own readout (site.js's bench block) is the result. Chrome, Edge and Firefox start each session with a
// new profile (cold); Safari keeps its caches between sessions (its first visit is the cold one).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const SITE = path.resolve(process.argv[2]), OUT = path.resolve(process.argv[3] || 'out'), PORT = 9811, ROUNDS = +(process.env.ROUNDS || 2);
fs.mkdirSync(OUT, { recursive: true });
{ const hf = path.join(SITE, '_headers'), h = fs.readFileSync(hf, 'utf8'); fs.writeFileSync(hf, h.replace(/;\s*upgrade-insecure-requests/g, '')); }   // (plain http on 127.0.0.1)
const srv = spawn(process.execPath, [path.resolve('tools/gpu/cfserve.js'), SITE, String(PORT)], { stdio: ['ignore', fs.openSync(path.join(OUT, 'serve.log'), 'w'), 'inherit'] });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const WIN = process.platform === 'win32', EXE = WIN ? '.exe' : '';   // (a Windows runner too: its drivers are .exe)
const which = (env, name) => { name += EXE; const d = process.env[env]; if (d && fs.existsSync(path.join(d, name))) return path.join(d, name); try { return execFileSync(WIN ? 'where' : 'which', [name]).toString().split(/\r?\n/)[0].trim(); } catch (e) { return null; } };
const CARGS = ['--no-first-run', '--no-default-browser-check', '--force-prefers-no-reduced-motion'].concat((process.env.CHROME_ARGS || '').split(' ').filter(Boolean));   // (CHROME_ARGS, for Chrome and Edge: a local proof headless; Windows's runner ANGLE's D3D11 on WARP)
const BROWSERS = [
  { id: 'safari', bin: WIN ? null : '/usr/bin/safaridriver', args: (p) => ['-p', String(p)], caps: { browserName: 'safari' } },
  { id: 'chrome', bin: which('CHROMEWEBDRIVER', 'chromedriver'), args: (p) => ['--port=' + p], caps: { browserName: 'chrome', 'goog:chromeOptions': { args: CARGS } } },
  { id: 'edge', bin: which('EDGEWEBDRIVER', 'msedgedriver'), args: (p) => ['--port=' + p], caps: { browserName: 'MicrosoftEdge', 'ms:edgeOptions': { args: CARGS } } },
  { id: 'firefox', bin: which('GECKOWEBDRIVER', 'geckodriver'), args: (p) => ['--port', String(p)], caps: { browserName: 'firefox', 'moz:firefoxOptions': { prefs: { 'ui.prefersReducedMotion': 0 } } } },
  // (the runners' images reduce motion, and the page then asks for no clip: Chrome and Edge are told otherwise by a switch,
  // Firefox by a pref, Safari by the Mac's own setting, turned off in the workflow; the readout says when it still holds)
];
const only = (process.env.BROWSERS || '').split(',').filter(Boolean);
async function wd(base, method, p, body, ms = 30000) {   // (every call bounded: a hung page held Safari's driver 609 s, 52278998297)
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(method + ' ' + p + ': ' + r.status + ' ' + JSON.stringify(j).slice(0, 300)); return j.value;
}
const READ = "var l = document.querySelectorAll('body>pre'), r = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'REDUCED MOTION (no clip)\\n' : ''; return r + (l.length ? l[l.length - 1].textContent : '(no readout)');";
const results = [];
let port = 4444;
/* each browser: a warm-up visit (#none, not counted: its first launch), then ROUNDS rounds of #src and #mse, the order
   alternating round to round (52278998297's first visit was always #src, and always the browser's first launch). Safari:
   its driver and Safari itself started afresh for every visit, so a hung visit cannot refuse the next session */
for (const B of BROWSERS) {
  if (only.length && !only.includes(B.id)) continue;
  if (!B.bin || !fs.existsSync(B.bin)) { results.push(`## ${B.id}\n\nno driver (${B.bin})\n`); continue; }
  const fresh = B.id === 'safari';
  let drv = null, base = '', err = '';
  const up = async () => { const p = port++; drv = spawn(B.bin, B.args(p), { stdio: ['ignore', 'ignore', 'pipe'] }); base = `http://127.0.0.1:${p}`; err = ''; drv.stderr.on('data', (d) => { err += d; }); await sleep(2500); };
  const down = async () => { if (drv) drv.kill(); drv = null; if (fresh) { try { execFileSync('pkill', ['-x', 'Safari']); } catch (e) { /* none */ } } await sleep(2000); };
  const visits = [['warm', 'none']];
  for (let r = 1; r <= ROUNDS; r++) for (const mode of (r % 2 ? ['src', 'mse'] : ['mse', 'src'])) visits.push([String(r), mode]);
  if (!fresh) await up();
  for (const [r, mode] of visits) {
    if (fresh) await up();
    const tag = `${B.id}-${mode}-${r}`; let text = '', sid = null, note = ''; const t0 = Date.now();
    try {
      const s = await wd(base, 'POST', '/session', { capabilities: { alwaysMatch: B.caps } }, 60000); sid = s.sessionId;
      const ver = s.capabilities.browserVersion;
      await wd(base, 'POST', `/session/${sid}/window/rect`, { x: 0, y: 0, width: 1440, height: 900 }).catch(() => {});
      await wd(base, 'POST', `/session/${sid}/url`, { url: `http://127.0.0.1:${PORT}/?v=${tag}#${mode}` }, 60000).catch((e) => { note += `(the load did not answer: ${e.message.slice(0, 80)})\n`; });
      let shownAt = 0, misses = 0;
      while (Date.now() - t0 < 60000) {
        await sleep(1000);
        const got = await wd(base, 'POST', `/session/${sid}/execute/sync`, { script: READ, args: [] }, 8000).catch((e) => null);
        if (got === null) { misses++; if (misses === 1) note += `(the page did not answer at ${Math.round((Date.now() - t0) / 1000)} s)\n`; if (misses >= 6) break; continue; }
        if (misses) { note += `(it answered again at ${Math.round((Date.now() - t0) / 1000)} s)\n`; misses = 0; }
        text = got;
        if (/WORLD SHOWN/.test(text) && !shownAt) shownAt = Date.now();
        if (shownAt && Date.now() - shownAt > 4000) break;
      }
      text = `${B.id} ${ver}\n` + note + text;
    } catch (e) { text = `${tag}: ${e.message}\n${note}${err.slice(-500)}`; }
    if (sid) await wd(base, 'DELETE', `/session/${sid}`, null, 15000).catch(() => {});
    if (fresh) await down();
    console.log(`==== ${tag} (${Math.round((Date.now() - t0) / 1000)} s)\n${text}`);
    if (r !== 'warm') results.push(`## ${tag}\n\n\`\`\`\n${text}\n\`\`\`\n`);
    fs.writeFileSync(path.join(OUT, tag + '.txt'), text);
    await sleep(2000);
  }
  if (!fresh) await down();
}
srv.kill();
fs.writeFileSync(path.join(OUT, 'summary.md'), `### The desk bench (${WIN ? 'Windows' : 'macOS'} runner${process.env.CHROME_ARGS ? ', Chrome and Edge with ' + process.env.CHROME_ARGS : ''})\n\n` + results.join('\n'));
