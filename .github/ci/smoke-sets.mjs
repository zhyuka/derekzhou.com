// smoke-sets.mjs: the post-deploy smoke's view of the two scripts a placed set rewrites (SPEED, 2026-12-24; #716,
// tools/build.mjs setFolders). Live is built with the sets, the smoke's build without, so live's hour.js and world.js
// carry /assets/still/<8 hex>/ and /assets/clip/<8 hex>/ and their content names differ from the smoke's. For each: the
// name live's own page loads, 200 with the stored Brotli (Content-Encoding: br), and its bytes with the set folders taken
// back out equal to the smoke's file, byte for byte: a wrong script still fails, and the folder rewrite is checked on
// live. Where live's name is the smoke's own (no set placed), the stored bytes must be the same, as for every other file.
// Also: a 404 on a content-named file is asked again for a while (Cloudflare spreads a deploy over some seconds: the
// smoke went red on that alone after #679 and #710).
import zlib from 'node:zlib';

export const SET_SCRIPT = /^(hour|world)\.[0-9a-f]{8}\.js$/, NAMED = /\/[a-z0-9-]+\.[0-9a-f]{8}\.(js|css)$/;
export const unset = (t) => t.replace(/\/assets\/(still|clip)\/[0-9a-f]{8}\//g, '/assets/$1/').replace(/\\\/assets\\\/(still|clip)\\\/[0-9a-f]{8}\\\//g, '\\/assets\\/$1\\/');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ask(): { status, ... }; a 404 on a content-named path is asked again every `every` ms for `wait` ms
export async function again(p, ask, { wait = 60000, every = 5000 } = {}) {
  const t0 = Date.now(); let x = await ask();
  while (x && x.status === 404 && NAMED.test(p) && Date.now() - t0 < wait) { await sleep(every); x = await ask(); }
  return x;
}

// names: the smoke's set scripts (e.g. ['hour.4968c6df.js']); mine(name): their stored bytes; refs: what live's page
// loads; raw(path): live's answer, undecoded. Returns [[ok, message], ...]
export async function setScripts({ names, mine, refs, raw, wait, every }) {
  const out = [];
  for (const n of names) {
    const base = SET_SCRIPT.exec(n)[1], live = refs.find((r) => new RegExp('^/' + base + '\\.[0-9a-f]{8}\\.js$').test(r));
    if (!live) { out.push([false, `/${n}: live's page loads no ${base}.<hash>.js`]); continue; }
    const x = await again(live, () => raw(live), { wait, every }).catch((e) => ({ status: 0, headers: {}, body: Buffer.from(String(e)) }));
    const enc = String((x.headers && x.headers['content-encoding']) || 'none'), stored = mine(n);
    if (x.status !== 200 || enc !== 'br') { out.push([false, `${live}: ${x.status}, ${enc} (the stored Brotli expected)`]); continue; }
    if (live === '/' + n) { out.push([x.body.equals(stored), `${live}: the stored Brotli served as stored (no set placed; ${x.body.length} B)`]); continue; }
    let got; try { got = zlib.brotliDecompressSync(x.body).toString('latin1'); } catch (e) { out.push([false, `${live}: not Brotli (${e.message})`]); continue; }
    const want = zlib.brotliDecompressSync(stored).toString('latin1'), u = unset(got), folders = [...new Set((got.match(/assets\\?\/(still|clip)\\?\/[0-9a-f]{8}/g) || []).map((s) => s.replace(/\\/g, '')))].sort();
    out.push([u === want && folders.length > 0, `${live}: the stored Brotli, and with its set folders (${folders.join(', ') || 'none'}) taken out the build's ${n} byte for byte` + (u === want ? '' : ' (it is NOT)')]);
  }
  return out;
}
