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
const which = (env, name) => { const d = process.env[env]; if (d && fs.existsSync(path.join(d, name))) return path.join(d, name); try { return execFileSync('which', [name]).toString().trim(); } catch (e) { return null; } };
const BROWSERS = [
  { id: 'safari', bin: '/usr/bin/safaridriver', args: (p) => ['-p', String(p)], caps: { browserName: 'safari' } },
  { id: 'chrome', bin: which('CHROMEWEBDRIVER', 'chromedriver'), args: (p) => ['--port=' + p], caps: { browserName: 'chrome', 'goog:chromeOptions': { args: ['--no-first-run', '--no-default-browser-check'].concat((process.env.CHROME_ARGS || '').split(' ').filter(Boolean)) } } },   // (CHROME_ARGS: a local proof, headless)
  { id: 'edge', bin: which('EDGEWEBDRIVER', 'msedgedriver'), args: (p) => ['--port=' + p], caps: { browserName: 'MicrosoftEdge', 'ms:edgeOptions': { args: ['--no-first-run', '--no-default-browser-check'] } } },
  { id: 'firefox', bin: which('GECKOWEBDRIVER', 'geckodriver'), args: (p) => ['--port', String(p)], caps: { browserName: 'firefox' } },
];
const only = (process.env.BROWSERS || '').split(',').filter(Boolean);
async function wd(base, method, p, body) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(method + ' ' + p + ': ' + r.status + ' ' + JSON.stringify(j).slice(0, 300)); return j.value;
}
const READ = "var l = document.querySelectorAll('body>pre'); return l.length ? l[l.length - 1].textContent : '(no readout)';";
const results = [];
let port = 4444;
for (const B of BROWSERS) {
  if (only.length && !only.includes(B.id)) continue;
  if (!B.bin || !fs.existsSync(B.bin)) { results.push(`## ${B.id}\n\nno driver (${B.bin})\n`); continue; }
  const p = port++, drv = spawn(B.bin, B.args(p), { stdio: ['ignore', 'ignore', 'pipe'] }), base = `http://127.0.0.1:${p}`;
  let err = ''; drv.stderr.on('data', (d) => { err += d; });
  await sleep(2500);
  for (let r = 1; r <= ROUNDS; r++) for (const mode of ['src', 'mse']) {
    const tag = `${B.id}-${mode}-${r}`; let text = '', sid = null; const t0 = Date.now();
    try {
      const s = await wd(base, 'POST', '/session', { capabilities: { alwaysMatch: B.caps } }); sid = s.sessionId;
      const ver = s.capabilities.browserVersion;
      await wd(base, 'POST', `/session/${sid}/window/rect`, { x: 0, y: 0, width: 1440, height: 900 }).catch(() => {});
      await wd(base, 'POST', `/session/${sid}/url`, { url: `http://127.0.0.1:${PORT}/?v=${tag}#${mode}` });
      let shownAt = 0;
      while (Date.now() - t0 < 60000) {
        await sleep(1000);
        text = await wd(base, 'POST', `/session/${sid}/execute/sync`, { script: READ, args: [] }).catch((e) => '(read failed: ' + e.message + ')');
        if (/WORLD SHOWN/.test(text) && !shownAt) shownAt = Date.now();
        if (shownAt && Date.now() - shownAt > 4000) break;
      }
      text = `${B.id} ${ver}\n` + text;
    } catch (e) { text = `${tag}: ${e.message}\n${err.slice(-500)}`; }
    if (sid) await wd(base, 'DELETE', `/session/${sid}`).catch(() => {});
    console.log(`==== ${tag} (${Math.round((Date.now() - t0) / 1000)} s)\n${text}`);
    results.push(`## ${tag}\n\n\`\`\`\n${text}\n\`\`\`\n`);
    fs.writeFileSync(path.join(OUT, tag + '.txt'), text);
    await sleep(2000);
  }
  drv.kill();
}
srv.kill();
fs.writeFileSync(path.join(OUT, 'summary.md'), '### The desk bench (macOS runner)\n\n' + results.join('\n'));
