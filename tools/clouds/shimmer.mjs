import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function args(argv) {
  const A = { seeds: '11,22', epoch: '2026-11-05T22:30:00Z', vp: '1440x900', pairs: 30, every: 60, start: 600, stepvp: '160x100', edge: 3, gap: 1 };
  for (let i = 0; i < argv.length; i++) { const k = argv[i].replace(/^--/, ''); A[k] = argv[++i]; }
  for (const k of ['base', 'head', 'out']) if (!A[k]) { console.error(`shimmer: --${k} is required`); process.exit(2); }
  return A;
}

function siteOf(ref, tmp) {
  const wt = path.join(tmp, 'wt'), site = path.join(tmp, 'site');
  execFileSync('git', ['worktree', 'add', '--detach', '-q', wt, ref], { cwd: ROOT, stdio: 'ignore' });
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(wt, 'node_modules'));
  execFileSync(process.execPath, ['tools/build.mjs', '--plain', site], { cwd: wt, stdio: 'ignore' });
  return { site, wt };
}

const MEASURE = async ([ba, bb, ha, hb, E, CUT]) => {
  const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const ims = await Promise.all([ba, bb, ha, hb].map(load)), w = ims[0].width, h = ims[0].height;
  const px = (im) => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, w, h).data; };
  const [BA, BB, HA, HB] = ims.map(px), n = w * h;
  const d = (P, Q, i) => Math.max(Math.abs(P[i] - Q[i]), Math.abs(P[i + 1] - Q[i + 1]), Math.abs(P[i + 2] - Q[i + 2]));
  const ch = new Uint8Array(n);
  for (let p = 0; p < n; p++) ch[p] = d(BA, HA, p * 4) > 2 ? 1 : 0;
  let changed = 0, edge = 0, sh = 0, sb = 0, ex = 0;
  const bands = [0, 1, 2].map(() => ({ edge: 0, headStep: 0, baseStep: 0, excess: 0 }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x; if (!ch[p]) continue; changed++;
    let e = false;
    for (let j = -E; j <= E && !e; j++) for (let i = -E; i <= E && !e; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < w && yy < h && !ch[yy * w + xx]) e = true; }
    if (!e) continue; edge++;
    const dh = d(HA, HB, p * 4), db = d(BA, BB, p * 4), q = p * 4;
    const r = Math.max(HA[q], HA[q + 1], HA[q + 2]) / Math.max(BA[q], BA[q + 1], BA[q + 2], 1);
    if (dh > 2) sh++; if (db > 2) sb++; if (dh > db * r + 2) ex++;
    const bd = bands[y < CUT[0] * h ? 0 : y < CUT[1] * h ? 1 : 2]; bd.edge++; if (dh > 2) bd.headStep++; if (db > 2) bd.baseStep++; if (dh > db * r + 2) bd.excess++;
  }
  return { changed, edge, headStep: sh, baseStep: sb, excess: ex, bands };
};

async function main() {
  const A = args(process.argv.slice(2));
  const { launch, openPage, stepToShow, step } = await import(pathToFileURL(path.join(ROOT, '.github/ci/harness.mjs')).href);
  const { serve } = await import(pathToFileURL(path.join(ROOT, '.github/ci/serve.mjs')).href);
  const [vw, vh] = A.vp.split('x').map(Number), SV = A.stepvp.split('x').map(Number), EPOCH = Date.parse(A.epoch);
  const pairs = +A.pairs, every = +A.every, GAP = +A.gap, START = +A.start, E = +A.edge, seeds = String(A.seeds).split(',').map(Number);
  const CUT = String(A.bands || '0.75,0.833').split(',').map(Number), BN = ['far', 'middle', 'near'];
  fs.mkdirSync(A.out, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shimmer-')), tb = path.join(tmp, 'base'), th = path.join(tmp, 'head');
  fs.mkdirSync(tb); fs.mkdirSync(th);
  const tn = path.join(tmp, 'null'); if (A.null) fs.mkdirSync(tn);
  const te = path.join(tmp, 'nulledge'); if (A['null-edge']) fs.mkdirSync(te);
  const B = siteOf(A.base, tb), H = siteOf(A.head, th), N = A.null ? siteOf(A.null, tn) : null, NE = A['null-edge'] ? siteOf(A['null-edge'], te) : null;
  const browser = await launch(), sb = await serve(B.site), sh = await serve(H.site), sn = N ? await serve(N.site) : null, se = NE ? await serve(NE.site) : null;
  const png = (arm) => arm.page.evaluate(() => document.querySelector('canvas.sky').toDataURL('image/png'));
  const size = (arm, wh) => arm.page.setViewportSize({ width: wh[0], height: wh[1] });
  const settle = async (arm, w, h) => { for (let i = 0; i < 120; i++) { if (await arm.page.evaluate(([w, h]) => { const c = document.querySelector('canvas.sky'); return c.width === w && c.height === h; }, [w, h])) { await step(arm, 3); return; } await step(arm, 1); } throw new Error(`shimmer: the canvas never took ${w}x${h}`); };
  const dims = (u) => { const b = Buffer.from(u.split(',')[1], 'base64'); return b.readUInt32BE(16); };
  const T0 = Date.now(), say = (m) => console.error(`shimmer: ${((Date.now() - T0) / 1000).toFixed(0)} s ${m}`);
  const fly = async (url, seed, tag, want) => {
    let arm;
    for (let tries = 0; ; tries++) {
      arm = await openPage(browser, url, { vp: [SV[0], SV[1], 1], epoch: EPOCH, seeds: [seed] });
      if ((await stepToShow(arm)) < 0) throw new Error(`shimmer: ${tag} never showed`);
      if (want === undefined || arm.shownAt === want || tries >= 8) break;
      say(`${tag} showed at frame ${arm.shownAt}, base at ${want}: booted again`); await arm.ctx.close();
    }
    if (arm.frames > START) throw new Error(`shimmer: ${tag} showed at frame ${arm.frames}, after --start ${START}`);
    await step(arm, START - arm.frames);
    const out = [];
    for (let k = 0; k < pairs; k++) {
      await step(arm, every); await size(arm, [vw, vh]); await settle(arm, vw, vh);
      const a = await png(arm); await step(arm, GAP); const b = await png(arm); await size(arm, SV); await settle(arm, SV[0], SV[1]);
      const [wa, wb] = await Promise.all([a, b].map((u) => dims(u))); if (wa !== wb || wa !== vw) throw new Error(`shimmer: ${tag} pair ${k}: frames ${wa} and ${wb} px wide, want ${vw}`);
      out.push([a, b]);
    }
    const errs = arm.logs; await arm.ctx.close(); say(`${tag} flown (${pairs} pairs)`); return { out, errs, shownAt: arm.shownAt };
  };
  let worst = -Infinity;
  const rec = { base: A.base, head: A.head, null: A.null || null, nullEdge: A['null-edge'] || null, bands: CUT, bar: A.bar === undefined ? null : +A.bar, vp: A.vp, epoch: A.epoch, pairs, every, gap: GAP, edge: E, flights: [] };
  try {
    const page = await (await browser.newContext()).newPage();
    for (const seed of seeds) {
      const fb = await fly(sb.url, seed, `base seed ${seed}`), fh = await fly(sh.url, seed, `head seed ${seed}`, fb.shownAt), fn = sn ? await fly(sn.url, seed, `null seed ${seed}`, fb.shownAt) : null, fe = se ? await fly(se.url, seed, `edge null seed ${seed}`, fb.shownAt) : null;
      if (fn && fn.shownAt !== fb.shownAt) throw new Error(`shimmer: seed ${seed}: base showed at frame ${fb.shownAt}, null at ${fn.shownAt} (run alone, nothing else on the CPU)`);
      if (fe && fe.shownAt !== fb.shownAt) throw new Error(`shimmer: seed ${seed}: base showed at frame ${fb.shownAt}, edge null at ${fe.shownAt} (run alone, nothing else on the CPU)`);
      if (fb.shownAt !== fh.shownAt) throw new Error(`shimmer: seed ${seed}: base showed at frame ${fb.shownAt}, head at ${fh.shownAt}: the camera's flight starts at the show, so the arms would not see the same place (run alone, nothing else on the CPU)`);
      const per = [];
      for (let k = 0; k < pairs; k++) per.push(await page.evaluate(MEASURE, [fb.out[k][0], fb.out[k][1], fh.out[k][0], fh.out[k][1], E, CUT]));
      const bandSum = (ps) => [0, 1, 2].map((b) => ps.reduce((t, r) => ({ edge: t.edge + r.bands[b].edge, excess: t.excess + r.bands[b].excess }), { edge: 0, excess: 0 }));
      const bpc = (t) => 100 * t.excess / Math.max(t.edge, 1), bh = bandSum(per);
      if (seed === seeds[0]) { const save = (u, f) => fs.writeFileSync(path.join(A.out, f), Buffer.from(u.split(',')[1], 'base64')); save(fb.out[0][0], 'base.0.png'); save(fh.out[0][0], 'head.0.png'); save(fh.out[0][1], 'head.0b.png'); }
      const tot = per.reduce((s, r) => ({ edge: s.edge + r.edge, headStep: s.headStep + r.headStep, baseStep: s.baseStep + r.baseStep, excess: s.excess + r.excess }), { edge: 0, headStep: 0, baseStep: 0, excess: 0 });
      const over = per.filter((r) => r.edge && r.excess / r.edge > 0.001).length, pc = (t) => 100 * t.excess / Math.max(t.edge, 1);
      const fl = { seed, shownAt: [fb.shownAt, fh.shownAt], errors: [fb.errs, fh.errs], per, total: tot, pairsOverTenthPercent: over };
      let line = `seed ${seed}: edge px ${tot.edge}; stepping >2 levels: head ${(100 * tot.headStep / Math.max(tot.edge, 1)).toFixed(3)}%, base ${(100 * tot.baseStep / Math.max(tot.edge, 1)).toFixed(3)}%, excess ${pc(tot).toFixed(3)}%`;
      if (fn) {
        const pn = [];
        for (let k = 0; k < pairs; k++) pn.push(await page.evaluate(MEASURE, [fb.out[k][0], fb.out[k][1], fn.out[k][0], fn.out[k][1], E, CUT]));
        const tn = pn.reduce((s, r) => ({ edge: s.edge + r.edge, excess: s.excess + r.excess }), { edge: 0, excess: 0 }), d = pc(tot) - pc(tn), bn = bandSum(pn);
        Object.assign(fl, { nullPer: pn, nullTotal: tn, overNull: d });
        line += `; null's excess ${pc(tn).toFixed(3)}%; head over null ${d >= 0 ? '+' : ''}${d.toFixed(3)} points`;
        let be = null;
        if (fe) {
          const pe = [];
          for (let k = 0; k < pairs; k++) pe.push(await page.evaluate(MEASURE, [fb.out[k][0], fb.out[k][1], fe.out[k][0], fe.out[k][1], E, CUT]));
          be = bandSum(pe); fl.edgeNullPer = pe;
        }
        const bandD = [0, 1, 2].map((b) => bpc(bh[b]) - bpc(b === 2 && be ? be[b] : bn[b]));
        fl.bands = BN.map((nm, b) => ({ band: nm, head: bh[b], null: bn[b], edgeNull: be ? be[b] : null, over: bandD[b], against: b === 2 && be ? 'edge null' : 'null' }));
        worst = Math.max(worst, be ? Math.max(...bandD) : d);
        line += '\n  ' + BN.map((nm, b) => `${nm}: edge px ${bh[b].edge}, head ${bpc(bh[b]).toFixed(3)}%, null ${bpc(bn[b]).toFixed(3)}%${be ? `, edge null ${bpc(be[b]).toFixed(3)}%` : ''}; over the ${fl.bands[b].against} ${bandD[b] >= 0 ? '+' : ''}${bandD[b].toFixed(3)}`).join('\n  ');
      } else line += `; pairs with excess over 0.1% of their edge px: ${over} of ${pairs} (no --null: nothing judged)`;
      rec.flights.push(fl); console.log(line);
    }
    fs.writeFileSync(path.join(A.out, 'shimmer.json'), JSON.stringify(rec, null, 1) + '\n');
    if (N && A.bar !== undefined) { const ok = worst <= +A.bar; console.log(`shimmer: ${ok ? 'within' : 'over'} ${A.bar}% of the null${NE ? ' (near: of the edge null; middle and far: of the null)' : ''} (worst ${NE ? 'band' : 'seed'} ${worst >= 0 ? '+' : ''}${worst.toFixed(3)} points)`); if (!ok) process.exitCode = 1; }
  } finally {
    await sb.close(); await sh.close(); if (sn) await sn.close(); if (se) await se.close(); await browser.close();
    for (const a of [B, H, N, NE].filter(Boolean)) execFileSync('git', ['worktree', 'remove', '--force', a.wt], { cwd: ROOT, stdio: 'ignore' });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
