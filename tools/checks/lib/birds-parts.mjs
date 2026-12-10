// birds-parts.mjs: which of 35-birds' parts runs each test (CI lane, 2026-12-10; the hub: the gate's p90). Before, a
// test's place in the list chose its part (k % parts): part 2 held both the facing test (625 s in its part, 396 s
// alone) and afterglow's first minute (478 s), and took 632 s locally, 696-706 s on main's gates. Now the tests are
// dealt longest first, each to the part with the least so far, by tools/checks/birds-seconds.json (a test not there
// counts 30 s; ties by name), so every part computes the same split, every test runs in exactly one part, and the
// longest share theirs with the least. The clock test (a slow phone's) stays out of the dealing: part 0 runs it alone.
//   node tools/checks/lib/birds-parts.mjs PART PARTS FILE...   prints FILE<TAB>NAME for each of PART's tests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_S = 30;
export function testsOf(file) {
  return [...fs.readFileSync(file, 'utf8').matchAll(/^test\('((?:[^'\\]|\\.)*)'/gm)].map((m) => m[1].replace(/\\(.)/g, '$1'));
}
// tests: [{ file, name }]; seconds: { name: s }; returns an array of part indices, one per test, in the tests' order
export function deal(tests, seconds, parts) {
  const s = (t) => (typeof seconds[t.name] === 'number' ? seconds[t.name] : DEFAULT_S);
  const order = tests.map((t, i) => i).sort((a, b) => s(tests[b]) - s(tests[a]) || (tests[a].name < tests[b].name ? -1 : tests[a].name > tests[b].name ? 1 : a - b));
  const load = Array(parts).fill(0), at = Array(tests.length);
  for (const i of order) { const k = load.indexOf(Math.min(...load)); at[i] = k; load[k] += s(tests[i]); }
  return at;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [part, parts, ...files] = process.argv.slice(2), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  const seconds = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/checks/birds-seconds.json'), 'utf8')).seconds;
  const tests = files.flatMap((file) => testsOf(file).filter((name) => !/slow phone/.test(name)).map((name) => ({ file, name })));
  const at = deal(tests, seconds, +parts);
  for (let i = 0; i < tests.length; i++) if (at[i] === +part) console.log(tests[i].file + '\t' + tests[i].name);
}
