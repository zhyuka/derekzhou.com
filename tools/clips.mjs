// clips.mjs (tools): the openings' clips as a set (SPEED, 2026-12-23; the owner: "Ok go instant everywhere pls"), the
// world's own first seconds that play over the still while the world starts (src/world/456-clip-cut.js), baked by
// tools/gpu/bake-clips.js on GitHub's hosted runners (clips.yml) and fetched by the build as the stills are.
//   key       what a clip can see: the canvas's scripts (the world, the realms, the plan's worker, the hour), by
//             content, under their plain names. Not the words, the stylesheet, the sound or the ink birds (a clip has
//             none: they begin at the cut), so a change to those keeps the set.
//   release   clips-<key>: one asset a clip, <sky>-<k>-<shape>.<sha256>.mp4 (its name carries its bytes' sha256, so the
//             bake's jobs share no manifest), uploaded as each is baked: a set may be used as it fills (an opening and
//             shape with no clip shows its still).
//   place     the build puts the clips at assets/clip/ and the page's video back (index.html's, taken out of every build
//             before the stills' world key is read, as the still's preload is), and marks the still's preload
//             data-clips (hour.js's cue).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const CLIP = /^(day|sunset|dusk|night)-\d+-\d+x\d+\.mp4$/, ASSET = /^((?:day|sunset|dusk|night)-\d+-\d+x\d+)\.([0-9a-f]{64})\.mp4$/;
export const TAG = (key) => 'clips-' + key, CLIP_DIR = 'assets/clip', MANIFEST = 'clips.json';
export const assetName = (name, bytes) => name.replace(/\.mp4$/, '.' + sha(bytes) + '.mp4');   // (a release asset: its name carries its sha256)
export const SEEN = /^(world|realm-[a-z]+|plan|hour)(\.[0-9a-f]{8,})?\.js$/;
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

export function clipKey(dir) {
  const seen = fs.readdirSync(dir).filter((n) => SEEN.test(n) && fs.statSync(path.join(dir, n)).isFile()).sort();
  if (!seen.some((n) => /^world/.test(n))) throw new Error(dir + ': no world script');
  return sha(JSON.stringify(seen.map((n) => [n.replace(/\.[0-9a-f]{8,}\.js$/, '.js'), sha(fs.readFileSync(path.join(dir, n)))])));
}

// The page's video (index.html), taken out of every build before the stills' world key is read and put back only
// where a set is placed: one pattern for both
export const VIDEO = /\n[ \t]*<!-- The world's own first seconds[^\n]*-->\n[ \t]*<video class="clip"[^>]*><\/video>/;
export function withoutVideo(html) {
  const t = html.replace(VIDEO, '');
  if (t === html) throw new Error('index.html: the clip\'s video (and its comment) not found to take out');
  return t;
}
export function withVideo(src, built) {   // built's index.html with src's video back in, and the still's preload marked
  if (/<video class="clip"/.test(built)) return built;
  const m = VIDEO.exec(src); if (!m) throw new Error('site/index.html has no clip video to put back');
  const at = built.indexOf('\n  <canvas class="sky"'); if (at < 0) throw new Error('index.html: no canvas to put the video before');
  const t = built.slice(0, at) + m[0] + built.slice(at), mk = t.replace('<link rel="preload" as="image" class="still"', '<link rel="preload" as="image" class="still" data-clips');
  if (mk === t) throw new Error('index.html: no still preload to mark (a clip needs its still)');
  return mk;
}

// a folder's clips (bake-clips.js's out, or a release's assets downloaded) by its manifest: name -> bytes, each its sha256
export function readDir(dir) {
  const man = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST), 'utf8')), out = new Map();
  for (const n of Object.keys(man).sort()) {
    if (!CLIP.test(n)) continue;
    const f = path.join(dir, n); if (!fs.existsSync(f)) continue;
    const b = fs.readFileSync(f), s = typeof man[n] === 'string' ? man[n] : man[n].sha;
    if (sha(b) !== s) throw new Error(n + ': not the sha256 its manifest names');
    out.set(n, b);
  }
  return out;
}

// the set for key from its release: { clips: Map | null, why }; every clip checked against clips.json
export async function fetchSet({ key, token, repo = 'zhyuka/derekzhou.com', fetch = globalThis.fetch, timeoutMs = 120000, api: base = 'https://api.github.com', at = 8 }) {
  if (!token) return { clips: null, why: 'no STILLS_TOKEN: built without clips' };
  try {
    const h = { authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-build' }, api = base + '/repos/' + repo;
    const rel = await fetch(api + '/releases/tags/' + TAG(key), { headers: { ...h, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(timeoutMs) });
    if (rel.status === 404) return { clips: null, why: 'no clips baked for this world yet (' + key.slice(0, 12) + ')' };
    if (!rel.ok) return { clips: null, why: 'the release lookup answered ' + rel.status };
    const id = (await rel.json()).id, assets = [];
    for (let page = 1; page < 20; page++) {   // (paged: a release lists 100 assets a page)
      const r = await fetch(api + '/releases/' + id + '/assets?per_page=100&page=' + page, { headers: { ...h, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) return { clips: null, why: 'the asset list answered ' + r.status };
      const a = await r.json(); assets.push(...a); if (a.length < 100) break;
    }
    const get = async (a) => { const r = await fetch(api + '/releases/assets/' + a.id, { headers: { ...h, accept: 'application/octet-stream' }, signal: AbortSignal.timeout(timeoutMs) }); if (!r.ok) throw new Error(a.name + ': ' + r.status); return Buffer.from(await r.arrayBuffer()); };
    // each clip tried three times; one that never comes, or never matches the sha256 its name carries, is left out
    // alone (its opening and shape show their still), never the whole set
    const want = assets.filter((a) => ASSET.test(a.name)), clips = new Map(), left = [];
    const one = async (a) => {
      const m = ASSET.exec(a.name);
      for (let t = 0; t < 3; t++) { try { const b = await get(a); if (sha(b) === m[2]) { clips.set(m[1] + '.mp4', b); return; } } catch (e) { /* tried again */ } }
      left.push(a.name);
    };
    for (let i = 0; i < want.length; i += at) await Promise.all(want.slice(i, i + at).map(one));
    return { clips: clips.size ? clips : null, why: clips.size + ' clips for this world' + (left.length ? ', ' + left.length + ' left out (' + left.slice(0, 3).join(', ') + (left.length > 3 ? ', ...' : '') + ')' : '') };
  } catch (e) {
    return { clips: null, why: 'the fetch failed (' + (e && e.message || e) + ')' };
  }
}

// a set's own folder (SPEED, 2026-12-24; the hub): 8 hex of its clip key, so a set that fills between landings keeps the
// addresses of the clips already served, and another world's clips never take them
export const keyFolder = (key) => key.slice(0, 8);
export function place(out, clips) {   // the set into a build, at assets/clip/<name>, in name order
  const d = path.join(out, CLIP_DIR); fs.mkdirSync(d, { recursive: true });
  for (const n of [...clips.keys()].sort()) fs.writeFileSync(path.join(d, n), clips.get(n));
}
