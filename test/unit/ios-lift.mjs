// test/unit/ios-lift.mjs: tools/ios/device/lift.mjs, the iPhone lab's reader of BootTests' "DZLAB <visit> <ms> <text>"
// lines, reads a log whatever its line ends. Test Lab's xcodebuild_output.log ends them CRLF, and the first real-iPhone
// run (51471075487, 2026-12-24) lost all 286 to a \r its (.*)$ would not cross.
// plant: {"file": "tools/ios/device/lift.mjs", "find": "split(/\\r\\n|\\r|\\n/)", "with": "split('\\n')", "why": "a CRLF log (Test Lab's) read as no DZLAB lines at all"}
import { test, assert, fs, path, ROOT } from '../unit-lib.mjs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const LIFT = path.join(ROOT, 'tools', 'ios', 'device', 'lift.mjs');
function lift(text) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lift-')), log = path.join(d, 'x.log'), out = path.join(d, 'out');
  fs.writeFileSync(log, text);
  const said = execFileSync(process.execPath, [LIFT, log, out], { encoding: 'utf8' }).trim();
  const files = fs.existsSync(out) ? Object.fromEntries(fs.readdirSync(out).map((f) => [f, fs.readFileSync(path.join(out, f), 'utf8')])) : {};
  return { said, files };
}
const LINES = ['2026-12-24 00:34:16 LabHost DZLAB cold 0 visit https://derekzhou.com/', 'noise', 'DZLAB cold 916 nav finished', 'DZLAB clip 484 dz "{\\"t\\":1}"'];

test('ios lift: the same visits from LF, CRLF and CR logs', () => {
  const want = lift(LINES.join('\n'));
  assert.equal(want.said, 'cold: 2 lines, clip: 1 lines');
  assert.equal(want.files['wv-cold.txt'], '0 ms  visit https://derekzhou.com/\n916 ms  nav finished\n');
  for (const eol of ['\r\n', '\r']) assert.deepEqual(lift(LINES.join(eol) + eol), want, JSON.stringify(eol) + ' line ends');
});

test('ios lift: a log with no lines says so', () => {
  assert.equal(lift('nothing here\r\n').said, 'no DZLAB lines');
});
