'use strict';
const fs = require('fs'), path = require('path'), net = require('net'), { spawn } = require('child_process');
const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
const HERE = __dirname, OUT = path.resolve(A.out || 't2out'), N = +(A.frames || 600), PAR = +(A.par || 4);
const CASES = { d11: ['1440x900@1', '2026-10-29T10:30:00Z', 11, false], n23: ['393x852@3', '2026-10-29T23:30:00Z', 23, true],
  w303: ['1440x900@1', '2026-10-29T06:30:00Z', 303, false], d707: ['393x852@3', '2026-10-29T10:30:00Z', 707, true],
  a2: ['1440x900@1', '2026-10-29T23:30:00Z', 2, false], m1: ['393x852@3', '2026-10-29T23:30:00Z', 1, true] };
const SETTLE = A.settle ? ['--settle', String(+A.settle === +A.settle && A.settle !== true ? A.settle : 4000), '--settle-extra', '0', '--settle-quiet', '8', '--settle-boot'] : [];
const CS = String(A.cases || 'd11,n23,w303,d707,a2,m1').split(',');
const NB = JSON.parse(fs.readFileSync(path.join(HERE, 'noise_bounds.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const log = (s) => { console.log(s); fs.appendFileSync(path.join(OUT, 't2.log'), s + '\n'); };

const free = (port) => new Promise((r) => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(port, '127.0.0.1'); });
async function serve(dir, from) {
  for (let port = from; port < from + 40; port++) {
    if (!(await free(port))) continue;
    const lf = fs.openSync(path.join(OUT, 'srv_' + port + '.log'), 'w');
    const p = spawn(process.execPath, [path.join(HERE, 'cfserve.js'), path.resolve(dir), String(port)], { stdio: ['ignore', lf, lf] });
    await new Promise((r) => setTimeout(r, 800));
    return { p, url: 'http://127.0.0.1:' + port + '/', port };
  }
  throw new Error('no free port from ' + from);
}
function run(args, env, tag) {
  return new Promise((res) => {
    const lf = fs.openSync(path.join(OUT, tag + '.log'), 'w');
    const p = spawn(process.execPath, args, { stdio: ['ignore', lf, lf], env: Object.assign({}, process.env, env || {}) });
    p.on('exit', (code) => res(code));
  });
}
async function pool(jobs, n) {
  const res = new Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async (_, slot) => { while (next < jobs.length) { const i = next++; res[i] = await jobs[i](slot); } }));
  return res;
}
const prof = (slot) => (A.profiles ? { GPU_PROFILE_DIR: path.join(path.resolve(A.profiles), 'slot' + slot) } : {});

function tilesOf(R) { const t = R.tiles; if (!t || !t.n) return null; const b = fs.readFileSync(path.join(R.dir, t.file)); return { a: new Uint16Array(b.buffer, b.byteOffset, b.length / 2), th: t.th, tw: t.tw }; }
function pyramid(Ta, ia, Tb, ib) {
  const th = Ta.th, tw = Ta.tw, n = th * tw * 3, oa = ia * n, ob = ib * n, o = {};
  const I = new Float64Array((th + 1) * (tw + 1) * 3), at = (y, x, c) => (y * (tw + 1) + x) * 3 + c;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) for (let c = 0; c < 3; c++) {
    const d = Tb.a[ob + (y * tw + x) * 3 + c] - Ta.a[oa + (y * tw + x) * 3 + c];
    I[at(y + 1, x + 1, c)] = d + I[at(y, x + 1, c)] + I[at(y + 1, x, c)] - I[at(y, x, c)];
  }
  for (const s of [1, 2, 4, 8]) { let m = 0; if (s <= th && s <= tw) for (let y = s; y <= th; y++) for (let x = s; x <= tw; x++) for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(I[at(y, x, c)] - I[at(y - s, x, c)] - I[at(y, x - s, c)] + I[at(y - s, x - s, c)])); o['t' + s] = m; }
  o.frame = Math.max(...[0, 1, 2].map((c) => Math.abs(I[at(th, tw, c)])));
  return o;
}
function compare(Ra, Rb, B) {
  const fa = Ra.frames, fb = Rb.frames, Ta = tilesOf(Ra), Tb = tilesOf(Rb), out = { equal: 0, noise: 0, real: [], pages: [] };
  const n = Math.min(fa.length, fb.length);
  for (let i = 1; i < n; i++) {
    const a = fa[i], b = fb[i];
    if (Ra.pages[a[2]] !== Rb.pages[b[2]]) out.pages.push(a[0]);
    if (a[1] === b[1]) { out.equal++; continue; }
    if (Ta && Tb && a[4] >= 0 && b[4] >= 0 && a[1].split(':')[0] === b[1].split(':')[0]) {
      const st = pyramid(Ta, a[4], Tb, b[4]); if (['t1', 't2', 't4', 't8', 'frame'].every((l) => st[l] <= B[l])) { out.noise++; continue; }
      out.real.push([a[0], st]); continue;
    }
    out.real.push([a[0], null]);
  }
  if (fa.length !== fb.length) out.real.push(['frames ' + fa.length + ' vs ' + fb.length, null]);
  return out;
}

(async () => {
  const t0 = Date.now(), R = { cases: {}, csp: [], errors: [], glsl: {}, bits: [] };
  const S = { base: await serve(A.base, +(A.port || 9600)), head: null }; S.head = await serve(A.head, S.base.port + 1);
  try {
    const runs = [];
    for (const c of CS) for (const [arm, r] of [['head', 1], ['base', 1]].concat(A['no-null'] ? [] : [['base', 2]])) runs.push({ c, arm, r });
    const done = await pool(runs.map((j) => async (slot) => {
      const [vp, hour, seed, mob] = CASES[j.c], tag = j.c + '_' + j.arm + '_r' + j.r, dir = path.join(OUT, 'frames');
      fs.mkdirSync(dir, { recursive: true });
      const args = [path.join(HERE, 'gstep.js'), '--out', dir, '--tag', tag, '--vp', vp, '--hour', hour, '--seeds', String(seed), '--ks', '1,' + N, '--hash', String(N), '--arm', j.arm + '=' + S[j.arm].url, '--yield', 'raf', '--watch', '--realname'].concat(A.gpuname ? ['--gpuname', A.gpuname] : []).concat(mob ? ['--mobile'] : [], SETTLE);
      const shown = (r) => r && r.show && r.show[j.arm] >= 0 && r.show[j.arm] < 4000;
      let code, res = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        code = await run(args, attempt ? {} : prof(slot), 'gstep_' + tag + (attempt ? '_retry' : ''));
        res = null; try { res = JSON.parse(fs.readFileSync(path.join(dir, tag + '.json'), 'utf8')); } catch (e) { }
        log('visit ' + tag + (attempt ? ' (retry, fresh profile)' : '') + ': exit ' + code + (res ? ', shown at frame ' + res.show[j.arm] : ', no result'));
        if (shown(res)) break;
        if (res) { fs.writeFileSync(path.join(OUT, 'noshow_' + tag + (attempt ? '_retry' : '') + '.json'), JSON.stringify({ show: res.show, logs: res.logs, wall: res.wall, watch: res.watch, pages: res.pages, glsl: (res.glsl[j.arm] || []).length, renderer: res.renderer }, null, 1)); log('NEVER SHOWN ' + tag + ': console ' + JSON.stringify(res.logs[j.arm]).slice(0, 1500)); }
      }
      if (!res) return Object.assign(j, { ok: false });
      if (!shown(res)) { R.errors.push('visit ' + tag + ' failed: the world never showed (twice)'); return Object.assign(j, { ok: false, noshow: true }); }
      const one = { frames: res.frames[j.arm], pages: res.pages[j.arm], tiles: res.tiles[j.arm], glsl: res.glsl[j.arm], logs: res.logs[j.arm], dir, show: res.show[j.arm], renderer: res.renderer };
      return Object.assign(j, { ok: code === 0, res: one });
    }), PAR);
    for (const j of done) {
      if (!j.ok) { R.errors.push('visit ' + j.c + ' ' + j.arm + ' r' + j.r + ' failed (see gstep_*.log)'); continue; }
      if (!/RTX 4090/.test(String(j.res.renderer))) R.errors.push('the runner did not get the RTX 4090: ' + j.res.renderer);
      R.renderer = R.renderer || String(j.res.renderer);
      for (const l of j.res.logs || []) if (/Content Security Policy|Refused to/i.test(l)) R.csp.push(j.c + ' ' + j.arm + ': ' + l);
    }
    const get = (c, arm, r) => (done.find((j) => j.c === c && j.arm === arm && j.r === r && j.ok) || {}).res;
    let identical = true, glslChanged = false;
    for (const c of CS) {
      const b1 = get(c, 'base', 1), h1 = get(c, 'head', 1), b2 = get(c, 'base', 2), key = CASES[c][0] + (CASES[c][3] ? ' mobile' : '');
      const B = NB.bounds[key];
      if (!b1 || !h1) { identical = false; R.cases[c] = { error: 'a visit failed' }; continue; }
      const cmp = compare(b1, h1, B), nul = b2 ? compare(b1, b2, B) : null;
      const same = !cmp.real.length && !cmp.pages.length;
      identical = identical && same;
      const gb = JSON.stringify([...new Set(b1.glsl)].sort()), gh = JSON.stringify([...new Set(h1.glsl)].sort()); if (gb !== gh) glslChanged = true;
      R.cases[c] = { shown: { base: b1.show, head: h1.show }, equal: cmp.equal, noise: cmp.noise, real: cmp.real.slice(0, 20), realN: cmp.real.length, pages: cmp.pages.slice(0, 20),
        nullTest: nul ? { equal: nul.equal, noise: nul.noise, realN: nul.real.length } : null, glslSame: gb === gh };
      log(c + ': ' + (same ? 'IDENTICAL' : 'CHANGED') + ' (' + cmp.equal + ' equal, ' + cmp.noise + ' noise, ' + cmp.real.length + ' changed, ' + cmp.pages.length + ' page states differ' + (nul ? '; null test ' + nul.real.length + ' changed' : '') + ')');
      if (nul && nul.real.length) R.errors.push(c + ': the null test (base against itself) changed ' + nul.real.length + ' frames: the noise bounds or the GPU are off; frames_identical is not trusted');
    }
    let bitsIdentical = true, bitsDiffer = false;
    if (glslChanged) {
      const dd = { base: path.join(OUT, 'glsl_base'), head: path.join(OUT, 'glsl_head') };
      await pool(['base', 'head'].map((arm) => async (slot) => run([path.join(HERE, 'glsldump.js'), S[arm].url, dd[arm]].concat(A.gpuname ? ['--gpuname', A.gpuname] : []), prof(slot), 'glsldump_' + arm)), 2);
      const P = {}; for (const arm of ['base', 'head']) { try { P[arm] = JSON.parse(fs.readFileSync(path.join(dd[arm], 'programs.json'), 'utf8')); } catch (e) { P[arm] = []; R.errors.push('glsldump ' + arm + ' failed'); } }
      let norm = (t) => t; try { const g = await import(require('url').pathToFileURL(path.join(HERE, '..', 'glslmin.mjs')).href); norm = (t) => g.minGlsl(t); } catch (e) { }
      const NC = new Map(), rd = (arm, n, k) => fs.readFileSync(path.join(dd[arm], n + '.' + k + '.glsl'), 'utf8');
      const rdn = (arm, n, k) => { const key = arm + '/' + n + '.' + k; if (!NC.has(key)) NC.set(key, norm(rd(arm, n, k))); return NC.get(key); };
      const alike = (a, b) => { const m = new Map(); for (const l of b.split('\n')) m.set(l, (m.get(l) || 0) + 1); let s = 0; for (const l of a.split('\n')) { const c = m.get(l); if (c) { m.set(l, c - 1); s += l.length + 1; } } return s / Math.max(a.length, b.length, 1); };
      const used = new Set(), pair = {};
      for (const x of P.head) { const m = P.base.find((y) => y[1] === x[1] && y[2] === x[2] && !used.has(y[0])); if (m) { used.add(m[0]); pair[x[0]] = null; } }
      for (const x of P.head) {
        if (x[0] in pair) continue;
        const fsH = rdn('head', x[0], 'fs'), vsH = rdn('head', x[0], 'vs'), cand = P.base.filter((y) => !used.has(y[0])), pool2 = cand.some((y) => y[1] === x[1] || rdn('base', y[0], 'vs') === vsH) ? cand.filter((y) => y[1] === x[1] || rdn('base', y[0], 'vs') === vsH) : cand;
        const own = cand.find((y) => y[0] === x[0]);
        if (own && alike(fsH, rdn('base', own[0], 'fs')) >= 0.5) { used.add(own[0]); pair[x[0]] = own; continue; }
        let best = null, bs = -1; for (const y of pool2) { const s = alike(fsH, rdn('base', y[0], 'fs')); if (s > bs) { bs = s; best = y; } }
        if (best && bs >= 0.5) { used.add(best[0]); pair[x[0]] = best; } else pair[x[0]] = undefined;
      }
      const pd = { base: path.join(OUT, 'pairs', 'base'), head: path.join(OUT, 'pairs', 'head') }; fs.mkdirSync(pd.base, { recursive: true }); fs.mkdirSync(pd.head, { recursive: true });
      for (const [n, y] of Object.entries(pair)) if (y) for (const k of ['vs', 'fs']) { fs.writeFileSync(path.join(pd.base, n + '.' + k + '.glsl'), rd('base', y[0], k)); fs.writeFileSync(path.join(pd.head, n + '.' + k + '.glsl'), rd('head', n, k)); }
      const hb = Object.fromEntries(Object.entries(pair).filter(([, y]) => y)), changed = Object.keys(pair).filter((n) => pair[n] !== null);
      const gone = P.base.filter((y) => !used.has(y[0])).map((y) => y[0]);
      if (gone.length) log('in base only (removed in head): ' + gone.join(', '));
      R.glsl = { programs: { base: P.base.length, head: P.head.length }, changed, unread: [] };
      const jobs = [];
      if (changed.some((n) => n === 'world.surface0' || n === 'world.probe') && hb['world.surface0'] && hb['world.probe'])
        jobs.push({ what: 'land height and probe (hbits)', args: [path.join(HERE, 'hbits.js'), 'bits', pd.base, pd.head, path.join(OUT, 'bits_land.json')] });
      for (const n of changed) {
        if (!hb[n]) { R.glsl.unread.push(n + ' (new in head)'); continue; }
        const me = P.head.find((x) => x[0] === n), vsChanged = hb[n][1] !== me[1], hbitsRan = jobs.length > 0 && /^land height/.test(jobs[0].what);
        if (hb[n][2] !== me[2] && !(n === 'world.probe' && hbitsRan)) jobs.push({ what: n + ' FS (fsbits; base ' + hb[n][0] + ')', args: [path.join(HERE, 'fsbits.js'), n, pd.base, pd.head, path.join(OUT, 'bits_' + n + '.json')] });
        if (vsChanged && n !== 'world.surface0') jobs.push({ what: n + ' VS (vsbits; base ' + hb[n][0] + ')', args: [path.join(HERE, 'vsbits.js'), n, pd.base, pd.head, path.join(OUT, 'bits_' + n + '.vs.json')] });
      }
      const codes = await pool(jobs.map((jb, i) => async (slot) => { const tag = 'bits_' + i; const code = await run(jb.args, prof(slot), tag); const txt = fs.readFileSync(path.join(OUT, tag + '.log'), 'utf8'); const m = /(IDENTICAL|DIFFER)[^\n]*/.exec(txt); return { what: jb.what, code, line: m ? m[0] : 'no result (exit ' + code + ')' }; }), PAR);
      R.bits = codes; for (const c of codes) { log('bits ' + c.what + ': ' + c.line); if (!/^IDENTICAL/.test(c.line)) bitsIdentical = false; if (/^DIFFER/.test(c.line)) bitsDiffer = true; else if (!/^IDENTICAL/.test(c.line)) R.glsl.unread.push(c.what + ': ' + c.line); }
      if (R.glsl.unread.length) { bitsIdentical = false; log('GLSL changed but not read back: ' + R.glsl.unread.join('; ')); }
    }
    R.frames_identical = identical && !R.errors.length; R.glsl_changed = glslChanged; R.bits_identical = bitsIdentical; R.bits_differ = bitsDiffer; R.csp_ok = !R.csp.length;
    R.seconds = Math.round((Date.now() - t0) / 1000);
    fs.writeFileSync(path.join(OUT, 't2.json'), JSON.stringify(R, null, 1));
    const md = ['## T2: the graphics check on the RTX 4090 (D3D11)', '', '| case | result | equal | noise | changed | page states | null test |', '|---|---|---:|---:|---:|---:|---|']
      .concat(CS.map((c) => { const x = R.cases[c]; return x.error ? '| ' + c + ' | ERROR | | | | | |' : '| ' + c + ' | ' + (x.realN || x.pages.length ? 'CHANGED' : 'identical') + ' | ' + x.equal + ' | ' + x.noise + ' | ' + x.realN + ' | ' + x.pages.length + ' | ' + (x.nullTest ? x.nullTest.realN + ' changed' : '-') + ' |'; }))
      .concat(['', '- frames_identical: **' + R.frames_identical + '**', '- glsl_changed: ' + glslChanged + (glslChanged ? ' (' + R.glsl.changed.join(', ') + ')' : ''), '- bits_identical: ' + bitsIdentical + ', bits_differ: ' + bitsDiffer + (R.bits.length ? ' (' + R.bits.map((b) => b.what + ': ' + b.line).join('; ') + ')' : ''),
        R.glsl.unread && R.glsl.unread.length ? '- not read back (the frames decide): ' + R.glsl.unread.join('; ') : '', '- renderer: ' + R.renderer, '- csp_ok: ' + R.csp_ok + (R.csp.length ? ' (' + R.csp.slice(0, 5).join(' | ') + ')' : ''),
        R.errors.length ? '- errors: ' + R.errors.join('; ') : '', '- ' + R.seconds + ' s'].filter(Boolean));
    fs.writeFileSync(path.join(OUT, 'summary.md'), md.join('\n') + '\n');
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join('\n') + '\n');
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, ['frames_identical', 'glsl_changed', 'bits_identical', 'bits_differ', 'csp_ok'].map((k) => k + '=' + R[k]).join('\n') + '\n');
    log(md.join('\n'));
    process.exitCode = R.csp.length || R.errors.some((e) => /failed|RTX 4090/.test(e)) ? 1 : 0;
  } finally { S.base.p.kill(); S.head.p.kill(); }
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
