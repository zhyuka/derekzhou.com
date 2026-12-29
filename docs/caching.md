# Caching

<!-- Moved word for word from CLAUDE.md's section "Caching" (restructure step 7, 2026-11-06). -->

Cloudflare Pages deploys tools/build.mjs's output (build command
`npm ci --no-audit --no-fund --ignore-scripts && node tools/build.mjs dist`,
output directory `dist`, live since 2026-11-06). HTML: max-age=0,
must-revalidate. Everything else: max-age=31536000, immutable, so CHANGED
BYTES NEED A NEW NAME. For every script and the stylesheet the build does
that: it serves each under its content's hash (world.js as world.<sha8>.js),
names a file that loads another by name after the one it loads (the world
after the plan's worker), and rewrites every
reference (index.html, 404.html, work.html, \_headers' Link preloads and cache blocks,
the plan worker's URL). So their names in site/ and src/ are plain
(style.css, hour.js, sound.js, score.js, world.js, realm-kit.js, realm-dunes.js, realm-above.js,
inkbirds.js, plan.js, and the wing model's six in
src/birds/model/) and never change for an edit; renaming one is a refactor
(git mv, then every reference). validate.yml's reverse check
fails on any script or stylesheet in the build that no page loads (the
plan's worker aside: the world starts it, by name), so git mv rather than copy.
The sound icon's sheet of notes (site/assets/sound/notes-N.mp3, fetched by sound.js only at
the press) is an asset: /assets/*'s immutable block covers it, and tools/sound/sheet.py writes it
under a new name when its bytes change, SHEET in src/sound.js with it (docs/sound.md).
The stills and clips are assets too, and a still or clip has the same name in every world. So the build moves each
placed set into a folder of its own (tools/build.mjs setFolders, SPEED, 2026-12-24): /assets/still/<8 hex of the
set's names and bytes>/ and /assets/clip/<8 hex of the clip key and of CLIP_FORM>/ (tools/clips.mjs keyFolder:
CLIP_FORM names how the build fragments the MP4, fragment(); change that and bump it, or the changed bytes keep a
year-cached address). It then rewrites the served hour.js and world.js
to match, after both keys are read. The same frames under a new world key keep their address. A clip set that fills
between landings keeps the addresses already served. Every other set gets new ones, so a returning visitor never
keeps an old world's still. If a reference is not found exactly as often as expected, the build drops both sets
(the page as it is with none), says so on build.txt's stills line, and prints an error. A build with no set keeps
the sources' paths, byte for byte. test/unit/asset-sets.mjs proves all of this.

The build also stores every content-named script and the stylesheet
Brotli-compressed at quality 11, its \_headers block saying
Content-Encoding: br (2026-11-06). Cloudflare compresses what it serves
at about quality 4 (world.js 143 KB on the wire against 121 KB at 11),
and passes a response that already carries Content-Encoding through to a
client that accepts it, decoding it for one that does not (checked on a
preview). tools/gpu/cfserve.js serves such a file the same way.

For a few seconds of a rollout a server can have a new file before its _headers (2026-12-29, run 52461413602:
wingmodel.js 1,719 B against 1,715 stored, hour.js alike). With no Content-Encoding on it, Cloudflare compresses the
stored Brotli again, and a browser that unpacks it once gets no script. The live smoke asks again for a minute and
names it (smoke-sets.mjs, `twice`).

Not renamed by the build: the fonts and the images. For a font, `npm run
fonts` (tools/fonts.mjs) re-cuts it, renames it .subN to .subN+1 and
repoints every tracked file that names it (style.css's @font-face, the
pages' preloads, \_headers, the checks: docs/fonts-performance.md). For an
image, by hand: bump the name and update every reference in the same commit
(site/index.html, site/404.html, site/work.html).

The browser's shader cache answers only for a GLSL source it has seen byte
for byte, so a returning visitor's world is quick only while every
program's text stays the same: CI step "Every visit compiles the same
shaders" (glsl_guard.js) runs the site's scripts as shipped in node, in a
fake browser with a fake WebGL2 context, for 15 visits of five devices,
and fails unless every visit of a device compiles the same sources,
and devices differ only in the #define lines after #version. Which
programs a change edits (the ones a deploy makes every returning visitor
compile again) is the gate's to say: its census compares the base's build
with the head's (glsl_changed). Nothing derived from the shaders is committed
(2026-11-06: a committed manifest and golden texts made every shader PR
conflict with every other).
