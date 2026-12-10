// pre-veil.mjs URL: the ink birds over the still (PRE, src/world/497-pre-birds.js), on the gates' phone, checked.
//   node tools/pre-veil.mjs http://127.0.0.1:PORT/
// URL serves a --side twin (tools/gpu/twin.js --side, its still's preload put back) with dusk-9-hi-393x861's sidecar
// in assets/still/ (tools/checks/54-pre-veil.sh bakes it in the run). The gates' harness (paused clock, fixed entropy,
// SwiftShader); once PRE draws, the GPU's fences are held unsignalled (a slow phone: the boot's read-backs wait while
// the birds fly) for 3 s, a frame every 96 ms, then let go and the world steps to its show. Fails on:
//   (a) a veil: with the canvas shown against hidden (one PRE frame, the loop held), any page pixel off a bird or its
//       halo (the canvas's own pixels, 2 px about them) more than one step from the still's ("never darken the
//       background": nothing over the still but the birds), or a canvas that writes over more than 5% of the page;
//   (b) a bird frozen mid-air: two 96 ms frames in a row the same while PRE draws (the hub, 2026-12-10);
//   no PRE at all (no sidecar fetched, no bird drawn), or no show once the fences are let go.
import zlib from 'node:zlib';
import { launch, openPage, step, capture } from '../.github/ci/harness.mjs';

const URL0 = process.argv[2], EPOCH = Date.parse('2026-12-10T20:00:00Z');   // (dusk in UTC; the harness's entropy picks opening 9)
if (!URL0) { console.error('usage: pre-veil.mjs URL'); process.exit(2); }

// a PNG (Playwright's screenshots: 8-bit RGB or RGBA, not interlaced) to RGB rows
function png(buf) {
  let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < buf.length) {
    const n = buf.readUInt32BE(o), t = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12] !== 0) throw new Error('png: not 8-bit or interlaced'); }
    else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break;
    o += 12 + n;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error('png: colour type ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), st = w * bpp, out = new Uint8Array(w * h * 3), prev = new Uint8Array(st), cur = new Uint8Array(st);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], r = raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1));
    for (let i = 0; i < st; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = r[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) out[(y * w + x) * 3 + k] = cur[x * bpp + k];
    prev.set(cur);
  }
  return { w, h, px: out };
}

const b = await launch();
let fail = 0;
try {
  const arm = await openPage(b, URL0, { vp: [390, 844, 2], mobile: true, epoch: EPOCH, seeds: [12345] });
  const cls = () => arm.page.evaluate(() => (document.querySelector('canvas.sky') || {}).className || '');
  const still = await arm.page.evaluate(() => document.documentElement.style.getPropertyValue('--still'));
  await arm.page.evaluate(() => { const G = WebGL2RenderingContext.prototype, gs = G.getSyncParameter, cw = G.clientWaitSync; window.__hold = false;
    G.getSyncParameter = function (s, p) { return window.__hold && p === 0x9114 ? 0x9118 : gs.call(this, s, p); };
    G.clientWaitSync = function (s, f, t) { return window.__hold ? 0x911B : cw.call(this, s, f, t); }; });
  let n = 0; while (!/\bpre\b/.test(await cls()) && !/\bon\b/.test(await cls()) && n++ < 600) await step(arm, 1);
  const preAt = arm.frames;
  if (!/\bpre\b/.test(await cls())) { console.log(`pre-veil: FAIL no PRE (still ${still || 'none'}; ${/\bon\b/.test(await cls()) ? 'the world showed first' : 'none in 600 frames'})`); fail = 1; }
  else {
    await arm.page.evaluate(() => { window.__hold = true; });
    let prev = null, same = 0, drawn = 0;
    for (let i = 0; i <= 31; i++) {
      if (i) await step(arm, 6);
      const c = await capture(arm, { pixels: true }), d = Buffer.from(c.rgba, 'base64');
      let a = 0; for (let j = 3; j < d.length; j += 4) if (d[j]) a++;
      if (a) drawn++;
      if (i && /\bpre\b/.test(await cls()) && c.frame === prev) same++;
      prev = c.frame;
    }
    // (a) the veil: one PRE frame, the loop held (no frame between the two shots), the canvas shown and hidden
    const c = await capture(arm, { pixels: true }), d = Buffer.from(c.rgba, 'base64'), cw = c.w, ch = c.h;
    const A = png(await arm.page.screenshot());
    await arm.page.evaluate(() => { document.querySelector('canvas.sky').style.visibility = 'hidden'; });
    const B = png(await arm.page.screenshot());
    await arm.page.evaluate(() => { document.querySelector('canvas.sky').style.visibility = ''; });
    const on = new Uint8Array(cw * ch), R = 2;   // the canvas's own pixels (ink or halo: any light it writes), 2 px about them
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const q = (y * cw + x) * 4; if (d[q] | d[q + 1] | d[q + 2] | d[q + 3]) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < cw && v < ch) on[v * cw + u] = 1; } }
    let cover = 0; for (let i = 0; i < on.length; i++) cover += on[i];
    const share = cover / on.length;   // (the birds and their halos: well under 1% of the page; a veil writes all of it)
    let diff = 0, off = 0, darker = 0;
    for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
      const i = (y * A.w + x) * 3, m = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2]));
      if (m <= 1) continue;
      diff++;
      const gx = Math.min(cw - 1, Math.floor(x * cw / A.w)), gy = ch - 1 - Math.min(ch - 1, Math.floor(y * ch / A.h));   // (GL rows from the bottom)
      if (!on[gy * cw + gx]) { off++; if (A.px[i] + A.px[i + 1] + A.px[i + 2] < B.px[i] + B.px[i + 1] + B.px[i + 2]) darker++; }
    }
    await arm.page.evaluate(() => { window.__hold = false; });
    let m = 0; while (!/\bon\b/.test(await cls()) && m++ < 600) await step(arm, 1);
    const shown = /\bon\b/.test(await cls()), left = /\bpre\b/.test(await cls());
    console.log(`pre-veil: phone 390x844 at 2, ${still}: PRE from frame ${preAt}; 32 frames 96 ms apart, ${drawn} with birds, ${same} the same as the one before; ` +
      `the canvas writes over ${(100 * share).toFixed(2)}% of the page (the birds, 2 px about them); shown against hidden: ${diff} of ${A.w * A.h} page pixels differ by more than a step, ${off} off the birds (${darker} darker); ` +
      `the show ${shown ? m + ' frames after the fences let go' : 'never'}${left ? ', PRE\'s class left on' : ''}`);
    if (share > 0.05) { console.log(`pre-veil: FAIL a veil: the canvas writes over ${(100 * share).toFixed(1)}% of the page (the birds and their halos: under 5%)`); fail = 1; }
    if (off) { console.log(`pre-veil: FAIL a veil: ${off} page pixels off the birds are not the still's (within one step)`); fail = 1; }
    if (same) { console.log(`pre-veil: FAIL a bird held: ${same} frame(s) the same as the one 96 ms before while PRE draws`); fail = 1; }
    if (drawn < 24) { console.log(`pre-veil: FAIL birds in only ${drawn} of 32 PRE frames`); fail = 1; }
    if (!shown || left) { console.log('pre-veil: FAIL ' + (!shown ? 'no show once the fences were let go' : 'PRE\'s class still on after the show')); fail = 1; }
    const errs = arm.logs.filter((l) => !/Failed to load resource: the server responded with a status of 404/.test(l));   // (the still's picture: not baked here)
    if (errs.length) { console.log('pre-veil: FAIL page errors: ' + errs.slice(0, 3).join(' | ')); fail = 1; }
  }
} finally { await b.close(); }
if (!fail) console.log('pre-veil: ok');
process.exit(fail);
