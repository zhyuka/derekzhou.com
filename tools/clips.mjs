import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const CLIP = /^(day|sunset|dusk|night)-\d+-\d+x\d+\.mp4$/, ASSET = /^((?:day|sunset|dusk|night)-\d+-\d+x\d+)\.([0-9a-f]{64})\.mp4$/;
export const TAG = (key) => 'clips-' + key, CLIP_DIR = 'assets/clip', MANIFEST = 'clips.json';
export const assetName = (name, bytes) => name.replace(/\.mp4$/, '.' + sha(bytes) + '.mp4');
export const SEEN = /^(world|realm-[a-z]+|plan|hour)(\.[0-9a-f]{8,})?\.js$/;
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

export function clipKey(dir) {
  const seen = fs.readdirSync(dir).filter((n) => SEEN.test(n) && fs.statSync(path.join(dir, n)).isFile()).sort();
  if (!seen.some((n) => /^world/.test(n))) throw new Error(dir + ': no world script');
  return sha(JSON.stringify(seen.map((n) => [n.replace(/\.[0-9a-f]{8,}\.js$/, '.js'), sha(fs.readFileSync(path.join(dir, n)))])));
}

export const VIDEO = /\n[ \t]*<!-- The world's own first seconds[^\n]*-->\n[ \t]*<video class="clip"[^>]*><\/video>/;
export function withoutVideo(html) {
  const t = html.replace(VIDEO, '');
  if (t === html) throw new Error('index.html: the clip\'s video (and its comment) not found to take out');
  return t;
}
export function withVideo(src, built) {
  if (/<video class="clip"/.test(built)) return built;
  const m = VIDEO.exec(src); if (!m) throw new Error('site/index.html has no clip video to put back');
  const at = built.indexOf('\n  <canvas class="sky"'); if (at < 0) throw new Error('index.html: no canvas to put the video before');
  const t = built.slice(0, at) + m[0] + built.slice(at), mk = t.replace('<link rel="preload" as="image" class="still"', '<link rel="preload" as="image" class="still" data-clips');
  if (mk === t) throw new Error('index.html: no still preload to mark (a clip needs its still)');
  return mk;
}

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

export async function fetchSet({ key, token, repo = 'zhyuka/derekzhou.com', fetch = globalThis.fetch, timeoutMs = 120000, api: base = 'https://api.github.com', at = 8 }) {
  if (!token) return { clips: null, why: 'no STILLS_TOKEN: built without clips' };
  try {
    const h = { authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28', 'user-agent': 'derekzhou.com-build' }, api = base + '/repos/' + repo;
    const rel = await fetch(api + '/releases/tags/' + TAG(key), { headers: { ...h, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(timeoutMs) });
    if (rel.status === 404) return { clips: null, why: 'no clips baked for this world yet (' + key.slice(0, 12) + ')' };
    if (!rel.ok) return { clips: null, why: 'the release lookup answered ' + rel.status };
    const id = (await rel.json()).id, assets = [];
    for (let page = 1; page < 20; page++) {
      const r = await fetch(api + '/releases/' + id + '/assets?per_page=100&page=' + page, { headers: { ...h, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) return { clips: null, why: 'the asset list answered ' + r.status };
      const a = await r.json(); assets.push(...a); if (a.length < 100) break;
    }
    const get = async (a) => { const r = await fetch(api + '/releases/assets/' + a.id, { headers: { ...h, accept: 'application/octet-stream' }, signal: AbortSignal.timeout(timeoutMs) }); if (!r.ok) throw new Error(a.name + ': ' + r.status); return Buffer.from(await r.arrayBuffer()); };
    const want = assets.filter((a) => ASSET.test(a.name)), clips = new Map(), left = [];
    const one = async (a) => {
      const m = ASSET.exec(a.name);
      for (let t = 0; t < 3; t++) { try { const b = await get(a); if (sha(b) === m[2]) { clips.set(m[1] + '.mp4', b); return; } } catch (e) { } }
      left.push(a.name);
    };
    for (let i = 0; i < want.length; i += at) await Promise.all(want.slice(i, i + at).map(one));
    return { clips: clips.size ? clips : null, why: clips.size + ' clips for this world' + (left.length ? ', ' + left.length + ' left out (' + left.slice(0, 3).join(', ') + (left.length > 3 ? ', ...' : '') + ')' : '') };
  } catch (e) {
    return { clips: null, why: 'the fetch failed (' + (e && e.message || e) + ')' };
  }
}

export const CLIP_FORM = 'fmp4-4';
export const keyFolder = (key) => sha(CLIP_FORM + ':' + key).slice(0, 8);
export function place(out, clips) {
  const d = path.join(out, CLIP_DIR); fs.mkdirSync(d, { recursive: true });
  for (const n of [...clips.keys()].sort()) fs.writeFileSync(path.join(d, n), fragment(clips.get(n)));
}

const FRAG = 4;

function boxes(b, s, e) {
  const out = [];
  for (let i = s; i < e;) {
    let n = b.readUInt32BE(i), h = 8; const t = b.toString('latin1', i + 4, i + 8);
    if (n === 1) { n = Number(b.readBigUInt64BE(i + 8)); h = 16; } else if (n === 0) n = e - i;
    if (n < h || i + n > e) throw new Error('fmp4: a box overruns its parent at ' + i);
    out.push([t, i, i + n, h]); i += n;
  }
  return out;
}
const kid = (b, box, t) => { const k = boxes(b, box[1] + box[3], box[2]).find((x) => x[0] === t); if (!k) throw new Error('fmp4: no ' + t + ' in ' + box[0]); return k; };
const opt = (b, box, t) => boxes(b, box[1] + box[3], box[2]).find((x) => x[0] === t) || null;
const raw = (b, box) => b.subarray(box[1], box[2]);
function mk(t, ...parts) { const body = Buffer.concat(parts.map((p) => Buffer.isBuffer(p) ? p : Buffer.from(p))); const h = Buffer.alloc(8); h.writeUInt32BE(8 + body.length); h.write(t, 4, 'latin1'); return Buffer.concat([h, body]); }
function full(t, v, flags, ...parts) { const h = Buffer.alloc(4); h.writeUInt32BE(((v & 255) << 24) | (flags & 0xffffff)); return mk(t, h, ...parts); }
const u32 = (...x) => { const b = Buffer.alloc(4 * x.length); x.forEach((v, i) => b.writeUInt32BE(v >>> 0, 4 * i)); return b; };

export function fragment(src) {
  const b = Buffer.from(src.buffer, src.byteOffset, src.byteLength), top = boxes(b, 0, b.length);
  const ftyp = top.find((x) => x[0] === 'ftyp'), moov = top.find((x) => x[0] === 'moov');
  if (!ftyp || !moov) throw new Error('fmp4: no ftyp or moov');
  if (opt(b, moov, 'mvex')) throw new Error('fmp4: already fragmented');
  const traks = boxes(b, moov[1] + 8, moov[2]).filter((x) => x[0] === 'trak');
  if (traks.length !== 1) throw new Error('fmp4: ' + traks.length + ' tracks, not one');
  const trak = traks[0], mdia = kid(b, trak, 'mdia'), minf = kid(b, mdia, 'minf'), stbl = kid(b, minf, 'stbl');
  if (b.toString('latin1', kid(b, mdia, 'hdlr')[1] + 16, kid(b, mdia, 'hdlr')[1] + 20) !== 'vide') throw new Error('fmp4: not a video track');
  const tkhd = kid(b, trak, 'tkhd'), tid = b.readUInt32BE(tkhd[1] + (b[tkhd[1] + 8] === 1 ? 28 : 20));
  const at = (t) => { const x = opt(b, stbl, t); return x ? x[1] + 12 : -1; };
  let p = at('stsz'); const fixed = b.readUInt32BE(p), n = b.readUInt32BE(p + 4), size = [];
  for (let i = 0; i < n; i++) size.push(fixed || b.readUInt32BE(p + 8 + 4 * i));
  p = at('stts'); const dur = [];
  for (let e = 0, ne = b.readUInt32BE(p); e < ne; e++) { const c = b.readUInt32BE(p + 4 + 8 * e), d = b.readUInt32BE(p + 8 + 8 * e); for (let i = 0; i < c; i++) dur.push(d); }
  const cto = new Array(n).fill(0); p = at('ctts');
  if (p >= 0) { const v = b[p - 4]; for (let e = 0, ne = b.readUInt32BE(p), k = 0; e < ne; e++) { const c = b.readUInt32BE(p + 4 + 8 * e), o = v === 1 ? b.readInt32BE(p + 8 + 8 * e) : b.readUInt32BE(p + 8 + 8 * e); for (let i = 0; i < c; i++) cto[k++] = o; } }
  const key = new Array(n).fill(at('stss') < 0); p = at('stss');
  if (p >= 0) for (let e = 0, ne = b.readUInt32BE(p); e < ne; e++) key[b.readUInt32BE(p + 4 + 4 * e) - 1] = true;
  const chunk = []; p = at('stco');
  if (p >= 0) for (let e = 0, ne = b.readUInt32BE(p); e < ne; e++) chunk.push(b.readUInt32BE(p + 4 + 4 * e));
  else { p = at('co64'); if (p < 0) throw new Error('fmp4: no chunk offsets'); for (let e = 0, ne = b.readUInt32BE(p); e < ne; e++) chunk.push(Number(b.readBigUInt64BE(p + 4 + 8 * e))); }
  p = at('stsc'); const runs = []; for (let e = 0, ne = b.readUInt32BE(p); e < ne; e++) runs.push([b.readUInt32BE(p + 4 + 12 * e), b.readUInt32BE(p + 8 + 12 * e)]);
  const off = [];
  for (let c = 0, s = 0; c < chunk.length; c++) {
    let per = 0; for (const [first, k] of runs) if (c + 1 >= first) per = k;
    for (let i = 0, o = chunk[c]; i < per && s < n; i++, s++) { off.push(o); o += size[s]; }
  }
  if (off.length !== n || dur.length !== n) throw new Error('fmp4: the sample tables disagree (' + n + ' sizes, ' + off.length + ' offsets, ' + dur.length + ' durations)');
  if (!key[0]) throw new Error('fmp4: the first sample is not a key frame');
  const empty = { stts: full('stts', 0, 0, u32(0)), stsc: full('stsc', 0, 0, u32(0)), stsz: full('stsz', 0, 0, u32(0, 0)), stco: full('stco', 0, 0, u32(0)) };
  const stbl2 = mk('stbl', raw(b, kid(b, stbl, 'stsd')), empty.stts, empty.stsc, empty.stsz, empty.stco);
  const zero = (x, at0, at1) => { const c = Buffer.from(raw(b, x)); if (c[8] === 1) c.writeBigUInt64BE(0n, at1); else c.writeUInt32BE(0, at0); return c; };
  const minf2 = mk('minf', ...boxes(b, minf[1] + 8, minf[2]).map((x) => x[0] === 'stbl' ? stbl2 : raw(b, x)));
  const mdia2 = mk('mdia', ...boxes(b, mdia[1] + 8, mdia[2]).map((x) => x[0] === 'minf' ? minf2 : x[0] === 'mdhd' ? zero(x, 24, 32) : raw(b, x)));
  const trak2 = mk('trak', ...boxes(b, trak[1] + 8, trak[2]).filter((x) => x[0] !== 'edts').map((x) => x[0] === 'mdia' ? mdia2 : x[0] === 'tkhd' ? zero(x, 28, 36) : raw(b, x)));
  const mvex = mk('mvex', full('trex', 0, 0, u32(tid, 1, 0, 0, 0)));
  const mdhd = kid(b, mdia, 'mdhd'), tts = b.readUInt32BE(mdhd[1] + (b[mdhd[1] + 8] === 1 ? 28 : 20));
  const moov2 = mk('moov', ...boxes(b, moov[1] + 8, moov[2]).filter((x) => x[0] !== 'udta').map((x) => x[0] === 'trak' ? trak2 : x[0] === 'mvhd' ? zero(x, 24, 32) : raw(b, x)), mvex);
  const out = [raw(b, ftyp), moov2], frags = [];
  for (let s = 0, seq = 1, t = 0; s < n; seq++) {
    const e = Math.min(n, s + FRAG), k = e - s, data = Buffer.concat(off.slice(s, e).map((o, i) => b.subarray(o, o + size[s + i])));
    const rows = []; for (let i = s; i < e; i++) rows.push(u32(dur[i], size[i], key[i] ? 0x02000000 : 0x01010000, cto[i]));
    const trunLen = 12 + 8 + 16 * k, tfhd = full('tfhd', 0, 0x020000, u32(tid)), tfdt = full('tfdt', 1, 0, u32(Math.floor(t / 2 ** 32), t % 2 ** 32));
    const moofLen = 8 + 16 + 8 + tfhd.length + tfdt.length + trunLen;
    const trun = full('trun', 1, 0x000f01, u32(k, moofLen + 8), ...rows);
    frags.push(mk('moof', full('mfhd', 0, 0, u32(seq)), mk('traf', tfhd, tfdt, trun)), mk('mdat', data));
    for (let i = s; i < e; i++) t += dur[i];
    s = e;
  }
  const fbytes = frags.reduce((a, x) => a + x.length, 0), total = dur.reduce((a, x) => a + x, 0);
  if (fbytes >= 2 ** 31 || total >= 2 ** 32) throw new Error('fmp4: too long for one segment reference');
  const sidx = full('sidx', 1, 0, u32(tid, tts, 0, 0, 0, 0), Buffer.from([0, 0, 0, 1]), u32(fbytes, total, 0x90000000));
  return Buffer.concat([...out, sidx, ...frags]);
}
