# Security

<!-- Moved word for word from CLAUDE.md's section "Security" (restructure step 7, 2026-11-06). -->

All content directly in HTML. No innerHTML. No JS-generated DOM:
the canvas, the stack and the footer are all in index.html. The
lettered name is an inline SVG in index.html (one path; no text,
script, style, link or paint server in it), and CI step "The
lettered name keeps its words" fails if the h1 loses its visually hidden
words, the drawing loses aria-hidden or grows anything but its one
currentColor path, or the stylesheet stops reserving its box.
External JS and CSS files (enables strict CSP with no unsafe-inline —
CI greps index.html, 404.html and work.html for inline style, handlers and script).
site/\_headers: script-src 'self' https://static.cloudflareinsights.com;
style-src 'self'; connect-src https://cloudflareinsights.com
https://derekzhou.com/cdn-cgi/rum (the home page's, / and /index.html, with 'self' first:
the sound icon's one sheet of notes, fetched only at the press, 2026-11-07; 404.html's
without); frame-ancestors 'none'; form-action 'none'; HSTS with preload;
COOP + CORP same-origin; Referrer-Policy no-referrer; broad
Permissions-Policy denial (the accelerometer and the gyroscope included:
only a drag steers, and the world adds no motion listener on any device,
the owner, 2026-12-01); X-Permitted-Cross-Domain-
Policies none. The world needs one CSP addition, for the plan's worker:
worker-src 'self' on the two home blocks that start it (/ and /index.html;
404.html starts none), and the worker's response its own policy, its
block in \_headers (/plan.js: immutable, default-src 'none'; a
worker's policy is its script's headers, not the page's, and no other
rule sets one on that path).
The clip (SPEED, 2026-12-26; the hub) needs one more on the same two blocks: media-src 'self' blob:,
for on iOS and iPadOS site.js feeds the clip through ManagedMediaSource, whose object URL is a blob:
address (a clip played from its own address stops while the GPU process compiles the world's programs);
it fetches the clip itself, a literal /assets/clip/ path from 'self' (the same file the video element
downloads everywhere else), under the connect-src 'self' already there.
The world fetches one thing, the opening still's sidecar, a literal /assets/still/ path from 'self' (2026-12-09), under
the same connect-src.
Otherwise WebGL2 from same-origin scripts, that one worker, no other blobs,
no other fetches but the sound's (next), no eval; Web Audio only after the visitor presses the sound icon
(the switch, sound.js, makes the one AudioContext inside that press and fetches its one
sheet of notes, a literal /assets/sound/ path from 'self', hence the home page's connect-src
'self'; no module, worklet or media element; Permissions-Policy's autoplay=() stays, as
a press is a user gesture, and CI's sound check plays it under that header); the site's own code
is blind (no telemetry, no beacon, no store). The one exception is
Cloudflare Web Analytics (the owner, 2026-11-03: "yes we need
analytics"): cookieless, injected by Cloudflare, not in this repo, its
script from static.cloudflareinsights.com (script-src) reporting to
the site's own /cdn-cgi/rum (on a proxied zone the injected beacon
posts there, not to cloudflareinsights.com, which stays allowed too):
connect-src names that one path, not 'self', and nothing else. Cloudflare's
JavaScript Detections (Bot Fight Mode) also injects an inline script;
the CSP still blocks it (its hash changes every request), and turning
it off is a dashboard choice for the owner.
CI checks that security.txt has not expired.
CI step "Absences are enforced" (scoped to index.html, 404.html, work.html
(its paragraphs left out of the vocabulary), site.js,
hour.js, the seven minified scripts as written (src/'s
world.js, the kits, inkbirds.js, sound.js and score.js), the wing model, plan.js,
plus style.css for cursors and a bird rule, and \_headers for a bird
script's name — never to this prose) fails on:
arrows/cookie/analytics/Loading/navigation-role vocabulary in the HTML;
any exit, idle, hover-position, key, blur, title, favicon-swap or storage
handler in the JS (a pointer's moves read by the world alone: the drag's
listener added in onDown and removed in endDrag, and the birds' pointer
play's two, onHover and onHoverOut, passive, added and removed in
hoverSync: the owner's request of 2026-11-05, the one exception to the
hover and exit bans); any DOM
building; any getRandomValues in the world (the one is hour.js's: it
picks the opening), and none at all, nor any clock read, in the
kits, the wing model, the ink birds or the plan's worker;
any Math.random or clock read (Date) in the world; performance.now()
but the world's one clockNow; anything in the hour but its one `new
Date(` and its one getRandomValues; any URL hook (location., URLSearchParams), network call
or eval (but sound.js's one fetch of its literal /assets/sound/ sheet, and the world's one
fetch of the opening still's sidecar, a literal path under /assets/still/: the owner, 2026-12-09; hour.js's
preload of that same sidecar beside the still, the still's path with .side.json, which the world's fetch takes:
one request a visit, none under reduced motion or forced colours: the owner, 2026-12-10; and site.js's one
fetch of the opening's clip, on iOS and iPadOS only, a literal path under /assets/clip/, none under reduced motion:
the owner, 2026-12-26), any sound
outside sound.js and score.js (the one AudioContext the switch's, made once; the score builds only on it), and any worker but the plan's (one, started by the world by its
literal name); any dev or record hook (window.__*, window.claude,
console) or an attribute read on `<html>` but the hour's data-sky,
data-sky-at, data-seed and data-look; and any `cursor:` rule in the stylesheet (OS cursors
only). And the old 2D birds stay retired (absence 7): it fails on a
birds.vN.js in site/ or src/; on a bird class (bird in any class list,
in either quotes), a polyline or a birds.vN.js named in index.html,
404.html or \_headers; on a .bird rule or a [class=bird] selector in the
stylesheet; or on skyAir, SKYAIR, handover, handTo, HASSVG, DISSOLVE_S,
bootWaitWhy or handoverToldMs in any script; CI step "The world's page
loads in order" fails on a bird class or a polyline in the page too, and
holds the script order (the world and the kits first, parser-blocking after
the footer (the first-paint hold), fetchpriority high, then the wing model,
the ink birds and the score, deferred, low; the head's one link rel=expect
blocking=render; no script async).
CI step "The world's rules" (world_rules.py) adds: every script tag
tagged for Rocket Loader; every page's CSP (/, /index.html, /404.html,
/work, and 404.html's meta)
with exactly script-src 'self' https://static.cloudflareinsights.com and
connect-src https://cloudflareinsights.com
https://derekzhou.com/cdn-cgi/rum ('self' before them on / and /index.html
alone), and none on /*; no diagnostics,
control or lab page; the world's
listeners only in world.js and only by name (its two on the plan's
worker, its answer and its failure, one each); the plan's worker (rule 2b: at most one, plan.js,
by its literal name; its block in \_headers exactly its immutable cache
and default-src 'none', worker-src exactly 'self' where it is started;
its code the world's own spans verbatim, stamped with their md5; rule 4:
pure arithmetic, no DOM, window, storage, network, entropy or clock, one
listener, message, and three postMessage calls, its two answers (the first
frame's plan, then the rest) and its refusal);
the scripts' text read from src/ (world_rules.py site build/src); and the
owner's rule as code: the composite takes no words input (its uniforms a
fixed list: a new one is a deliberate change there), the old lift's parts
are named nowhere, no keep-off or words' mask is named anywhere and the
ink birds sample only their fixed list (the owner, 2026-11-05: no
masking boxes), and nothing is
drawn onto the canvas after the composite but what is named. CI step
"Nothing darkens (W7's unit test)" runs the composite's tail in headless
WebGL2 over random grounds: every code the encode and the dither's, never
lower, never higher, and a planted lift, darkening and panel each caught.
Trusted Types is NOT enabled, deliberately: Cloudflare Rocket Loader
rewrites the script tags and re-executes them through dynamic .src
assignment — a TT sink — so require-trusted-types-for 'script' kills
every script on the page on every TT-enforcing browser (verified by
reproduction). If Rocket Loader is ever disabled in the Cloudflare
dashboard, re-add to the four pages' CSP blocks (/, /index.html,
/404.html and /work) and 404.html's meta tag:
  ; require-trusted-types-for 'script'; trusted-types
CSP rules are scoped per HTML path with NO overlapping rules: Cloudflare
Pages COMBINES same-named headers from every matching rule (it does not
override), and a doubled CSP means browsers enforce the intersection —
this once silently broke a page's own fetches. Never put
Content-Security-Policy on /*.
Because of that scoping, 404 responses for arbitrary paths carry no CSP
header (the /404.html rule matches only direct requests), so 404.html
carries the same policy in a meta http-equiv tag — keep the two in sync;
frame-ancestors cannot ride the meta tag, X-Frame-Options on /* covers
framing.
Nothing but the site is served: the site is the build of site/ and src/
(tools/build.mjs; dist/ is the Pages project's build output directory), and
CLAUDE.md, .github/ and the font scripts stay outside it (404 from the
site, a percent-encoded spelling such as /%43LAUDE.md too). The
repository was private from 2026-11-03 and has been public since
2026-11-23 at the latest (below). Before the move Pages served the
repository's root, and /%43LAUDE.md reached this file past the
exact-path redirects of /CLAUDE.md and /.github/* (Cloudflare matches a
redirect on the raw path); those two lines left \_redirects with the
move. (Old deployments' own pages.dev links keep their old files.) Pages
also keeps, for a week after it last served one, every URL it served (its
asset-preservation cache, keyed by the exact URL; a zone purge does not
reach it) and answers from it when the deployment has no file there: so
after a file leaves the site, its old URL can still answer 200 for up to a
week. A \_redirects rule is checked first: site/\_redirects sends the
repository's old root files (/CLAUDE.md, /%43LAUDE.md, /.gitignore, the
font scripts, /.github/*) home with a 301. It was meant to last until those
entries expired (2026-11-12) and is there still. CI
fails if site/ holds anything but the kinds of file the site serves
(HTML, CSS, JS, WOFF2, PNG, SVG, assets/sound/'s MP3, robots.txt, security.txt, the fonts'
OFL.txt, \_headers, \_redirects, \_routes.json) or a file of the
repository's own, or if the root holds anything but its own (.github/,
.gitignore, .claude/, CLAUDE.md, RULES.json, docs/, test/, the two font scripts, site/, a functions/ folder,
and the build's: .gitattributes, package.json, package-lock.json, src/,
tools/, node_modules/ once npm ci has run, build/ once it has built): a new kind of file is a
deliberate change to those lists. robots.txt blocks: GPTBot, ClaudeBot,
CCBot, Google-Extended, ChatGPT-User, Bytespider, anthropic-ai, cohere-ai,
FacebookBot.

## CI and a public repository (2026-11-23)

The repository is public, and every CI job runs on GitHub-hosted runners: none on the owner's PC (the owner,
2026-11-23: "None on my PC"; test/unit/fork-guard.mjs fails on a self-hosted job). The gate (gate.yml) runs on push
and on dispatch only, so a fork never starts it. Every job a `pull_request_target` or `workflow_run` event can start
(those run main's copy with a write token) runs only when the head repository is this one
(`github.event.pull_request.head.repo.full_name == github.repository`, or
`github.event.workflow_run.head_repository.full_name` for a run another workflow finished). That covers merge.yml's
ticks, and stills.yml, which a fork's own run of a workflow named Gate could otherwise start. fork-guard.mjs reads
every workflow file and fails on a job without the guard.

The guard cannot stop a fork's pull request that adds or edits a workflow with a `pull_request` trigger: GitHub
runs the PR's copy of that file, guard removed (on GitHub's runners, with a read-only token and no secrets). Only the repository's setting Settings > Actions > General >
"Require approval for all external contributors" (or "for first-time contributors" at least) stops that, and it is
the owner's to set. `pull_request_target` and `workflow_run` run main's copy, so their guards hold.
