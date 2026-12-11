// birds-cpu-probe.mjs (one-off, never merged; CI lane, the hub's 16:43Z order): each 35-birds test's CPU seconds at
// main (768cef14), for the parts' deal. A part runs its ~20 tests side by side on a 4-core runner, so under that
// sharing its wall is about its tests' summed CPU over 4, whatever the longest; this measures that CPU: each test of
// this runner's part, as 35-birds.sh runs it (its own node --test process, full visits), 4 at a time, bash's time
// round it (user and sys, children included). One line a test: CPU <user+sys> <wall> <exit> <file> <name>.
import { spawn, execFileSync } from 'node:child_process';
const [part, parts] = process.argv[2].split('/').map(Number);
const FILES = ['test/birds.mjs', 'test/birds-motion.mjs', 'test/birds-flock.mjs', 'test/birds-wind.mjs', 'test/birds-population.mjs'];
const mine = execFileSync('node', ['tools/checks/lib/birds-parts.mjs', String(part), String(parts), ...FILES], { encoding: 'utf8' })
  .split('\n').filter((l) => l.includes('\t')).map((l) => l.split('\t'));
// (the clock test, "slow phone", runs alone after the rest in part 0: it is listed too, and run here alone at the end)
const pat = (n) => '^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
const one = ([f, n]) => new Promise((res) => {
  const p = spawn('bash', ['-c', 'TIMEFORMAT="%R %U %S"; { time node --test --test-reporter=tap --test-name-pattern="$1" "$2" > /dev/null 2>&1; } 2>&1; echo "rc $?"', '_', pat(n), f]);
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.on('close', () => {
    const [w, u, s] = (out.match(/^([\d.]+) ([\d.]+) ([\d.]+)$/m) || [0, 0, 0, 0]).slice(1).map(Number), rc = (out.match(/^rc (\d+)$/m) || [0, '?'])[1];
    console.log(['CPU', (u + s).toFixed(1), w.toFixed(1), rc, f, n].join('\t')); res();
  });
});
const slow = mine.filter(([, n]) => /slow phone/.test(n)), rest = mine.filter(([, n]) => !/slow phone/.test(n));
const queue = rest.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
for (const t of slow) await one(t);
console.log(`part ${part}/${parts}: ${mine.length} tests`);
