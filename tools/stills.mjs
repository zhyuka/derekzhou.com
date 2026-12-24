// stills.mjs: the openings' baked stills (A2's first frames, baked on the 4090 by tools/gpu/bake-stills.js), between
// the PC that bakes them and the Cloudflare build that serves them (docs/deploy.md, "The stills"). Node built-ins only.
//
// The key: worldKey(dir), a sha256 of a plain build's files (tools/build.mjs --plain, the bytes a visitor gets) but the
// stills themselves (assets/still/) and build.txt. The PC computes it on the gate's served/head, the build on its own
// plain output, so a set is found only for the world it was baked from.
// The set: one release of this repository per key, tagged stills-<key>, its one asset stills.pack: a header line
// (STILLS1 and the header's length), the header (JSON: the key, each still's name -> its bytes' sha256, the blobs in
// order), then each distinct blob once (dawn and day, rain and sunset share most of theirs). unpack() checks every
// blob's sha256 and every name.
// fetchSet() never throws and, without a token, never touches the network: no STILLS_TOKEN, no release, a wrong
// world's set or a bad byte all return no stills, and the build ships without them (today's first paint).
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const STILL = /^(dawn|day|rain|sunset|dusk|night)-\d+-(hi|lo)-\d+x\d+\.avif$/;   // (bake-stills.js's names)
// (CI lane, 2026-12-10) each still's sidecar (bake-stills.js --side: its first frame's camera and land, which the world
// fetches once before the show: the owner's one fetch, #619), named for its still; a set carries one for every still or
// none (sidesWhole), and the pack, the merge and the build take them with the stills
export const SIDE = /^(dawn|day|rain|sunset|dusk|night)-\d+-(hi|lo)-\d+x\d+\.side\.json$/;
export const sideOf = (still) => still.replace(/\.avif$/, '.side.json');
export function sidesWhole(names) {   // names of a set: null if its sidecars are every still's or none, else why not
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

// What a still can see (2026-11-30, the hub: a change the stills cannot see should reach live minutes after its gate).
// A still is the world's canvas, read back at its first shown frame (bake-stills.js: canvas.sky's drawing buffer), so
// the page's own words and footer are never in it. Of a plain build's files:
//   BIRD_FILES   the ink birds (drawn on the canvas, but never in a first frame: their flights begin from beyond an
//                edge once the world shows, 495-birds-host-loading); the bake never loads them (bake-stills.js), so a
//                still cannot depend on them;
//   PAGE_FILES   the page around the canvas (the stylesheet, its fonts, the sound's and the email's scripts): they reach
//                a still only through the DOM the world reads (the canvas's box, the words' boxes the moon's plan keeps
//                clear of, the name's drawing, --svh, --still, <html>'s attributes), which tools/stills-same.mjs measures
//                in every window the bake draws;
//   UNSEEN_FILES never loaded by the page the bake draws (the 404, robots, the sound's notes, the icons, licences);
//   anything else (world.js, the realms, plan.js, hour.js, index.html, _headers, a file not named here) is the
//   canvas's own: a byte of it changed and the stills are baked again.
export const BIRD_FILES = ['inkbirds.js', 'facetform.js', 'facetpose.js', 'wingmodel.js', 'model.js', 'labbird.js', 'birdwing.js'];
export const PAGE_FILES = [/^style\.css$/, /^assets\/fonts\/[^/]+\.woff2$/, /^(sound|score|site)\.js$/];
export const UNSEEN_FILES = [/^404\.html$/, /^robots\.txt$/, /^\.well-known\//, /^assets\/sound\//, /^assets\/(favicon\.(png|svg)|apple-touch-icon\.png)$/, /^assets\/fonts\/OFL\.txt$/];
// two plain builds' files that differ, by what a still can see of them: { canvas, page, birds, unseen } (each a list)
export function seenDiff(baseDir, headDir) {
  const a = new Set(files(baseDir)), b = new Set(files(headDir)), out = { canvas: [], page: [], birds: [], unseen: [] };
  for (const r of [...new Set([...a, ...b])].sort()) {
    if (r === 'build.txt' || r === STILL_DIR || r.startsWith(STILL_DIR + '/')) continue;
    if (a.has(r) && b.has(r) && fs.readFileSync(path.join(baseDir, r)).equals(fs.readFileSync(path.join(headDir, r)))) continue;
    (BIRD_FILES.includes(r) ? out.birds : PAGE_FILES.some((x) => x.test(r)) ? out.page : UNSEEN_FILES.some((x) => x.test(r)) ? out.unseen : out.canvas).push(r);
  }
  return out;
}

// a bake folder (bake.json and its stills) as one pack for the key; only the bake's own stills (and their sidecars, every
// still's or none), each its recorded sha256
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

// a pack back to name -> bytes; throws unless every byte is the one its header names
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

// the set for key, from the release stills-<key>: { stills: Map | null, why }
export async function fetchSet({ key, token, repo = 'zhyuka/derekzhou.com', fetch = globalThis.fetch, timeoutMs = 120000, api: base = 'https://api.github.com' }) {
  if (!token) return { stills: null, why: 'no STILLS_TOKEN: built without stills' };
  try {
    const h = { authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-build' }, api = base + '/repos/' + repo;
    const rel = await fetch(api + '/releases/tags/' + TAG(key), { headers: { ...h, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(timeoutMs) });
    if (rel.status === 404) {   // (GitHub answers 404 too for a repository the token cannot see: ask which)
      const repoR = await fetch(api, { headers: { ...h, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(timeoutMs) });
      if (!repoR.ok) return { stills: null, why: 'the token cannot see ' + repo + ' (' + repoR.status + '): its repository access, its Contents permission or its expiry' };
      return { stills: null, why: 'no set baked for this world yet (' + key.slice(0, 12) + ')' };
    }
    if (rel.status === 401) return { stills: null, why: 'the token was refused (401): expired or revoked' };
    if (!rel.ok) return { stills: null, why: 'the release lookup answered ' + rel.status };
    const a = ((await rel.json()).assets || []).find((x) => x.name === ASSET);
    if (!a) return { stills: null, why: 'the release has no ' + ASSET };
    const r = await fetch(api + '/releases/assets/' + a.id, { headers: { ...h, accept: 'application/octet-stream' }, signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) return { stills: null, why: 'the download answered ' + r.status };
    const stills = unpack(Buffer.from(await r.arrayBuffer()), key), ns = [...stills.keys()].filter((n) => STILL.test(n)).length;
    return { stills, why: ns + ' stills for this world' + (stills.size > ns ? ', each with its sidecar' : '') };
  } catch (e) {
    return { stills: null, why: 'the fetch failed (' + (e && e.message || e) + ')' };
  }
}

// a set's own folder (SPEED, 2026-12-24; the hub): /assets/* is cached a year, immutable, so a set never reuses an
// address. 8 hex of the set's names and bytes (stills and sidecars), so the same frames under a new world key keep theirs
export function setFolder(stills) {
  return sha(JSON.stringify([...stills.keys()].sort().map((n) => [n, sha(stills.get(n))]))).slice(0, 8);
}
export function place(out, stills) {   // the set into a build, at assets/still/<name>, in name order
  const d = path.join(out, STILL_DIR); fs.mkdirSync(d, { recursive: true });
  for (const n of [...stills.keys()].sort()) fs.writeFileSync(path.join(d, n), stills.get(n));
}

// The still's preload in index.html (hour.js's cue: it sets its address, and the page then asks for that still).
// tools/build.mjs takes it out of a build with no stills, before the world key is read; the bake must render the page
// WITH it (bake-stills.js checks the page asked for each still by name), so the PC's stills job puts it back in the
// twin it bakes (tools/stills-twin.mjs). One pattern for both.
export const PRELOAD = /\n[ \t]*<!-- The opening's still[\s\S]*?-->\n[ \t]*<link rel="preload" as="image" class="still" fetchpriority="high">(?:\n[ \t]*<link rel="preload" as="fetch" class="side" crossorigin="anonymous">)?/;   // (and its sidecar's, 2026-12-10)
export function withPreload(src, built) {   // built's index.html with src's (site/index.html's) preload block back in
  if (/<link rel="preload" as="image" class="still"/.test(built)) return built;
  const m = PRELOAD.exec(src);
  if (!m) throw new Error('site/index.html has no still preload to put back');
  if (built === src.slice(0, m.index) + src.slice(m.index + m[0].length)) return src;
  const before = src.slice(0, m.index), cut = before.lastIndexOf('\n'), anchor = before.slice(cut + 1);   // (the line the block follows)
  const at = built.indexOf(anchor);
  if (!anchor.trim() || at < 0 || built.indexOf(anchor, at + 1) >= 0) throw new Error('the built index.html has no single line to put the still preload after');
  const end = at + anchor.length;
  return built.slice(0, end) + m[0] + built.slice(end);
}
