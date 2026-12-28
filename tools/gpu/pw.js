'use strict';
const fs = require('fs');
const real = require(process.env.PW_CORE || 'playwright-core');

const CLOUD = new Set(['--use-gl=angle', '--use-angle=gl-egl', '--enable-unsafe-swiftshader']);
const SOFT = /^--(use-angle=swiftshader|disable-webgl|disable-3d-apis|disable-gpu)$/;
const BG = ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
let said = false;

function map(o) {
  o = Object.assign({}, o || {});
  let args = (o.args || []).filter((a) => a !== '--no-sandbox');
  const soft = args.some((a) => SOFT.test(a));
  const ready = args.some((a) => /^--use-angle=(d3d11|d3d9|vulkan)/.test(a));
  if (o.executablePath && !fs.existsSync(o.executablePath)) delete o.executablePath;
  if (!o.executablePath && !o.channel) {
    if (process.env.CHROME_PATH) o.executablePath = process.env.CHROME_PATH; else o.channel = 'chrome';
  }
  if (!soft && !ready) {
    args = args.filter((a) => !CLOUD.has(a));
    args.unshift('--use-angle=d3d11');
    if (!args.includes('--ignore-gpu-blocklist')) args.push('--ignore-gpu-blocklist');
  }
  for (const f of BG) if (!args.includes(f)) args.push(f);
  o.headless = process.env.PW_HEADED !== '1';
  if (!o.headless) args.push('--window-position=-32000,0');
  o.args = args;
  return { o, gpu: !soft };
}

async function renderer(b) {
  const p = await b.newPage();
  try {
    return await p.evaluate(() => {
      const c = document.createElement('canvas').getContext('webgl2');
      if (!c) return 'no webgl2';
      const d = c.getExtension('WEBGL_debug_renderer_info');
      return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'no debug ext';
    });
  } finally { await p.context().close(); }
}

function persistent(o) {
  let ctx = null; const dir = process.env.GPU_PROFILE_DIR;
  const hc = require('path').join(process.env.RUNNER_TEMP || require('os').tmpdir(), 'gpu-http-' + process.pid + '-' + Date.now());
  const o2 = Object.assign({}, o, { args: (o.args || []).concat(['--disk-cache-dir=' + hc, '--disk-cache-size=1']) });
  const open = async (co) => { if (!ctx) { fs.mkdirSync(dir, { recursive: true }); ctx = await real.chromium.launchPersistentContext(dir, Object.assign({}, o2, co || {})); } return ctx; };
  return {
    newContext: async (co) => open(co),
    newPage: async () => (await open()).newPage(),
    close: async () => { if (ctx) await ctx.close(); ctx = null; },
    version: () => (ctx && ctx.browser() ? ctx.browser().version() : 'persistent'),
  };
}

async function launch(opts) {
  const { o, gpu } = map(opts);
  if (process.env.GPU_PROFILE_DIR) return persistent(o);
  const b = await real.chromium.launch(o);
  if (gpu && process.env.PW_PROBE !== '0') {
    const r = await renderer(b);
    if (!/NVIDIA|RTX/i.test(r)) { await b.close(); throw new Error('[pw] not on the GPU: ' + r); }
    if (!said) { console.error('[pw] renderer: ' + r); said = true; }
  }
  return b;
}

const chromium = new Proxy(real.chromium, {
  get(t, k) { if (k === 'launch') return launch; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; },
});
module.exports = new Proxy(real, { get(t, k) { return k === 'chromium' ? chromium : k === '__map' ? map : t[k]; } });
