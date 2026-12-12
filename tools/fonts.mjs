// fonts.mjs: the served fonts re-cut to the letters the pages show, and renamed (2026-12-02, for /work's projects: their
// words may bring letters no page has shown yet). The fonts are cut to the pages' letters (tools/fontglyphs.mjs) and
// cached immutable, so a cut whose bytes change takes a new name, .subN to .subN+1, and every reference to it changes in
// the same commit (changed-bytes-new-name).
//   npm run fonts              re-cut each font that lacks a letter the pages show (CI's check "Every letter the pages
//                              show is in its font" names this command; npm run work runs it when /work gains a letter),
//                              write it under its next name, point every tracked file at that name, remove the old file
//   npm run fonts -- --all     re-cut both, whatever they hold (a new source face; letters the pages no longer show)
//   npm run fonts -- --dry     say what it would do; change nothing
// The cut is subset-fonts.sh's (Geist instanced to wght 400-500, then both subset with its options), with
// python3's fonttools and brotli: python3 -m pip install fonttools==4.69.1 brotli==1.2.1 (the versions this was made
// with; the Geist Mono cut of 2026-11-07 comes out of it byte for byte). Everything a re-cut changes is in site/ and the files that name
// the fonts: commit them together. A re-cut grows the font by about 120 B a letter (Geist) and 70 B (Geist Mono); the
// load budget grows with the letters the pages show (tools/checks/36-load-budget.sh).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FONTS, letters, cmap } from './fontglyphs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
export const INSTALL = 'python3 -m pip install fonttools==4.69.1 brotli==1.2.1';
const SUBSET = ['--flavor=woff2', '--layout-features=kern,liga,calt', '--name-IDs=0,1,2,3,4,5,6,13,14'];
const INSTANCE = `
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
f = TTFont(sys.argv[1], recalcTimestamp=False)   # (the source's own head.modified kept: the same letters cut again are the same bytes)
f.flavor = None
instancer.instantiateVariableFont(f, {'wght': (400, 500)}).save(sys.argv[2])
`;

export function nextName(cut) {
  const m = /^(.*\.sub)(\d+)(\.woff2)$/.exec(cut);
  if (!m) throw new Error(`${cut}: a served font is named NAME.subN.woff2`);
  return m[1] + (Number(m[2]) + 1) + m[3];
}

// each font: the letters the pages show in its role, the ones its cut lacks (and its full face has), whether to re-cut
export function plan(all = false, site = SITE) {
  return FONTS.map((f) => {
    const want = letters(f.role, site), full = cmap(path.join(site, f.full)), cut = cmap(path.join(site, f.cut));
    const missing = want.filter((c) => full.has(c) && !cut.has(c));
    return Object.assign({}, f, { want: want.filter((c) => full.has(c)), missing, recut: all || missing.length > 0 });
  });
}

function python(args) {
  const r = spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`python3 ${args[0] === '-c' ? '-c ...' : args.join(' ')}: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' | ')}`);
}

// the font cut to its letters (and space), written to out
function cutTo(f, out) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fonts-'));
  try {
    let src = path.join(SITE, f.full);
    if (f.role === 'sans') { const ttf = path.join(tmp, 'instanced.ttf'); python(['-c', INSTANCE, src, ttf]); src = ttf; }
    python(['-m', 'fontTools.subset', src, ...SUBSET, '--text=' + String.fromCodePoint(...f.want) + ' ', '--output-file=' + out]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// every tracked text file that names the old file by its stem, pointed at the new one
function repoint(oldStem, newStem) {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  const changed = [];
  for (const f of files) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) continue;
    const b = fs.readFileSync(p);
    if (b.includes(0) || !b.includes(oldStem)) continue;   // (a binary, or a file that does not name it)
    fs.writeFileSync(p, b.toString('utf8').split(oldStem).join(newStem));
    changed.push(f);
  }
  return changed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), dry = a.includes('--dry');
  const todo = plan(a.includes('--all')).filter((f) => f.recut);
  if (!todo.length) { console.log('fonts: every letter the pages show is in its font; nothing to re-cut'); process.exit(0); }
  const ok = spawnSync('python3', ['-c', 'import fontTools.subset, fontTools.varLib.instancer, brotli'], { encoding: 'utf8' });
  if (ok.status !== 0) { console.error(`fonts: python3 needs fonttools and brotli to cut the fonts. Run:\n  ${INSTALL}\nthen run this again.`); process.exit(2); }
  for (const f of todo) {
    const name = path.basename(f.cut), next = nextName(name), dir = path.join(SITE, path.dirname(f.cut));
    const why = f.missing.length ? `it lacks ${f.missing.map((c) => JSON.stringify(String.fromCodePoint(c))).join(' ')}` : 'asked (--all)';
    if (dry) { console.log(`fonts: would re-cut ${name} to ${f.want.length} letters (${why}) as ${next}`); continue; }
    const out = path.join(dir, next);
    cutTo(f, out);
    const have = cmap(out), still = f.want.filter((c) => !have.has(c));
    if (still.length) { fs.rmSync(out); console.error(`fonts: the new cut of ${name} still lacks ${still.length} letter(s); nothing changed`); process.exit(1); }
    if (fs.readFileSync(out).equals(fs.readFileSync(path.join(dir, name)))) { fs.rmSync(out); console.log(`fonts: ${name} re-cut to the same bytes; kept`); continue; }
    const files = repoint(name.replace(/\.woff2$/, ''), next.replace(/\.woff2$/, ''));
    fs.rmSync(path.join(dir, name));
    console.log(`fonts: ${name} (${why}) -> ${next}, ${fs.statSync(out).size} B for ${f.want.length} letters; repointed ${files.length} file(s): ${files.join(', ')}`);
  }
  if (!dry) console.log('fonts: done. Commit the new font, the old one\'s removal and the repointed files together (git add -A site/assets/fonts and the files above)');
}
