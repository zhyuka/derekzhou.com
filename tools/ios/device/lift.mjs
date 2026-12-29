import fs from 'node:fs';
import path from 'node:path';
const [LOG, OUT] = process.argv.slice(2);
if (!LOG || !OUT) { console.error('usage: lift.mjs LOG OUT'); process.exit(2); }
const by = {};
let warm = '';
for (const l of fs.readFileSync(LOG, 'utf8').split(/\r\n|\r|\n/)) {
  const m = /DZLAB (\S+) (\d+) (.*)$/.exec(l); if (!m) continue;
  if (m[1] === 'warm') { warm = `; the warm-up ${m[2]} ms (${m[3]})`; continue; }
  (by[m[1]] = by[m[1]] || []).push(`${m[2]} ms  ${m[3]}`);
}
fs.mkdirSync(OUT, { recursive: true });
for (const [v, ls] of Object.entries(by)) fs.writeFileSync(path.join(OUT, `wv-${v}.txt`), ls.join('\n') + '\n');
console.log((Object.entries(by).map(([v, ls]) => `${v}: ${ls.length} lines`).join(', ') || 'no DZLAB lines') + warm);
