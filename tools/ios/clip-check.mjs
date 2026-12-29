import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fragment } from '../clips.mjs';
import { start } from '../gpu/serve.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.resolve(process.argv[2] || 'out/clip');
const FIX = path.join(ROOT, 'test', 'fixtures', 'clip'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-check-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const BANDS = ['393x861', '393x817', '393x770', '393x724', '393x676', '393x629', '393x524'];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const real = process.env.CLIP_SRC ? Buffer.from(await (await fetch(process.env.CLIP_SRC)).arrayBuffer()) : null, clip = fs.readFileSync(path.join(FIX, 'clip.mp4')), still = fs.readFileSync(path.join(FIX, 'still.avif'));
const sd = path.join(tmp, 'stills'), cd = path.join(tmp, 'clips'); fs.mkdirSync(sd); fs.mkdirSync(cd);
const bake = {}, man = {};
for (let k = 0; k < 16; k++) for (const b of BANDS) {
  for (const sky of ['dawn', 'day', 'rain', 'sunset', 'dusk', 'night']) { const n = `${sky}-${k}-hi-${b}.avif`; fs.writeFileSync(path.join(sd, n), still); bake[n] = { key: 'clip-check', sha: sha(still) }; }
  for (const sky of ['day', 'sunset', 'dusk', 'night']) { const n = `${sky}-${k}-${b}.mp4`; fs.writeFileSync(path.join(cd, n), clip); man[n] = { key: 'clip-check', sha: sha(clip) }; }
}
fs.writeFileSync(path.join(sd, 'bake.json'), JSON.stringify(bake)); fs.writeFileSync(path.join(cd, 'clips.json'), JSON.stringify(man));
const site = path.join(tmp, 'site');
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs'), '--plain', site], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, STILLS_DIR: sd, CLIPS_DIR: cd } });
if (real) {
  let served = real; try { served = fragment(real); } catch (e) { if (!/already fragmented/.test(e.message)) throw e; }
  const cdir = path.join(site, 'assets', 'clip'), put = (d) => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) put(f); else if (/\.mp4$/.test(n)) fs.writeFileSync(f, served); } };
  if (fs.existsSync(cdir)) put(cdir);
  console.log(`clip-check: the live clip placed as served (${served.length} B${served === real ? ', already fragmented' : ', fragmented here'})`);
}
{ const hf = path.join(site, '_headers'), h = fs.readFileSync(hf, 'utf8'); fs.writeFileSync(hf, h.replace(/;\s*upgrade-insecure-requests/g, '')); }
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
if (!/<video class="clip"/.test(html) || !/class="still" data-clips/.test(html)) { console.error('clip-check: the build did not place the set (no video, or no data-clips cue)'); process.exit(1); }

const ranged = [], seen = [];
const srv = await start(site, { line: (l) => { const j = JSON.parse(l); seen.push(j.code + ' ' + j.p); if (/\.mp4/.test(j.p)) ranged.push(j.code); } });
const lab = (out = OUT, extra = {}) => execFileSync('bash', [path.join(ROOT, 'tools', 'ios', 'run.sh'), srv.url, out, '60'], { stdio: 'inherit', env: { ...process.env, LAB_CLIP: '1', ...extra } });
function faulted(dir) {
  const d = fs.existsSync(dir) && fs.readdirSync(dir).find((x) => fs.existsSync(path.join(dir, x, 'wv-clip.txt')));
  if (!d) return 'no readings';
  const ls = fs.readFileSync(path.join(dir, d, 'wv-clip.txt'), 'utf8').split('\n');
  const rows = ls.map((l) => /^(\d+) clip (\[.*\])$/.exec(l)).filter(Boolean).map((m) => [+m[1], JSON.parse(m[2])]), on = rows.filter(([, r]) => r && r[0]);
  const errs = ls.map((l) => /^\d+ errs (\[.*\])$/.exec(l)).filter(Boolean).map((m) => JSON.parse(m[1])), last = errs[errs.length - 1] || [[], 0, null];
  const bufs = errs.map((e) => e[2]).filter(Boolean), top = bufs.reduce((a, b) => (b[0] > a[0] ? b : a), [0, 0]);
  return (on.length ? `on at ${on[0][0]} ms, played ${(Math.max(...on.map(([, r]) => r[1])) - on[0][1][1]).toFixed(2)} s` : 'NEVER ON') + `; page errors ${JSON.stringify(last[0])}; stream cancelled ${last[1]}; buffered to ${top[0].toFixed(2)} of ${top[1]} s; ` + stands(dir);
}
function stands(dir) {
  const d = fs.existsSync(dir) && fs.readdirSync(dir).find((x) => fs.existsSync(path.join(dir, x, 'wv-clip.txt')));
  if (!d) return 'no readings';
  let D = null; for (const l of fs.readFileSync(path.join(dir, d, 'wv-clip.txt'), 'utf8').split('\n')) { const m = /^\d+ dz (.*)$/.exec(l); if (m) try { const j = JSON.parse(JSON.parse(m[1])); if (j) D = j; } catch (e) { } }
  if (!D || !D.clip) return 'no clip readout';
  const st = (D.clip.gaps || []).map(([t, w, m]) => [t, Math.max(0, w - Math.max(m, 0))]), big = st.filter(([, x]) => x > 100);
  return `on ${D.clip.on} ms (${D.clip.on - (D.t.words || 0)} after the words), cut ${D.clip.cut}; ${D.clip.n} presented, ${D.clip.drop} skipped; stands over 100 ms: ${big.length}` + (big.length ? ' (' + big.map(([t, x]) => x + ' at ' + t).join(', ') + ')' : '') + `; longest ${st.length ? Math.max(...st.map(([, x]) => x)) : 0}`;
}
const drain = () => new Promise((ok) => setTimeout(ok, 1000));
try {
  lab(); await drain();
  if (!seen.length) {
    console.log('clip-check: the Simulator asked the server for nothing (no request at all): the app launched once more');
    fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
    lab(); await drain();
  }
  if (process.env.CLIP_AB) {
    lab(OUT + '-plain', { LAB_NOMMS: '1' }); await drain();
    console.log('clip-check A/B, ManagedMediaSource: ' + stands(OUT));
    console.log('clip-check A/B, the plain address:  ' + stands(OUT + '-plain'));
  }
  if (process.env.CLIP_AB) for (const f of ['404', 'codec', 'append', 'slow']) {
    lab(OUT + '-' + f, { LAB_FAULT: f }); await drain();
    console.log(`clip-check fault ${f}: ` + faulted(OUT + '-' + f));
  }
} finally { srv.close(); }
if (!seen.length) { console.error('clip-check: FAIL: the Simulator never loaded the page (no request reached the server in two launches): the Simulator\'s, not the clip\'s'); process.exit(1); }

const dev = fs.readdirSync(OUT).find((d) => fs.existsSync(path.join(OUT, d, 'wv-clip.txt')));
if (!dev) { console.error('clip-check: no readings (the lab app wrote no wv-clip.txt)'); process.exit(1); }
const rows = fs.readFileSync(path.join(OUT, dev, 'wv-clip.txt'), 'utf8').split('\n').map((l) => /^(\d+) clip (\[.*\])$/.exec(l)).filter(Boolean).map((m) => [+m[1], JSON.parse(m[2])]);
const on = rows.filter(([, r]) => r && r[0]), first = on[0], adv = on.length ? Math.max(...on.map(([, r]) => r[1])) - first[1][1] : 0;
const err = rows.find(([, r]) => r && r[4]);
console.log(`clip-check (${dev}): ${rows.length} readings; the video's requests ${ranged.join(',') || 'none'}; ` +
  (first ? `on at ${first[0]} ms (time ${first[1][1].toFixed(2)} s), then ${adv.toFixed(2)} s of the clip played while on` : 'never on') + (err ? `; media error ${err[1][4]}` : ''));
if (!first) {
  const last = rows.length ? rows[rows.length - 1][1] : null;
  const f = last || [];
  console.error('clip-check: FAIL: the clip never presented a frame (autoplay refused? the element hidden? the source not ranged?)');
  console.error(`  --clip ${JSON.stringify(f[5])}; the canvas "${f[6]}" (on: the world shown); readyState ${f[7]}; data-sky ${f[8]}; reduced motion ${f[9]}; renderer ${f[10]} (a CPU renderer: the world never boots)`);
  console.error('  the requests the server saw: ' + (seen.join(', ') || 'none'));
  process.exit(1);
}
if (adv < 0.3) { console.error('clip-check: FAIL: the clip was on but its time did not advance'); process.exit(1); }
console.log('clip-check: pass');
