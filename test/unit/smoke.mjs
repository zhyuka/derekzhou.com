import { test, assert, fs, path, ROOT, TMP } from '../unit-lib.mjs';

const { challenged, said } = await import(new URL('../../.github/ci/cf-challenge.mjs', import.meta.url));
const CSP = "default-src 'self'; script-src 'self'";
const H = (o) => new Headers(o);

test('smoke: Cloudflare\'s challenge is told from the site\'s answer', () => {
  assert.equal(challenged({ status: 403, headers: H({ 'cf-mitigated': 'challenge', server: 'cloudflare' }) }, CSP), true, 'cf-mitigated: challenge');
  const PAGE = '<!DOCTYPE html><title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/h/g/orchestrate/chl_page/v1"></script>';
  assert.equal(challenged({ status: 403, headers: H({ server: 'cloudflare', 'cf-ray': '8f00-SJC' }), body: Buffer.from(PAGE) }, CSP), true, 'Cloudflare\'s challenge page with its marker missing');
  assert.equal(challenged({ status: 403, headers: { 'cf-mitigated': 'challenge' } }, CSP), true, 'a plain object of headers is read too');
  assert.equal(challenged({ status: 403, headers: H({ server: 'cloudflare' }), body: 'Sorry, you have been blocked' }, CSP), false, 'a WAF block');
  assert.equal(challenged({ status: 403, headers: H({ server: 'cloudflare', 'cf-mitigated': 'block' }) }, CSP), false, 'cf-mitigated has one challenge value, "challenge"');
  assert.equal(challenged({ status: 403, headers: H({ server: 'cloudflare' }), body: 'Forbidden. Access denied.' }, CSP), false, 'an Access denial or an edge 403');
  assert.equal(challenged({ status: 200, headers: H({ server: 'cloudflare', 'content-security-policy': CSP }) }, CSP), false, 'the page itself');
  assert.equal(challenged({ status: 200, headers: H({ server: 'cloudflare' }) }, CSP), false, 'a 200 with the CSP missing is the site\'s fault: it fails');
  assert.equal(challenged({ status: 403, headers: H({ server: 'cloudflare', 'content-security-policy': CSP }) }, CSP), false, 'a 403 carrying the site\'s CSP is the site\'s');
  assert.equal(challenged({ status: 500, headers: H({ server: 'cloudflare' }) }, CSP), false, 'a 500 is a failure, not a challenge');
  assert.equal(challenged({ status: 404, headers: H({ server: 'cloudflare' }) }, CSP), false);
  assert.equal(challenged({ status: 403, headers: H({ server: 'nginx' }) }, CSP), false, 'a 403 from anything but Cloudflare');
  assert.equal(challenged({ status: 403, headers: H({ server: 'cloudflare', 'content-security-policy': CSP }), body: PAGE }, CSP), false, 'the site\'s CSP: the site\'s answer');
  assert.equal(challenged(null, CSP), false);
  assert.match(said({ headers: H({ 'cf-mitigated': 'challenge', server: 'cloudflare', 'cf-ray': 'abc' }) }), /cf-mitigated: challenge, server: cloudflare, cf-ray: abc/);
  assert.equal(said({ headers: H({}) }), 'no Cloudflare marker');
});

test('smoke: a challenged / is asked again, then a warning, never a failure; its checks skipped, the rest strict', () => {
  const src = fs.readFileSync(path.join(ROOT, '.github/ci/smoke.mjs'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(src, /for \(const s of \[15, 30, 60\]\)/, 'three more tries, with backoff');
  assert.match(src, /if \(homeChallenged\) warn\.push\(`\/ challenged by Cloudflare: can't tell/, 'still challenged: a warning');
  assert.match(src, /else \{\n\s+check\(home\.status === 200/, 'not challenged: / is held to 200 and the rest');
  assert.match(src, /process\.exit\(fail\.length \? 1 : 0\)/, 'only a failure fails the job (and so opens the issue)');
  assert.match(src, /if \(challenged\(x\)\) \{ warn\.push\(`\$\{p\} challenged by Cloudflare: can't tell/, 'a challenged private path is not "behind Access"');
  assert.match(src, /if \(challenged\(x\)\) warn\.push\(`\$\{p\} challenged by Cloudflare: can't tell whether it goes to \/work/, '/work.html and /work/: "can\'t tell", never ok');
  assert.match(src, /else if \(challenged\(notFound\)\) warn\.push/, 'the unknown path: the same classifier');
  assert.match(src, /warn\.length \? `passed, \*\*\$\{warn\.length\} can't tell\*\*`/, 'the summary never says plain "passed" over what it could not check');
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/post-deploy.yml'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(yml, /- name: Open an issue\n\s+if: failure\(\)/, 'the issue opens on a failure only');
});

test('smoke: the stored Brotli is what is served, byte for byte, never re-encoded by the zone', async () => {
  const os = await import('node:os'), zlib = await import('node:zlib'), { spawn } = await import('node:child_process');
  const { serve } = await import(new URL('../../.github/ci/serve.mjs', import.meta.url));
  const br = (s, q) => zlib.brotliCompressSync(Buffer.from(s), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: q } });
  const JS = 'var a = 1;\n'.repeat(400), SHA = 'a'.repeat(40);
  const site = (dir, bytes) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, '_headers'), '/w.0123abcd.js\n  Cache-Control: public, max-age=31536000, immutable\n  Content-Encoding: br\n');
    fs.writeFileSync(path.join(dir, 'build.txt'), SHA + '\n');
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>t</title><script src="/w.0123abcd.js"></script><a href="/work">Work</a>');
    fs.writeFileSync(path.join(dir, 'work'), '<!doctype html><title>work</title>');
    fs.writeFileSync(path.join(dir, '404.html'), '<!doctype html><title>404</title><h1>404</h1>');
    fs.writeFileSync(path.join(dir, 'w.0123abcd.js'), bytes);
  };
  const smoke = (url, dir) => new Promise((res) => {
    const c = spawn(process.execPath, [path.join(ROOT, '.github/ci/smoke.mjs'), '--url', url, '--site', dir, '--sha', SHA, '--timeout', '1', '--private', '/x'], { env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' } });
    let out = ''; c.stdout.on('data', (d) => (out += d)); c.on('close', () => res(out));
  });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-br-')), stored = path.join(tmp, 'stored'), live = path.join(tmp, 'live');
  site(stored, br(JS, 11));
  try {
    site(live, br(JS, 11));
    let s = await serve(live); let out = await smoke(s.url, stored); await s.close();
    assert.match(out, /^ok {3}\/w\.0123abcd\.js: the stored Brotli served as stored \(200, br, \d+ B\)$/m, out);
    assert.match(out, /^ok {3}\/work: 200, a page$/m, out);
    assert.match(out, /^ok {3}\/w\.0123abcd\.js: 200, immutable$/m, out);
    site(live, br(JS, 1));
    s = await serve(live); out = await smoke(s.url, stored); await s.close();
    assert.match(out, /^FAIL \/w\.0123abcd\.js: the stored Brotli served as stored \(200, br, \d+ B against \d+ B stored\)$/m, out);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const src = fs.readFileSync(path.join(ROOT, '.github/ci/smoke.mjs'), 'utf8');
  assert.match(src, /'accept-encoding': ENC/, 'every request offers br, as a browser does');
});

test('smoke: the set scripts, against a stand-in site: with sets, with none, a changed byte, a 404 that clears', async () => {
  const http = await import('node:http'), zlib = await import('node:zlib');
  const M = await import(new URL('../../.github/ci/smoke-sets.mjs', import.meta.url));
  const br = (t) => zlib.brotliCompressSync(Buffer.from(t, 'latin1'));
  const W0 = "var a='/assets/still/',b=/\\/assets\\/still\\/([a-z]+)\\.avif/,c=/\"(\\/assets\\/clip\\/[a-z]+)\"/;", H0 = "x('\"/assets/clip/'+k);var u='/assets/still/'+n;";
  const W1 = W0.replace("'/assets/still/'", "'/assets/still/56c1cba1/'").replace('\\/assets\\/still\\/', '\\/assets\\/still\\/56c1cba1\\/').replace('\\/assets\\/clip\\/', '\\/assets\\/clip\\/a7678ec0\\/');
  const H1 = H0.replace('/assets/clip/', '/assets/clip/a7678ec0/').replace('/assets/still/', '/assets/still/56c1cba1/');
  assert.equal(M.unset(W1), W0); assert.equal(M.unset(H1), H0); assert.equal(M.unset(W0), W0, 'no folder: unchanged');
  const mine = { 'world.11111111.js': br(W0), 'hour.22222222.js': br(H0) }, names = Object.keys(mine);
  let served = {}, misses = 0, doubles = 0;
  const srv = http.createServer((q, r) => {
    if (misses > 0 && q.url.startsWith('/world.')) { misses--; r.writeHead(404); return r.end(); }
    let b = served[q.url]; if (!b) { r.writeHead(404); return r.end(); }
    if (doubles > 0 && q.url.startsWith('/hour.')) { doubles--; b = zlib.brotliCompressSync(b); }
    r.writeHead(200, { 'content-encoding': 'br' }); r.end(b);
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const raw = (p) => new Promise((ok, no) => http.get(base + p, (r) => { const c = []; r.on('data', (d) => c.push(d)); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(c) })); }).on('error', no));
  const run = (refs) => M.setScripts({ names, mine: (n) => mine[n], refs, raw, wait: 2000, every: 50 });
  try {
    served = { '/world.aaaaaaaa.js': br(W1), '/hour.bbbbbbbb.js': br(H1) };
    let r = await run(['/style.x.css', '/hour.bbbbbbbb.js', '/world.aaaaaaaa.js']);
    assert.ok(r.every(([ok]) => ok), 'with sets: ' + JSON.stringify(r));
    doubles = 2; r = await run(['/hour.bbbbbbbb.js', '/world.aaaaaaaa.js']);
    assert.ok(r.every(([ok]) => ok) && doubles === 0, 'a file compressed twice for a few seconds of the deploy is asked again: ' + JSON.stringify(r));
    doubles = 1e9; r = await M.setScripts({ names: names.filter((n) => n.startsWith('hour.')), mine: (n) => mine[n], refs: ['/hour.bbbbbbbb.js'], raw, wait: 200, every: 50 }); doubles = 0;
    assert.ok(!r[0][0] && /compressed twice: the file served before its _headers/.test(r[0][1]), 'one that stays so fails, and says why: ' + JSON.stringify(r));
    misses = 2; r = await run(['/hour.bbbbbbbb.js', '/world.aaaaaaaa.js']);
    assert.ok(r.every(([ok]) => ok), 'a 404 for a few seconds of the deploy is asked again: ' + JSON.stringify(r));
    served = { '/world.11111111.js': br(W0), '/hour.22222222.js': br(H0) };
    r = await run(['/hour.22222222.js', '/world.11111111.js']);
    assert.ok(r.every(([ok]) => ok), 'with none: ' + JSON.stringify(r));
    served = { '/world.aaaaaaaa.js': br(W1.replace('var a', 'var e')), '/hour.bbbbbbbb.js': br(H1) };
    r = await run(['/hour.bbbbbbbb.js', '/world.aaaaaaaa.js']);
    assert.deepEqual(r.map(([ok]) => ok), [false, true], 'one byte changed in world.js fails it: ' + JSON.stringify(r));
    served = { '/world.aaaaaaaa.js': br(W0), '/hour.bbbbbbbb.js': br(H1) };
    r = await run(['/hour.bbbbbbbb.js', '/world.aaaaaaaa.js']);
    assert.equal(r[0][0], false, 'another name with no set folder in it fails');
    r = await run(['/hour.bbbbbbbb.js']);
    assert.match(r[0][1], /loads no world/, 'a script live does not load fails');
    served = {}; r = await run(['/hour.bbbbbbbb.js', '/world.aaaaaaaa.js']);
    assert.ok(r.every(([ok, m]) => !ok && / 404/.test(m)), 'still 404 after the wait: fails');
  } finally { srv.close(); }
});

test('smoke: an earlier build\'s home page, handed out for the seconds of a rollout, is asked for again; one that stays fails by name', async () => {
  const http = await import('node:http'), { spawn } = await import('node:child_process');
  const SHA = 'a'.repeat(40), dir = fs.mkdtempSync(path.join(TMP, 'smoke-old-')), report = path.join(dir, 'r.json'), page = (h) => `<!doctype html><title>t</title><script src="/w.${h}.js"></script>`;
  fs.writeFileSync(path.join(dir, '_headers'), '/w.bbbbbbbb.js\n  Cache-Control: public, max-age=31536000, immutable\n'); fs.writeFileSync(path.join(dir, 'index.html'), page('bbbbbbbb')); fs.writeFileSync(path.join(dir, 'w.bbbbbbbb.js'), 'x');
  const smoke = async (olds) => {
    let homes = 0; const asked = [];
    const srv = http.createServer((q, r) => {
      asked.push(q.url);
      if (q.url === '/build.txt') return r.end(SHA + '\n');
      if (q.url === '/') return r.end(page(homes++ < olds ? 'aaaaaaaa' : 'bbbbbbbb'));
      if (q.url === '/w.bbbbbbbb.js') r.setHeader('cache-control', 'public, max-age=31536000, immutable');
      if (!q.url.startsWith('/w.')) r.writeHead(404); r.end('404');
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const c = spawn(process.execPath, [path.join(ROOT, '.github/ci/smoke.mjs'), '--url', 'http://127.0.0.1:' + srv.address().port, '--site', dir, '--sha', SHA, '--timeout', '1', '--retry', '10', '--settle', '20', '--out', report], { stdio: 'ignore', env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' } });
    await new Promise((ok) => c.on('close', ok)); srv.closeAllConnections(); srv.close();
    return { ...JSON.parse(fs.readFileSync(report, 'utf8')), asked };
  };
  const soon = await smoke(3);
  assert.ok(!soon.fail.some((m) => /NOT immutable|earlier one/.test(m)) && !soon.asked.includes('/w.aaaaaaaa.js'), 'three old pages, then the new: ' + JSON.stringify(soon.fail));
  const never = await smoke(1e9);
  assert.ok(never.fail.some((m) => /it still names an earlier one's files/.test(m)), 'an old page that stays: ' + JSON.stringify(never.fail));
});

test('smoke: a dropped connection is asked again; no answer at all is a failure with its reason, never a crash with no report', async () => {
  const http = await import('node:http'), os = await import('node:os'), { spawn } = await import('node:child_process');
  const SHA = 'a'.repeat(40), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-net-')), report = path.join(dir, 'r.json');
  fs.writeFileSync(path.join(dir, '_headers'), ''); fs.writeFileSync(path.join(dir, 'index.html'), '<title>t</title>');
  const smoke = async (drops) => {
    let homes = 0;
    const srv = http.createServer((q, r) => {
      if (q.url === '/' && homes++ < drops) return q.socket.destroy();
      if (q.url === '/build.txt') return r.end(SHA + '\n');
      r.writeHead(q.url === '/' ? 200 : 404); r.end('404');
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const c = spawn(process.execPath, [path.join(ROOT, '.github/ci/smoke.mjs'), '--url', 'http://127.0.0.1:' + srv.address().port, '--site', dir, '--sha', SHA, '--timeout', '1', '--retry', '10', '--out', report], { stdio: 'ignore', env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' } });
    await new Promise((ok) => c.on('close', ok)); srv.closeAllConnections(); srv.close();
    const j = JSON.parse(fs.readFileSync(report, 'utf8')); fs.rmSync(report); return j;
  };
  try {
    const once = await smoke(1), never = await smoke(99);
    assert.ok(once.ok.includes('/ answers 200'), JSON.stringify(once.fail));
    assert.ok(never.fail.some((m) => /^\/ answers no answer: \w+/.test(m)), JSON.stringify(never.fail));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('smoke: every path it holds unserved is a file of the repository (one long gone answers 404 whatever is deployed)', () => {
  const list = /const NOT_SERVED = \[([^\]]+)\]/.exec(fs.readFileSync(path.join(ROOT, '.github/ci/smoke.mjs'), 'utf8'))[1].split(',').map((p) => p.trim().slice(1, -1));
  assert.ok(list.some((p) => p.startsWith('/src/')) && list.some((p) => p.startsWith('/tools/')), 'the source and the tools are asked for');
  assert.deepEqual(list.filter((p) => !fs.existsSync(path.join(ROOT, decodeURIComponent(p)))), []);
});

test('serve: _headers as Pages reads it, and nothing outside the build or its own rules served', async () => {
  const { parseHeaders, headersFor, serve } = await import(new URL('../../.github/ci/serve.mjs', import.meta.url)), http = await import('node:http');
  const rules = parseHeaders('# a note\r\n/*\r\n  X-A: 1: 2\r\n\r\n/a.js\n  X-B: b\n/p/:id/x\n  X-C: c\n');
  const names = (p) => headersFor(rules, p).map(([k]) => k).join(' ');
  assert.deepEqual(headersFor(rules, '/'), [['X-A', '1: 2']], 'a value keeps its colons'); assert.equal(names('/a.js'), 'X-A X-B'); assert.equal(names('/aXjs'), 'X-A', 'a dot is a dot');
  assert.equal(names('/p/9/x'), 'X-A X-C'); assert.equal(names('/p/9/8/x'), 'X-A', ':id is one segment');
  const d = fs.mkdtempSync(path.join(TMP, 'serve-')), site = path.join(d, 'site'); fs.mkdirSync(site);
  for (const [f, t] of [['index.html', 'home'], ['404.html', 'none'], ['work.html', 'work'], ['_headers', '/*\n  X-A: 1\n']]) fs.writeFileSync(path.join(site, f), t); fs.writeFileSync(path.join(d, 'secret.txt'), 'secret');
  const s = await serve(site), port = new URL(s.url).port;
  const get = (p) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port, path: p }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => ok([r.statusCode, b, r.headers['x-a']])); }).on('error', no));
  try {
    assert.deepEqual(await get('/'), [200, 'home', '1']); assert.deepEqual(await get('/work'), [200, 'work', '1']); assert.deepEqual(await get('/nope'), [404, 'none', '1']);
    for (const p of ['/_headers', '/..%2fsecret.txt', '/%2e%2e/secret.txt']) assert.deepEqual((await get(p)).slice(0, 2), [404, 'none'], p);
    assert.equal((await get('/%zz'))[0], 400);
  } finally { await s.close(); }
});

test('stills-live: a 502 or a dropped connection is asked again; no answer at all is said as a failure, not a stack', async () => {
  const http = await import('node:http'), { spawn } = await import('node:child_process');
  const plain = fs.mkdtempSync(path.join(TMP, 'plain-')); for (const f of ['index.html', 'world.js', 'hour.js', '_headers']) fs.writeFileSync(path.join(plain, f), 'x');
  const live = async (bad) => {
    let n = 0; const srv = http.createServer((q, r) => {
      if (q.url.startsWith('/repos/')) { n++; if (n <= bad) return n % 2 ? (r.writeHead(502), r.end()) : q.socket.destroy(); r.writeHead(404); return r.end('{}'); }
      r.end(q.url === '/build.txt' ? 'a\nstills: no set baked for this world yet\n' : '<title>t</title>');
    });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const url = 'http://127.0.0.1:' + srv.address().port;
    const c = spawn(process.execPath, [path.join(ROOT, '.github/ci/stills-live.mjs'), '--plain', plain, '--url', url, '--retry', '5'], { env: { ...process.env, STILLS_API: url, GITHUB_TOKEN: 'x', GITHUB_REPOSITORY: 'o/r' } });
    let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); const code = await new Promise((ok) => c.on('close', ok)); srv.closeAllConnections(); srv.close(); return { code, out };
  };
  const twice = await live(2); assert.equal(twice.code, 0, twice.out); assert.match(twice.out, /live ships without stills, cleanly/);
  const never = await live(99); assert.equal(never.code, 1); assert.match(never.out, /stills-live: FAIL: /); assert.ok(!/\n\s+at /.test(never.out), never.out);
});
