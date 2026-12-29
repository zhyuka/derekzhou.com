import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = process.argv.includes('--hook');
const t0 = Date.now(), fails = [], oks = [];
const ok = (m) => oks.push(m), fail = (m) => fails.push(m);

if (HOOK) {
  let input = {}; try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
  if (input.stop_hook_active) process.exit(0);
  let changed = '';
  try { changed = execFileSync('git', ['status', '--porcelain', '--', 'src', 'site', 'tools', 'test', 'RULES.json', '.claude', '.github'], { cwd: ROOT, encoding: 'utf8' }); } catch { process.exit(0); }
  if (!changed.trim()) process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'quick-'));
try {
  const dev = path.join(tmp, 'src'), ship = path.join(tmp, 'ship');
  for (const [args, dir] of [[['assemble', 'src', dev], dev], [['assemble', '--ship', 'src', ship], ship]]) {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'parts.mjs'), ...args], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) fail('tools/parts.mjs ' + args.slice(0, -2).join(' ') + ' src: ' + (r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | '));
    else ok('src/ assembles (' + (args[1] === '--ship' ? 'shipped' : 'dev') + ' build: ' + fs.readdirSync(dir).filter((n) => n.endsWith('.js')).length + ' scripts)');
  }
  const parse = (file, text) => { try { new vm.Script(text, { filename: file }); return true; } catch (e) { fail(file + ': ' + e.message); return false; } };
  let n = 0;
  for (const [d, label] of [[dev, 'the dev build'], [ship, 'the shipped build']]) if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (f.endsWith('.js')) { n++; parse(label + ' ' + f + ' (src/ assembled)', fs.readFileSync(path.join(d, f), 'utf8')); }
  for (const d of ['site', 'src/birds/model']) { const p = path.join(ROOT, d); if (fs.existsSync(p)) for (const f of fs.readdirSync(p)) if (f.endsWith('.js')) { n++; parse(d + '/' + f, fs.readFileSync(path.join(p, f), 'utf8')); } }
  ok(n + ' scripts parse');
  const wp = path.join(dev, 'world.js');
  if (fs.existsSync(wp)) {
    const { makePlan, workerName } = await import(new URL('./plan.mjs', import.meta.url));
    const world = fs.readFileSync(wp, 'utf8'), name = workerName(world);
    if (name) { try { const r = makePlan(world, name); if (parse(name, r.text)) ok('the plan\'s worker is made (stamp ' + r.stamp + ' = the world\'s PW_V)'); } catch (e) { fail(e.message); } }
  }
  const built = fs.existsSync(ship) ? fs.readdirSync(ship).filter((f) => f.endsWith('.js')) : [];
  if (fs.existsSync(wp)) { const m = fs.readFileSync(wp, 'utf8').match(/new Worker\((['"])\/(plan[^'"]*\.js)\1\)/); if (m) built.push(m[2]); }
  const committed = built.filter((f) => fs.existsSync(path.join(ROOT, 'site', f)));
  if (committed.length) fail('site/ holds built files (git rm them; their sources are in src/): ' + committed.join(', '));
  else ok('site/ holds none of the ' + built.length + ' built files');
  {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'dup-names.mjs')], { cwd: ROOT, encoding: 'utf8' });
    const out = (r.stdout || '') + (r.stderr || '');
    if (r.status !== 0) fail('a name declared twice in one scope (tools/dup-names.mjs): ' + out.split('\n').filter((l) => /::error::/.test(l)).map((l) => l.replace('::error::', '')).slice(0, 5).join(' | '));
    else ok(out.trim().split('\n').pop());
  }
  {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'checks', 'lib', 'citations.mjs'), ROOT], { cwd: ROOT, encoding: 'utf8' });
    const out = (r.stdout || '') + (r.stderr || '');
    if (r.status !== 0) fail('author-style citations (tools/checks/lib/citations.mjs): ' + out.split('\n').filter((l) => /::error::/.test(l)).map((l) => l.replace('::error::', '')).slice(0, 5).join(' | ') + ' (' + out.trim().split('\n').pop() + ')');
    else ok(out.trim().split('\n').pop());
  }
  {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'checks', 'nocomments.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
    const out = ((r.stdout || '') + (r.stderr || '')).trim();
    if (r.status !== 0) fail('a comment in the code (no-comments; node tools/checks/nocomments.mjs --strip takes them out): ' + out.split('\n').filter((l) => /::error/.test(l)).map((l) => l.replace(/^::error file=([^,]+),line=(\d+)::/, '$1:$2 ').replace(/^::error::/, '')).slice(0, 5).join(' | '));
    else ok(out.split('\n').pop());
  }
  {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'work.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
    const out = ((r.stdout || '') + (r.stderr || '')).trim();
    if (r.status !== 0) fail('/work\'s projects (tools/work.mjs --check): ' + out.split('\n').slice(0, 6).join(' | '));
    else ok(out.split('\n').pop());
  }
  const jl = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', '*.json'], { cwd: ROOT, encoding: 'utf8' });
  const need = ['RULES.json', '.claude/settings.json', 'package.json', '.github/ci/areas.json', 'src/work/projects.json'];
  const jsons = [...new Set(need.concat(jl.status === 0 ? jl.stdout.split('\0').filter((f) => f && fs.existsSync(path.join(ROOT, f))) : []))];
  for (const j of jsons) try { JSON.parse(fs.readFileSync(path.join(ROOT, j), 'utf8')); } catch (e) { fail(j + ' does not parse: ' + e.message); }
  if (jl.status !== 0) fail('the JSON files could not be listed: ' + (jl.stderr || String(jl.error)).trim());
  ok(jsons.length + ' JSON files parse');
  const py = spawnSync(process.platform === 'win32' ? 'python' : 'python3', [path.join('tools', 'checks', 'lib', 'rules_check.py')], { cwd: ROOT, encoding: 'utf8' });
  if (py.error) ok('rules_check.py skipped (no python)');
  else if (py.status !== 0) fail('RULES.json: ' + (py.stdout + py.stderr).trim().split('\n').filter((l) => /error|fail/i.test(l)).slice(0, 5).join(' | '));
  else ok((py.stdout.trim().split('\n').pop() || 'RULES.json checked'));
  const pys = (process.platform === 'win32' ? ['python', 'py'] : ['python3', '/usr/bin/python3']).filter((x) => { const r = spawnSync(x, ['-c', 'import yaml'], { encoding: 'utf8' }); return !r.error && r.status === 0; });
  if (!pys.length) ok('the workflows\' YAML not read (no python with PyYAML here; CI reads it: 55-workflows-yaml)');
  else {
    const wy = spawnSync(pys[0], [path.join('tools', 'checks', 'lib', 'workflows_yaml.py')], { cwd: ROOT, encoding: 'utf8' });
    if (wy.status !== 0) fail('.github: ' + ((wy.stdout + wy.stderr).trim().split('\n').filter(Boolean).slice(0, 5).map((l) => l.replace(/^::error::/, '')).join(' | ') || 'workflows_yaml.py failed'));
    else ok(wy.stdout.trim().split('\n').pop());
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const took = ((Date.now() - t0) / 1000).toFixed(1) + ' s';
if (!fails.length) { if (!HOOK) { for (const m of oks) console.log('ok   ' + m); console.log('check:quick: ok (' + took + ')'); } process.exit(0); }
const report = fails.map((m) => 'FAIL ' + m).join('\n') + '\ncheck:quick: ' + fails.length + ' failed (' + took + '); the full checks: npm run check (tools/check.mjs)';
if (HOOK) { process.stderr.write(report + '\n'); process.exit(2); }
for (const m of oks) console.log('ok   ' + m); console.log(report); process.exit(1);
