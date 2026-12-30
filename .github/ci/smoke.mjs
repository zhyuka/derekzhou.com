import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import https from 'node:https';
import http from 'node:http';
import { parseHeaders, headersFor } from './serve.mjs';
import { challenged, said } from './cf-challenge.mjs';
import { SET_SCRIPT, TWICE, again, setScripts, settled, tried, twice } from './smoke-sets.mjs';

const A = {}; for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const URL0 = (A.url || 'https://derekzhou.com').replace(/\/$/, ''), SITE = A.site || 'site', SHA = A.sha || '', TIMEOUT = +(A.timeout || 600), RETRY = { every: +(A.retry || 2000) }, SHAS = SHA.split(',').filter(Boolean);
const PRIVATE = (A.private || '/studio/,/studio').split(',');
const NOT_SERVED = ['/CLAUDE.md', '/%43LAUDE.md', '/.gitignore', '/.github/workflows/validate.yml', '/subset-fonts.sh', '/download-fonts.sh', '/package.json', '/src/sound.js', '/tools/minify.mjs'];
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const UA = 'derekzhou.com-post-deploy-smoke', ENC = 'br, gzip, deflate';
const get = (p) => tried(p, async () => { const r = await fetch(URL0 + p, { redirect: 'manual', signal: AbortSignal.timeout(30000), headers: { 'cache-control': 'no-cache', 'accept-encoding': ENC, 'user-agent': UA } }); return { status: r.status, headers: r.headers, body: Buffer.from(await r.arrayBuffer()) }; }, RETRY);
const raw = (p) => tried(p, () => new Promise((res, rej) => (URL0.startsWith('https:') ? https : http).get(URL0 + p, { headers: { 'cache-control': 'no-cache', 'accept-encoding': ENC, 'user-agent': UA }, timeout: 30000 }, (r) => {
  const c = []; r.on('data', (d) => c.push(d)); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(c) })); r.on('error', rej);
}).on('timeout', function () { this.destroy(new Error('no answer in 30 s')); }).on('error', rej)), RETRY);
const refsOf = (html) => [...new Set([...html.matchAll(/(?:href|src)="(\/[^"#?]+)"/g)].map((m) => m[1]))];
const files = fs.readdirSync(SITE, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(SITE, f)).isFile() && !path.basename(f).startsWith('_'));

async function served() {
  const bt = await get('/build.txt').catch(() => null);
  const first = bt && bt.status === 200 ? bt.body.toString().split('\n')[0].trim() : '';
  if (/^[0-9a-f]{40}$/.test(first)) return SHAS.includes(first) ? 'build.txt ' + first.slice(0, 10) : null;
  for (const f of files) {
    if (f.endsWith('.html')) continue;
    const r = await get('/' + f.split(path.sep).join('/')), mine = fs.readFileSync(path.join(SITE, f));
    if (r.status !== 200) return null;
    if (f === 'robots.txt') { if (!r.body.toString().includes(mine.toString().trim())) return null; continue; }
    if (sha256(r.body) !== sha256(mine)) return null;
  }
  const home = (await get('/')).body.toString(), want = refsOf(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'));
  return want.every((r) => home.includes('"' + r + '"')) ? 'bytes' : null;
}

const t0 = Date.now(); let how = null;
while (!(how = await served().catch(() => null))) {
  if ((Date.now() - t0) / 1000 > TIMEOUT) break;
  console.log(`not served yet (${((Date.now() - t0) / 1000).toFixed(0)} s)`); await new Promise((r) => setTimeout(r, 15000));
}
const fail = [], ok = [], warn = [];
const check = (cond, msg) => (cond ? ok : fail).push(msg);
check(!!how, how ? `this commit is served (${how}, after ${((Date.now() - t0) / 1000).toFixed(0)} s)` : `this commit was not served within ${TIMEOUT} s`);

const rules = parseHeaders(fs.readFileSync(path.join(SITE, '_headers'), 'utf8'));
const want = (p, name) => headersFor(rules, p).filter(([k]) => k.toLowerCase() === name.toLowerCase()).map(([, v]) => v);
const homeCsp = want('/', 'Content-Security-Policy').join(', ');
let home = await get('/');
for (const s of [15, 30, 60]) {
  if (!challenged(home, homeCsp)) break;
  console.log(`/ challenged by Cloudflare (${home.status}; ${said(home)}): asked again in ${s} s`); await new Promise((r) => setTimeout(r, s * 1000));
  home = await get('/');
}
const homeChallenged = challenged(home, homeCsp);
const now = homeChallenged ? { home, old: false } : await settled({ home, want: refsOf(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8')), ask: () => get('/'), every: +(A.settle || 5000), wait: 12 * +(A.settle || 5000) });
home = now.home;
if (homeChallenged) warn.push(`/ challenged by Cloudflare: can't tell (${home.status}; ${said(home)}; still so after 3 tries over 105 s): / answering 200 with _headers' CSP and HSTS, no start file, and the files / references were not checked`);
else {
  check(home.status === 200, `/ answers ${home.status || home.body}`);
  check(!now.old, `/ is this build's page${now.old ? ' (it still names an earlier one\'s files)' : ''}`);
  const csp = home.headers.get('content-security-policy') || '';
  check(csp && csp === homeCsp, `/'s CSP is _headers' own${csp ? '' : ' (none served)'}`);
  check(/max-age=\d+/.test(home.headers.get('strict-transport-security') || ''), `/ has HSTS`);
  check(!/\/start[.-][\w.-]*\.js/.test(home.body.toString() + ' ' + (home.headers.get('link') || '')), `/ loads no start file (deleted 2026-11-07), by tag or preload`);
}
const notFound = await get('/no-such-page-' + Date.now());
const why = (x) => [x.headers.get('cf-mitigated') && 'cf-mitigated: ' + x.headers.get('cf-mitigated'), x.headers.get('server') && 'server: ' + x.headers.get('server'), x.headers.get('cf-ray') && 'cf-ray: ' + x.headers.get('cf-ray'), JSON.stringify(x.body.toString().slice(0, 100))].filter(Boolean).join(', ');
if (notFound.status === 404 && notFound.body.toString().includes('404')) ok.push('an unknown path is the 404 page with status 404');
else if (challenged(notFound)) warn.push(`an unknown path challenged by Cloudflare: can't tell (${notFound.status}; ${why(notFound)})`);
else fail.push(`an unknown path is the 404 page with status ${notFound.status} (${why(notFound)})`);
const work = await get('/work'), workCsp = want('/work', 'Content-Security-Policy').join(', ');
if (challenged(work, workCsp)) warn.push(`/work challenged by Cloudflare: can't tell (${work.status}; ${said(work)})`);
else {
  check(work.status === 200, `/work answers ${work.status}`);
  check((work.headers.get('content-security-policy') || '') === workCsp, `/work's CSP is _headers' own`);
  for (const p of ['/work.html', '/work/']) {
    const x = await get(p), loc = x.headers.get('location') || '';
    if (challenged(x)) warn.push(`${p} challenged by Cloudflare: can't tell whether it goes to /work (${x.status}; ${said(x)})`);
    else check(x.status === 308 && /\/work$/.test(loc), `${p} -> /work (${x.status}${loc ? ' ' + loc : ''})`);
  }
}
const refs = new Set([...(homeChallenged ? [] : refsOf(home.body.toString())), ...refsOf((await get('/404.html')).body.toString()), ...(challenged(work, workCsp) ? [] : refsOf(work.body.toString()))]);
for (const r of refs) {
  const x = await again(r, () => get(r));
  const page = r.endsWith('.html') || !/\.\w+$/.test(r.slice(r.lastIndexOf('/') + 1));
  const imm = /immutable/.test(x.headers.get('cache-control') || '');
  check(x.status === 200 && (page || imm), `${r}: ${x.status}${page ? ', a page' : imm ? ', immutable' : ', NOT immutable'}`);
}
const sets = [];
for (const f of files) {
  const p = '/' + f.split(path.sep).join('/');
  if (!want(p, 'Content-Encoding').some((v) => /^br$/i.test(v.trim()))) continue;
  if (SET_SCRIPT.test(f)) { sets.push(f); continue; }
  const x = await again(p, () => raw(p)).catch((e) => ({ status: 0, headers: {}, body: Buffer.from(String(e)) })), mine = fs.readFileSync(path.join(SITE, f));
  if (challenged(x)) { warn.push(`${p} challenged by Cloudflare: can't tell whether its stored Brotli is served (${x.status}; ${said(x)})`); continue; }
  const enc = String(x.headers['content-encoding'] || 'none');
  check(x.status === 200 && enc === 'br' && x.body.equals(mine), `${p}: the stored Brotli served as stored (${x.status}, ${enc}, ${x.body.length} B${x.body.equals(mine) ? '' : ' against ' + mine.length + ' B stored' + (twice(x) ? TWICE : '')})`);
}
if (homeChallenged) { if (sets.length) warn.push(`/ challenged by Cloudflare: can't tell which ${sets.join(' and ')} live loads`); }
else for (const [good, m] of await setScripts({ names: sets, mine: (n) => fs.readFileSync(path.join(SITE, n)), refs: refsOf(home.body.toString()), raw })) check(good, m);
for (const p of NOT_SERVED) { const x = await get(p), loc = x.headers.get('location') || ''; check(x.status === 404 || (x.status === 301 && loc === '/'), `${p} not served (${x.status}${loc ? ' -> ' + loc : ''})`); }
for (const p of PRIVATE) {
  const x = await get(p), loc = x.headers.get('location') || '';
  if (challenged(x)) { warn.push(`${p} challenged by Cloudflare: can't tell whether it is behind Access (${x.status}; ${said(x)})`); continue; }
  check((x.status === 302 && /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com\//.test(loc)) || [401, 403].includes(x.status), `${p} behind Access (${x.status}${loc ? ' -> ' + loc.split('?')[0] : ''})`);
}
const report = { url: URL0, sha: SHA, served: how, ok, warn, fail };
if (A.out) fs.writeFileSync(A.out, JSON.stringify(report, null, 1));
for (const m of ok) console.log('ok   ' + m); for (const m of warn) console.log('WARN ' + m + (process.env.GITHUB_ACTIONS ? '\n::warning::live smoke: ' + m : '')); for (const m of fail) console.log('FAIL ' + m);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Live smoke: ${fail.length ? '**failed**' : warn.length ? `passed, **${warn.length} can't tell**` : 'passed'}\n\n` + fail.map((m) => `- **${m}**\n`).join('') + warn.map((m) => `- warning: ${m}\n`).join('') + ok.map((m) => `- ${m}\n`).join(''));
process.exit(fail.length ? 1 : 0);
