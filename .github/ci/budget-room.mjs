import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export function budgetsOf(sh) {
  const m = /const BUDGET = \{([\s\S]*?)\n\};/.exec(sh); if (!m) throw new Error('budget-room: BUDGET not found in the load budget check');
  const out = {};
  for (const l of m[1].matchAll(/^\s*'([^']+)':\s*([\d.]+)\s*\*\s*K\b/gm)) out[l[1]] = Math.round(+l[2] * 1024);
  return out;
}
export const brotli = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }).length;
export function room(build, sh, baseBuild = null) {
  const out = {};
  for (const [p, line] of Object.entries(budgetsOf(sh))) {
    if (!/^\/[\w.-]+\.js$/.test(p)) continue;
    const f = path.join(build, p.slice(1)); if (!fs.existsSync(f)) continue;
    const b = baseBuild && path.join(baseBuild, p.slice(1));
    out[p] = { size: brotli(fs.readFileSync(f)), line };
    if (b) out[p].base = fs.existsSync(b) ? brotli(fs.readFileSync(b)) : 0;
  }
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const a = process.argv.slice(2), i = a.indexOf('--check'), sh = i >= 0 ? a.splice(i, 2)[1] : 'tools/checks/36-load-budget.sh';
  process.stdout.write(JSON.stringify(room(a[0], fs.readFileSync(sh, 'utf8'), a[1] || null)) + '\n');
}
