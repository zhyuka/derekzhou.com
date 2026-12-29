import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { render } from '../../tools/work.mjs';
import * as S from '../../tools/stills.mjs';
import * as C from '../../tools/clips.mjs';
import { putAsset, assetsOf } from '../../tools/clips-carry.mjs';

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tools-'));
const R = (body, status = 200) => new Response(Buffer.isBuffer(body) ? body : JSON.stringify(body), { status });

test('tools: a paragraph with a dollar sign is rendered as written (no replacement pattern read in it)', () => {
  const out = render('<main>\n  </main>\n', ['It saved $$5, $& and $` and $\'.']);
  assert.ok(out.includes('<p>It saved $$5, $&amp; and $` and&nbsp;$\'.</p>'), out);
  assert.equal(out.split('</main>').length, 2, 'one end of the page');
});

test('tools: one bad answer from GitHub no longer ships the build without its stills or clips; a refusal is not asked again', async () => {
  const d = tmp(), KEY = 'a'.repeat(64), still = Buffer.from('still'), clip = Buffer.from('clip'), name = 'day-0-hi-393x861.avif';
  fs.writeFileSync(path.join(d, name), still); fs.writeFileSync(path.join(d, 'bake.json'), JSON.stringify({ [name]: { key: 'k', sha: sha(still) } }));
  const pack = S.pack(d, KEY); fs.rmSync(d, { recursive: true, force: true });
  const gh = (first) => {
    const seen = new Map();
    const f = async (u) => {
      const n = (seen.get(u) || 0) + 1; seen.set(u, n); f.calls++;
      if (n === 1) { const r = first(u); if (r) return r; }
      if (/\/tags\/stills-/.test(u)) return R({ assets: [{ id: 7, name: S.ASSET }] });
      if (/\/tags\/clips-/.test(u)) return R({ id: 9 });
      if (/\/9\/assets\?/.test(u)) return R([{ id: 8, name: C.assetName('day-0-393x861.mp4', clip) }]);
      return R(/assets\/7$/.test(u) ? pack : clip);
    };
    f.calls = 0; return f;
  };
  const cut = () => { throw new TypeError('fetch failed'); };
  const short = (u) => (/assets\/7$/.test(u) ? { ok: true, status: 200, arrayBuffer: async () => { throw new TypeError('terminated'); } } : null);
  for (const [what, first] of [['a 502 to every first request', () => R({}, 502)], ['a 429', () => R({}, 429)], ['a dropped connection', cut], ['a download cut short', short]]) {
    const s = await S.fetchSet({ key: KEY, token: 't', fetch: gh(first), waitMs: 1 }); assert.ok(s.stills && s.stills.get(name).equals(still), what + ': ' + s.why);
    const c = await C.fetchSet({ key: KEY, token: 't', fetch: gh(first), waitMs: 1 }); assert.ok(c.clips && c.clips.size === 1, what + ': ' + c.why);
  }
  const no = gh(() => R({}, 401)); assert.match((await S.fetchSet({ key: KEY, token: 't', fetch: no, waitMs: 1 })).why, /refused \(401\)/); assert.equal(no.calls, 1);
  const late = gh(() => { throw new DOMException('late', 'TimeoutError'); }); assert.match((await S.fetchSet({ key: KEY, token: 't', fetch: late, waitMs: 1 })).why, /late/); assert.equal(late.calls, 1, 'two minutes waited already: not three times two');
});

test('tools: a clip whose upload broke off (an empty asset, state "starter") is not taken as up: it is deleted and sent again', async () => {
  const name = C.assetName('day-0-393x861.mp4', Buffer.from('clip')), at = { api: 'https://api/repos/o/r', uploads: 'https://up/repos/o/r', id: 9, h: {}, waitMs: 1 };
  const github = (answers) => {
    const st = { assets: [], puts: 0, gone: 0 };
    st.fetch = async (u, o = {}) => {
      if (o.method === 'DELETE') { st.gone++; st.assets = st.assets.filter((a) => !u.endsWith('/' + a.id)); return R({}, 200); }
      if (o.method !== 'POST') return R(st.assets);
      const what = answers[st.puts++] || 'ok';
      if (what === 'cut') throw new TypeError('fetch failed');
      if (st.assets.some((a) => a.name === name)) return R({}, 422);
      st.assets.push({ id: 100 + st.puts, name, state: what === 'ok' ? 'uploaded' : 'starter' });
      return R({}, what === 'ok' ? 201 : 502);
    };
    return st;
  };
  let g = github(['starter']);
  await putAsset({ ...at, name, type: 'video/mp4', body: Buffer.from('clip'), fetch: g.fetch });
  assert.deepEqual([g.puts, g.gone, g.assets.map((a) => a.state)], [3, 1, ['uploaded']], 'a 502 that left an empty asset, the 422 it causes, then the clip');
  g = github(['starter', 'starter', 'starter', 'starter']); await g.fetch('x', { method: 'POST' });
  assert.deepEqual(await assetsOf(at.api, {}, 9, g.fetch, 1), [], 'the empty asset is not up: the clip is baked and sent again');
  g = github(['ok']); await g.fetch('x', { method: 'POST' }); await putAsset({ ...at, name, type: 'video/mp4', body: Buffer.from('clip'), fetch: g.fetch });
  assert.deepEqual([g.puts, g.gone], [2, 0], 'up already, whole: left as it is');
  g = github(['cut']); await putAsset({ ...at, name, type: 'video/mp4', body: Buffer.from('clip'), fetch: g.fetch });
  assert.equal(g.assets.length, 1, 'a dropped connection: sent again');
  await assert.rejects(putAsset({ ...at, name, type: 'video/mp4', body: Buffer.from('clip'), fetch: async (u, o) => (o.method === 'POST' ? R({}, 422) : R([])) }), /the upload answered 422, 4 times over/, 'a 422 with no such asset is a refusal, not a clip that is up');
});
