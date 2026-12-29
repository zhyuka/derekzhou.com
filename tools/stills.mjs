import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const STILL = /^(dawn|day|rain|sunset|dusk|night)-\d+-(hi|lo)-\d+x\d+\.avif$/;
export const SIDE = /^(dawn|day|rain|sunset|dusk|night)-\d+-(hi|lo)-\d+x\d+\.side\.json$/;
export const sideOf = (still) => still.replace(/\.avif$/, '.side.json');
export function sidesWhole(names) {
  const all = new Set(names), stills = names.filter((n) => STILL.test(n)), sides = names.filter((n) => SIDE.test(n));
  if (!sides.length) return null;
  const lone = sides.filter((n) => !all.has(n.replace(/\.side\.json$/, '.avif'))), bare = stills.filter((n) => !all.has(sideOf(n)));
  if (!lone.length && !bare.length) return null;
  return `the sidecars are not the whole set's: ${bare.length} still(s) without one (${bare.slice(0, 2).join(', ')}), ${lone.length} without their still (${lone.slice(0, 2).join(', ')})`;
}
export const ASSET = 'stills.pack', TAG = (key) => 'stills-' + key, STILL_DIR = 'assets/still';
const MAGIC = 'STILLS1';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

function files(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) out.push(...files(dir, r)); else if (e.isFile()) out.push(r);
  }
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function worldKey(dir) {
  const h = crypto.createHash('sha256');
  for (const r of files(dir)) {
    if (r === 'build.txt' || r === STILL_DIR || r.startsWith(STILL_DIR + '/')) continue;
    h.update(r + '\0').update(fs.readFileSync(path.join(dir, r))).update('\0');
  }
  return h.digest('hex');
}

export const BIRD_FILES = ['inkbirds.js', 'facetform.js', 'facetpose.js', 'wingmodel.js', 'model.js', 'labbird.js', 'birdwing.js'];
export const PAGE_FILES = [/^style\.css$/, /^assets\/fonts\/[^/]+\.woff2$/, /^(sound|score|site)\.js$/];
export const UNSEEN_FILES = [/^404\.html$/, /^robots\.txt$/, /^\.well-known\//, /^assets\/sound\//, /^assets\/(favicon\.(png|svg)|apple-touch-icon\.png)$/, /^assets\/fonts\/OFL\.txt$/];
export function seenDiff(baseDir, headDir) {
  const a = new Set(files(baseDir)), b = new Set(files(headDir)), out = { canvas: [], page: [], birds: [], unseen: [] };
  for (const r of [...new Set([...a, ...b])].sort()) {
    if (r === 'build.txt' || r === STILL_DIR || r.startsWith(STILL_DIR + '/')) continue;
    if (a.has(r) && b.has(r) && fs.readFileSync(path.join(baseDir, r)).equals(fs.readFileSync(path.join(headDir, r)))) continue;
    (BIRD_FILES.includes(r) ? out.birds : PAGE_FILES.some((x) => x.test(r)) ? out.page : UNSEEN_FILES.some((x) => x.test(r)) ? out.unseen : out.canvas).push(r);
  }
  return out;
}

export function pack(bakeDir, key) {
  const man = JSON.parse(fs.readFileSync(path.join(bakeDir, 'bake.json'), 'utf8')), names = {}, blobs = new Map();
  for (const n of Object.keys(man).sort()) {
    if (!(STILL.test(n) || SIDE.test(n)) || !man[n] || !man[n].sha) continue;
    const b = fs.readFileSync(path.join(bakeDir, n)), s = sha(b);
    if (s !== man[n].sha) throw new Error(n + ': its bytes are not the sha256 bake.json recorded');
    names[n] = s; if (!blobs.has(s)) blobs.set(s, b);
  }
  if (!Object.keys(names).some((n) => STILL.test(n))) throw new Error(bakeDir + ': no stills in bake.json');
  const why = sidesWhole(Object.keys(names)); if (why) throw new Error(bakeDir + ': ' + why);
  const order = [...blobs.keys()].sort(), head = Buffer.from(JSON.stringify({ key, names, blobs: order.map((s) => [s, blobs.get(s).length]) }));
  return Buffer.concat([Buffer.from(MAGIC + ' ' + head.length + '\n'), head, ...order.map((s) => blobs.get(s))]);
}

export function unpack(buf, key) {
  const nl = buf.indexOf(10), first = buf.subarray(0, nl).toString('latin1').split(' ');
  if (nl < 0 || first[0] !== MAGIC || !/^\d+$/.test(first[1] || '')) throw new Error('not a stills pack');
  const hl = +first[1], head = JSON.parse(buf.subarray(nl + 1, nl + 1 + hl).toString('utf8'));
  if (head.key !== key) throw new Error('the set is for another world (' + String(head.key).slice(0, 12) + ', not ' + key.slice(0, 12) + ')');
  let at = nl + 1 + hl; const bytes = new Map();
  for (const [s, len] of head.blobs) { const b = buf.subarray(at, at + len); at += len; if (b.length !== len || sha(b) !== s) throw new Error('a blob is not its sha256'); bytes.set(s, b); }
  if (at !== buf.length) throw new Error('trailing bytes');
  const out = new Map();
  for (const n of Object.keys(head.names).sort()) {
    if (!(STILL.test(n) || SIDE.test(n)) || !bytes.has(head.names[n])) throw new Error(n + ': not a still of the set');
    out.set(n, bytes.get(head.names[n]));
  }
  const why = sidesWhole([...out.keys()]); if (why) throw new Error(why);
  return out;
}

export async function ask(url, { headers, read = null, fetch = globalThis.fetch, timeoutMs = 120000, tries = 3, waitMs = 500 }) {
  for (let t = 1; ; t++) {
    const last = t >= tries;
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (last || (r.status < 500 && r.status !== 429)) return { status: r.status, ok: r.ok, body: r.ok && read ? await read(r) : null };
    } catch (e) { if (last || (e && e.name === 'TimeoutError')) throw e; }
    await new Promise((ok) => setTimeout(ok, waitMs * t));
  }
}

export async function fetchSet({ key, token, repo = 'zhyuka/derekzhou.com', fetch = globalThis.fetch, timeoutMs = 120000, waitMs = 500, api: base = 'https://api.github.com' }) {
  if (!token) return { stills: null, why: 'no STILLS_TOKEN: built without stills' };
  try {
    const h = { authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-build' }, api = base + '/repos/' + repo;
    const get = (url, accept, read) => ask(url, { headers: { ...h, accept }, read, fetch, timeoutMs, waitMs }), JSONS = 'application/vnd.github+json';
    const rel = await get(api + '/releases/tags/' + TAG(key), JSONS, (r) => r.json());
    if (rel.status === 404) {
      const repoR = await get(api, JSONS);
      if (!repoR.ok) return { stills: null, why: 'the token cannot see ' + repo + ' (' + repoR.status + '): its repository access, its Contents permission or its expiry' };
      return { stills: null, why: 'no set baked for this world yet (' + key.slice(0, 12) + ')' };
    }
    if (rel.status === 401) return { stills: null, why: 'the token was refused (401): expired or revoked' };
    if (!rel.ok) return { stills: null, why: 'the release lookup answered ' + rel.status };
    const a = (rel.body.assets || []).find((x) => x.name === ASSET);
    if (!a) return { stills: null, why: 'the release has no ' + ASSET };
    const r = await get(api + '/releases/assets/' + a.id, 'application/octet-stream', (x) => x.arrayBuffer());
    if (!r.ok) return { stills: null, why: 'the download answered ' + r.status };
    const stills = unpack(Buffer.from(r.body), key), ns = [...stills.keys()].filter((n) => STILL.test(n)).length;
    return { stills, why: ns + ' stills for this world' + (stills.size > ns ? ', each with its sidecar' : '') };
  } catch (e) {
    return { stills: null, why: 'the fetch failed (' + (e && e.message || e) + ')' };
  }
}

export function setFolder(stills) {
  return sha(JSON.stringify([...stills.keys()].sort().map((n) => [n, sha(stills.get(n))]))).slice(0, 8);
}
export function place(out, stills) {
  const d = path.join(out, STILL_DIR); fs.mkdirSync(d, { recursive: true });
  for (const n of [...stills.keys()].sort()) fs.writeFileSync(path.join(d, n), stills.get(n));
}

export const PRELOAD = /\n[ \t]*<link rel="preload" as="image" class="still" fetchpriority="high">(?:\n[ \t]*<link rel="preload" as="fetch" class="side" crossorigin="anonymous">)?/;
export function withPreload(src, built) {
  if (/<link rel="preload" as="image" class="still"/.test(built)) return built;
  const m = PRELOAD.exec(src);
  if (!m) throw new Error('site/index.html has no still preload to put back');
  if (built === src.slice(0, m.index) + src.slice(m.index + m[0].length)) return src;
  const before = src.slice(0, m.index), cut = before.lastIndexOf('\n'), anchor = before.slice(cut + 1);
  const at = built.indexOf(anchor);
  if (!anchor.trim() || at < 0 || built.indexOf(anchor, at + 1) >= 0) throw new Error('the built index.html has no single line to put the still preload after');
  const end = at + anchor.length;
  return built.slice(0, end) + m[0] + built.slice(end);
}
