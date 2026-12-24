// tools/ios/device/lift.mjs LOG OUTDIR: the "DZLAB <visit> <ms> <text>" lines of BootTests' log, one file a visit
// (OUTDIR/wv-<visit>.txt, "<ms> ms  <text>"), as tools/android/summary.mjs reads them
import fs from 'node:fs';
import path from 'node:path';
const [LOG, OUT] = process.argv.slice(2);
const by = {};
for (const l of fs.readFileSync(LOG, 'utf8').split(/\r\n|\r|\n/)) {   // (Test Lab's xcodebuild_output.log ends its lines CRLF: a \r stopped (.*)$, 2026-12-24)
  const m = /DZLAB (\S+) (\d+) (.*)$/.exec(l); if (!m) continue;
  (by[m[1]] = by[m[1]] || []).push(`${m[2]} ms  ${m[3]}`);
}
fs.mkdirSync(OUT, { recursive: true });
for (const [v, ls] of Object.entries(by)) fs.writeFileSync(path.join(OUT, `wv-${v}.txt`), ls.join('\n') + '\n');
console.log(Object.entries(by).map(([v, ls]) => `${v}: ${ls.length} lines`).join(', ') || 'no DZLAB lines');
