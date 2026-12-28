import { test, assert, vm, fs, path, ROOT, WORLD, cut, STREAMS } from '../unit-lib.mjs';

const AIRSRC = cut(WORLD, '  var AIR_H = {', '\n', true) + cut(WORLD, '  var AIR_U10 =', '\n', true) + cut(WORLD, '  var AIR_W = {', '\n', true) + cut(WORLD, '  var AIR_P = {', '  function airU10(') +
  cut(WORLD, '  function u10Of(', '\n', true) + cut(WORLD, '  function airBase(', '  function airVec3(');
const VIRGA = cut(WORLD, '  var VIRGA_SHARE = ', '  var SKY_RATE = 100;');
const G = vm.runInThisContext('(function () { var PI = Math.PI, SIM = { V: null };\n' + STREAMS + AIRSRC + VIRGA +
  ' return { virgaOn: virgaOn, virgaPath: virgaPath, virgaBody: virgaBody, virgaAspect: virgaAspect, VIRGA_LONG: VIRGA_LONG, airBase: airBase, AIR_H: AIR_H, VIRGA_N: VIRGA_N }; })')();
const visit = (u10, a = 0.7) => ({ wind: [Math.sin(a), Math.cos(a)], u10 });
const SEEDS = Array.from({ length: 400 }, (_, i) => (i * 2654435761 + 977) >>> 0);

test('virga: on 30% of the afterglow\'s new bodies and 20% of the blue hour\'s, by the body\'s own seed; on no other sky', () => {
  const N = 40000, share = (sky) => { let n = 0; for (let i = 0; i < N; i++) n += G.virgaOn((i * 2246822519 + 3) >>> 0, sky); return n / N; };
  assert.ok(Math.abs(share('afterglow') - 0.3) < 0.01, `afterglow ${share('afterglow')}`);
  assert.ok(Math.abs(share('bluehour') - 0.2) < 0.01, `blue hour ${share('bluehour')}`);
  for (const sky of ['firstlight', 'moonlit', 'milkyway', 'aurora', undefined]) assert.equal(share(sky), 0, `virga on ${sky}`);
  for (const s of SEEDS) assert.equal(G.virgaOn(s, 'afterglow'), G.virgaOn(s, 'afterglow'), 'the same body, the same answer');
});

test('virga: the lowest point 40-70% of the base\'s height (never under 0.3 of it), the fall 1-4 m/s slowing as the drops shrink', () => {
  for (const base of [480, 560, 680, 1200]) for (const s of SEEDS) {
    const P = G.virgaPath(visit(6), s, base), low = base + P.p[P.p.length - 2];
    assert.ok(low >= 0.3 * base && low >= 0.4 * base - 1e-6 && low <= 0.7 * base + 1e-6, `the strand ends ${low.toFixed(1)} m up under a ${base} m base`);
    assert.ok(P.w0 >= 1 && P.w0 <= 4, `a fall of ${P.w0} m/s`);
    for (let i = 1; i < P.w.length; i++) assert.ok(P.w[i] < P.w[i - 1], 'the fall does not slow');
  }
});

test('virga: each step leans off the vertical by atan(dU / w), dU the air there against the body\'s (within 5 deg); straight where there is no shear', () => {
  let bent = 0, worst = 0;
  for (const u10 of [3, 5, 6, 7.5]) for (const a of [0, 1.3, 2.9, 4.4]) for (const base of [480, 600, 680]) for (const s of SEEDS.slice(0, 60)) {
    const V = visit(u10, a), P = G.virgaPath(V, s, base), n = G.VIRGA_N, dz = (base - P.end) / n;
    const B = { ...G.airBase(0, 0, G.AIR_H.clouds, V) };
    for (let i = 0; i < n; i++) {
      const dx = P.p[3 * (i + 1)] - P.p[3 * i], dzz = P.p[3 * (i + 1) + 2] - P.p[3 * i + 2], y = base - (i + 0.5) * dz;
      const W = { ...G.airBase(0, 0, y, V) }, du = Math.hypot(W.x - B.x, W.z - B.z), w = (P.w[i] + P.w[i + 1]) / 2;
      const want = Math.atan(du / w) * 180 / Math.PI, got = Math.atan(Math.hypot(dx, dzz) / dz) * 180 / Math.PI;
      worst = Math.max(worst, Math.abs(got - want));
      assert.ok(Math.abs(got - want) <= 5, `U10 ${u10}, ${y.toFixed(0)} m: leans ${got.toFixed(1)} deg, the shear gives ${want.toFixed(1)}`);
      if (y > 300 + dz) assert.ok(got < 1e-6, `bent ${got} deg at ${y.toFixed(0)} m, where the air is the body's`);
      if (du > 0.5) { bent++; assert.ok((dx * B.x + dzz * B.z) < 0, 'the strand leans ahead of its body (it trails back in slower air)'); }
    }
  }
  assert.ok(bent > 100, `only ${bent} steps bent: no shear met`);
  console.log(`# virga: the worst step ${worst.toFixed(2)} deg off atan(dU / w); ${bent} steps in shear`);
});

test('virga: only on free clouds born after the show; never gained in sight; its program late and held to the show', () => {
  assert.match(WORLD, /if \(C\.air && SHOWNT >= 0 && clb && !PF\.bodies\[bi\]\.flow && clb\.seed !== undefined && virgaOn\(clb\.seed, virgaSky\(V\)\)\) vb\.out\.vg = virgaBody\(/, 'virga chosen on a body that is not a free cloud born after the show');
  const late = /LATE_ALWAYS = \[([^\]]*)\]/.exec(WORLD)[1], held = /LATE_HELD = \[([^\]]*)\]/.exec(WORLD)[1];
  assert.ok(late.includes("'engine.virga'") && held.includes("'engine.virga'"), 'virga\'s program not late and held to the show');
  const L = WORLD.split('\n'), drop = L.findIndex((l) => l.includes('if (B.vg && !(EP.virga && EP.virga.ok) && B.fade > 0) B.vg = null;')), draw = L.findIndex((l) => l.includes('if (B.vg && EP.virga && EP.virga.ok) { drawVirga(B, EP.virga, V);'));
  assert.ok(drop >= 0 && draw === drop + 1, 'a body in sight without its program keeps its strand for later (a pop)');
  assert.equal((WORLD.match(/drawVirga\(/g) || []).length, 2, 'virga drawn somewhere else');
  const dv = WORLD.slice(WORLD.indexOf('  function drawVirga('), WORLD.indexOf('\n  }\n', WORLD.indexOf('  function drawVirga(')));
  for (const u of ['uGA', 'uGP', 'uGW']) assert.ok(dv.replace(/\/\/[^\n]*/g, '').includes('P.u.' + u), `virga's draw never sets ${u}`);
  assert.ok(WORLD.includes("list = list.filter(function (l) { return l[0] !== 'virga' || lateWhere(); });"), 'virga\'s program made where it cannot be late (its boot pays for it), or not made again by a restore');
  assert.ok(WORLD.includes('function lateWhere() { return !!EXT.parAll && !STILLMODE && !FRUN; }'), 'virga\'s program not made again by a restore (lateWhere reads BOOT.restore)');
  assert.ok(WORLD.includes('function lateCan() { return lateWhere() && !BOOT.restore; }'), 'programs late in a restore (lateCan without the restore)');
});

test('virga: never shorter than 3 times its width, at layout and on screen; never lighter than the base over it', () => {
  let kept = 0, dropped = 0;
  for (const base of [300, 480, 600, 680, 1200]) for (const hx of [80, 200, 400, 900]) for (const s of SEEDS.slice(0, 80)) {
    const g = G.virgaBody(visit(6), s, base, 0, -40, 0, [hx, 120, hx * 0.8]);
    if (!g) { dropped++; continue; }
    kept++;
    const len = -g.p[g.p.length - 2];
    assert.ok(len >= G.VIRGA_LONG * 2 * g.hw - 1e-6, `a strand ${len.toFixed(0)} m long and ${(2 * g.hw).toFixed(0)} m wide`);
    const B = { c: [0, base + 40, 0] }, side = G.virgaAspect(B, g, [0, base - len / 2, -800], 0.6, 480), far = G.virgaAspect(B, g, [0, base - len / 2, -60000], 0.6, 480), under = G.virgaAspect(B, g, [3 * g.p[g.p.length - 3], base + 3 * g.p[g.p.length - 2], 3 * g.p[g.p.length - 1]], 0.6, 480);
    const n = g.p.length, across = Math.hypot(g.p[n - 3], g.p[n - 2]) / (2 * g.hw);
    assert.ok(Math.abs(side - across) < 0.08 * across, `side on ${side.toFixed(2)}, its own ${across.toFixed(2)}`);
    assert.ok(far < side && under < side, 'far, or from under it, not shorter on screen');
  }
  assert.ok(kept > 100 && dropped > 20, `kept ${kept}, dropped ${dropped}: the rule never cuts, or cuts all`);
  assert.ok(WORLD.includes('k = smooth(VIRGA_LONG, VIRGA_LONG + 1, virgaAspect(B, g, CAM.pos, FR.tanX, RES[0]));') && WORLD.includes('if (k <= 0) return;') && WORLD.includes('g.a * B.fade * k'), 'a strand under 3 widths on screen still drawn');
  const FS = fs.readFileSync(path.join(ROOT, 'src', 'world', 'glsl', 'fs-virga.glsl'), 'utf8').replace(/\/\/[^\n]*/g, '');
  assert.match(FS, /vec3 c = min\(uClDeep, uClShade\);/, 'the strand\'s colour is not the base\'s floor');
  assert.match(FS, /oC = vec4\(c \* a, a\);/, 'light added to the strand');
  assert.equal((FS.match(/\bc\s*[-+*\/]=|\n\s*c\s*=[^=]/g) || []).length, 0, 'the strand\'s colour raised after its floor');
  for (const k of [0, 0.3, 0.7, 1]) for (const [d, sh] of [[[0.2, 0.15, 0.3], [0.35, 0.3, 0.45]], [[0.4, 0.2, 0.3], [0.3, 0.35, 0.2]]]) for (let c = 0; c < 3; c++) assert.ok(Math.min(d[c], sh[c]) <= d[c] + (sh[c] - d[c]) * k, 'over a base');
});
