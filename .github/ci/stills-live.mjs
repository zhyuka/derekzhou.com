import path from 'node:path';
import crypto from 'node:crypto';
import { worldKey, unpack, ASSET, TAG, STILL_DIR, setFolder } from '../../tools/stills.mjs';

const A = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''); const v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
class Fail extends Error {}
const fail = (m) => { throw new Fail(m); };
async function ask(url, headers) {
  for (let i = 1; ; i++) {
    let why;
    try { const r = await fetch(url, { headers, signal: AbortSignal.timeout(120000) }); if (r.status < 500 || i === 3) return r; why = 'answered ' + r.status; await r.body?.cancel(); }
    catch (e) { why = 'no answer (' + (e.cause?.code || e.message) + ')'; if (i === 3) fail(`${url}: ${why}`); }
    console.log(`stills-live: ${url}: ${why}: asked again`); await new Promise((f) => setTimeout(f, i * +(A.retry || 2000)));
  }
}
async function main() {
if (!A.plain || !A.url) { console.error('usage: stills-live.mjs --plain PLAIN_BUILD --url URL [--timeout S]'); return 2; }
const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY;
if (!token || !repo) fail('GITHUB_TOKEN and GITHUB_REPOSITORY are needed');
const h = { authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-post-deploy' };
const api = (process.env.STILLS_API || 'https://api.github.com') + '/repos/' + repo;

const key = worldKey(path.resolve(A.plain));
const rel = await ask(api + '/releases/tags/' + TAG(key), { ...h, accept: 'application/vnd.github+json' });
if (rel.status === 404) {
  await rel.body?.cancel();
  const base = A.url.replace(/\/$/, ''), get = (p) => ask(base + p, { 'cache-control': 'no-cache', 'user-agent': 'derekzhou.com-post-deploy' });
  const page = await (await get('/')).text(), bt = await (await get('/build.txt')).text();
  if (/class="still"|\/assets\/still\//.test(page)) fail(`no release ${TAG(key)}, yet live's page asks for a still (a stale still from another world)`);
  const line = bt.split('\n').find((l) => l.startsWith('stills: ')) || '';
  if (!/^stills: (no set baked for this world yet|no STILLS_TOKEN)/.test(line)) fail(`no release ${TAG(key)}, and live's /build.txt says "${line.replace(/[^ -~]/g, ' ').slice(0, 120)}", not that it shipped without stills`);
  console.log(`stills-live: no set for live's world (${TAG(key).slice(0, 19)}): live ships without stills, cleanly (no still asked for; build.txt: "${line.slice(0, 80)}")`);
  return 0;
}
if (!rel.ok) fail('the release lookup answered ' + rel.status);
const a = ((await rel.json()).assets || []).find((x) => x.name === ASSET);
if (!a) fail(TAG(key) + ' has no ' + ASSET);
const d = await ask(api + '/releases/assets/' + a.id, { ...h, accept: 'application/octet-stream' });
if (!d.ok) fail('the pack download answered ' + d.status);
const set = unpack(Buffer.from(await d.arrayBuffer()), key), name = [...set.keys()].sort()[0];
const want = crypto.createHash('sha256').update(set.get(name)).digest('hex');
const url = A.url.replace(/\/$/, '') + '/' + STILL_DIR + '/' + setFolder(set) + '/' + name,
  until = Date.now() + 1000 * +(A.timeout || 600);
for (;;) {
  const r = await fetch(url, { headers: { 'cache-control': 'no-cache', 'user-agent': 'derekzhou.com-post-deploy' } }).catch((e) => ({ status: 0, e }));
  if (r.status === 200) {
    const got = crypto.createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex');
    if (got !== want) fail(`${url}: its bytes are not the set's (${got.slice(0, 12)}, not ${want.slice(0, 12)})`);
    console.log(`stills-live: ${url} is the set's (${TAG(key).slice(0, 19)}, ${set.size} stills)`); return 0;
  }
  await r.body?.cancel?.();
  if (Date.now() > until) fail(`${url} answered ${r.status}${r.e ? ' (' + r.e.message + ')' : ''}: live does not serve its stills (is STILLS_TOKEN set in Pages?)`);
  await new Promise((f) => setTimeout(f, 15000));
}
}
async function buildSaid() {
  try {
    const r = await fetch(A.url.replace(/\/$/, '') + '/build.txt', { headers: { 'cache-control': 'no-cache', 'user-agent': 'derekzhou.com-post-deploy' } });
    const line = (await r.text()).split('\n').find((l) => l.startsWith('stills: '));
    return line ? ' The live build says "' + line.replace(/[^ -~]/g, ' ').slice(0, 200) + '".' : ' (/build.txt says nothing of the stills: a build from before tools/build.mjs wrote it)';
  } catch (e) { return ''; }
}
try { process.exitCode = await main(); } catch (e) { if (!(e instanceof Fail)) throw e; console.error('stills-live: FAIL: ' + e.message + (A.url ? await buildSaid() : '')); process.exitCode = 1; }
