// test/unit/asset-sets.mjs: each placed set of stills and clips in a folder of its own (SPEED, 2026-12-24; the hub).
// _headers serves /assets/* for a year, immutable, and a still or clip has the same name in every world, so the build
// (tools/build.mjs setFolders) moves a set to assets/still/<8 hex of its names and bytes>/ and assets/clip/<8 hex of
// the clip key>/ and rewrites the served hour.js and world.js to match. Here: two sets, two addresses for every still;
// the same set, the same; what the built hour.js asks for (--still, --clip, as world.js's own patterns read them) is in
// the build; a partial clip set works; a build with no set keeps the sources' paths, byte for byte.
// plant: {"file": "tools/build.mjs", "find": "  if (fs.existsSync(dirs.still)) got.still = setFolder(read(dirs.still));", "with": "  if (fs.existsSync(dirs.still)) got.still = 'deadbeef';", "why": "every set at one address: a returning visitor keeps an old world's still for a year"}
// plant: {"file": "tools/build.mjs", "find": "  for (const [f, t] of texts) fs.writeFileSync(path.join(out, f), t, 'latin1');\n  return got;", "with": "  return got;", "why": "the sets moved but the scripts not rewritten: the page asks for stills that are not there"}
import { test, assert, fs, os, path, vm, crypto, ROOT } from '../unit-lib.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const S = await import(path.join(ROOT, 'tools', 'stills.mjs')), C = await import(path.join(ROOT, 'tools', 'clips.mjs'));
const run = promisify(execFile), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sets-'));
const build = (out, env) => run(process.execPath, ['tools/build.mjs', '--plain', out], { cwd: ROOT, env: { ...process.env, STILLS_TOKEN: '', STILLS_DIR: '', CLIPS_DIR: '', ...env }, maxBuffer: 1 << 26 })
  .then((x) => ({ code: 0, out: x.stdout + x.stderr }), (e) => ({ code: e.code, out: (e.stdout || '') + (e.stderr || '') }));
function stillsDir(stills) {   // a bake folder as bake-stills.js leaves one
  const d = tmp(), man = {};
  for (const [n, b] of Object.entries(stills)) { fs.writeFileSync(path.join(d, n), b); man[n] = { key: 'k', sha: sha(b) }; }
  fs.writeFileSync(path.join(d, 'bake.json'), JSON.stringify(man)); return d;
}
function clipsDir(clips) {   // a clips folder as bake-clips.js leaves one
  const d = tmp(), man = {};
  for (const [n, b] of Object.entries(clips)) { fs.writeFileSync(path.join(d, n), b); man[n] = sha(b); }
  fs.writeFileSync(path.join(d, C.MANIFEST), JSON.stringify(man)); return d;
}
function pick(site) {   // the built hour.js in a fake page (as test/unit/clips.mjs): a wide Mac window, clips on
  const props = {}, at = {}, link = { href: '', dataset: {} };
  const root = { setAttribute: (n, v) => { at[n] = String(v); }, getAttribute: (n) => at[n] ?? null, style: { setProperty: (n, v) => { props[n] = v; }, removeProperty: (n) => { delete props[n]; } } };
  const ctx = {
    Date: class { getHours() { return 10; } getMinutes() { return 30; } }, Uint32Array,
    crypto: { getRandomValues: (a) => { a[0] = 3; return a; } },
    document: { documentElement: root, visibilityState: 'visible', querySelector: (s) => (s === 'link.still' || s === 'link.still[data-clips]' ? link : null), getElementById: () => null },
    navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', deviceMemory: 8, maxTouchPoints: 0, hardwareConcurrency: 8 },
    screen: { width: 1920, height: 1080 }, innerWidth: 1920, innerHeight: 1080, getComputedStyle: () => ({ getPropertyValue: () => '1080px' })
  };
  ctx.window = ctx; ctx.window.matchMedia = (q) => ({ matches: /\(max-aspect-ratio: (\d+)\/(\d+)\)/.test(q) ? (([, a, b]) => 1920 * +b <= 1080 * +a)(/\(max-aspect-ratio: (\d+)\/(\d+)\)/.exec(q)) : false });
  vm.runInNewContext(fs.readFileSync(path.join(site, 'hour.js'), 'utf8'), ctx);
  return { still: props['--still'] || '', clip: props['--clip'] || '', href: link.href };
}
// world.js's own patterns for the still (497) and the clip (456), read out of the built world.js
function worldReads(site) {
  const w = fs.readFileSync(path.join(site, 'world.js'), 'utf8');
  const still = /=(\/\\\/assets\\\/still\\\/.*?\\\.avif\/)\.exec/.exec(w), clip = /=(\/"\(\\\/assets\\\/clip\\\/.*?\)"\/)\.exec/.exec(w);
  const side = /='(\/assets\/still\/[^']*)'/.exec(w);
  assert.ok(still && clip && side, 'world.js\'s still and clip patterns and its sidecar path found');
  return { still: vm.runInNewContext(still[1]), clip: vm.runInNewContext(clip[1]), side: side[1] };
}

test('asset sets: each set at its own address; the same set at the same; what the page and the world ask for is in the build', { timeout: 240000 }, async () => {
  // the still the fake page picks, learnt from a build with no set (its name is the same with one)
  const dist = tmp(), none = path.join(dist, 'none');
  let r = await build(none, {}); assert.equal(r.code, 0, r.out);
  for (const f of ['hour.js']) assert.ok(fs.readFileSync(path.join(none, f)).equals(fs.readFileSync(path.join(ROOT, 'site', f))), f + ': no set, the source byte for byte');
  assert.ok(!fs.existsSync(path.join(none, 'assets', 'still')) && !fs.existsSync(path.join(none, 'assets', 'clip')), 'no set, no folder');
  const w0 = fs.readFileSync(path.join(none, 'world.js'), 'utf8');
  assert.equal(w0.split("'/assets/still/'").length - 1, 1, 'no set: the world\'s sidecar path is the source\'s');
  assert.ok(!/assets\\\/(still|clip)\\\/[0-9a-f]{8}/.test(w0), 'no set: no folder in the world');
  const name = /\/assets\/still\/([^"]+\.avif)/.exec(pick(none).still)[1], shape = /-(\d+x\d+)\.avif$/.exec(name)[1];
  const sky = name.split('-')[0], k = name.split('-')[1], clip = ({ dawn: 'day', rain: 'sunset' }[sky] || sky) + '-' + k + '-' + shape + '.mp4';
  const other = name.replace(/-(hi|lo)-/, (m, t) => '-' + (t === 'hi' ? 'lo' : 'hi') + '-');
  const A = stillsDir({ [name]: Buffer.from('still A'), [other]: Buffer.from('other A') }), B = stillsDir({ [name]: Buffer.from('still B'), [other]: Buffer.from('other A') });
  const FX = fs.readFileSync(new URL('../fixtures/clip/clip.mp4', import.meta.url));   // (a real clip: the build fragments what it places, tools/fmp4.mjs)
  const CL = clipsDir({ [clip]: FX, 'night-9-393x524.mp4': FX }), CP = clipsDir({ [clip]: FX });
  const [a1, a2, b, p] = ['a1', 'a2', 'b', 'p'].map((x) => path.join(dist, x));
  const rs = await Promise.all([build(a1, { STILLS_DIR: A, CLIPS_DIR: CL }), build(a2, { STILLS_DIR: A, CLIPS_DIR: CL }), build(b, { STILLS_DIR: B, CLIPS_DIR: CL }), build(p, { STILLS_DIR: A, CLIPS_DIR: CP })]);
  for (const x of rs) assert.equal(x.code, 0, x.out);
  const asked = (site) => {   // what the built page asks for, as the world reads it, each checked in the build
    const h = pick(site), wr = worldReads(site), cm = wr.clip.exec(h.clip), sm = wr.still.exec(h.still);
    assert.ok(cm, site + ': world.js reads no clip from --clip ' + h.clip); assert.ok(sm, site + ': world.js reads no still from --still ' + h.still);
    const still = /url\("?([^")]+)"?\)|"([^"]+)"|(\/\S+)/.exec(h.still), sp = still[1] || still[2] || still[3];
    assert.equal(sp, h.href, 'the preload is the still shown');
    assert.ok(sp.startsWith(wr.side), 'the world\'s sidecar path is the still\'s folder (' + wr.side + ')');
    for (const u of [sp, cm[1] + '.mp4']) assert.ok(fs.statSync(path.join(site, u)).isFile(), site + ': asks for ' + u + ', which is not in the build');
    return { still: sp, clip: cm[1] + '.mp4', side: wr.side };
  };
  const x1 = asked(a1), x2 = asked(a2), xb = asked(b), xp = asked(p);
  assert.deepEqual(x1, x2, 'the same set, the same addresses');
  assert.ok(fs.readFileSync(path.join(a1, 'hour.js')).equals(fs.readFileSync(path.join(a2, 'hour.js'))) && fs.readFileSync(path.join(a1, 'world.js')).equals(fs.readFileSync(path.join(a2, 'world.js'))), 'the same set, the same scripts');
  assert.notEqual(path.dirname(x1.still), path.dirname(xb.still), 'another set of stills, another folder: every still a new address');
  for (const n of [name, other]) assert.ok(fs.existsSync(path.join(b, path.dirname(xb.still), n)) && fs.existsSync(path.join(a1, path.dirname(x1.still), n)), n + ' in each set\'s folder');
  assert.equal(path.dirname(x1.clip), path.dirname(xp.clip), 'a partial set of clips: the same key, the same folder (the clips already served keep their address)');
  assert.ok(fs.existsSync(path.join(a1, path.dirname(x1.clip), 'night-9-393x524.mp4')) && !fs.existsSync(path.join(p, path.dirname(xp.clip), 'night-9-393x524.mp4')), 'the partial set has only its own clips');
  assert.match(x1.still, /^\/assets\/still\/[0-9a-f]{8}\//); assert.match(x1.clip, /^\/assets\/clip\/[0-9a-f]{8}\//);
  for (const x of [A, B, CL, CP, dist]) fs.rmSync(x, { recursive: true, force: true });
});

test('asset sets: the folders are of the set (stills) and of the key (clips)', () => {
  const m = (o) => new Map(Object.entries(o).map(([n, v]) => [n, Buffer.from(v)]));
  assert.equal(S.setFolder(m({ 'day-0-hi-1x1.avif': 'a', 'day-1-hi-1x1.avif': 'b' })), S.setFolder(m({ 'day-1-hi-1x1.avif': 'b', 'day-0-hi-1x1.avif': 'a' })), 'the order of a set is not its address');
  assert.notEqual(S.setFolder(m({ 'day-0-hi-1x1.avif': 'a' })), S.setFolder(m({ 'day-0-hi-1x1.avif': 'b' })), 'a byte changed, another address');
  assert.notEqual(S.setFolder(m({ 'day-0-hi-1x1.avif': 'a' })), S.setFolder(m({ 'day-1-hi-1x1.avif': 'a' })), 'a name changed, another address');
  assert.match(S.setFolder(m({ a: 'a' })), /^[0-9a-f]{8}$/);
  assert.notEqual(C.keyFolder('a'.repeat(64)), C.keyFolder('b'.repeat(64)), 'another clip key (another world), another folder');
  assert.match(C.keyFolder('0123456789abcdef'.repeat(4)), /^[0-9a-f]{8}$/);
});
