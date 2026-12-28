// tools/preview-sets.mjs (THROWAWAY: the branch claude/clip-mms-preview, never to land; the hub, 2026-12-26): a preview
// build gets no sets (STILLS_TOKEN is Production's alone), so this fetches live's own stills and clips, public files, for
// the phone bands the lab's devices ask for, into stills/ and clips/ (the local folders the build prefers), with the
// manifests the build checks. The build then fragments the clips and places both as production would.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const LIVE = 'https://derekzhou.com', BANDS = ['393x524', '393x629', '393x676', '393x724', '393x770', '393x817', '393x861'], ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
async function get(u) { for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.ok) return Buffer.from(await r.arrayBuffer()); if (r.status === 404) return null; } catch (e) { /* again */ } } return null; }
export async function previewSets() {
  const page = (await get(LIVE + '/')).toString('utf8'), hour = (await get(LIVE + /src="(\/hour[^"]*\.js)"/.exec(page)[1])).toString('utf8');
  const sf = /\/assets\/still\/([0-9a-f]{8})\//.exec(hour)[1], cf = /\/assets\/clip\/([0-9a-f]{8})\//.exec(hour)[1];
  const sd = path.join(ROOT, 'stills'), cd = path.join(ROOT, 'clips'); fs.mkdirSync(sd, { recursive: true }); fs.mkdirSync(cd, { recursive: true });
  const jobs = [], bake = {}, man = {};
  for (const b of BANDS) for (const k of [3]) {   // (BENCH: hour.js's one opening, day 3, both tiers)
    for (const s of ['day']) for (const t of ['hi', 'lo']) jobs.push(['still', `${s}-${k}-${t}-${b}.avif`], ['still', `${s}-${k}-${t}-${b}.side.json`]);
    for (const s of ['day']) jobs.push(['clip', `${s}-${k}-${b}.mp4`]);
  }
  for (const b of ['1080x1080', '1350x1080', '1728x1080', '1920x1080', '2268x1080']) {   // (BENCH: the desk bench's windows)
    jobs.push(['still', `day-3-hi-${b}.avif`], ['still', `day-3-hi-${b}.side.json`]);
    if (b === '1080x1080' || b === '1350x1080') jobs.push(['clip', `day-3-${b}.mp4`]);
  }
  let n = 0;
  for (let i = 0; i < jobs.length; i += 8) await Promise.all(jobs.slice(i, i + 8).map(async ([t, name]) => {
    const x = await get(`${LIVE}/assets/${t}/${t === 'still' ? sf : cf}/${name}`); if (!x) return;
    fs.writeFileSync(path.join(t === 'still' ? sd : cd, name), x); (t === 'still' ? bake : man)[name] = { key: 'live', sha: sha(x) }; n++;
  }));
  // (a still's sidecar comes with every still or none: the build's own rule)
  const avif = Object.keys(bake).filter((x) => x.endsWith('.avif')), side = Object.keys(bake).filter((x) => x.endsWith('.side.json'));
  if (side.length !== avif.length) for (const s of side) { fs.rmSync(path.join(sd, s)); delete bake[s]; }
  fs.writeFileSync(path.join(sd, 'bake.json'), JSON.stringify(bake)); fs.writeFileSync(path.join(cd, 'clips.json'), JSON.stringify(man));
  console.error(`preview-sets: ${n} files from live (stills ${sf}, clips ${cf}): ${avif.length} stills, ${Object.keys(man).length} clips`);
}
