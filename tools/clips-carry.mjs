// clips-carry.mjs (tools): a clip set carried over to a new clip key when the world's change leaves the clips' frames the
// same (SPEED, 2026-12-24; the hub: "yes to carrying the clip set over when a world change leaves the frames identical,
// but the sample must include lands 4, 11 and 15"). The clip key is what a clip can see (tools/clips.mjs: the canvas's
// scripts), so a change the bake never runs (the clip's catch-up, the cut, a path only a shown world takes) still makes a
// new key and would throw away about 6 h of baking. clips.yml's carry job bakes a few sample clips under the new key
// (bake-clips.js, as the bake would) and runs this: if every sample is byte for byte the base set's clip of the same
// name, every clip of the base set the new release lacks is copied to it (its asset name carries its sha256, so it is the
// same bytes); the bake then bakes only what is still missing. Any sample different or missing in the base: nothing is
// carried, and the bake bakes the whole set as before.
// The base: the fullest other clips-* release, the newest where two hold as many (a chain of world changes carries from set
// to set). Not simply the newest that holds clips: a head's set left part baked when its PR moved on (234 of 576,
// 2026-12-26) stood before the whole one, lacked a sample, and the next key was baked from nothing though not a frame had changed.
// --check: the samples against this key's own set, nothing copied (is the bake byte for byte reproducible?).
//   node tools/clips-carry.mjs --key KEY --samples DIR [--check]     (GITHUB_TOKEN, GITHUB_REPOSITORY)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TAG, ASSET, CLIP, MANIFEST } from './clips.mjs';

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

async function assetsOf(api, h, id, fetch) {
  const out = [];
  for (let page = 1; page < 20; page++) {
    const r = await fetch(api + '/releases/' + id + '/assets?per_page=100&page=' + page, { headers: h });
    if (!r.ok) throw new Error('the assets of release ' + id + ': ' + r.status);
    const a = await r.json(); out.push(...a); if (a.length < 100) break;
  }
  return out.filter((x) => ASSET.test(x.name));
}

// samples: Map name (<sky>-<k>-<shape>.mp4) -> bytes. Returns { carried, why, base }
export async function carry({ key, samples, repo, token, check = false, fetch = globalThis.fetch, api: base = 'https://api.github.com', uploads = 'https://uploads.github.com', log = () => {} }) {
  const api = base + '/repos/' + repo, h = { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-clips-carry' };
  if (!samples.size) return { carried: 0, why: 'no samples' };
  const rels = [];
  for (let page = 1; page < 10; page++) {
    const r = await fetch(api + '/releases?per_page=100&page=' + page, { headers: h });
    if (!r.ok) throw new Error('the releases: ' + r.status);
    const a = await r.json(); rels.push(...a); if (a.length < 100) break;
  }
  const mine = rels.find((x) => x.tag_name === TAG(key));
  if (!mine) throw new Error('no release ' + TAG(key) + ' (the prep job makes it)');
  const cands = check ? [mine] : rels.filter((x) => /^clips-[0-9a-f]{64}$/.test(x.tag_name) && x.tag_name !== TAG(key)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  let from = null, fromA = null;
  for (const c of cands) { const a = await assetsOf(api, h, c.id, fetch); if (a.length > (fromA ? fromA.length : 0)) { from = c; fromA = a; } }   // (cands newest first, so of two as full the newer stays)
  if (!from) return { carried: 0, why: 'no other clip set to carry over' };
  const byName = new Map(fromA.map((x) => { const m = ASSET.exec(x.name); return [m[1] + '.mp4', { a: x, sha: m[2] }]; }));
  if (check) {   // (reproducible? each sample against this key's own clip of that name)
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
  const have = new Set((await assetsOf(api, h, mine.id, fetch)).map((x) => x.name));
  let n = 0;
  for (const [, o] of [...byName].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (have.has(o.a.name)) continue;
    const d = await fetch(api + '/releases/assets/' + o.a.id, { headers: { ...h, accept: 'application/octet-stream' } });
    if (!d.ok) throw new Error(o.a.name + ': the download answered ' + d.status);
    const b = Buffer.from(await d.arrayBuffer());
    if (sha(b) !== o.sha) throw new Error(o.a.name + ': its bytes are not the sha256 its name carries');
    const u = await fetch(uploads + '/repos/' + repo + '/releases/' + mine.id + '/assets?name=' + encodeURIComponent(o.a.name), { method: 'POST', headers: { ...h, 'content-type': 'video/mp4' }, body: b });
    if (!u.ok && u.status !== 422) throw new Error(o.a.name + ': the upload answered ' + u.status);   // (422: up already, a racing job's)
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
