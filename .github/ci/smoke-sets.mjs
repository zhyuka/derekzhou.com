import zlib from 'node:zlib';

export const SET_SCRIPT = /^(hour|world)\.[0-9a-f]{8}\.js$/, NAMED = /\/[a-z0-9-]+\.[0-9a-f]{8}\.(js|css)$/;
export const unset = (t) => t.replace(/\/assets\/(still|clip)\/[0-9a-f]{8}\//g, '/assets/$1/').replace(/\\\/assets\\\/(still|clip)\\\/[0-9a-f]{8}\\\//g, '\\/assets\\/$1\\/');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function tried(what, ask, { tries = 3, every = 2000 } = {}) {
  for (let i = 1; ; i++) {
    try { return await ask(); } catch (e) {
      const why = String(e.cause?.code || e.cause?.message || e.message || e);
      console.log(`${what}: no answer (${why})${i < tries ? ', asked again' : ''}`);
      if (i >= tries) return { status: 0, headers: new Headers(), body: Buffer.from('no answer: ' + why) };
      await sleep(every * i);
    }
  }
}

export function twice(x) {
  if (!x || x.status !== 200 || String(x.headers['content-encoding'] || '') !== 'br') return false;
  try { zlib.brotliDecompressSync(zlib.brotliDecompressSync(x.body)); return true; } catch { return false; }
}
export const TWICE = ', compressed twice: the file served before its _headers';

export async function again(p, ask, { wait = 60000, every = 5000 } = {}) {
  const t0 = Date.now(); let x = await ask();
  while (x && (x.status === 404 || twice(x)) && NAMED.test(p) && Date.now() - t0 < wait) { await sleep(every); x = await ask(); }
  return x;
}

export async function settled({ home, want, ask, wait = 60000, every = 5000 }) {
  const mine = want.filter((r) => NAMED.test(r) && !SET_SCRIPT.test(r.slice(1))), old = (h) => h.status === 200 && mine.some((r) => !h.body.toString().includes('"' + r + '"'));
  const t0 = Date.now();
  while (old(home) && Date.now() - t0 < wait) { await sleep(every); home = await ask(); }
  return { home, old: old(home) };
}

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
    out.push([u === want && folders.length > 0, `${live}: the stored Brotli, and with its set folders (${folders.join(', ') || 'none'}) taken out the build's ${n} byte for byte` + (u === want ? '' : ` (it is NOT${twice(x) ? TWICE : ''})`)]);
  }
  return out;
}
