import path from 'path';
import http from 'http';
import https from 'https';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { worldKey, pack, unpack, ASSET, TAG, STILL } from './stills.mjs';

function fetch(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url), mod = u.protocol === 'http:' ? http : https;
    const q = mod.request(u, { method, headers: { ...headers, connection: 'close' }, agent: false }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('error', reject);
      res.on('end', () => { const t = Buffer.concat(chunks).toString('utf8'); resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, text: async () => t }); });
    });
    q.on('error', reject); q.setTimeout(120000, () => q.destroy(new Error('timed out: ' + u.host)));
    q.end(body);
  });
}

function fetchBytes(url, headers, hops = 3) {
  return new Promise((resolve, reject) => {
    const u = new URL(url), mod = u.protocol === 'http:' ? http : https;
    const q = mod.request(u, { headers: { ...headers, connection: 'close' }, agent: false }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('error', reject);
      res.on('end', () => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops > 0) {
          const next = new URL(res.headers.location, u), same = next.host === u.host;
          return resolve(fetchBytes(next.href, same ? headers : { accept: headers.accept, 'user-agent': headers['user-agent'] }, hops - 1));
        }
        if (res.statusCode < 200 || res.statusCode >= 300) return reject(new Error(res.statusCode + ' ' + Buffer.concat(chunks).toString('utf8').slice(0, 200)));
        resolve(Buffer.concat(chunks));
      });
    });
    q.on('error', reject); q.setTimeout(120000, () => q.destroy(new Error('timed out: ' + u.host)));
    q.end();
  });
}

const A = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''); const v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
const USAGE = 'usage: stills-release.mjs --site PLAIN_BUILD (--have | --bake DIR [--dry] [--status SHA] | --reuse BASE_BUILD [--status SHA] | --fetch DIR) | --fail SHA --why TEXT';
async function main() {
if (!A.fail && (!A.site || (!A.have && !A.bake && !A.reuse && typeof A.fetch !== 'string'))) { console.error(USAGE); return 2; }

const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY;
const h = { authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28', accept: 'application/vnd.github+json', 'user-agent': 'derekzhou.com-bake' };
const api = (process.env.STILLS_API || 'https://api.github.com') + '/repos/' + repo;
async function j(r) { const t = await r.text(); if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 300)); return t ? JSON.parse(t) : {}; }
function need() { if (!token || !repo) { console.error('stills-release: GITHUB_TOKEN and GITHUB_REPOSITORY are needed'); return false; } return true; }
async function status(sha, state, description) {
  await j(await fetch(api + '/statuses/' + sha, { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({
    state, context: 'stills', description: description.slice(0, 140),
    target_url: process.env.GITHUB_RUN_ID ? `https://github.com/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}` : undefined,
  }) }));
  console.log(`stills-release: status stills ${state} on ${sha.slice(0, 10)}: ${description}`);
}

if (A.fail) { if (!need()) return 2; await status(String(A.fail), 'failure', String(A.why || 'the stills job failed')); return 0; }

const key = worldKey(path.resolve(A.site));
async function release() {
  const r = await fetch(api + '/releases/tags/' + TAG(key), { headers: h });
  if (r.status === 404) return null;
  return j(r);
}
const packOf = (rel) => (rel && rel.assets || []).find((a) => a.name === ASSET), whole = (a) => !!a && (a.state === undefined || a.state === 'uploaded');
const up = (rel) => whole(packOf(rel));
const RETRY = +(process.env.STILLS_RETRY_MS || 5000);
async function send(rel, buf) {
  for (let t = 1; ; t++) {
    const left = packOf(rel);
    if (left) await fetch(api + '/releases/assets/' + left.id, { method: 'DELETE', headers: h });
    try {
      await j(await fetch(rel.upload_url.replace(/\{.*\}$/, '') + '?name=' + ASSET, { method: 'POST', headers: { ...h, 'content-type': 'application/octet-stream', 'content-length': String(buf.length) }, body: buf }));
      return;
    } catch (e) {
      if (t >= 3) throw e;
      console.log(`stills-release: the upload failed (${e.message}): again`);
    }
    await new Promise((ok) => setTimeout(ok, RETRY * t));
    rel = (await release()) || rel; if (up(rel)) return;
  }
}

if (A.have) {
  if (!need()) return 2; const ok = up(await release());
  console.log(`stills-release: ${TAG(key)} ${ok ? 'is up' : 'is not up'}`);
  if (ok && A.status) await status(String(A.status), 'success', `${TAG(key).slice(0, 19)}: up already`);
  return ok ? 0 : 3;
}
async function setOf(k) {
  const r0 = await fetch(api + '/releases/tags/' + TAG(k), { headers: h }), rel0 = r0.status === 404 ? null : await j(r0), a0 = packOf(rel0);
  return whole(a0) ? unpack(await fetchBytes(api + '/releases/assets/' + a0.id, { ...h, accept: 'application/octet-stream' }), k) : null;
}
if (typeof A.fetch === 'string') {
  if (!need()) return 2;
  const set = await setOf(key);
  if (!set) { console.log(`stills-release: fetch: ${TAG(key)} is not up`); return 3; }
  const dir = path.resolve(A.fetch), man = {}; fs.mkdirSync(dir, { recursive: true });
  for (const [name, b] of set) if (STILL.test(name)) { fs.writeFileSync(path.join(dir, name), b); man[name] = { key: 'fetch ' + key, sha: crypto.createHash('sha256').update(b).digest('hex') }; }
  fs.writeFileSync(path.join(dir, 'bake.json'), JSON.stringify(man));
  const n0 = Object.keys(man).length;
  console.log(`stills-release: fetch: ${TAG(key)}, ${n0} stills${set.size > n0 ? ' (its ' + (set.size - n0) + ' sidecars left out)' : ''}, in ${dir}`);
  return 0;
}
let from = '';
if (A.reuse) {
  if (!need()) return 2;
  const k0 = worldKey(path.resolve(String(A.reuse)));
  if (k0 === key) { console.error('stills-release: --reuse: the base build is this build (the same key)'); return 2; }
  const set = await setOf(k0);
  if (!set) { console.log(`stills-release: reuse: ${TAG(k0)} is not up`); return 3; }
  const dir = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'reuse-')), man = {};
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, b] of set) { fs.writeFileSync(path.join(dir, name), b); man[name] = { key: 'reuse ' + k0, sha: crypto.createHash('sha256').update(b).digest('hex') }; }
  fs.writeFileSync(path.join(dir, 'bake.json'), JSON.stringify(man));
  A.bake = dir; from = k0;
  const n0 = [...set.keys()].filter((x) => STILL.test(x)).length;
  console.log(`stills-release: reuse: ${TAG(k0)}, ${n0} stills${set.size > n0 ? ' and ' + (set.size - n0) + ' sidecars' : ''}, for ${key}`);
}
const buf = pack(path.resolve(A.bake), key), u = unpack(buf, key);
const n = [...u.keys()].filter((x) => STILL.test(x)).length, ns = u.size - n;
console.log(`stills-release: key ${key}, ${n} stills${ns ? ' and ' + ns + ' sidecars' : ''}, ${buf.length} B packed`);
if (A.dry) return 0;
if (!need()) return 2;
let rel = await release();
if (up(rel)) console.log('stills-release: ' + TAG(key) + ' is up already: left as it is');
else {
  if (!rel) rel = await j(await fetch(api + '/releases', { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({
    tag_name: TAG(key), target_commitish: process.env.STILLS_TARGET || process.env.GITHUB_SHA || undefined, name: 'stills ' + key.slice(0, 12),
    body: `The openings' stills for world ${key} (${n} stills${ns ? ', each with its sidecar' : ''}${from ? `, the same as world ${from}'s: tools/stills-same.mjs found the two builds draw the same first frames` : ''}). Fetched by tools/build.mjs; docs/deploy.md, "The stills".`, prerelease: true, make_latest: 'false',
  }) }));
  await send(rel, buf);
  console.log('stills-release: ' + TAG(key) + ' up (' + buf.length + ' B)');
  if (process.env.STILLS_DEPLOY_HOOK) {
    const r = await fetch(process.env.STILLS_DEPLOY_HOOK, { method: 'POST' });
    console.log('stills-release: the deploy hook answered ' + r.status);
  }
}
if (A.status) await status(String(A.status), 'success', `${TAG(key).slice(0, 19)}: ${n} stills${ns ? ' and sidecars' : ''}${from ? ', ' + TAG(from).slice(0, 19) + '\'s' : ''}`);
return 0;
}
process.exitCode = await main();
