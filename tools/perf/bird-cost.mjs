import os from 'node:os';
import { makeSim } from '../birds/sim.mjs';
import { SCENES } from '../../test/birds-scenes.mjs';

const N = 4096, A = new Float64Array(N * 3), B = new Float32Array(N * 4), O = Array.from({ length: 64 }, (_, i) => ({ x: i, y: 1 - i, z: 0.5 * i, k: i & 3, a: [i, 2, 3] }));
export function kernel() {
  let s = 0.5;
  for (let i = 0; i < N; i++) {
    const o = O[i & 63], x = A[3 * i] + o.x * 0.01, y = A[3 * i + 1] + o.y * 0.02, z = A[3 * i + 2] + o.z;
    const l = Math.sqrt(x * x + y * y + z * z) + 1e-6, a = Math.atan2(y, x), c = Math.cos(a + s * 1e-3), d = Math.sin(a);
    A[3 * i] = 0.9 * x / l + 0.1 * c; A[3 * i + 1] = 0.9 * y / l + 0.1 * d; A[3 * i + 2] = 0.9 * z / l;
    B[4 * i + o.k] = l; o.y += o.k === 1 ? 1e-9 : -1e-9; o.a[i % 3] = c; s = s * 0.5 + Math.exp(-l) + (l > 1 ? d : c) * 0.01;
  }
  return s;
}
const F = [], K = [], BATCH = 500;
for (const [size, seed] of [['390x844', 1], ['390x844', 2], ['390x844', 3], ['960x600', 1]]) {
  const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = {}; const sim = makeSim(sc.opt); sc.setup(sim);
  sim.run(20);
  for (let i = 0; i < 3000; i++) { let a = performance.now(); sim.step(); F.push(performance.now() - a); if (i % 10 === 0) { a = performance.now(); kernel(); K.push(performance.now() - a); } }
}
const low = (Q, n) => { const M = []; for (let i = 0; i + n <= Q.length; i += n) M.push(Q.slice(i, i + n).reduce((x, y) => x + y, 0) / n); return Math.min(...M); };
const b = low(F, BATCH), k = low(K, BATCH / 10);
console.log(`PROBE birds ${b.toFixed(4)} ms, kernel ${k.toFixed(4)} ms, ratio ${(b / k).toFixed(3)}, ${os.cpus()[0].model}, node ${process.version}`);
