import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIR = path.join(ROOT, 'test', 'golden', 'ground');
export const RERECORD = 'node tools/gpu/record-ground.mjs on the 4090';
export function loadGround(seed) {
  const jf = path.join(DIR, seed + '.json'), bf = path.join(DIR, seed + '.bin');
  if (!fs.existsSync(jf) || !fs.existsSync(bf)) throw new Error(`no recorded ground for seed ${seed} (${path.relative(ROOT, jf)}): ${RERECORD} --seed ${seed}`);
  const meta = JSON.parse(fs.readFileSync(jf, 'utf8'));
  const b = fs.readFileSync(bf), all = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), N = meta.n * meta.n;
  const H = all.subarray(0, N), W = all.subarray(N, 2 * N);
  const at = (A, x, z) => {
    const fx = Math.min(Math.max((x - meta.x0) / meta.cell, 0), meta.n - 1.000001), fz = Math.min(Math.max((z - meta.z0) / meta.cell, 0), meta.n - 1.000001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = meta.n;
    return (A[j * n + i] * (1 - u) + A[j * n + i + 1] * u) * (1 - v) + (A[(j + 1) * n + i] * (1 - u) + A[(j + 1) * n + i + 1] * u) * v;
  };
  return { meta, groundAt: (x, z) => at(H, x, z), seaW: (x, z) => at(W, x, z), seaLv: (x, z) => meta.seaLo + meta.rise * at(W, x, z),
    inside: (x, z) => x >= meta.x0 && z >= meta.z0 && x <= meta.x0 + (meta.n - 1) * meta.cell && z <= meta.z0 + (meta.n - 1) * meta.cell };
}
