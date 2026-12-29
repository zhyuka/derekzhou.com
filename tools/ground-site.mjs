import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';

export const TOL = { h: 0.05, w: 1e-5 };

export const HOOK = `
  /* (tools/ground-site.mjs, this copy only, never served) the camera's ground at points, by the world's probe, and the sea's weight */
  self.__GROUND = function (xz) {
    var V = SIM.V; if (!V || !READY || !shown) return null;
    var k, m = xz.length / 2, pts = new Float32Array(xz), J = probeJob(V, pts, m, 1, true), w = [];
    for (k = 0; k < m; k++) w.push(kitAt(pts[2 * k], pts[2 * k + 1]).wC);
    return { h: Array.from(J.h), w: w, seaLo: SEA_LO, rise: RISE, renderer: EXT.renderer };
  };
`;

export function hookedSite(root, out, hook = HOOK, edit = (w) => w, readable = false) {
  const site = path.join(out, 'site'), node = (...a) => execFileSync(process.execPath, a, { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] });
  node(path.join(root, 'tools/build.mjs'), '--plain', site);
  node(path.join(root, 'tools/parts.mjs'), 'assemble', ...(readable ? [] : ['--min-glsl']), path.join(root, 'src'), path.join(out, 'ship'));
  const world = edit(fs.readFileSync(path.join(out, 'ship', 'world.js'), 'utf8')), end = world.lastIndexOf('})();');
  if (end < 0) throw new Error('ground-site: the world script\'s end not found');
  fs.writeFileSync(path.join(site, 'world.js'), world.slice(0, end) + hook + world.slice(end));
  return site;
}

export function points(meta, step) {
  const idx = [], xz = [];
  for (let j = 0; j < meta.n; j += step) for (let i = 0; i < meta.n; i += step) { idx.push(j * meta.n + i); xz.push(meta.x0 + i * meta.cell, meta.z0 + j * meta.cell); }
  return { idx, xz };
}

export function measure(meta, all, idx, got, tol = TOL) {
  const N = meta.n * meta.n; let dh = 0, dw = 0, off = 0, worst = null;
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k], a = Math.abs(got.h[k] - all[i]), b = Math.abs(got.w[k] - all[N + i]);
    if (!(a <= tol.h) || !(b <= tol.w)) { off++; if (!worst || a > worst.dh) worst = { x: meta.x0 + (i % meta.n) * meta.cell, z: meta.z0 + Math.floor(i / meta.n) * meta.cell, recorded: all[i], now: got.h[k], dh: a }; }
    if (a > dh || a !== a) dh = a; if (b > dw || b !== b) dw = b;
  }
  return { n: idx.length, dh, dw, off, worst };
}
