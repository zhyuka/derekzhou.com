// test/unit/stills.mjs: the baked stills between the PC and the Cloudflare build (tools/stills.mjs, docs/deploy.md, "The stills")
// plant: {"file": "tools/stills.mjs", "find": "export const PAGE_FILES = [/^style\\.css$/, ", "with": "export const PAGE_FILES = [/^style\\.css$/, /^world\\.js$/, ", "why": "the world taken for a page file: a world change would reuse the set"}
// plant: {"file": "src/world/520-start.js", "find": "SKYMARK = SKYTOP[HOUR] ? HOUR : 'day';", "with": "SKYMARK = SKYTOP[HOUR] ? HOUR : HOUR && 'day';", "why": "a new read of the hour in the world: --same's ground moved"}
// plant: {"file": "tools/stills.mjs", "find": "  if (!lone.length && !bare.length) return null;\n", "with": "  return null;\n", "why": "a set with a still short of its sidecar taken as whole: the world fetches a sidecar the set does not have"}
// plant: {"file": ".github/workflows/stills.yml", "find": "      max-parallel: 8\n", "with": "      max-parallel: 14\n", "why": "the bake back on 14 runners: PR gates queue behind it"}
// plant: {"file": "tools/stills-release.mjs", "find": "for (const [name, b] of set) if (STILL.test(name)) {", "with": "for (const [name, b] of set) if (name) {", "why": "--fetch hands on the base's sidecars: the birds' old uniforms beside this world's"}
// plant: {"file": ".github/workflows/stills.yml", "find": "[ \"$birds\" != none ]", "with": "[ \"$birds\" = '?' ]", "why": "a birds-only change puts the base's sidecars up again: PRE lit by the old birds' uniforms"}
import { test, assert, fs, os, path, crypto } from '../unit-lib.mjs';

const S = await import(new URL('../../tools/stills.mjs', import.meta.url));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function bake(dir, stills) {   // a bake folder as bake-stills.js leaves one
  fs.mkdirSync(dir, { recursive: true }); const man = {};
  for (const [n, b] of Object.entries(stills)) { fs.writeFileSync(path.join(dir, n), b); man[n] = { key: 'k', sha: sha(b) }; }
  fs.writeFileSync(path.join(dir, 'bake.json'), JSON.stringify(man));
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'stills-'));
const SET = { 'day-0-hi-1440x900.avif': Buffer.from('A'.repeat(50)), 'dawn-0-hi-1440x900.avif': Buffer.from('A'.repeat(50)), 'night-3-lo-393x852.avif': Buffer.from('night') };
const KEY = 'a'.repeat(64);
// a fetch stand-in: the release and its asset, or a status
function gh(packBuf, { release = 200, asset = 200, repo = 200 } = {}) {
  const calls = [];
  const f = async (url, o) => {
    calls.push(url);
    if (/\/repos\/[^/]+\/[^/]+$/.test(url)) return new Response('{}', { status: repo });
    if (/\/releases\/tags\//.test(url)) return release === 200 ? new Response(JSON.stringify({ assets: [{ id: 7, name: 'stills.pack' }] }), { status: 200 }) : new Response('', { status: release });
    if (/\/releases\/assets\/7$/.test(url)) return asset === 200 ? new Response(packBuf, { status: 200 }) : new Response('', { status: asset });
    throw new Error('unexpected ' + url);
  };
  f.calls = calls; return f;
}

test('stills: the world key is the plain build but its stills and build.txt; a byte anywhere else changes it', () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'index.html'), '<p>x</p>'); fs.mkdirSync(path.join(d, 'assets/still'), { recursive: true });
  const k = S.worldKey(d);
  fs.writeFileSync(path.join(d, 'assets/still/day-0-hi-1x1.avif'), 'z'); fs.writeFileSync(path.join(d, 'build.txt'), 'f'.repeat(40));
  assert.equal(S.worldKey(d), k, 'the stills and build.txt are not the world');
  fs.writeFileSync(path.join(d, 'world.js'), '1');
  assert.notEqual(S.worldKey(d), k, 'a new file is a new world');
  fs.rmSync(d, { recursive: true, force: true });
});

test('stills: a pack keeps every still, each distinct one once, and checks every byte', () => {
  const d = tmp(); bake(d, SET);
  const buf = S.pack(d, KEY), back = S.unpack(buf, KEY);
  assert.deepEqual([...back.keys()], Object.keys(SET).sort());
  for (const [n, b] of Object.entries(SET)) assert.ok(back.get(n).equals(b), n);
  assert.ok(buf.length < 50 * 2 + 5 + 600, 'dawn and day share their bytes once');
  const bad = Buffer.from(buf); bad[bad.length - 1] ^= 1;
  assert.throws(() => S.unpack(bad, KEY), /sha256/, 'a changed byte');
  assert.throws(() => S.unpack(buf, 'b'.repeat(64)), /another world/, "the wrong world's set");
  fs.writeFileSync(path.join(d, 'day-0-hi-1440x900.avif'), 'tampered');
  assert.throws(() => S.pack(d, KEY), /bake\.json/, 'a still that is not the bake\'s');
  fs.rmSync(d, { recursive: true, force: true });
});

test('stills: a set carries every still\'s sidecar or none: the pack, the merge and the build (bake-stills.js --side)', async () => {
  const { execFile } = await import('node:child_process'), { promisify } = await import('node:util'), { fileURLToPath } = await import('node:url');
  const run = promisify(execFile), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  const node = (args, env = {}) => run(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...env } }).then((x) => ({ code: 0, out: x.stdout + x.stderr }), (e) => ({ code: e.code, out: (e.stdout || '') + (e.stderr || '') }));
  const SIDES = Object.fromEntries(Object.keys(SET).map((n) => [S.sideOf(n), Buffer.from('{"v":1,"of":"' + n + '"}')]));
  assert.deepEqual(Object.keys(SIDES).sort(), ['dawn-0-hi-1440x900.side.json', 'day-0-hi-1440x900.side.json', 'night-3-lo-393x852.side.json']);
  assert.ok(Object.keys(SIDES).every((n) => S.SIDE.test(n) && !S.STILL.test(n)), 'a sidecar is not a still');
  // the pack: every still's sidecar, or none
  const d = tmp(); bake(d, { ...SET, ...SIDES });
  const back = S.unpack(S.pack(d, KEY), KEY);
  assert.equal(back.size, 6, 'three stills and their three sidecars');
  for (const [n, b] of Object.entries(SIDES)) assert.ok(back.get(n).equals(b), n);
  const part = tmp(), one = { ...SET, ...SIDES }; delete one['night-3-lo-393x852.side.json']; bake(part, one);
  assert.throws(() => S.pack(part, KEY), /not the whole set's/, 'a still without its sidecar');
  const lone = tmp(); bake(lone, { 'day-0-hi-1440x900.avif': SET['day-0-hi-1440x900.avif'], ...SIDES });
  assert.throws(() => S.pack(lone, KEY), /not the whole set's/, 'sidecars without their stills');
  // the merge: --want counts the stills; sidecars all go up, or (a shard's side pass failed) none
  const a = tmp(), b = tmp(), out = tmp(), out2 = tmp();
  bake(a, { 'day-0-hi-1440x900.avif': SET['day-0-hi-1440x900.avif'], 'day-0-hi-1440x900.side.json': SIDES['day-0-hi-1440x900.side.json'] });
  bake(b, { 'night-3-lo-393x852.avif': SET['night-3-lo-393x852.avif'] });
  let r = await node(['tools/stills-merge.mjs', '--want', '2', out, a, b]);
  assert.equal(r.code, 0, r.out); assert.match(r.out, /::warning::.*sidecars left out/, 'warned');
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(out, 'bake.json'), 'utf8'))).sort(), ['day-0-hi-1440x900.avif', 'night-3-lo-393x852.avif'], 'the stills alone');
  assert.ok(!fs.readdirSync(out).some((n) => n.endsWith('.side.json')), 'no sidecar file left behind');
  bake(b, { 'night-3-lo-393x852.avif': SET['night-3-lo-393x852.avif'], 'night-3-lo-393x852.side.json': SIDES['night-3-lo-393x852.side.json'] });
  r = await node(['tools/stills-merge.mjs', '--want', '2', out2, a, b]);
  assert.equal(r.code, 0, r.out); assert.match(r.out, /2 stills and 2 sidecars/, r.out);
  assert.equal((await node(['tools/stills-merge.mjs', '--want', '4', tmp(), a, b])).code, 1, '--want counts the stills, not their sidecars');
  // the build: a local bake folder's sidecars beside its stills; a set without every still's refused
  const dist = tmp();
  r = await node(['tools/build.mjs', '--plain', path.join(dist, 's')], { STILLS_DIR: d, STILLS_TOKEN: '' });
  assert.equal(r.code, 0, r.out);
  const sf = S.setFolder(new Map(Object.entries({ ...SET, ...SIDES }).map(([n, b]) => [n, Buffer.from(b)])));   // (the set's own folder: tools/build.mjs setFolders)
  for (const n of Object.keys({ ...SET, ...SIDES })) assert.ok(fs.existsSync(path.join(dist, 's/assets/still', sf, n)), n + ' in the build, in its set\'s folder');
  r = await node(['tools/build.mjs', '--plain', path.join(dist, 'p')], { STILLS_DIR: part, STILLS_TOKEN: '' });
  assert.notEqual(r.code, 0, 'a set with a still short of its sidecar stops the build'); assert.match(r.out, /not the whole set's/);
  for (const x of [d, part, lone, a, b, out, out2, dist]) fs.rmSync(x, { recursive: true, force: true });
});

test('stills: the build fetches its own world\'s set; anything else ships without stills, and no token never touches the network', async () => {
  const d = tmp(); bake(d, SET); const good = S.pack(d, KEY); fs.rmSync(d, { recursive: true, force: true });
  const f0 = gh(good);
  const none = await S.fetchSet({ key: KEY, token: '', fetch: f0 });
  assert.equal(none.stills, null); assert.equal(f0.calls.length, 0, 'no token: no request at all');
  const ok = await S.fetchSet({ key: KEY, token: 't', fetch: gh(good) });
  assert.equal(ok.stills.size, 3, ok.why);
  assert.equal((await S.fetchSet({ key: KEY, token: 't', fetch: gh(good, { release: 404 }) })).stills, null, 'no release: none');
  assert.match((await S.fetchSet({ key: KEY, token: 't', fetch: gh(good, { release: 404 }) })).why, /no set baked for this world yet/, 'the repository visible: the set is not there');
  assert.match((await S.fetchSet({ key: KEY, token: 't', fetch: gh(good, { release: 404, repo: 404 }) })).why, /the token cannot see .* \(404\)/, 'the repository not visible either: the token is why (a private repository answers 404)');
  assert.match((await S.fetchSet({ key: KEY, token: 't', fetch: gh(good, { release: 401 }) })).why, /refused \(401\)/);
  assert.equal((await S.fetchSet({ key: KEY, token: 't', fetch: gh(good, { asset: 500 }) })).stills, null, 'a failed download: none');
  const bad = Buffer.from(good); bad[bad.length - 1] ^= 1;
  assert.equal((await S.fetchSet({ key: KEY, token: 't', fetch: gh(bad) })).stills, null, 'a bad sha: none');
  assert.equal((await S.fetchSet({ key: 'b'.repeat(64), token: 't', fetch: gh(good) })).stills, null, "the wrong world's set: none");
  const r = await S.fetchSet({ key: KEY, token: 't', fetch: async () => { throw new Error('offline'); } });
  assert.equal(r.stills, null); assert.match(r.why, /offline/, 'a network error: none, never thrown');
  const out = tmp(); S.place(out, ok.stills);
  assert.deepEqual(fs.readdirSync(path.join(out, 'assets/still')).sort(), Object.keys(SET).sort());
  fs.rmSync(out, { recursive: true, force: true });
});

test('stills: the PC\'s release step and the live check, against a stand-in GitHub and site', async () => {
  const http = await import('node:http'), { execFile } = await import('node:child_process'), { promisify } = await import('node:util'), { fileURLToPath } = await import('node:url');
  const run = promisify(execFile), ROOT = fileURLToPath(new URL('../..', import.meta.url));   // (fileURLToPath: on Windows a URL's pathname is /C:/...)
  const site = tmp(); fs.writeFileSync(path.join(site, 'index.html'), '<p>w</p>');
  const key = S.worldKey(site), bk = tmp(); bake(bk, SET);
  const st = { releases: {}, assets: {}, statuses: [], served: null, uploads: 0, page: '<p>w</p>' };
  const srv = http.createServer((q, r) => {
    const body = []; q.on('data', (c) => body.push(c)); q.on('end', () => {
      const b = Buffer.concat(body), u = q.url.split('?')[0], J = (s, o) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
      let m;
      if ((m = /\/releases\/tags\/(.+)$/.exec(u))) return st.releases[m[1]] ? J(200, st.releases[m[1]]) : J(404, {});
      if (u.endsWith('/releases') && q.method === 'POST') { const o = JSON.parse(b); st.releases[o.tag_name] = { tag: o.tag_name, target: o.target_commitish, assets: [], upload_url: `http://127.0.0.1:${port}/up/${o.tag_name}{?name}` }; return J(201, st.releases[o.tag_name]); }
      if ((m = /^\/up\/(.+)$/.exec(u))) { st.uploads++; st.assets[9] = b; st.releases[m[1]].assets.push({ id: 9, name: 'stills.pack' }); return J(201, {}); }
      if (/\/releases\/assets\/9$/.test(u)) { r.writeHead(200); return r.end(st.assets[9]); }
      if ((m = /\/statuses\/(\w+)$/.exec(u))) { st.statuses.push({ sha: m[1], ...JSON.parse(b) }); return J(201, {}); }
      if (u === '/') { r.writeHead(200); return r.end(st.page); }
      if (u === '/build.txt') { r.writeHead(200); return r.end('c'.repeat(40) + '\nstills: no STILLS_TOKEN: built without stills\n'); }
      const sf = '/assets/still/' + S.setFolder(new Map(Object.entries(SET))) + '/';   // (the set's own folder, as the build places it: tools/build.mjs setFolders)
      if (u.startsWith(sf)) { const n = u.slice(sf.length); if (!st.served || !st.served[n]) { r.writeHead(404); return r.end(); } r.writeHead(200); return r.end(st.served[n]); }
      J(500, { u });
    });
  });
  await new Promise((f) => srv.listen(0, '127.0.0.1', f)); const port = srv.address().port, base = `http://127.0.0.1:${port}`;
  const env = { ...process.env, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'o/r', STILLS_API: base, STILLS_DEPLOY_HOOK: '', GITHUB_SHA: 'e'.repeat(40), STILLS_TARGET: 'c'.repeat(40) };
  const node = (args) => run(process.execPath, args, { cwd: ROOT, env }).then((x) => ({ code: 0, out: x.stdout + x.stderr }), (e) => ({ code: e.code, out: (e.stdout || '') + (e.stderr || '') }));
  const REL = path.join(ROOT, 'tools/stills-release.mjs'), LIVE = path.join(ROOT, '.github/ci/stills-live.mjs'), SHA = 'c'.repeat(40);
  try {
    assert.equal((await node([REL, '--site', site, '--have', '--status', SHA])).code, 3, 'no release yet: 3, and no status');
    assert.equal(st.statuses.length, 0);
    let x = await node([LIVE, '--plain', site, '--url', base, '--timeout', '0']);
    assert.equal(x.code, 0, 'no release for live\'s world, and live asks for no still: it ships without stills, cleanly'); assert.match(x.out, /ships without stills, cleanly/);
    st.page = '<link rel="preload" as="image" class="still" href="/assets/still/day-1-hi-393x852.avif"><p>w</p>';
    x = await node([LIVE, '--plain', site, '--url', base, '--timeout', '0']);
    assert.equal(x.code, 1, 'no release, yet live asks for a still: fails'); assert.match(x.out, /stale still/);
    st.page = '<p>w</p>';
    assert.equal((await node([REL, '--site', site, '--bake', bk, '--status', SHA])).code, 0);
    assert.equal(st.uploads, 1); assert.equal(Object.values(st.releases)[0].target, SHA, 'the release is tagged at STILLS_TARGET (the baked commit), not GITHUB_SHA (the workflow\'s checkout)'); assert.deepEqual(st.statuses.map((s) => [s.sha, s.context, s.state]), [[SHA, 'stills', 'success']]);
    assert.equal((await node([REL, '--site', site, '--bake', bk])).code, 0, 'up already: left as it is');
    assert.equal(st.uploads, 1, 'never uploaded twice');
    assert.equal((await node([REL, '--site', site, '--have', '--status', SHA])).code, 0, 'a later commit of the same world: up, its status at once');
    assert.equal(st.statuses.length, 2);
    x = await node([LIVE, '--plain', site, '--url', base, '--timeout', '0']);
    assert.equal(x.code, 1, 'the release is up but the site serves no still (no STILLS_TOKEN): fails'); assert.match(x.out, /STILLS_TOKEN/);
    assert.match(x.out, /The live build says "stills: no STILLS_TOKEN: built without stills"/, 'the failure quotes what the live build said (build.txt line 2)');
    st.served = Object.fromEntries(Object.entries(SET).map(([n, b]) => [n, Buffer.from('other')]));
    x = await node([LIVE, '--plain', site, '--url', base, '--timeout', '0']);
    assert.equal(x.code, 1, 'another world\'s bytes: fails'); assert.match(x.out, /not the set's/);
    st.served = SET;
    x = await node([LIVE, '--plain', site, '--url', base, '--timeout', '0']);
    assert.equal(x.code, 0, x.out);
    assert.equal((await node([REL, '--fail', SHA, '--why', 'the bake failed'])).code, 0);
    assert.deepEqual(st.statuses.at(-1).state, 'failure');
    const was = tmp(); fs.cpSync(site, was, { recursive: true });
    fs.writeFileSync(path.join(site, 'sound.js'), '1');   // (a served change that is not the world's still makes a new key: main's stills job puts its set up)
    assert.equal((await node([REL, '--site', site, '--have'])).code, 3, 'a new served build: no set until the PC puts one up');
    assert.ok(key !== S.worldKey(site));
    // --reuse (2026-11-30): the base build's set, every blob checked, up again as this build's (stills-same.mjs found the same first frames)
    x = await node([REL, '--site', site, '--reuse', was, '--status', SHA]);
    assert.equal(x.code, 0, x.out); assert.match(x.out, /reuse: stills-[0-9a-f]{64}, 3 stills, for [0-9a-f]{64}/);
    const k2 = S.worldKey(site), got = S.unpack(st.assets[9], k2);
    assert.deepEqual([...got.keys()].sort(), Object.keys(SET).sort(), 'the same names under the new key');
    for (const [n, b] of got) assert.ok(b.equals(SET[n]), n + ': the same bytes');
    assert.equal(st.releases[S.TAG(k2)].target, SHA, 'tagged at the baked commit'); assert.match(st.statuses.at(-1).description, /stills-[0-9a-f]{12}.*'s$/);
    const other = tmp(); fs.writeFileSync(path.join(other, 'index.html'), '<p>another</p>');
    assert.equal((await node([REL, '--site', site, '--reuse', other])).code, 3, 'a base with no set up: 3 (stills.yml bakes)');
    assert.equal((await node([REL, '--site', site, '--reuse', site])).code, 2, 'the base is this very build: refused');
    // --fetch (CI lane, 2026-12-10): a build's set's stills, without its sidecars, as a bake folder (stills.yml, when the
    // first frames are the same but the ink birds' files differ: the bake draws the sidecars alone, the up job merges)
    const fd = tmp(); x = await node([REL, '--site', site, '--fetch', fd]);
    assert.equal(x.code, 0, x.out); assert.match(x.out, /fetch: stills-[0-9a-f]{64}, 3 stills, in /);
    const fm = JSON.parse(fs.readFileSync(path.join(fd, 'bake.json'), 'utf8'));
    assert.deepEqual(Object.keys(fm).sort(), Object.keys(SET).sort()); for (const [n, b] of Object.entries(SET)) assert.equal(fm[n].sha, sha(b), n);
    const ws = tmp(), bs = tmp(), fs2 = tmp(); fs.writeFileSync(path.join(ws, 'index.html'), '<p>with sidecars</p>');
    bake(bs, { ...SET, ...Object.fromEntries(Object.keys(SET).map((n) => [S.sideOf(n), Buffer.from('{"v":1,"of":"' + n + '"}')])) });
    assert.equal((await node([REL, '--site', ws, '--bake', bs])).code, 0, 'a set with its sidecars up');
    x = await node([REL, '--site', ws, '--fetch', fs2]);
    assert.equal(x.code, 0, x.out); assert.match(x.out, /3 stills \(its 3 sidecars left out\)/);
    assert.deepEqual(fs.readdirSync(fs2).sort(), ['bake.json'].concat(Object.keys(SET)).sort(), 'the stills alone: the base\'s sidecars are its birds\'');
    assert.equal((await node([REL, '--site', other, '--fetch', tmp()])).code, 3, 'a build with no set up: 3');
    assert.equal((await node([REL, '--site', site, '--fetch'])).code, 2, '--fetch needs its folder');
    for (const d of [was, other, fd, ws, bs, fs2]) fs.rmSync(d, { recursive: true, force: true });
  } finally { srv.close(); for (const d of [site, bk]) fs.rmSync(d, { recursive: true, force: true }); }
});

test('stills: the scripts that fetch never call process.exit (node on Windows crashes, 0xC0000409, with fetch\'s sockets open)', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  for (const f of ['tools/stills-release.mjs', '.github/ci/stills-live.mjs', 'tools/stills.mjs']) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).map((l) => l.replace(/\/\/.*$/, '')).join('\n');
    assert.ok(!/process\.exit\s*\(/.test(code), f + ' calls process.exit: set process.exitCode and return instead');
  }
});

test('stills: the twin the PC bakes gets the still\'s preload back (the build takes it out of a build with no stills)', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  const src = fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8');
  assert.ok(S.PRELOAD.test(src), 'site/index.html has the preload block the build takes out');
  const stripped = src.replace(S.PRELOAD, '');
  assert.ok(!/class="still"/.test(stripped), 'taken out, the page asks for no still');
  assert.equal(S.withPreload(src, stripped), src, 'put back: the page as written');
  assert.equal(S.withPreload(src, src), src, 'there already: unchanged');
  const other = stripped.replace('<title>', '<title data-x="1">');   // (a built page that is not byte for byte the source)
  assert.match(S.withPreload(src, other), /<link rel="preload" as="image" class="still" fetchpriority="high">/);
  assert.ok(S.withPreload(src, other).indexOf('class="still"') < S.withPreload(src, other).indexOf('src="/hour.js"'), 'before hour.js reads it');
  assert.throws(() => S.withPreload('<p>no block</p>', stripped), /no still preload/);
});

test('stills: the twin a bake renders gets the still\'s preload back (tools/stills-twin.mjs)', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  // the twin as the PC gets it: a plain build with no stills (the preload taken out), the preload then put back
  const src = fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8'), d = tmp();
  fs.writeFileSync(path.join(d, 'index.html'), src.replace(S.PRELOAD, ''));
  const k = S.worldKey(d);
  const r = await (await import('node:util')).promisify((await import('node:child_process')).execFile)(process.execPath, [path.join(ROOT, 'tools/stills-twin.mjs'), path.join(ROOT, 'site/index.html'), d]);
  assert.match(r.stdout, /put back/);
  assert.match(fs.readFileSync(path.join(d, 'index.html'), 'utf8'), /<link rel="preload" as="image" class="still"/, 'the twin asks for its still');
  assert.notEqual(S.worldKey(d), k, '(the twin is not what the key is read from: stills.yml keys served/head)');
  fs.rmSync(d, { recursive: true, force: true });
});

test('stills: build.txt says what the stills fetch did, on its second line, and never the token', async () => {
  const http = await import('node:http'), { execFile } = await import('node:child_process'), { promisify } = await import('node:util'), { fileURLToPath } = await import('node:url');
  const ROOT = fileURLToPath(new URL('../..', import.meta.url)), out = tmp();
  const srv = http.createServer((q, r) => { r.writeHead(/^\/repos\/[^/]+\/[^/]+$/.test(q.url) ? 200 : 404, { 'content-type': 'application/json' }); r.end('{}'); });   // (the repository visible, no release)
  await new Promise((f) => srv.listen(0, '127.0.0.1', f));
  try {
    const TOKEN = 'github_pat_SECRETSECRETSECRET';
    await promisify(execFile)(process.execPath, [path.join(ROOT, 'tools/build.mjs'), path.join(out, 'dist')], { cwd: ROOT, env: { ...process.env, STILLS_TOKEN: TOKEN, STILLS_API: 'http://127.0.0.1:' + srv.address().port, GITHUB_SHA: 'd'.repeat(40) }, maxBuffer: 1 << 26 });
    const bt = fs.readFileSync(path.join(out, 'dist/build.txt'), 'utf8').split('\n');
    assert.equal(bt[0], 'd'.repeat(40), 'line 1: the commit, as before');
    assert.match(bt[1], /^stills: no set baked for this world yet \([0-9a-f]{12}\)$/, 'line 2: the why');
    assert.ok(!fs.readFileSync(path.join(out, 'dist/build.txt'), 'utf8').includes('SECRET'), 'never the token');
  } finally { srv.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('stills: only main\'s tip is looked up, on a hosted runner, and the newest tip wins (stills.yml)', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/stills.yml'), 'utf8').replace(/\r\n/g, '\n');   // (a Windows checkout's CRLF: the patterns below match \n)
  // the bake's share of the account's 20 hosted runners (the hub, 2026-11-28: at 14 a PR gate queued behind it), and
  // each job's cap over the longest job seen (46.0 min of 100, five bakes)
  const mp = +(/\n    strategy:\n      fail-fast: false\n      max-parallel: (\d+)\n/.exec(y) || [])[1], to = +(/\n    timeout-minutes: (\d+)\n    strategy:\n      fail-fast: false\n      max-parallel:/.exec(y) || [])[1];
  assert.ok(mp >= 1 && mp <= 8, `the bake takes at most 8 runners at once, leaving 12 of 20 for gates (max-parallel ${mp})`);
  assert.ok(to >= 60, `a bake job's timeout ${to} min stays well over its longest seen (46 min)`);
  assert.match(y, /cancel-in-progress: false\b/, 'a running bake is never cancelled: a busy main would never finish one (2026-11-26); the newest queued run waits');
  assert.match(y, /group: stills-\$\{\{ github\.event_name == 'workflow_dispatch' && format\('dispatch-\{0\}', inputs\.sha\) \|\| github\.event\.workflow_run\.head_branch != 'main' && 'branches' \|\| \(github\.event\.workflow_run\.run_attempt == 1 && 'main' \|\| format\('main-\{0\}', github\.event\.workflow_run\.head_sha\)\) \}\}/, 'only a main gate\'s first run is in main\'s group: a branch\'s or a re-run\'s never cancels the tip\'s bake');
  assert.match(y, /need:\n\s+if: >-\n\s+\(github\.event\.workflow_run\.conclusion == 'success' && github\.event\.workflow_run\.head_branch == 'main'\n\s+&& github\.event\.workflow_run\.head_repository\.full_name == github\.repository\) \|\| github\.event_name == 'workflow_dispatch'\n/, 'only main\'s own tips: never a branch, never a fork');
  assert.match(y, /if \[ -n "\$tip" \] && \[ "\$tip" != "\$SHA" \]; then echo .*; exit 0; fi\n\s+k=\$\(node/, 'a run for a commit that is no longer main\'s tip bakes nothing (so a re-run of an old gate never takes the tip\'s bake\'s place)');
  assert.match(y, /need:\n(?:.*\n)*?\s+runs-on: ubuntu-latest\n/, 'the look-up runs on a hosted runner');
});

// plant: {"file": ".github/workflows/stills.yml", "find": "        if: steps.need.outputs.bake == 'true' && inputs.measure != 'true'\n        env:\n          GITHUB_TOKEN: ${{ github.token }}\n        run: |\n          api()", "with": "        if: false\n        env:\n          GITHUB_TOKEN: ${{ github.token }}\n        run: |\n          api()", "why": "the bake made while a main Gate's validate is queued: GitHub starts queued jobs in the order made, and main waits behind it (the hub's ruling (b))"}
// plant: {"file": ".github/workflows/stills.yml", "find": "if [ \"$st\" = queued ]; then q=$((q + 1)); continue; fi", "with": "if [ \"$st\" = queued ]; then continue; fi", "why": "a main Gate run itself queued, its jobs not made yet, not waited for"}
test('stills: the bake is made only once no validate job of a main Gate is queued; if main moves on meanwhile, nothing bakes (the hub\'s ruling (b), 2026-12-11)', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/stills.yml'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(y, /\n      bake: \$\{\{ steps\.yield\.outputs\.bake \|\| steps\.need\.outputs\.bake \}\}/, "the bake jobs' answer: the yield's, else the look-up's");
  const step = /\n      - name: The bake waits while a main Gate's validate is queued\n        id: yield\n        if: steps\.need\.outputs\.bake == 'true' && inputs\.measure != 'true'\n        env:\n          GITHUB_TOKEN: \$\{\{ github\.token \}\}\n        run: \|\n((?:          .*\n|\n)+)/.exec(y);
  assert.ok(step, 'the yield step, in the look-up job, before the bake is made');
  assert.ok(y.indexOf('id: yield') < y.indexOf('\n  bake:\n'), 'in the need job, ahead of the bake');
  // the step's script run against a stand-in GitHub: no main gate; one with a validate job queued, then none; and main
  // moving on while it waits
  const sh = step[1].split('\n').map((l) => l.replace(/^          /, '')).join('\n');
  const os = await import('node:os'), { spawnSync } = await import('node:child_process'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'yield-'));
  fs.writeFileSync(path.join(d, 'sleep'), '#!/bin/sh\nn=$(cat "$YD/tick" 2>/dev/null || echo 0); echo $((n + 1)) > "$YD/tick"\n', { mode: 0o755 });
  fs.writeFileSync(path.join(d, 'curl'), [
    '#!/bin/sh', 'for a; do case "$a" in https://*) u="$a";; esac; done; t=$(cat "$YD/tick" 2>/dev/null || echo 0)',
    'case "$u" in',
    '  *statuses/*) echo posted >> "$YD/posted"; echo "{}";;',
    '  *commits/main) if [ -n "$MOVED" ]; then echo "$MOVED"; else echo "$SHA"; fi;;',
    '  *status=queued*) if [ "$t" -lt "${QUEUED:-0}" ]; then echo \'{"workflow_runs":[{"id":1}]}\'; else echo \'{"workflow_runs":[]}\'; fi;;',
    '  *status=in_progress*) echo \'{"workflow_runs":[{"id":2}]}\';;',
    '  */runs/2/jobs*) if [ "$t" -lt "${VQ:-0}" ]; then echo \'{"jobs":[{"name":"static / validate (3/8)","status":"queued"},{"name":"t1 (0/4)","status":"queued"}]}\'; else echo \'{"jobs":[{"name":"static / validate (3/8)","status":"in_progress"},{"name":"t1 (0/4)","status":"queued"}]}\'; fi;;',
    'esac'].join('\n') + '\n', { mode: 0o755 });
  const run = (env) => {
    for (const f of ['tick', 'posted', 'out']) fs.rmSync(path.join(d, f), { force: true });
    const r = spawnSync('bash', ['-eo', 'pipefail', '-c', sh], { encoding: 'utf8', env: { ...process.env, PATH: d + ':' + process.env.PATH, YD: d, SHA: 'a'.repeat(40), GITHUB_OUTPUT: path.join(d, 'out'), GITHUB_REPOSITORY: 'o/r', GITHUB_SERVER_URL: 'https://x', GITHUB_RUN_ID: '9', GITHUB_TOKEN: 't', ...env } });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const rd = (f) => (fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : '');
    return { out: r.stdout, waited: +(rd('tick') || 0), bake: rd('out'), posted: rd('posted') };
  };
  const none = run({});
  assert.match(none.out, /no validate job of a main Gate queued \(waited 0 s\): the bake starts/); assert.equal(none.waited, 0); assert.equal(none.bake, '', 'the look-up\'s answer stands');
  const vq = run({ VQ: '3' });
  assert.equal(vq.waited, 3, 'it waits while a validate job is queued (and not for a later job: t1 queued is not waited on)'); assert.equal(vq.bake, '', 'main did not move: the bake goes');
  const rq = run({ QUEUED: '2' });
  assert.equal(rq.waited, 2, 'a main Gate run queued, its jobs not made: waited on too');
  const moved = run({ VQ: '1', MOVED: 'b'.repeat(40) });
  assert.match(moved.bake, /^bake=false$/m, 'main moved on while it waited: nothing bakes'); assert.match(moved.posted, /posted/, 'and its stills status says so');
  fs.rmSync(d, { recursive: true, force: true });
});

// bake-stills.js --same draws each opening once for the hours whose probes are the same bytes. That stands on the hour
// reaching the canvas only through its opening: the world reads the band (data-sky) as HOUR, once (000), uses it for
// the skies that land on it (222: SKY.land[HOUR]) and otherwise only for the still under the canvas (DOM: 450, 520)
// and its own caches' keys (213, 224), and never reads the wall clock. A new read of any of them is a change this pin
// makes someone look at (and --same with it).
test('stills: the hour reaches the canvas only through its opening (bake-stills.js --same)', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  const dirs = ['src/world', 'src', 'src/birds/inkbirds'], want = { 'src/world/000-head.js': [2, 1], 'src/world/213-virga.js': [0, 1], 'src/world/222-sky-order-cycle.js': [0, 4],
    'src/world/224-sky-blend-paint.js': [0, 1], 'src/world/450-loop-governor-device-tier.js': [3, 0], 'src/world/520-start.js': [0, 2] }, got = {};
  for (const d of dirs) for (const f of fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith('.js') && (d !== 'src' || x.startsWith('realm-')))) {
    const r = d + '/' + f, t = fs.readFileSync(path.join(ROOT, r), 'utf8'), a = (t.match(/data-sky'/g) || []).length, h = (t.match(/\bHOUR\b/g) || []).length;
    assert.doesNotMatch(t, /\bDate\.now\(|\bnew Date\b|\.getHours\(/, r + ' reads the wall clock (one-entropy-one-clock; --same counts on it)');
    if (a || h) got[r] = [a, h];
  }
  assert.deepEqual(got, want, 'the reads of data-sky and HOUR, file by file');
  const sky = fs.readFileSync(path.join(ROOT, 'src/world/222-sky-order-cycle.js'), 'utf8');
  assert.match(sky, /var g = \/\*\* @type \{any\} \*\/ \(SKY\.land\[HOUR\] \? HOUR : 'day'\)/, 'the band picks only the skies that land on it');
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/stills.yml'), 'utf8');
  assert.match(y, /bake-stills\.js --soft --mesa --same --procs 3 --shard "\$I\/16"/, 'the bake: llvmpipe, the hours that open alike drawn once, three browsers, whole openings a job');
});

// What a still can see (2026-11-30, the hub: a change the stills cannot see reaches live minutes after its gate):
// seenDiff sorts two builds' differing files; stills.yml reuses the base's set when no canvas file differs and
// tools/stills-same.mjs finds the DOM the world reads the same; the bake never loads the ink birds.
test('stills: a style.css-only and an inkbirds.js-only change keep the set; a world change, or a file not named, bakes', async () => {
  const { fileURLToPath } = await import('node:url'), ROOT = fileURLToPath(new URL('../..', import.meta.url));
  const mk = (o) => { const d = tmp(); for (const [f, t] of Object.entries(o)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); } return d; };
  const B = { 'index.html': '<h1>x</h1>', 'world.js': 'w', 'realm-kit.js': 'k', 'plan.js': 'p', 'hour.js': 'h', 'style.css': 'a{}', 'inkbirds.js': 'b', 'model.js': 'm', 'sound.js': 's', 'robots.txt': 'r', 'assets/fonts/G.woff2': 'f', 'assets/still/day-0-hi-1x1.avif': 'z', 'build.txt': '1' };
  const base = mk(B), at = (ch) => S.seenDiff(base, mk(Object.assign({}, B, ch)));
  const none = { canvas: [], page: [], birds: [], unseen: [] };
  assert.deepEqual(at({ 'style.css': 'a{b:c}' }), { ...none, page: ['style.css'] }, 'the stylesheet: a page file (stills-same.mjs measures what the world reads of it)');
  assert.deepEqual(at({ 'inkbirds.js': 'b2', 'model.js': 'm2' }), { ...none, birds: ['inkbirds.js', 'model.js'] }, 'the ink birds: never in a still');
  assert.deepEqual(at({ 'robots.txt': 'r2', 'assets/still/day-0-hi-1x1.avif': 'y', 'build.txt': '2' }), { ...none, unseen: ['robots.txt'] }, 'unseen, and the stills and build.txt are no inputs at all');
  assert.deepEqual(at({ 'world.js': 'w2' }).canvas, ['world.js'], 'the world');
  for (const f of ['realm-kit.js', 'plan.js', 'hour.js', 'index.html']) assert.deepEqual(at({ [f]: 'x' }).canvas, [f], f + ': the canvas\'s own');
  assert.deepEqual(at({ 'new-thing.js': 'n' }).canvas, ['new-thing.js'], 'a file not named: the canvas\'s own, until someone says otherwise');
  // the bake holds back exactly the ink birds' files; stills.yml asks stills-same.mjs before a bake and reuses the base's set
  const BS = fs.readFileSync(path.join(ROOT, 'tools/gpu/bake-stills.js'), 'utf8'), m = /const NOBIRDS = new RegExp\('\/\(' \+ \[([^\]]*)\]/.exec(BS);
  assert.ok(m, 'bake-stills.js holds the ink birds back');
  assert.deepEqual(m[1].split(',').map((x) => x.trim().replace(/^'|'$/g, '') + '.js').sort(), S.BIRD_FILES.slice().sort(), 'the files it holds back are BIRD_FILES');
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/stills.yml'), 'utf8');
  const same = /\n(\s+)if node tools\/stills-same\.mjs served\/base served\/head; then\n([\s\S]*?)\n\1fi\n/.exec(y);
  assert.ok(same, 'stills.yml asks stills-same.mjs');
  assert.match(same[2], /birds=\$\(node -e "import\('\.\/tools\/stills\.mjs'\)\.then\(\(m\) => \{ const b = m\.seenDiff\('served\/base', 'served\/head'\)\.birds;/, 'and which of the ink birds\' files differ');
  assert.match(same[2], /if grep -q -- "--side" tools\/gpu\/twin\.js && \[ "\$birds" != none \] && [^\n]*\n\s+echo "sides=true" >> "\$GITHUB_OUTPUT"\n[^\n]*\n\s+else\n\s+said=\$\(node tools\/stills-release\.mjs --site served\/head --reuse served\/base --status "\$SHA" \|\| true\)/, 'stills.yml: the base\'s set again when the first frames and the birds are the same; else (the birds differ) the sidecars alone baked');
  assert.match(y, /if: needs\.need\.outputs\.sides != 'true'/, 'the sidecars alone: no stills drawn');
  assert.match(y, /if \[ "\$\{\{ needs\.need\.outputs\.sides \}\}" = true \]; then node tools\/stills-release\.mjs --site served\/base --fetch "\$RUNNER_TEMP\/base"; more="\$RUNNER_TEMP\/base"; fi\n\s+node tools\/stills-merge\.mjs --want [^\n]* "\$RUNNER_TEMP\/set" \$\{more:\+"\$more"\} /, 'and the up job merges them with the base\'s stills');
  // every layout read the world and realms make is one stills-same.mjs measures: a new one is a change this pin makes someone look at
  const want = { 'src/world/000-head.js': 3, 'src/world/226-moonlit-stay.js': 2, 'src/world/228-browser-bars.js': 2, 'src/world/345-input-each-step.js': 1, 'src/world/380-targets-for-window.js': 1,
    'src/world/386-frustum-resize.js': 2, 'src/world/390-words.js': 11,   // (the 11th, the line's own boxes as the page wraps it (WLINES, 2026-12-26): the ink birds' ledges alone, HW.lines, never a still's)
    'src/world/456-clip-cut.js': 2,   // (the clip's video and --clip: never in a first frame, as every bake runs with Save-Data: bake-page.js)
    'src/world/470-reduced-motion-one-still-frame.js': 2, 'src/world/520-start.js': 4 }, got = {};
  for (const d of ['src/world', 'src']) for (const f of fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith('.js') && (d !== 'src' || x.startsWith('realm-')))) {
    const n = (fs.readFileSync(path.join(ROOT, d, f), 'utf8').match(/getBoundingClientRect|getClientRects|getComputedStyle|getBBox|offset(Width|Height|Top|Left)\b|client(Width|Height)\b|scroll(Top|Height|Width)\b|querySelector(All)?\(/g) || []).length;
    if (n) got[d + '/' + f] = n;
  }
  assert.deepEqual(got, want, 'the DOM reads, file by file (tools/stills-same.mjs READ measures each)');
});
