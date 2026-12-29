'use strict';
const path = require('path'), { spawn } = require('child_process');

function start(dir, { args = [], line = null, waitMs = 20000 } = {}) {
  const p = spawn(process.execPath, [path.join(__dirname, 'cfserve.js'), dir, '0', '--with-parent', ...args.map(String)], { stdio: ['pipe', 'pipe', 'pipe'] });
  const close = () => { p.kill(); };
  p.stdin.on('error', () => {});
  return new Promise((ok, no) => {
    let part = '', err = '', port = 0;
    const late = setTimeout(() => { no(new Error(`cfserve: not serving ${dir} after ${waitMs / 1000} s`)); close(); }, waitMs);
    p.on('error', (e) => { clearTimeout(late); no(e); });
    p.stderr.on('data', (d) => { err = (err + d).slice(-2000); if (port) process.stderr.write(d); });
    p.on('close', (code) => { clearTimeout(late); if (!port) no(new Error(`cfserve: exited ${code} before it served ${dir}: ${err.trim()}`)); });
    p.stdout.on('data', (d) => {
      const ls = (part + d).split('\n'); part = ls.pop();
      for (const l of ls) {
        if (port) { if (line) line(l); continue; }
        port = JSON.parse(l).listening; clearTimeout(late); ok({ port, url: `http://127.0.0.1:${port}/`, pid: p.pid, close });
      }
    });
  });
}
module.exports = { start };
