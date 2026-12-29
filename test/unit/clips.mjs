import { test, assert, fs, path, vm, ROOT, WORLD, cut } from '../unit-lib.mjs';
import os from 'node:os';
import crypto from 'node:crypto';

const HOUR = fs.readFileSync(path.join(ROOT, 'site', 'hour.js'), 'utf8'), SITE = fs.readFileSync(path.join(ROOT, 'site', 'site.js'), 'utf8');
const C = await import(path.join(ROOT, 'tools', 'clips.mjs'));

function pick(o) {
  const at = {}, props = {}, link = { href: '' };
  const root = { setAttribute: (n, v) => { at[n] = String(v); }, getAttribute: (n) => at[n] ?? null, style: { setProperty: (n, v) => { props[n] = v; }, getPropertyValue: (n) => props[n] ?? '', removeProperty: (n) => { delete props[n]; } } };
  const mm = (q) => {
    const m = /\(max-aspect-ratio: (\d+)\/(\d+)\)/.exec(q);
    if (m) return { matches: o.w * +m[2] <= o.h * +m[1] };
    if (q === '(prefers-reduced-motion: reduce)') return { matches: !!o.reduce };
    return { matches: q === '(pointer: coarse)' ? !!o.touch : false };
  };
  const ctx = {
    Date: class { getHours() { return o.hour ?? 10; } getMinutes() { return 30; } }, Uint32Array,
    crypto: { getRandomValues: (a) => { a[0] = 3; return a; } },
    document: { documentElement: root, visibilityState: 'visible', querySelector: (s) => (s === 'link.still' || (s === 'link.still[data-clips]' && o.clips) ? link : null), getElementById: () => null },
    navigator: { userAgent: o.ua, deviceMemory: o.mem, maxTouchPoints: o.touch ? 5 : 0, hardwareConcurrency: 8, connection: o.save ? { saveData: true } : undefined },
    screen: { width: o.w, height: o.h }, innerWidth: o.w, innerHeight: o.h, getComputedStyle: () => ({ getPropertyValue: () => o.h + 'px' })
  };
  ctx.window = ctx; ctx.window.matchMedia = mm;
  vm.runInNewContext(HOUR, ctx); vm.runInNewContext(SITE, ctx);
  const clip = /"\/assets\/clip\/([a-z]+-\d+-(\d+x\d+))"/.exec(props['--clip'] || ''), still = /-(\d+x\d+)\.avif/.exec(props['--still'] || '');
  return { clip: clip && clip[1], clipShape: clip && clip[2], stillShape: still && still[1], still: props['--still'] || '' };
}
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CROS = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TAB = 'Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BAKE = fs.readFileSync(path.join(ROOT, 'tools', 'gpu', 'bake-clips.js'), 'utf8');
const MASTERS = new Set([...BAKE.matchAll(/'(\d+x\d+)'/g)].map((m) => m[1]));

test('clips: every window asks for a clip the bake makes, on the still of its own shape (its first frame sits on it)', () => {
  const wins = [[393, 659], [393, 759], [430, 739], [375, 553], [390, 844], [393, 852], [430, 932], [360, 780], [1024, 1366], [768, 1024],
    [1280, 720], [1440, 900], [1920, 1080], [2560, 1080], [1366, 1024], [1180, 820], [1000, 900], [1080, 1080], [1300, 1060]];
  for (const [w, h] of wins) {
    const r = pick({ w, h, ua: w > h ? MAC : IPHONE, mem: 8, touch: h > w, clips: true });
    assert.ok(r.clip, `${w}x${h}: no clip asked for`);
    assert.ok(MASTERS.has(r.clipShape), `${w}x${h}: asks for ${r.clipShape}, which bake-clips.js never makes`);
    assert.equal(r.clipShape, r.stillShape, `${w}x${h}: the clip ${r.clipShape} on the still ${r.stillShape}`);
    if (w / h >= 1.25) assert.equal(r.clipShape, '1350x1080', `${w}x${h}: a wide window, not the landscape master`);
  }
});

test('clips: none without a set, under reduced motion or Save-Data, or on the low tier; without a set the still is the window\'s own', () => {
  const base = { w: 1920, h: 1080, ua: MAC, mem: 8 };
  assert.equal(pick({ ...base }).clip, null);
  assert.equal(pick({ ...base }).stillShape, '1920x1080', 'with no set, the window\'s own band still');
  assert.equal(pick({ ...base, clips: true, reduce: true }).clip, null);
  assert.equal(pick({ ...base, clips: true, save: true }).clip, null);
  assert.equal(pick({ w: 412, h: 915, ua: PIXEL, mem: 4, touch: true, clips: true }).clip, null, 'the low tier (Android under 8 GB) keeps its still');
});

test('clips: dawn asks for day\'s clip and rain for sunset\'s (the same first frames), the others their own', () => {
  const at = (hour) => pick({ w: 393, h: 852, ua: IPHONE, mem: 8, touch: true, clips: true, hour }).clip.split('-')[0];
  assert.deepEqual([6, 10, 14, 17, 20, 23].map(at), ['day', 'day', 'sunset', 'sunset', 'dusk', 'night']);
});

test('clips: the build takes the video out of every page and puts it back only over a set, the still\'s preload marked', () => {
  const src = fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8'), out = C.withoutVideo(src);
  assert.ok(!/<video/.test(out) && /<link rel="preload" as="image" class="still"/.test(out));
  const back = C.withVideo(src, out);
  assert.ok(/<video class="clip"[^>]*preload="none"[^>]*><\/video>\n  <canvas class="sky"/.test(back), 'the video, before the canvas');
  assert.ok(/class="still" data-clips/.test(back), 'the still\'s preload marked (hour.js\'s cue)');
  assert.equal(C.withVideo(src, back), back);
  assert.throws(() => C.withoutVideo(out));
});

test('clips: the key is what a clip can see: the canvas\'s scripts by content, under plain names', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-')), w = (n, t) => fs.writeFileSync(path.join(d, n), t);
  w('world.js', 'w'); w('realm-dunes.js', 'r'); w('hour.js', 'h'); w('plan.js', 'p'); w('style.css', 'a'); w('inkbirds.js', 'b'); w('index.html', 'x');
  const k0 = C.clipKey(d);
  w('style.css', 'a2'); w('inkbirds.js', 'b2'); w('index.html', 'x2'); w('score.js', 's');
  assert.equal(C.clipKey(d), k0, 'the words, the style, the birds and the sound keep the set');
  fs.renameSync(path.join(d, 'world.js'), path.join(d, 'world.0123abcd.js'));
  assert.equal(C.clipKey(d), k0, 'the deploy build\'s content names are the plain build\'s');
  w('hour.js', 'h2');
  assert.notEqual(C.clipKey(d), k0, 'a canvas script changed: a new set');
});

test('clips: a release asset is the bytes its name says (one that is not is left out alone), and no token never touches the network', async () => {
  const b = Buffer.from('clip bytes'), name = C.assetName('day-3-393x629.mp4', b);
  assert.match(name, C.ASSET);
  const assets = [{ id: 1, name }, { id: 2, name: C.assetName('night-0-1350x1080.mp4', Buffer.from('other')) }];
  const body = { 1: b, 2: Buffer.from('tampered') };
  const fetch = async (u) => {
    if (/releases\/tags\//.test(u)) return { ok: true, status: 200, json: async () => ({ id: 9 }) };
    if (/releases\/9\/assets/.test(u)) return { ok: true, status: 200, json: async () => assets };
    const id = +/assets\/(\d+)$/.exec(u)[1]; return { ok: true, status: 200, arrayBuffer: async () => body[id] };
  };
  const bad = await C.fetchSet({ key: 'k', token: 't', fetch });
  assert.deepEqual([...bad.clips.keys()], ['day-3-393x629.mp4'], 'a clip whose bytes are not its name\'s is left out alone');
  assert.match(bad.why, /1 left out/);
  body[2] = Buffer.from('other');
  const ok = await C.fetchSet({ key: 'k', token: 't', fetch });
  assert.deepEqual([...ok.clips.keys()].sort(), ['day-3-393x629.mp4', 'night-0-1350x1080.mp4']);
  const none = await C.fetchSet({ key: 'k', token: '', fetch: () => { throw new Error('network'); } });
  assert.equal(none.clips, null);
});

test('clips: the bake makes every phone band\'s, the squarish and the landscape master, iPhone Safari\'s first', () => {
  for (const s of ['393x629', '393x676', '393x724', '393x770', '393x817', '393x861', '393x524', '1080x1080', '1350x1080']) assert.ok(MASTERS.has(s), s);
  const order = /for \(const s of (\[[^\]]+\])\)/.exec(BAKE)[1];
  assert.match(order, /^\['393x629', '393x676'/, 'iPhone Safari\'s bands first');
  assert.ok(crypto);
});

test('clips: the stylesheet never hides the clip (iOS WebKit refuses autoplay to an element that is not visible), only stacks it under the still', () => {
  const css = fs.readFileSync(path.join(ROOT, 'site', 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const noPrint = css.replace(/@media print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const rules = [...noPrint.matchAll(/([^{}]*video\.clip[^{}]*)\{([^{}]*)\}/g)];
  assert.ok(rules.length >= 2, 'the clip has its rules');
  for (const [, sel, body] of rules) assert.doesNotMatch(body, /visibility\s*:\s*hidden|display\s*:\s*none|opacity\s*:\s*0(?![.\d]*[1-9])|content-visibility/, sel.trim() + ': hides the clip');
  const z = (re) => +(re.exec(noPrint) || [])[1];
  const still = z(/body::before\s*\{[^}]*z-index:\s*(-?\d+)/), under = z(/video\.clip\s*\{[^}]*z-index:\s*(-?\d+)/), on = z(/video\.clip\.on\s*\{[^}]*z-index:\s*(-?\d+)/);
  assert.ok(under < still && on > still, `the clip waits under the still (${under} < ${still}) and stands over it once on (${on})`);
});

test('clips: iOS, iPadOS and desktops only: no Android phone or tablet, however much memory (the hub, 2026-12-24; site.js, outside the clips\' key)', () => {
  const yes = [['an iPhone', { w: 393, h: 852, ua: IPHONE, touch: true }], ['an iPad that calls itself a Mac', { w: 1024, h: 1366, ua: IPAD, touch: true }],
    ['desktop Chrome', { w: 1920, h: 1080, ua: WIN }], ['a Mac', { w: 1440, h: 900, ua: MAC }], ['a Chromebook', { w: 1366, h: 768, ua: CROS }]];
  for (const [who, o] of yes) assert.ok(pick({ ...o, mem: 8, clips: true }).clip, who + ' gets the clip');
  for (const [who, o] of [['an 8 GB Android phone', { w: 412, h: 915, ua: PIXEL, touch: true }], ['a 12 GB Android tablet', { w: 1280, h: 1800, ua: TAB, touch: true }]]) {
    const r = pick({ ...o, mem: 12, clips: true });
    assert.equal(r.clip, null, who + ': no clip');
    assert.ok(r.stillShape, who + ': its still as before');
  }
  const k = fs.readFileSync(path.join(ROOT, 'tools', 'clips.mjs'), 'utf8');
  assert.match(/export const SEEN = ([^;]+);/.exec(k)[1], /world\|realm-\[a-z\]\+\|plan\|hour/, 'the key is the canvas\'s scripts');
  assert.doesNotMatch(/export const SEEN = ([^;]+);/.exec(k)[1], /site/, 'and not site.js, where the rule lives');
});

test('clips: a set is carried over to a new key only when every sample is the base\'s bytes', async () => {
  const { carry } = await import(path.join(ROOT, 'tools', 'clips-carry.mjs'));
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex'), K1 = 'a'.repeat(64), K2 = 'b'.repeat(64), K0 = 'c'.repeat(64);
  const clip = (n) => Buffer.from('frames of ' + n);
  const names = ['day-4-393x629.mp4', 'day-11-393x629.mp4', 'day-15-393x629.mp4', 'night-0-393x629.mp4', 'dusk-7-1350x1080.mp4'];
  function gh(newHas = [], more = {}) {
    const rel = { [K0]: { id: 10, created_at: '2026-12-20T00:00:00Z', a: ['day-4-393x629.mp4'] }, [K1]: { id: 11, created_at: '2026-12-23T00:00:00Z', a: names }, [K2]: { id: 12, created_at: '2026-12-24T00:00:00Z', a: newHas }, ...more };
    let aid = 100; const ids = new Map(), up = [];
    const assets = (k) => rel[k].a.map((n) => { const nm = C.assetName(n, clip(n)); if (!ids.has(nm)) ids.set(nm, ++aid); return { id: ids.get(nm), name: nm }; });
    const f = async (u, o = {}) => {
      if (/\/releases\?per_page/.test(u)) return { ok: true, status: 200, json: async () => /page=1$/.test(u) ? Object.entries(rel).map(([k, v]) => ({ tag_name: 'clips-' + k, id: v.id, created_at: v.created_at })) : [] };
      let m = /\/releases\/(\d+)\/assets\?per_page=100&page=(\d+)$/.exec(u);
      if (m && !/uploads/.test(u)) { const k = Object.keys(rel).find((x) => rel[x].id === +m[1]); return { ok: true, status: 200, json: async () => (+m[2] === 1 ? assets(k) : []) }; }
      m = /\/releases\/assets\/(\d+)$/.exec(u);
      if (m) { const nm = [...ids].find(([, i]) => i === +m[1])[0]; const n = C.ASSET.exec(nm)[1] + '.mp4'; return { ok: true, status: 200, arrayBuffer: async () => clip(n) }; }
      if (/uploads\.github\.com/.test(u) && o.method === 'POST') { up.push(decodeURIComponent(/name=(.*)$/.exec(u)[1])); return { ok: true, status: 201 }; }
      throw new Error('unexpected ' + u);
    };
    f.up = up; return f;
  }
  const S = (ns, alter) => new Map(ns.map((n) => [n, n === alter ? Buffer.from('other frames') : clip(n)]));
  const samples = ['day-4-393x629.mp4', 'day-11-393x629.mp4', 'day-15-393x629.mp4'];
  let f = gh(), r = await carry({ key: K2, samples: S(samples), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.base, 'clips-' + K1, 'the base: the fullest other set');
  assert.equal(r.carried, names.length, r.why); assert.equal(f.up.length, names.length);
  for (const n of f.up) assert.ok(C.ASSET.test(n) && C.ASSET.exec(n)[2] === sha(clip(C.ASSET.exec(n)[1] + '.mp4')), n + ': carried under its own sha256 name');
  const K3 = 'd'.repeat(64), K4 = 'e'.repeat(64);
  f = gh([], { [K3]: { id: 13, created_at: '2026-12-23T12:00:00Z', a: names.slice(0, 2) } }); r = await carry({ key: K2, samples: S(samples), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.base, 'clips-' + K1, 'a newer set left part baked is not the base'); assert.equal(r.carried, names.length, r.why);
  f = gh([], { [K4]: { id: 14, created_at: '2026-12-23T12:00:00Z', a: names } }); r = await carry({ key: K2, samples: S(samples), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.base, 'clips-' + K4, 'of two as full, the newer');
  f = gh(['day-4-393x629.mp4']); r = await carry({ key: K2, samples: S(samples), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.carried, names.length - 1, 'a clip already up is not carried again');
  f = gh(); r = await carry({ key: K2, samples: S(samples, 'day-15-393x629.mp4'), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.carried, 0, 'one sample different: nothing carried'); assert.equal(f.up.length, 0); assert.match(r.why, /day-15-393x629\.mp4 differs/);
  f = gh(); r = await carry({ key: K2, samples: S(['sunset-3-393x629.mp4']), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.carried, 0, 'a sample the base lacks: nothing carried'); assert.equal(f.up.length, 0);
  f = gh(); r = await carry({ key: K1, samples: S(samples), check: true, repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.base, 'clips-' + K1, '--check: against the key\'s own set'); assert.equal(r.same, 3); assert.equal(f.up.length, 0, '--check copies nothing');
  r = await carry({ key: K1, samples: S(samples, 'day-11-393x629.mp4'), check: true, repo: 'o/r', token: 't', fetch: gh() });
  assert.equal(r.same, 2, '--check: one sample baked to other bytes'); assert.match(r.why, /2 of 3/);
  f = gh(); r = await carry({ key: K2, samples: new Map(), repo: 'o/r', token: 't', fetch: f });
  assert.equal(r.carried, 0, 'no samples: nothing carried');
});

function cutPage(o = {}) {
  const W = { ms: 0, left: 0, jobs: 0, slices: 0, el: null, raf: [], later: [], gone: 0, steps: 0 };
  const cls = new Set(), v = { muted: false, duration: 16, paused: true, ended: false, at0: 0, from: 0, src: null, cb: null,
    get currentTime() { const t = v.paused ? v.at0 : v.at0 + (W.ms - v.from) / 1000; v.ended = t >= 16; return Math.min(t, 16); },
    play() { v.from = W.ms; v.paused = false; return o.refuse ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve(); }, pause() { v.at0 = v.currentTime; v.paused = true; }, load() {},
    getAttribute: () => v.src, setAttribute: (n, x) => { v.src = x; }, removeAttribute: () => { v.src = null; }, requestVideoFrameCallback: (f) => { v.cb = f; }, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) } };
  const SRC = cut(WORLD, '  var CLIP = { v: null,', '\n  }\n\n', true);
  const K = vm.runInThisContext('(function (W, v, o, document, getComputedStyle, requestAnimationFrame, setTimeout) {\n  \'use strict\';\n  var SIM_DT = 1 / 60, SIM = { t: 3, acc: 0.01, alpha: 0.3 }, WORK = {}, RB = { pass: 0 }, CLK = [0], root = {}, gl = { flush: function () {} };\n' +
    '  function reduced() { return !!o.reduced; } function bootMark() {} function clockNow() { return W.ms; } function rbPoll() {} function rbFence() {} function gpuJobs() { W.jobs++; W.ms += 0.2; } function cpuSlice() { W.slices++; W.ms += 0.3; }\n' +
    '  function simStepOnce() { W.steps++; W.ms += o.step || 0.4; SIM.t += SIM_DT; return true; }\n' + SRC + '\n  return { CLIP: CLIP, SIM: SIM, RB: RB, dt: SIM_DT, slice: CLIP_MS, first: clipFirst, drag: clipDrag, cut: clipCatch, time: clipTime };\n})')(W, v, o,
    { querySelector: () => v }, () => ({ getPropertyValue: () => (o.none ? '' : '"/assets/clip/day-0-393x861"') }), (f) => W.raf.push(f), (f, ms) => W.later.push([f, ms]));
  return Object.assign(K, { W, v, cls });
}
function catchUp(K, frames = 2000) {
  let n = 0, longest = 0;
  for (; n < frames; n++) { const a = K.W.ms, done = K.cut(); longest = Math.max(longest, K.W.ms - a); if (done) return { n: n + 1, longest }; K.W.ms = (Math.floor(K.W.ms / 16.667) + 1) * 16.667; }
  return { n: Infinity, longest };
}
test('clips: the cut: the world reaches the very moment the clip shows, a slice of 8 ms a frame, whatever a step costs', () => {
  for (const step of [0.2, 0.9, 3]) for (const wait of [900, 6000, 20000]) {
    const K = cutPage({ step }), tag = `a step ${step} ms, the world ready after ${wait} ms`; let boot = 0;
    K.first(() => { boot++; }); assert.ok(K.CLIP.on && K.v.muted && K.v.src === '/assets/clip/day-0-393x861.mp4' && !K.v.paused, `${tag}: the clip plays, muted`);
    assert.equal(boot, 0, 'the boot waits for its first frame'); K.v.cb(); assert.ok(K.cls.has('on')); K.W.raf.shift()(); K.W.raf.shift()(); assert.equal(boot, 1, 'two frames on, it goes'); K.W.later[0][0](); assert.equal(boot, 1, 'once');
    K.W.ms += wait; const t0 = K.SIM.t, r = catchUp(K), at = K.SIM.t - t0, shows = Math.min(K.v.currentTime, 16);
    assert.ok(r.n < 2000, `${tag}: never caught up`);
    assert.ok(Math.abs(at - shows) <= K.dt * 1.5 + 0.02, `${tag}: the world cut in at ${at.toFixed(3)} s, the clip at ${shows.toFixed(3)}`);
    assert.ok(r.longest <= K.slice + step + 1, `${tag}: a frame held for ${r.longest.toFixed(1)} ms (a slice of ${K.slice} and one step)`);
    assert.ok(K.SIM.acc === 0 && K.SIM.alpha === 1 && K.RB.catching === false, `${tag}: the first live frame drawn at the step itself`);
    assert.ok(K.W.jobs >= Math.floor(K.W.steps / 4) && K.W.slices === Math.floor(K.W.steps / 4), `${tag}: the world's own work every fourth step (${K.W.jobs}, ${K.W.slices} of ${K.W.steps})`);
  }
});
test('clips: the cut: a drag holds the clip still, before the catch-up or in it; a clip refused, never shown or under reduced motion gives way at once', async () => {
  for (const early of [true, false]) {
    const K = cutPage({ step: 1 }); K.first(() => {}); K.v.cb(); K.W.ms += 5000; if (early) K.drag(); else { K.cut(); K.drag(); }
    if (!early) assert.ok(K.v.paused, 'dragged in the catch-up: held at once');
    const t0 = K.CLIP.t0 < 0 ? K.SIM.t : K.CLIP.t0, r = catchUp(K); K.W.ms += 3000;
    assert.ok(r.n < 2000 && K.v.paused && Math.abs(K.SIM.t - t0 - K.v.currentTime) <= K.dt, `dragged ${early ? 'before' : 'in'} the catch-up: the world at ${(K.SIM.t - t0).toFixed(3)} s, the clip held at ${K.v.currentTime.toFixed(3)}`);
  }
  const A = cutPage({ refuse: true }); let boot = 0; A.first(() => { boot++; }); await Promise.resolve(); await Promise.resolve();
  assert.ok(!A.CLIP.on && A.v.src === null && boot === 1, 'refused: taken out, and the boot goes'); assert.equal(A.W.steps, 0);
  const B = cutPage(); B.first(() => {}); B.v.paused = true; assert.equal(B.cut(), true, 'never shown: the world comes in as it is'); assert.ok(!B.CLIP.on && B.W.steps === 0 && !B.cls.has('on'));
  for (const o of [{ none: true }, { reduced: true }]) { const C1 = cutPage(o); let go = 0; C1.first(() => { go++; }); assert.ok(!C1.CLIP.on && C1.v.src === null && go === 1, `${Object.keys(o)[0]}: no clip asked, the boot goes at once`); }
});

function feedSite({ status = 200, stream = true, failAt = -1 } = {}) {
  const clip = C.fragment(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'clip', 'clip.mp4'))), log = [];
  const ends = []; for (let at = 0; at + 8 <= clip.length;) { const z = clip.readUInt32BE(at); at += z; if (clip.toString('latin1', at - z + 4, at - z + 8) === 'mdat') ends.push(at); }
  const S = { clip, ends, log, sent: 0, done: false, reads: [], ms: null, sb: null, appended: [] };
  const video = { muted: false, currentTime: 0, a: {}, setAttribute(n, x) { this.a[n] = x; log.push(['src', x]); }, getAttribute(n) { return this.a[n] ?? null; }, play: () => Promise.resolve(), classList: { add() {} }, requestVideoFrameCallback() {} };
  class SB {
    constructor() { this.updating = false; this.l = {}; this.buffered = { get length() { return S.appended.length ? 1 : 0; }, end: () => S.ends.filter((e) => e <= S.appended.reduce((a, b) => a + b.length, 0)).length * 0.1 }; }
    addEventListener(k, f) { this.l[k] = f; }
    appendBuffer(b) { if (this.updating) throw new Error('append while updating'); this.updating = true; S.appended.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); log.push(['append', b.byteLength, S.sent, S.done, S.ms.duration]); }
  }
  class MMS {
    static isTypeSupported() { return true; }
    constructor() { S.ms = this; this.readyState = 'closed'; this.l = {}; }
    addEventListener(k, f) { this.l[k] = f; }
    addSourceBuffer(t) { log.push(['type', t]); return (S.sb = new SB()); }
    endOfStream() { log.push(['end']); this.readyState = 'ended'; }
  }
  const reader = { read: () => new Promise((ok, no) => S.reads.push([ok, no])), cancel() {} };
  const ctx = {
    document: { documentElement: { style: { getPropertyValue: () => '"/assets/clip/abcd1234/day-3-393x676"' } }, querySelector: (s) => (s === 'video' ? video : null), getElementById: () => null },
    navigator: { userAgent: IPHONE, maxTouchPoints: 5 }, ManagedMediaSource: MMS, URL: { createObjectURL: () => 'blob:clip', revokeObjectURL() {} },
    requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false }),
    fetch: (u) => { log.push(['fetch', u]); return Promise.resolve({ ok: status === 200, status, headers: { get: (k) => (k === 'content-length' ? String(clip.length) : null) }, body: stream ? { getReader: () => reader } : null, arrayBuffer: () => Promise.resolve(clip.buffer.slice(clip.byteOffset, clip.byteOffset + clip.length)) }); },
  };
  ctx.window = ctx;
  vm.runInNewContext(SITE, ctx);
  const flush = () => new Promise((ok) => setImmediate(() => setImmediate(ok)));
  S.video = video;
  S.open = async () => { S.ms.readyState = 'open'; S.ms.l.sourceopen(); await flush(); };
  S.send = async (k) => {
    await flush();
    const r = S.reads.shift(); if (!r) throw new Error('no read waiting');
    if (S.sent >= failAt && failAt >= 0) { r[1](new Error('cut off')); await flush(); return; }
    if (S.sent >= clip.length) { S.done = true; r[0]({ done: true, value: undefined }); } else { const b = clip.subarray(S.sent, Math.min(clip.length, S.sent + k)); S.sent += b.length; r[0]({ done: false, value: new Uint8Array(b) }); }
    await flush();
  };
  S.settle = async () => { if (S.sb && S.sb.updating) { S.sb.updating = false; S.sb.l.updateend(); } await flush(); };
  S.appends = () => log.filter((x) => x[0] === 'append');
  return S;
}

test('clips: on iOS the head goes in as soon as its eight fragments have come, the rest once all of it is in, so the first frame no longer waits for the whole clip', async () => {
  const S = feedSite(); await S.open();
  const head = S.ends[7];
  while (S.sent < head) { assert.equal(S.appends().length, 0, 'nothing appended before the head is whole (' + S.sent + ' of ' + head + ')'); await S.send(4096); }
  const [a1] = S.appends();
  assert.ok(a1, 'the head appended the moment its eighth fragment came');
  assert.equal(a1[1], head, 'the first append: the init segment, the index and the first eight fragments, no more');
  assert.equal(a1[3], false, 'before the clip was all in');
  assert.ok(S.log.find((x) => x[0] === 'type')[1].startsWith('video/mp4; codecs="avc1.'), 'the codec read from the clip\'s own avcC');
  let sx = 0; while (S.clip.toString('latin1', sx + 4, sx + 8) !== 'sidx') sx += S.clip.readUInt32BE(sx);
  const k = sx + (S.clip[sx + 8] ? 40 : 32), len = S.clip.readUInt32BE(k + 4) / S.clip.readUInt32BE(sx + 16);
  assert.ok(len > 1 && Math.abs(a1[4] - len) < 1e-9, `the source given the clip's whole length from its index (${a1[4]} s, the index ${len} s) before the head, so a dry buffer waits instead of ending the clip`);
  await S.settle();
  while (S.sent < S.clip.length) { await S.send(4096); await S.settle(); }
  assert.equal(S.appends().length, 1, 'while a second of the head is still ahead, nothing more until the clip is all in');
  await S.send(4096);
  assert.equal(S.appends().length, 2, 'then the rest in one append');
  await S.settle();
  assert.deepEqual(S.log[S.log.length - 1], ['end'], 'and the stream ended');
  assert.ok(Buffer.concat(S.appended).equals(S.clip), 'the appends are the clip\'s bytes, in order, each once');
  assert.ok(!S.log.some((x) => x[0] === 'src' && !/^blob:/.test(x[1])), 'never the plain address');
});

test('clips: on a slow link the fragments in hand go in as the time ahead runs short (under 0.7 s), eight whole fragments at least (the hub: no stutter in steps of 0.133 s once it has run dry)', async () => {
  const S = feedSite(); await S.open();
  while (S.sent < S.ends[7]) await S.send(4096);
  await S.settle();
  await S.send(30000); await S.settle();
  assert.equal(S.appends().length, 1, 'with more than 0.7 s ahead, nothing more');
  S.video.currentTime = 0.4;
  while (S.appends().length < 2 && !S.done) await S.send(4096);
  const a = S.appends(), head = S.ends[7];
  assert.equal(a[1][3], false, 'a second append before the clip is all in');
  assert.ok(S.ends.includes(head + a[1][1]), 'it ends where a fragment ends');
  const span = (from, to) => S.ends.filter((e) => e > from && e <= to).length;
  assert.ok(span(head, head + a[1][1]) >= 8, `eight whole fragments at least (${span(head, head + a[1][1])}), so a clip that ran dry stands once and then plays a second or more`);
  assert.ok(head + a[1][1] <= a[1][2], 'only bytes in hand');
  await S.settle();
  while (!S.done) { S.video.currentTime = S.sb.buffered.end(0) - 0.1; await S.send(2048); await S.settle(); }
  await S.settle();
  let at = 0; const mid = [];
  for (const x of S.appends()) { if (!x[3]) mid.push(span(at, at + x[1])); at += x[1]; }
  assert.ok(mid.length >= 2 && mid.every((k) => k >= 8), `every top-up before the clip is all in is eight fragments at least, however dry the buffer (${mid.join(', ')})`);
  assert.ok(Buffer.concat(S.appended).equals(S.clip), 'the appends are the clip\'s bytes, in order, each once');
  assert.deepEqual(S.log[S.log.length - 1], ['end']);
});

test('clips: the clip is read whole as before where its body cannot be read as it comes, the head still first; a refused or cut-off fetch plays from the address', async () => {
  const S = feedSite({ stream: false }); await S.open(); await S.settle(); await S.settle();
  const a = S.appends();
  assert.deepEqual(a.map((x) => x[1]), [S.ends[7], S.clip.length - S.ends[7]], 'no stream: the head, then the rest');
  assert.ok(Buffer.concat(S.appended).equals(S.clip));
  for (const o of [{ status: 404 }, { failAt: 8192 }]) {
    const F = feedSite(o); await F.open();
    if (o.failAt) { await F.send(4096); await F.send(4096); await F.send(4096); }
    await new Promise((ok) => setImmediate(ok));
    assert.ok(F.log.some((x) => x[0] === 'src' && x[1] === '/assets/clip/abcd1234/day-3-393x676.mp4'), JSON.stringify(o) + ': the plain address');
  }
});
