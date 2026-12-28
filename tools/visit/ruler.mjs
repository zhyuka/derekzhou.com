import { WORLD, STREAMS, VEC, cut, TMP } from '../../test/unit-lib.mjs';
import { mainAt } from '../physics/dune-census.mjs';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { pathToFileURL } from 'node:url';

export const HOURS = ['dawn', 'day', 'rain', 'sunset', 'dusk', 'night'];
export const NEAR = 150, SIGHT = 600, FLOCK = 400, REF_STRETCH = [63, 98, 179];

const A1 = '  var CW = (function () {\n', A2 = '  var MAPS = {', A3 = '  var KN = 256, KSTEP = 64,';
const E1 = '\n  })();\n', E2 = '    return w.kit(MAPS.mc, MAPS.pc, MAPS.kw);\n  }\n', E3 = '  var KFROWS = FN * FN / KN;';
const DS0 = '  var DIR_DT = 0.5, DIR_SEE = 5,', DE0 = A3;
const PLAN = cut(WORLD, A1, E1, true) + cut(WORLD, A2, E2, true) + cut(WORLD, A3, E3) + cut(WORLD, DS0, DE0);
const SKYDEF = cut(WORLD, '  var WSKY = {', '  function skyRaw(S, K, sunDir) {');
const SKYORD = cut(WORLD, '  function skyInit(V) {', '  function skyAt(t) {');
const HEAD0 = cut(WORLD, '  function airHeading0()', '\n', true)
  + cut(WORLD, '  var AIR_LAT = ', '\n', true) + cut(WORLD, '  function airEq(', '\n', true)
  + '  function keyAt(V) { return [0, 0.5, 0.866]; }\n';
const SEED0OF = /var SEED0 = (\(11 \+ \(SEEDR % OPENN\) \* 0x9e3779b9\) >>> 0)/.exec(WORLD), OPENN = /var OPENN = (\d+)/.exec(WORLD);
const VSEED = /var r = (RNG\(subseed\(J\.seed, \d+\)\));\n\s*J\.V = \{ k: 0, id: 'world', def: def, seed: r\.seed\(\)/.exec(WORLD);
const VSALT = /V\.salt = (subseed\(V\.seed, \d+\) >>> 0);/.exec(WORLD);
const DENS = cut(WORLD, '  function densD(x, z)', '  var GATE = { kept: 0, dropped: 0 };');
const PICK = cut(WORLD, '  function pickOf(o, salt', '\n', true);
const KSALT = /function keep\(o\) \{ return pickOf\(o, kit === 'above' \? (0x[0-9a-f]+) : (0x[0-9a-f]+)(?:, ox, oz)?\) < dens\(o\.x(?: - ox)?, o\.z(?: - oz)?\); \}/.exec(WORLD);
const LAYOUT = /layout: \{ scales: \[KD\.layout\.scales\[0\], KD\.layout\.scales\[1\], KA\.layout\.scales\[0\][\],]/.test(WORLD);
const SPEED0 = /speed: KD\.speed \|\| (\d+(?:\.\d+)?),/.exec(WORLD);
const DUNE_GLSL = fs.readFileSync(new URL('../../src/glsl/dunes-glsl.glsl', import.meta.url), 'utf8');
const DUNE_H = /duneS1\(ph, ([\d.]+) \* dMul\(amp, gKD\)/.exec(DUNE_GLSL);
const MIST = /var AIR_MIST = (\{[^}]*\});/.exec(WORLD);
export const MIST_BY_SKY = MIST ? Function('return ' + MIST[1])() : null;
const MOIST = MIST ? cut(WORLD, '  var AIR_U10 = ', '\n', true) + cut(WORLD, '  function airEase(a, b, y) {', '\n', true) +
  cut(WORLD, '  function airU10(seed) {', '\n  }\n', true) + cut(WORLD, '  function u10Of(V) {', '\n', true) +
  cut(WORLD, '  var AIR_MOIST = ', '\n', true) + cut(WORLD, '  function airMoist(V) {', '\n', true) : '';
const VRNG = /V\.rng = (RNG\(subseed\(V\.seed, \d+\)\));/.exec(WORLD);
export const DUNE_MIN = 8;
const DUNES = fs.readFileSync(path.join(TMP, 'src', 'realm-dunes.js'), 'utf8');
const ABOVE = fs.readFileSync(path.join(TMP, 'src', 'realm-above.js'), 'utf8');
const DESTSEC = cut(WORLD, '  var DEST_D = [7000, 8000], DEST_S = -260, DEST = null;', '\n  }\n', true);
const FIRSTSEC = cut(WORLD, "  var FIRST = { 0: 'isle'", '    return FIRSTP.kind ? FIRSTP : null;\n  }\n', true);
const KITSRC = fs.readFileSync(path.join(TMP, 'src', 'realm-kit.js'), 'utf8');
const FORMSRC = cut(KITSRC, '  function outline(R, n, rad, squash) {', '  function cap(B, ring, rise, col) {');
const FORMS = vm.runInThisContext('(function () { var PI = Math.PI;\n' + FORMSRC + '\n  return { outline: outline, flutes: flutes }; })')();
let DEST_NOW = null, FIRST_NOW = null;
if (!SEED0OF || !OPENN || !VSEED || !VSALT) throw new Error('ruler: the visit\'s seed or the cells\' salt not found in world.js');
if (!KSALT || !LAYOUT || !SPEED0 || !DUNE_H || !VRNG) throw new Error('ruler: the kits\' keep salts, the layout\'s order or the world\'s speed (180), or the dunes\' height (dunes-glsl) not found');

function landOf(k) {
  const G = vm.runInThisContext('(function (G, CS, READ) {\n  \'use strict\';\n' +
    '  var PI = Math.PI, DEG = Math.PI / 180, FRT = { tanX: Math.tan(36 * DEG), tanY: 1 }; function bootMark() {}\n' +
    '  function angDiff(a, b) { var d = a - b; d -= Math.floor((d + Math.PI) / (2 * Math.PI)) * 2 * Math.PI; return d; }\n' +
    '  var document = { documentElement: { getAttribute: function (n) { return n === \'data-seed\' ? String(READ) : null; } } };\n' +
    STREAMS + VEC + '  var OPENN = ' + OPENN[1] + ', SEEDR = READ >>> 0, SEED0 = ' + SEED0OF[1] + ';\n' + PLAN +
    '  var J = { seed: SEED0 };\n' + HEAD0 + DESTSEC + FIRSTSEC + DENS + PICK +
    '  var V = {}; V.seed = ' + VSEED[1] + '.seed(); V.salt = ' + VSALT[1] + ';\n' +
    '  var SIM = {};\n' + MOIST + '  G.mistQ = ' + (MIST ? 'airMoist({ u10: airU10(V.seed) })' : 'null') + '; G.windAz = ' + VRNG[1].replace('V.seed', 'V.seed') + '.r(0, 2 * PI);\n' +
    '  G.SEED0 = SEED0; G.salt = V.salt >>> 0; G.MAPS = MAPS; G.mapsInit = mapsInit; G.kitAt = kitAt; G.directorStep = directorStep; G.heading = airHeading0(); G.densD = densD; G.densA = densA; G.pickOf = pickOf; G.seed = V.seed; G.destOf = destOf; G.firstOf = firstOf;\n' +
    '  G.STREAMS = { cellHash: cellHash, hk: hk, hfl: hfl, ihash: ihash, RNG: RNG, subseed: subseed };\n})');
  const g = {}, CS = { x: 0, z: 0 }; G(g, CS, k); g.CS = CS;
  g.mapsInit(g.SEED0);
  return g;
}

const KITS = (() => {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const reg = (src, S) => {
    let def = null;
    const kit = { lch: (l, c, h, kk) => [l, c, h, kk === undefined ? 1 : kk], cellHash: S.cellHash, hk: S.hk, hfl: S.hfl, ihash: S.ihash, RNG: S.RNG, smooth, range: () => {}, rock: () => {} };
    const air = new Proxy({}, { get: (_, k) => k === 'H' ? { clouds: 800, deck: 3000 } : k === 'windAt' ? () => ({ x: 0, y: 0, z: 0 }) : () => [0, 0, 0] });
    vm.runInThisContext('(function (window) {\n' + src + '\n})')({ WORLD: { kit, forms: FORMS, air, dest: () => DEST_NOW, first: () => FIRST_NOW, realm: (d) => { def = d; } } });
    return def;
  };
  return (S) => ({ dunes: reg(DUNES, S), above: reg(ABOVE, S) });
})();
function cellPlaces(L, kits, kind, ix, iz, size, air) {
  const S = L.STREAMS, out = { pois: [], flocks: [] }, dens = kind === 'above' ? L.densA : L.densD;
  const salt = +(kind === 'above' ? KSALT[1] : KSALT[2]), keep = (o) => L.pickOf(o, salt) < dens(o.x, o.z);
  const C = {
    scale: air ? (kind === 'above' ? 4 : 3) : kind === 'above' ? kits.dunes.layout.scales.length : 0, air: !!air, dL: air ? [0, 0] : null, ix, iz, x0: ix * size, z0: iz * size, size, salt: L.salt, V: { light: { sunEl: 5 }, wind: [Math.sin(L.windAz), Math.cos(L.windAz)] },
    inside: (x, z) => x >= ix * size && x < (ix + 1) * size && z >= iz * size && z < (iz + 1) * size,
    add: (it) => { if (!keep(it)) it._drop = true; return it; },
    cloud: (cl) => { if (!keep(cl)) cl._drop = true; return cl; },
    poi: (p) => { if (!(p.ref && p.ref._drop) && keep(p)) out.pois.push({ kind: p.kind, x: p.x, z: p.z, pass: p.pass || 0, r: p.r, top: p.top }); return p; },
    flock: (f) => { if (f.kind === 'bird' && !(f.ref && f.ref._drop) && keep(f)) out.flocks.push({ x: f.x, z: f.z }); return f; },
    place: (set, x, z, o) => o || {},
    weights: (x, z) => { const k = L.kitAt(x, z); return [k.wD, k.wC]; }
  };
  const R = S.RNG(S.cellHash(ix, iz, ((air ? S.subseed(L.seed, 47) : L.salt) ^ (C.scale * 0x9e3779b9)) >>> 0)), K = kind === 'above' ? kits.above : kits.dunes;
  if (!air) K.cell(C, R, {}); else if (K.air) K.air(C, R, {});
  return out;
}
function cellPlacesBoth(L, kits, kind, ix, iz, size) {
  const a = cellPlaces(L, kits, kind, ix, iz, size), b = cellPlaces(L, kits, kind, ix, iz, size, true);
  return { pois: a.pois.concat(b.pois), flocks: a.flocks.concat(b.flocks) };
}

function skyOrder(seed0, hour, at, read, secs) {
  const W = vm.runInThisContext('(function (SEED, HOURV, AT) {\n  \'use strict\';\n' +
    '  var DEVMODE = false, OPT = { skyScene: null, skyNext: null, skyDt: null }, HOUR = HOURV, J = { seed: SEED }, SEED0 = SEED;\n' +
    '  function attr(n) { return n === \'data-sky-at\' ? String(AT) : null; }\n' +
    '  function lin2lab(c) { return [0, 0, 0]; } function lab2linA() { return [0, 0, 0]; } function lin2lab3() { return [0, 0, 0]; }\n' +
    '  var PI = Math.PI, DEG = Math.PI / 180;\n' + STREAMS + VEC + '  function lch() { return [0, 0, 0]; }\n' + SKYDEF + HEAD0 + SKYORD +
    '  skyInit({ paramsBase: new Float32Array(128) });\n  return { SKY: SKY, skyNext: skyNext, skyReseed: skyReseed };\n})')(seed0, hour, at);
  W.skyReseed(read >>> 0);
  const seq = W.SKY.seq;
  while (seq[seq.length - 1].at < secs && seq.length < 400) W.skyNext();
  return seq.map((s) => ({ name: s.id, at: s.at, hold: s.hold, move: s.move }));
}

function lookKind(lk, wC, duneH) {
  if (wC > 0.5) return 'sea';
  if (duneH >= DUNE_MIN) return 'dunes';
  if (lk[10] > 0.5) return 'mesa';
  const c = [['forest', lk[3]], ['meadow', lk[4]], ['scrub', lk[5]], ['bare', lk[6]]];
  return c.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}
const q = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

const HEAD_SALT = /RNG\(subseed\(J\.seed, (\d+)\)\)\.r\(0, 2 \* PI\)/.exec(HEAD0);
export function streamHeading(k) { const L = landOf(k); return L.STREAMS.RNG(L.STREAMS.subseed(L.SEED0, +HEAD_SALT[1])).r(0, 2 * Math.PI); }
export function flyLand(k, secs = 7200, heading = null) {
  const L = landOf(k), kits = KITS(L.STREAMS), V_MS = kits.dunes.speed || +SPEED0[1], psi = heading === null ? L.heading : heading, hx = Math.sin(psi), hz = Math.cos(psi), len = V_MS * secs;
  FIRST_NOW = L.firstOf({ light: { sunAz: 0 } });
  const looks = [], sea = []; let cut0 = null;
  const az = Math.atan2(Math.cos(L.windAz), Math.sin(L.windAz));
  const duneHAt = (x, z, wD) => mainAt(x, z, az).H / 32 * +DUNE_H[1] * wD;
  for (let t = 0, i = 0; t <= secs; t += 0.5, i++) {
    L.CS.x = hx * V_MS * t; L.CS.z = hz * V_MS * t; L.directorStep(t);
    if (i % 10 === 0) {
      const D = L.MAPS.D, s = D.seen[D.seen.length - 1], w = L.kitAt(L.CS.x, L.CS.z).wC;
      sea.push({ t, wC: w }); if (s) looks.push({ t, kind: lookKind(s.look, w, duneHAt(L.CS.x, L.CS.z, L.kitAt(L.CS.x, L.CS.z).wD)) });
      const wD = L.kitAt(L.CS.x, L.CS.z).wD, dH = duneHAt(L.CS.x, L.CS.z, wD);
      if (t === 0 && s) cut0 = { wC: +w.toFixed(3), wD: +wD.toFixed(3), Kd: +s.look[7].toFixed(3), sandRock: +s.look[6].toFixed(3), duneH: +dH.toFixed(1), onDunes: w < 0.5 && dH >= DUNE_MIN, kind: lookKind(s.look, w, dH), mistQ: L.mistQ === null ? null : +L.mistQ.toFixed(3) };
    }
  }
  const pois = [], flocks = [], seen = new Set(), reach = 1600;
  for (const [kind, size] of [['dunes', kits.dunes.layout.scales[0].size], ['above', kits.above.layout.scales[0].size]]) {
    for (let s = -reach; s <= len + reach; s += size / 2) for (let l = -reach; l <= reach; l += size / 2) {
      const x = hx * s - hz * l, z = hz * s + hx * l, ix = Math.floor(x / size), iz = Math.floor(z / size), key = kind + ix + ',' + iz;
      if (seen.has(key)) continue; seen.add(key);
      const c = cellPlacesBoth(L, kits, kind, ix, iz, size);
      for (const p of c.pois) pois.push({ realm: kind, site: key, ...p });
      flocks.push(...c.flocks);
    }
  }
  if (kits.dunes.dest) {
    DEST_NOW = L.destOf(); const dc = { inside: () => true, add: (it) => it, poi: (p) => { pois.push({ realm: 'dunes', site: 'dest', kind: p.kind, x: p.x, z: p.z, pass: p.pass || 0, r: p.r, top: p.top }); return p; } };
    kits.dunes.dest(dc, null); DEST_NOW = null;
  }
  const pass = (o) => { const sx = o.x * hx + o.z * hz, d = Math.abs(-o.x * hz + o.z * hx); return { t: sx / V_MS, d }; };
  const P = pois.map((p) => ({ ...p, ...pass(p) })).filter((p) => p.t >= 0 && p.t <= secs).sort((a, b) => a.t - b.t);
  const F = flocks.map((f) => pass(f)).filter((f) => f.t >= 0 && f.t <= secs && f.d <= FLOCK).sort((a, b) => a.t - b.t);
  return { k, seed0: L.SEED0, heading: psi, speed: V_MS, cut: cut0, looks, sea, places: P, flocks: F };
}

export function measure(land, hour, read, at, secs = 7200) {
  const sky = skyOrder(land.seed0, hour, at, read, secs);
  const changes = sky.map((s) => s.at + s.hold).filter((t) => t > 0 && t <= secs);
  const passed = land.places.filter((p) => p.d <= SIGHT), near = land.places.find((p) => p.d <= NEAR);
  const sites = [], had = new Set(); for (const p of passed) if (!had.has(p.site)) { had.add(p.site); sites.push(p); }
  const stretch = sites.slice(1).map((p, i) => p.t - sites[i].t);
  let state = land.sea[0].wC > 0.5, cross = [];
  for (const s of land.sea) { if (state && s.wC < 0.4) { state = false; cross.push(s.t); } else if (!state && s.wC > 0.6) { state = true; cross.push(s.t); } }
  const runs = []; let r0 = land.looks[0];
  for (let i = 1; i <= land.looks.length; i++) { const L = land.looks[i]; if (!L || L.kind !== r0.kind) { runs.push(((L ? L.t : secs) - r0.t)); r0 = L; } }
  const rewards = [0, ...sites.map((p) => p.t), ...land.flocks.map((f) => f.t), ...changes, secs].filter((t) => t >= 0 && t <= secs).sort((a, b) => a - b);
  let gap = 0, gapAt = 0; for (let i = 1; i < rewards.length; i++) if (rewards[i] - rewards[i - 1] > gap) { gap = rewards[i] - rewards[i - 1]; gapAt = rewards[i - 1]; }
  return {
    k: land.k, heading: land.heading, hour, read, cut: land.cut, sky0: sky[0].name,
    mistAtCut: land.cut && land.cut.mistQ !== null && MIST_BY_SKY ? +(land.cut.mistQ * (MIST_BY_SKY[sky[0].name] ?? 0)).toFixed(2) : null, firstChange: changes[0] ?? null, skyChanges: changes.length,
    firstNear: near ? +near.t.toFixed(1) : null, firstNearKind: near ? near.kind : null, firstSight: passed.length ? +passed[0].t.toFixed(1) : null,
    places: sites.length, placesPerHour: +(sites.length / (secs / 3600)).toFixed(1), stretch: stretch.length ? [q(stretch, 0.1), q(stretch, 0.5), q(stretch, 0.9)].map((x) => +x.toFixed(0)) : null,
    flocks: land.flocks.length, crossings: cross.length, firstCrossing: cross[0] ?? null,
    lookRun: runs.length ? [q(runs, 0.1), q(runs, 0.5), q(runs, 0.9)] : null, maxGap: +gap.toFixed(0), maxGapAt: +gapAt.toFixed(0)
  };
}

export const BARS = { firstNear: 40, maxGap: 180 };
export function report(rows, secs = 7200) {
  const by = new Map(); for (const r of rows) { if (!by.has(r.k)) by.set(r.k, []); by.get(r.k).push(r); }
  const f = (x, d = 0) => (x === null || x === undefined || Number.isNaN(x) ? '-' : (+x).toFixed(d));
  const L = ['k   heading  1st near  kind     1st sight  places/h  stretch p10/50/90  flocks/h  cross/h  1st cross  sky chg  1st chg p50  max gap p50 (worst)'];
  for (const [k, R] of by) {
    const r = R[0], gaps = R.map((x) => x.maxGap), chg = R.map((x) => x.firstChange).filter((x) => x !== null);
    L.push([String(k).padEnd(3), f(r.heading * 180 / Math.PI).padStart(7), f(r.firstNear, 1).padStart(9), String(r.firstNearKind || '-').padEnd(8), f(r.firstSight, 1).padStart(10), f(r.placesPerHour, 1).padStart(9),
      String(r.stretch ? r.stretch.join('/') : '-').padStart(18), f(r.flocks / (secs / 3600), 1).padStart(9), f(r.crossings / (secs / 3600), 1).padStart(8), f(r.firstCrossing).padStart(10),
      f(R.reduce((a, x) => a + x.skyChanges, 0) / R.length, 1).padStart(8), f(q(chg, 0.5)).padStart(12), (f(q(gaps, 0.5)) + ' (' + f(Math.max(...gaps)) + ')').padStart(20)].join(' '));
  }
  const lands = [...by.values()].map((R) => R[0]);
  const nearOk = lands.filter((r) => r.firstNear !== null && r.firstNear <= BARS.firstNear).length, gapOk = rows.filter((r) => r.maxGap <= BARS.maxGap).length;
  const st = lands.filter((r) => r.stretch).map((r) => r.stretch[1]);
  L.push('', `bars: a near pass (within ${NEAR} m) by ${BARS.firstNear} s on ${nearOk} of ${lands.length} lands (the first near pass's median ${f(q(lands.map((r) => r.firstNear ?? Infinity), 0.5))} s);`,
    `      the longest stretch with no reward under ${BARS.maxGap} s on ${gapOk} of ${rows.length} visits;`,
    `      the place stretch: the lands' medians' median ${f(q(st, 0.5))} s (the reference: p10/50/90 ${REF_STRETCH.join('/')} s)`,
    `the cut: ${lands.filter((r) => r.cut && r.cut.onDunes).length} of ${lands.length} lands open over dunes (main dunes ${DUNE_MIN} m or more, no cloud sea): ${lands.filter((r) => r.cut && r.cut.onDunes).map((r) => 'k' + r.k + ' ' + r.cut.duneH + ' m').join(', ') || 'none'}`);
  return L.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const arg = (f, d) => { const i = process.argv.indexOf(f); return i >= 0 ? process.argv[i + 1] : d; };
  const reads = +arg('--reads', 3), secs = +arg('--secs', 7200), ks = arg('--k', null), hs = arg('--hours', null), out = arg('--json', null);
  const K = ks ? ks.split(',').map(Number) : [...Array(16).keys()], H = hs ? hs.split(',') : HOURS, rows = [], t0 = Date.now();
  for (const k of K) {
    const land = flyLand(k, secs);
    for (const hour of H) for (let j = 0; j < reads; j++) {
      const read = (k + 16 * (1 + j * 7919)) >>> 0, at = ((read * 2654435761) >>> 0) / 4294967296 * 0.999;
      rows.push(measure(land, hour, read, at, secs));
    }
    process.stderr.write(`k${k}: ${land.places.filter((p) => p.d <= SIGHT).length} places in sight, ${land.flocks.length} flocks (${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);
  }
  if (out) fs.writeFileSync(out, JSON.stringify(rows, null, 1));
  console.log(report(rows, secs));
  console.log(`\n${rows.length} visits (${K.length} lands x ${H.length} hours x ${reads} reads, ${secs} s each) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
