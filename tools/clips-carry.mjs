import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TAG, ASSET, CLIP, MANIFEST } from './clips.mjs';
import { ask } from './stills.mjs';

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

export const isUp = (a) => a.state === undefined || a.state === 'uploaded';
async function pages(url, headers, what, last, fetch, waitMs) {
  const out = [];
  for (let page = 1; page < last; page++) {
    const r = await ask(url + '?per_page=100&page=' + page, { headers, read: (x) => x.json(), fetch, waitMs });
    if (!r.ok) throw new Error(what + ': ' + r.status);
    out.push(...r.body); if (r.body.length < 100) break;
  }
  return out;
}
const listed = (api, h, id, fetch, waitMs) => pages(api + '/releases/' + id + '/assets', h, 'the assets of release ' + id, 20, fetch, waitMs);
export async function assetsOf(api, h, id, fetch = globalThis.fetch, waitMs = 500) {
  return (await listed(api, h, id, fetch, waitMs)).filter((x) => ASSET.test(x.name) && isUp(x));
}

export async function putAsset({ api, uploads, id, h, name, type, body, fetch = globalThis.fetch, tries = 4, waitMs = 2000 }) {
  let said = '';
  for (let t = 1; t <= tries; t++) {
    try {
      const r = await fetch(uploads + '/releases/' + id + '/assets?name=' + encodeURIComponent(name), { method: 'POST', headers: { ...h, 'content-type': type }, body, signal: AbortSignal.timeout(300000) });
      if (r.ok) return;
      said = 'answered ' + r.status;
      if (r.status === 422) {
        const had = (await listed(api, h, id, fetch, waitMs)).find((x) => x.name === name);
        if (had && isUp(had)) return;
        if (had) await fetch(api + '/releases/assets/' + had.id, { method: 'DELETE', headers: h, signal: AbortSignal.timeout(120000) });
      }
    } catch (e) { said = 'failed (' + (e && e.message || e) + ')'; }
    if (t < tries) await new Promise((ok) => setTimeout(ok, waitMs * t));
  }
  throw new Error(name + ': the upload ' + said + ', ' + tries + ' times over');
}

export async function carry({ key, samples, repo, token, check = false, fetch = globalThis.fetch, api: base = 'https://api.github.com', uploads = 'https://uploads.github.com', waitMs = 500, log = () => {} }) {
  const api = base + '/repos/' + repo, h = { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-clips-carry' };
  if (!samples.size) return { carried: 0, why: 'no samples' };
  const rels = await pages(api + '/releases', h, 'the releases', 10, fetch, waitMs);
  const mine = rels.find((x) => x.tag_name === TAG(key));
  if (!mine) throw new Error('no release ' + TAG(key) + ' (the prep job makes it)');
  const cands = check ? [mine] : rels.filter((x) => /^clips-[0-9a-f]{64}$/.test(x.tag_name) && x.tag_name !== TAG(key)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  let from = null, fromA = null;
  for (const c of cands) { const a = await assetsOf(api, h, c.id, fetch, waitMs); if (a.length > (fromA ? fromA.length : 0)) { from = c; fromA = a; } }
  if (!from) return { carried: 0, why: 'no other clip set to carry over' };
  const byName = new Map(fromA.map((x) => { const m = ASSET.exec(x.name); return [m[1] + '.mp4', { a: x, sha: m[2] }]; }));
  if (check) {
    const res = [...samples].map(([n, b]) => { const o = byName.get(n); return [n, !o ? 'not in the set' : o.sha === sha(b) ? 'the same bytes' : 'DIFFERS (' + sha(b).slice(0, 12) + ', the set ' + o.sha.slice(0, 12) + ')']; });
    for (const [n, w] of res) log(n + ': ' + w);
    const same = res.filter(([, w]) => w === 'the same bytes').length;
    return { carried: 0, base: from.tag_name, same, why: same + ' of ' + res.length + ' samples baked again are byte for byte the set\'s' };
  }
  for (const [n, b] of samples) {
    const o = byName.get(n);
    if (!o) return { carried: 0, base: from.tag_name, why: n + ' is not in ' + from.tag_name.slice(0, 18) + ': nothing to compare it with' };
    if (o.sha !== sha(b)) return { carried: 0, base: from.tag_name, why: n + ' differs from ' + from.tag_name.slice(0, 18) + "'s (" + sha(b).slice(0, 12) + ', not ' + o.sha.slice(0, 12) + '): the frames changed' };
  }
  const have = new Set((await assetsOf(api, h, mine.id, fetch, waitMs)).map((x) => x.name));
  let n = 0;
  for (const [, o] of [...byName].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (have.has(o.a.name)) continue;
    const d = await ask(api + '/releases/assets/' + o.a.id, { headers: { ...h, accept: 'application/octet-stream' }, read: (x) => x.arrayBuffer(), fetch, waitMs });
    if (!d.ok) throw new Error(o.a.name + ': the download answered ' + d.status);
    const b = Buffer.from(d.body);
    if (sha(b) !== o.sha) throw new Error(o.a.name + ': its bytes are not the sha256 its name carries');
    await putAsset({ api, uploads: uploads + '/repos/' + repo, id: mine.id, h, name: o.a.name, type: 'video/mp4', body: b, fetch, waitMs: 4 * waitMs });
    n++; if (n % 50 === 0) log(n + ' carried');
  }
  return { carried: n, base: from.tag_name, why: samples.size + ' samples the same bytes as ' + from.tag_name.slice(0, 18) + "'s: " + n + ' clips carried over (' + have.size + ' were up)' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
  if (!A.key || !A.samples) { console.error('usage: clips-carry.mjs --key KEY --samples DIR'); process.exitCode = 2; }
  else {
  const man = JSON.parse(fs.readFileSync(path.join(A.samples, MANIFEST), 'utf8')), samples = new Map();
  for (const n of Object.keys(man).sort()) if (CLIP.test(n) && fs.existsSync(path.join(A.samples, n))) samples.set(n, fs.readFileSync(path.join(A.samples, n)));
  const r = await carry({ key: A.key, samples, check: !!A.check, repo: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN, log: (m) => console.log('clips-carry: ' + m) });
  console.log('clips-carry: ' + r.why);
  }
}
