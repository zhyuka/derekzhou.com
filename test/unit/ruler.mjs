import { test, assert, golden, WORLD } from '../unit-lib.mjs';
const { flyLand, measure, report, HOURS, MIST_BY_SKY, DUNE_MIN, NEAR } = await import('../../tools/visit/ruler.mjs');

test('ruler: a 10-minute visit on two lands, measured, the same twice', () => {
  for (const k of [0, 9]) {
    const a = flyLand(k, 600), b = flyLand(k, 600);
    assert.ok(a.looks.length >= 100 && a.looks.length <= 121, `k${k}: ${a.looks.length} looks in 600 s (one every 5 s)`);
    assert.ok(a.places.length > 0, `k${k}: no place beside the way in 600 s`);
    assert.ok(a.heading >= 0 && a.heading < 2 * Math.PI, `k${k}: the heading ${a.heading}`);
    assert.ok(a.cut && a.cut.wD >= 0 && a.cut.wD <= 1 && a.cut.wC >= 0 && a.cut.wC <= 1, `k${k}: the land at the cut ${JSON.stringify(a.cut)}`);
    assert.ok(typeof a.cut.onDunes === 'boolean' && a.cut.duneH >= 0 && a.cut.duneH <= 32, `k${k}: the dunes at the cut ${JSON.stringify(a.cut)}`);
    assert.deepEqual(JSON.stringify(a), JSON.stringify(b), `k${k}: the ruler is not the same twice`);
    for (const hour of HOURS) {
      const m = measure(a, hour, k + 16, 0.5, 600);
      assert.ok(m.skyChanges >= 3 && m.skyChanges <= 8, `k${k} ${hour}: ${m.skyChanges} sky changes in 600 s`);
      assert.ok(m.firstSight === null || (m.firstSight >= 0 && m.firstSight <= 600), `k${k} ${hour}: the first place in sight at ${m.firstSight}`);
      assert.ok(m.maxGap > 0 && m.maxGap <= 600, `k${k} ${hour}: the longest gap ${m.maxGap}`);
    }
  }
  assert.match(report([measure(flyLand(0, 600), 'day', 16, 0.5, 600)], 600), /bars: a near pass/);
  const pinned = {}; for (const k of [0, 9]) { const a = flyLand(k, 600); pinned['k' + k] = { places: a.places.length, near: a.places.filter((p) => p.d <= 150).length, flocks: a.flocks.length }; }
  golden('ruler.places', pinned);
});

test('ruler: the 16 openings\' land at the cut, pinned; a land opens over dunes by DUNE_MIN', () => {
  const rows = {};
  for (let k = 0; k < 16; k++) { const c = flyLand(k, 5).cut; rows['k' + k] = { wC: c.wC, wD: c.wD, duneH: c.duneH, onDunes: c.onDunes, kind: c.kind }; }
  for (const [k, r] of Object.entries(rows)) assert.equal(r.onDunes, r.wC < 0.5 && r.duneH >= DUNE_MIN, `${k}: onDunes ${r.onDunes} by the rule`);
  assert.ok(DUNE_MIN >= 5, `DUNE_MIN ${DUNE_MIN} m: under a mist pool's 3-5 m`);
  golden('ruler.cut', rows);
});
test('ruler: the mist at the cut is by the visit\'s moisture (AIR\'s weather, when in the world)', () => {
  if (!MIST_BY_SKY) return;
  const at = (k) => measure(flyLand(k, 5), 'dawn', k + 16, 0.5, 600);
  const k3 = at(3), k4 = at(4);
  assert.equal(k3.sky0, 'firstlight');
  const q3 = flyLand(3, 5).cut.mistQ, want = +(q3 * MIST_BY_SKY.firstlight).toFixed(2);
  assert.ok(q3 > 0.5, `k3: moisture ${q3} (want a moist visit: the live seed's U10 3.97 m/s)`);
  assert.ok(Math.abs(k3.mistAtCut - want) < 0.05, `k3 at dawn: ${k3.mistAtCut} m of mist (want ${want}: first light's ${MIST_BY_SKY.firstlight} m by its moisture ${q3})`);
  assert.equal(k4.mistAtCut, 0, `k4 at dawn: ${k4.mistAtCut} m (want 0: a dry visit)`);
});

const LR = await import('../../tools/visit/look-rule.mjs');
const entry = (o) => Object.assign({ wordCloud: 0, nameCloud: 0, nameSolid: 0, topCloud: 0, galaxy: 1, galaxyIn: 5, sun: 1, sunIn: 5, discs: { 'laptop-sunset': null, 'phone-dawn': null } }, o);
const TABLE = LR.tableOf((await import('node:fs')).readFileSync(new URL('../../' + LR.AIR, import.meta.url), 'utf8'));
const clear = () => ({ lands: Object.fromEntries(TABLE.map((d, k) => [k, d === null ? { own: entry() } : { [d]: entry(), own: entry() }])) });
const atK = (k) => LR.lookKey(TABLE[k]);
test('ruler: rule() passes a table whose headings keep the words clear, and fails each way one does not', () => {
  assert.equal(TABLE.length, 16, 'airHeading0\'s table: 16 headings');
  assert.deepEqual(LR.rule(clear(), TABLE), [], 'every heading clear');
  assert.ok(LR.WORD_CAP <= 0.1 && LR.NAME_CAP <= 0.02 && LR.GLOW_KEEP >= 0.5, `the caps: words ${LR.WORD_CAP}, the name ${LR.NAME_CAP}, the glow ${LR.GLOW_KEEP}`);
  const k = TABLE.findIndex((d) => d !== null), m = TABLE.findIndex((d) => d === null);
  const fails = (why, edit, want) => { const r = clear(); edit(r); const bad = LR.rule(r, TABLE); assert.ok(bad.length === 1 && want.test(bad[0]), `${why}: ${JSON.stringify(bad)}`); };
  fails('a cloud over the words', (r) => { r.lands[k][atK(k)].wordCloud = 0.3; }, new RegExp(`^k${k}: heading ${atK(k)} puts 30\\.0% of the words' boxes`));
  fails('a cloud over the name', (r) => { r.lands[m].own.nameCloud = 0.03; }, new RegExp(`^k${m}: heading own puts 3\\.0% of the name's box`));
  fails('a solid behind the name', (r) => { r.lands[k][atK(k)].nameSolid = 0.053; }, new RegExp(`^k${k}: heading ${atK(k)} puts 5\\.3% of the name's box behind a solid`));
  fails('a record from before the solids were measured', (r) => { delete r.lands[k][atK(k)].nameSolid; }, new RegExp(`^k${k}: heading ${atK(k)} puts NaN% of the name's box behind a solid`));
  fails('the glow lost', (r) => { r.lands[k][atK(k)].sunIn = 1; }, /keeps sun light 1 against the own heading's 5/);
  fails('the disc lost', (r) => { r.lands[k].own.discs['phone-dawn'] = { shown: true }; }, /loses its disc/);
  fails('a heading not measured', (r) => { delete r.lands[k][atK(k)]; }, new RegExp(`^k${k}: heading ${atK(k)} was not measured`));
  fails('the own heading not measured', (r) => { delete r.lands[k].own; }, /the land's own heading was not measured/);
  const w = clear(); w.lands[k][atK(k)].sunIn = 1; w.lands[k].own = entry({ nameCloud: 0.5 });
  assert.deepEqual(LR.rule(w, TABLE), []);
  assert.deepEqual(LR.rule(Object.assign(clear(), { lands: {} }), TABLE, [k]).length, 1, 'only the lands asked for (a shard)');
});

test('ruler: viewsFor keeps the night view for the table\'s heading and for an own heading that is the table\'s', async () => {
  const { VIEWS } = { VIEWS: [{ name: 'laptop-night', feature: 'galaxy' }, { name: 'laptop-sunset', feature: 'sun' }, { name: 'phone-dawn', feature: 'sun' }] };
  const names = (deg, t) => LR.viewsFor(VIEWS, deg, t).map((v) => v.name).join(',');
  assert.equal(names(90, 90), 'laptop-night,laptop-sunset,phone-dawn', 'the table\'s heading: all three');
  assert.equal(names(null, null), 'laptop-night,laptop-sunset,phone-dawn', 'the own heading that is the table\'s: all three');
  assert.equal(names(null, 90), 'laptop-sunset,phone-dawn', 'an own heading beside the table\'s: the sun\'s two');
  const k = TABLE.findIndex((d) => d !== null), r = clear(); r.lands[k].own.wordCloud = 0.3;
  assert.deepEqual(LR.rule(r, TABLE), [], 'the own heading beside the table\'s is not held to the words');
});

test('ruler: looksKey moves with a cloud, the opening\'s view, the words and the table, not with a comment or the sky', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'looks-key-'));
  const files = [...LR.KEY_INPUTS.map((x) => (Array.isArray(x) ? x[0] : x)), ...LR.MEASURE_INPUTS, 'src/world/glsl/sky-body.glsl'];
  for (const f of files) { fs.mkdirSync(path.join(d, path.dirname(f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(d, f)); }
  const k0 = await LR.looksKey(d);
  assert.equal(k0, await LR.looksKey(root), 'the copy keys as the tree');
  assert.match(k0, /^[0-9a-f]{16}$/);
  const edit = async (f, a, b, moves, why) => {
    const p = path.join(d, f), src = fs.readFileSync(p, 'utf8'); assert.ok(src.includes(a), `${f}: ${a} not found`);
    fs.writeFileSync(p, src.replace(a, b)); const k = await LR.looksKey(d); fs.writeFileSync(p, src);
    assert.equal(k !== k0, moves, `${why}: the key ${moves ? 'must move' : 'must hold'}`);
  };
  await edit('src/realm-above.js', "C.cloud({ kind: 'cumulus', x: x, z: z, y: R.r(-30, 0)", "C.cloud({ kind: 'cumulus', x: x, z: z, y: R.r(-31, 0)", true, 'a cumulus moved');
  await edit(LR.AIR, 'var T = [', 'var T = [7, ', true, 'the table');
  await edit('site/style.css', '{', '{ margin-top: 1px;', true, 'the words\' boxes');
  await edit('tools/visit/looks.mjs', 'const MASK = 8,', 'const MASK = 9,', true, 'the measure');
  await edit('src/realm-dunes.js', 'var FORM_N = 6,', 'var FORM_N = 7,', true, 'a land\'s forms placed otherwise (a solid that may stand behind the name)');
  await edit('src/realm-kit.js', 'var tiers = 4 + R.i(2), w = size,', 'var tiers = 4 + R.i(2), w = size * 1.1,', true, 'a kit form scaled');
  await edit('src/world/217-destination.js', 'DEST_D[0], DEST_D[1]', 'DEST_D[0] + 1, DEST_D[1]', true, 'the destination moved');
  await edit('src/realm-dunes.js', 'var DUNES_GLSL =', 'var DUNES_GLSL = "" +', false, 'the dunes\' shading (not a place)');
  await edit(LR.AIR, 'function airHeading0() {', '// a note\nfunction airHeading0() {', false, 'a comment');
  await edit('src/world/glsl/sky-body.glsl', 'const float STF = 1.1083;', 'const float STF = 1.2083;', false, 'the stars brighter (the sky is not a cap)');
  fs.rmSync(path.join(d, 'src/world/270-flight.js'));
  assert.match(await LR.looksKey(d), /^unread-/, 'a tree it cannot read is measured');
  assert.notEqual(await LR.looksKey(d), await LR.looksKey(d), '(never equal to another unread tree)');
  fs.rmSync(d, { recursive: true, force: true });
});

test('ruler: the gate measures the looks when looksKey moved, and its answer is the verdict\'s', async () => {
  const fs = await import('node:fs'), g = fs.readFileSync(new URL('../../.github/workflows/gate.yml', import.meta.url), 'utf8');
  assert.match(g, /looks_changed: \$\{\{ steps\.looks\.outputs\.looks_changed \}\}/, 'the plan says whether the looks key moved');
  assert.match(g, /look-rule\.mjs.*looksKey/, 'the plan keys with looksKey');
  const job = g.slice(g.indexOf('\n  looks:\n'), g.indexOf('\n  verdict:\n'));
  assert.ok(job.length > 100, 'gate.yml has a looks job before the verdict');
  assert.match(job, /if: always\(\) && needs\.plan\.outputs\.looks_changed == 'true' && needs\.plan\.outputs\.has_pr != 'false'/);
  assert.match(job, /tools\/visit\/looks\.mjs --build "\$RUNNER_TEMP\/served\/head" --table --check --shard \$\{\{ matrix\.shard \}\}\/(\d+)/);
  const n = +/--shard \$\{\{ matrix\.shard \}\}\/(\d+)/.exec(job)[1], ms = /shard: \[([\d, ]+)\]/.exec(job)[1].split(',').map(Number);
  assert.deepEqual(ms, [...Array(n).keys()], 'one runner for each shard');
  assert.match(job, /handoff\.mjs get served "\$RUNNER_TEMP\/served" --pinned/);
  assert.match(g, /\n  verdict:\n    needs: \[[^\]]*\blooks\b[^\]]*\]/, 'the verdict needs the looks job');
  assert.match(g, /looks_key: \$\{\{ steps\.looks\.outputs\.looks_key \}\}/, 'the plan hands on the head\'s looksKey');
  assert.match(job, /key=looks-v1-\$\{\{ runner\.os \}\}-\$\{ImageOS:-selfhosted\}-s\$\{\{ matrix\.shard \}\}-\$\{\{ needs\.plan\.outputs\.looks_key \}\}/, 'the record kept by the head\'s looksKey, the image and the shard');
  assert.match(job, /from="--from \$RUNNER_TEMP\/looks-rec\/rec\.json"\n\s+node tools\/visit\/looks\.mjs [^\n]*--check[^\n]*\$from\n/, 'a found record is weighed by the rule (--check) like a fresh one');
  assert.match(job, /if: success\(\) && steps\.lrec\.outputs\.cache-hit != 'true' && needs\.plan\.outputs\.looks_key != ''/, 'kept only from a fresh measure that passed');
});

const DEST_MIN = 14 * 60;
const DEST_R = Math.max(...[...(await import('node:fs')).readFileSync(new URL('./flight-sim.mjs', import.meta.url), 'utf8').matchAll(/\[(\d+), 3200\]/g)].map((m) => +m[1]));
const destOf = (land) => land.places.filter((p) => p.kind === 'destination');
const DEST_LANDS = Array.from({ length: 16 }, (_, k) => flyLand(k, DEST_MIN)), DEST_ANY = DEST_LANDS.some((l) => destOf(l).length > 0);
test('ruler: the horizon destination: one a land on the landing heading 6-10 km out, reached in 8-14 min, the same from any path, passed by the slip', { todo: DEST_ANY ? false : 'LAND: no destination in any kit yet (C.poi({ kind: \'destination\', x, z, r, top, pass }))' }, () => {
  assert.ok(DEST_R >= 800, `the widest form flight-sim.mjs flies past: ${DEST_R} m`);
  for (let k = 0; k < 16; k++) {
    const land = DEST_LANDS[k], D = destOf(land);
    assert.equal(D.length, 1, `k${k}: ${D.length} destinations in the first ${DEST_MIN / 60} min (want one)`);
    const d = D[0], dist = Math.hypot(d.x, d.z), tag = `k${k}: its destination at (${d.x.toFixed(0)}, ${d.z.toFixed(0)})`;
    assert.ok(typeof d.r === 'number' && d.r > 0 && typeof d.top === 'number' && d.top > 0, `${tag}: r ${d.r}, top ${d.top} (want both, in m)`);
    assert.ok(dist >= 6000 && dist <= 10000, `${tag}: ${dist.toFixed(0)} m out (want 6-10 km)`);
    assert.ok(d.d <= d.r + 600, `${tag}: ${d.d.toFixed(0)} m off the way, its radius ${d.r} (want within r + 600: on the heading)`);
    assert.ok(d.t >= 480 && d.t <= 840, `${tag}: reached at ${d.t.toFixed(0)} s (want 8-14 min)`);
    assert.ok(d.r <= DEST_R || d.d > d.r + 6, `${tag}: ${2 * d.r} m across on the way (the slip is proven past ${2 * DEST_R} m: flight-sim.mjs)`);
    for (const other of [flyLand(k, DEST_MIN, land.heading + 2 * Math.PI / 180), flyLand(k, d.t + 60)]) {
      const e = destOf(other).find((p) => p.x === d.x && p.z === d.z);
      assert.ok(e && e.r === d.r && e.top === d.top, `${tag}: not the same from another path (a heading 2 deg off, or a shorter visit)`);
    }
  }
});

const VISIT_BARS = { firstNear: 400, maxGap: 280, places: 4, firstChange: 200, firstChangeMoonlit: +/SKY_MOON_AFTER = ([\d.]+)/.exec(WORLD)[1], maxGapMoonlit: 310 };
test('ruler: the visits\' bars: a near pass, no long stretch without a reward, places passed, a sky change, never worse than today\'s worst land', () => {
  let worst = { firstNear: 0, maxGap: 0, places: Infinity, firstChange: 0 };
  for (let k = 0; k < 16; k++) for (const hour of HOURS) for (let j = 0; j < 3; j++) {
    const read = (k + 16 * (1 + j * 7919)) >>> 0, at = ((read * 2654435761) >>> 0) / 4294967296 * 0.999, m = measure(DEST_LANDS[k], hour, read, at, DEST_MIN), tag = `k${k} ${hour} read ${j}`;
    assert.ok(m.firstNear !== null && m.firstNear <= VISIT_BARS.firstNear, `${tag}: the first near pass (within ${NEAR} m) at ${m.firstNear} s (bar ${VISIT_BARS.firstNear} s)`);
    const mg = m.sky0 === 'moonlit' ? VISIT_BARS.maxGapMoonlit : VISIT_BARS.maxGap;
    assert.ok(m.maxGap <= mg, `${tag}: ${m.maxGap} s with no reward from ${m.maxGapAt} s (bar ${mg} s, the ${m.sky0} opening)`);
    assert.ok(m.places >= VISIT_BARS.places, `${tag}: ${m.places} places passed in ${DEST_MIN / 60} min (bar ${VISIT_BARS.places})`);
    const fc = m.sky0 === 'moonlit' ? VISIT_BARS.firstChangeMoonlit + 1e-6 : VISIT_BARS.firstChange;
    assert.ok(m.firstChange !== null && m.firstChange <= fc, `${tag}: the first sky change at ${m.firstChange} s (bar ${fc} s, the ${m.sky0} opening)`);
    worst = { firstNear: Math.max(worst.firstNear, m.firstNear), maxGap: Math.max(worst.maxGap, m.maxGap), places: Math.min(worst.places, m.places), firstChange: Math.max(worst.firstChange, m.firstChange) };
  }
  if (process.env.BARS_LOG) console.log(worst);
});
