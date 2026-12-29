import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { WORLD_ARGS, WORLD_VIEWPORT, worldStub } from './world.mjs';

const SITE = process.argv[2], NET = (process.argv[process.argv.indexOf('--net') + 1] || '').split(',').map(Number), FIRST = process.argv.includes('--first') ? +process.argv[process.argv.indexOf('--first') + 1] : 0;
if (process.argv.includes('--first') && !(FIRST > 0)) { console.error('--first MS (e.g. 1200)'); process.exit(2); }
if (process.argv.includes('--net') && !(NET.length === 2 && NET[0] > 0 && NET[1] >= 0)) { console.error('--net MBPS,RTT (e.g. 10,70)'); process.exit(2); }
if (!SITE || !fs.existsSync(path.join(SITE, 'index.html'))) { console.error('usage: node tools/sound/page.mjs SITE (a build: build/site)'); process.exit(2); }
const req = createRequire(import.meta.url);
const PW = process.env.PW_CORE ? req(process.env.PW_CORE) : req('playwright');

function serve(dir) {
  const H = fs.readFileSync(path.join(dir, '_headers'), 'utf8'), pp = (H.match(/Permissions-Policy: (.*)/) || [])[1];
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg' };
  const root = path.resolve(dir);
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, Object.assign({ 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }, pp ? { 'Permissions-Policy': pp } : {}));
    r.end(fs.readFileSync(f));
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(s)));
}
const WORLD = process.argv.includes('--world');
function launch() {
  const args = ['--no-sandbox', '--autoplay-policy=user-gesture-required', ...(WORLD ? WORLD_ARGS : [])];
  if (process.env.CHROME_PATH) return PW.chromium.launch({ executablePath: process.env.CHROME_PATH, args });
  return PW.chromium.launch({ args });
}

const srv = await serve(SITE), origin = 'http://127.0.0.1:' + srv.address().port;
const browser = await launch();
const page = await browser.newPage(WORLD ? { viewport: WORLD_VIEWPORT } : {});
if (WORLD) await page.addInitScript(worldStub);
const bad = [], audio = [], errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('request', (q) => {
  const u = q.url();
  if (q.resourceType() === 'media' || /\.(mp3|m4a|aac|ogg|opus|wav|flac|webm)(\?|$)/i.test(u) || /\/assets\/sound\//.test(u)) audio.push(u);
});
if (NET.length === 2) { const c = await page.context().newCDPSession(page); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: NET[1], downloadThroughput: NET[0] * 125000, uploadThroughput: 5 * 125000 }); }
await page.addInitScript(() => {
  const A = window.AudioContext, T = (window.__T = {}), ms = () => performance.now(); window.__made = 0; window.__srcs = [];
  document.addEventListener('click', () => { if (!T.press) T.press = ms(); }, true);
  Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true });
  window.AudioContext = function (o) {
    window.__made++; const c = (window.__ctx = new A(o)), an = (window.__an = c.createAnalyser()), buf = new Float32Array((an.fftSize = 512));
    const iv = setInterval(() => { an.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v; const db = 10 * Math.log10(e / buf.length + 1e-20);
      for (const th of [-60, -40]) if (db > th && !T['heard' + th]) T['heard' + th] = ms(); if (T['heard-40']) clearInterval(iv); }, 4);
    return c;
  };
  window.AudioContext.prototype = A.prototype;
  const con = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (n) { if (window.__ctx && n === window.__ctx.destination && this !== window.__an) con.call(this, window.__an); return con.apply(this, arguments); };
  const dec = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function () { if (!T.dec) T.dec = ms(); return dec.apply(this, arguments); };
  const go = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (w) { const c = window.__ctx; if (c && this.buffer && this.buffer.duration > 20) { const t = ms() + Math.max(0, ((w || 0) - c.currentTime) * 1000); if (!(T.note <= t)) T.note = t; } return go.apply(this, arguments); };
  const make = A.prototype.createBufferSource;
  A.prototype.createBufferSource = function () {
    const n = make.apply(this, arguments), rec = { n, ended: false };
    n.addEventListener('ended', () => { rec.ended = true; });
    window.__srcs.push(rec); return n;
  };
});
const state = () => page.evaluate(() => {
  const b = document.getElementById('sound'), c = window.__ctx, s = window.__srcs, sheet = s.filter((r) => r.n.buffer && r.n.buffer.duration > 20);
  return { session: navigator.audioSession.type, made: window.__made, shown: !!b && !b.hidden, pressed: b && b.getAttribute('aria-pressed'), state: c && c.state, t: c ? c.currentTime : 0, rate: c ? c.sampleRate : 0,
    score: !!(window.SCORE && typeof window.SCORE.play === 'function'), notes: sheet.length, playing: sheet.filter((r) => !r.ended).length, looping: sheet.filter((r) => r.n.loop && !r.ended).length };
});

await page.goto(origin + '/');
await page.waitForTimeout(2000);
const before = await state();
if (before.made !== 0) bad.push(`an audio context was made before the press (${before.made})`);
if (before.session !== 'auto') bad.push(`the audio session was set before the press (${before.session})`);
if (audio.length) bad.push(`audio was requested before the press: ${audio.join(', ')}`);
if (!before.shown) bad.push('the sound icon is not shown');
if (before.pressed !== 'false') bad.push(`the icon is ${before.pressed} before the press (want false)`);
if (!before.score) bad.push('the score (score.js) has not registered');

const CAL_REF = 354;
const cal = FIRST && WORLD ? await page.evaluate(async () => {
  const one = () => new Promise((ok) => { const x = new Float32Array(524288), t0 = performance.now(); let k = 0, s = 1;
    (function step() { for (let j = 0; j < x.length; j++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; x[j] = (s >>> 0) / 2147483648 - 1; } if (++k < 9) setTimeout(step, 0); else ok(performance.now() - t0); })(); });
  const r = []; for (let i = 0; i < 3; i++) r.push(await one()); return r.sort((a, b) => a - b)[1];
}) : 0;
const factor = cal ? cal / CAL_REF : 1, BAR = Math.round(FIRST * factor);
await page.click('#sound');
const pressed = Date.now();
await page.waitForFunction(() => window.__T['heard-40'], null, { timeout: NET.length ? Math.max(60000, BAR + 5000) : 4000 }).catch(() => {});
const when = await page.evaluate(() => { const T = window.__T, o = {}; for (const k of ['note', 'heard-60', 'heard-40', 'dec']) o[k] = T[k] ? Math.round(T[k] - T.press) : null; return o; });
await page.waitForTimeout(Math.max(0, 4000 - (Date.now() - pressed)));
const on = await state();
await page.waitForTimeout(12000);
const later = await state();
when.last = await page.evaluate(() => { const e = performance.getEntriesByType('resource').filter((r) => /\/assets\/sound\//.test(r.name))[0]; return e && e.responseEnd ? Math.round(e.responseEnd - window.__T.press) : null; });
if (on.made !== 1) bad.push(`the press made ${on.made} audio contexts (want 1)`);
if (on.session !== 'playback') bad.push(`the press set the audio session to ${on.session} (want playback: heard with the ringer off)`);
if (audio.length !== 1) bad.push(`the press requested ${audio.length} files (want 1, the sheet of notes): ${audio.join(', ')}`);
else if (!audio[0].startsWith(origin + '/assets/sound/')) bad.push(`the sheet came from ${audio[0]} (want this site's /assets/sound/)`);
if (on.pressed !== 'true' || on.state !== 'running') bad.push(`after the press the icon is ${on.pressed} and the context ${on.state} (want true, running)`);
if (!(on.notes >= 3 && on.looping >= 3)) bad.push(`the score started ${on.notes} notes, ${on.looping} sustained and playing (want 3 or more: the first voices and the deep end)`);
if (!(later.notes > on.notes)) bad.push(`no new notes between 4 s and 16 s after the press (${on.notes}, then ${later.notes}): the score stopped planning`);
if (FIRST && !(when.note !== null && when.note <= BAR)) bad.push(`the first note began ${when.note ?? 'never'}${when.note ? ' ms' : ''} after the press (want ${BAR} ms or sooner: ${FIRST} x ${factor.toFixed(2)}, this runner's pace${NET.length === 2 ? ` at ${NET[0]} Mbps, ${NET[1]} ms` : ''})`);
if (FIRST && NET.length === 2 && !(when.dec !== null && when.last !== null && when.dec < when.last)) bad.push(`the sheet's first decode began at ${when.dec ?? 'never'}${when.dec !== null ? ' ms' : ''}, its last byte at ${when.last ?? '-'} ms after the press (want the decode first: the sheet read as it arrives)`);
if (errs.length) bad.push('the page threw: ' + errs.join(' | '));

await page.click('#sound');
await page.waitForTimeout(2000);
const off = await state();
if (off.pressed !== 'false' || off.state !== 'suspended') bad.push(`after the second press the icon is ${off.pressed} and the context ${off.state} (want false, suspended)`);

await page.click('#sound');
await page.waitForTimeout(800);
const again = await state();
if (again.pressed !== 'true' || again.state !== 'running') bad.push(`after the third press the icon is ${again.pressed} and the context ${again.state} (want true, running)`);
if (again.made !== 1 || audio.length !== 1) bad.push(`the third press made or fetched more (contexts ${again.made}, requests ${audio.length}; want 1 each)`);

console.log(`before: ${before.made} contexts, ${before.shown ? 'shown' : 'hidden'}, pressed ${before.pressed}, score ${before.score ? 'registered' : 'missing'}`);
console.log(`first sound${NET.length === 2 ? ` (${NET[0]} Mbps, ${NET[1]} ms${WORLD ? ', the world running' : ''})` : WORLD ? ' (the world running)' : ''}: the first note begins ${when.note ?? '-'} ms after the press (the sheet's first decode at ${when.dec ?? '-'}, its last byte at ${when.last ?? '-'}); heard over -60 dBFS at ${when['heard-60'] ?? '-'} ms, over -40 at ${when['heard-40'] ?? '-'} ms${cal ? `; the runner's pace ${cal.toFixed(1)} ms (reference ${CAL_REF}, factor ${factor.toFixed(2)}, the bar ${BAR} ms)` : ''}`);
console.log(`press: session ${on.session}, ${on.made} context ${on.state} at ${on.rate} Hz, ${audio.length} request(s); ${on.notes} notes started by 4 s (${on.looping} sustained), ${later.notes} by 16 s; second: ${off.pressed}, ${off.state}; third: ${again.pressed}, ${again.state}`);
await browser.close(); srv.close();
for (const b of bad) console.log('::error::' + b);
process.exit(bad.length ? 1 : 0);
