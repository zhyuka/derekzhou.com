# Deploy

<!-- Moved word for word from CLAUDE.md's section "Deploy" (restructure step 7, 2026-11-06). -->

Cloudflare Pages (the project's Settings > Build, its build configuration):
build command `npm ci --no-audit --no-fund --ignore-scripts && node
tools/build.mjs dist`, build output directory `dist`, NODE_VERSION 22.
Auto-deploys on push to `live`, the branch the merge bot fast-forwards to the newest main
commit whose own gate is green (merge-bot.mjs, the deploy gate). Build watch paths (Settings > Build) limit that to
pushes that touch a deploy input, .github/ci/deploy-inputs.txt (include site/*, src/*,
tools/build.mjs, tools/minify.mjs, tools/parts.mjs, tools/glslmin.mjs, tools/plan.mjs, tools/stills.mjs,
tools/clips.mjs, package.json, package-lock.json, .gitattributes; exclude nothing); post-deploy.yml waits
for the newest main commit that touched one, and CI fails if the build loads a tool not listed. The gate decides whether a change alters what
is served by building base and head (.github/ci/served.sh) and comparing the
two builds; T1 renders those builds (T1 renders each base build once: its frames' hashes
are cached by the build's content, so a branch cut from a rendered main renders only its head). Every change to the live site goes through a pull
request the owner approves.

Auto-revert (2026-11-07): when main's gate fails on a commit the merge bot landed, the bot re-runs the failed jobs
once; red again, it commits the tree of the green main tip before it as that commit's child, moves main there, and
says so on the PR (merge-bot.mjs, step 1b; its message ends "Reverts-main-tip: <sha>", which lets the deploy gate
step over the pair). The owner's own merges are never reverted by the bot. MERGE_TOKEN needs Actions write for the
re-run.

The PR's own words (2026-11-16): right before it lands a PR, by either way, the bot pipes the PR's title and body as
they are that tick to `python3 .claude/hooks/guard.py --text` (merge.yml checks out .claude/hooks beside .github/ci).
A banned name (RULES.json "naming", names.json) holds the PR with one comment, never repeating the name; the gate runs
on push and never sees them, and the bot would write "Merge #N: <title>" onto main. Anything else but a clean exit
(no python3, an unreadable names.json) holds it too, without a comment. Before guard.py has --text, the tick says it
did not check (bot-rules.mjs textAnswer, test/unit/merge-bot.mjs).

A cancelled main gate (a newer push superseded it) is no result: its tip is judged by its own PR's gate (for the bot's
own merge commit, "Merge #N: ...", the gate on the PR's head, its second parent) or the owner's merge. When nothing
proves it, the bot re-runs that tip's gate itself, once (2026-11-15: live waited 4 hours at 7ab73d1 on #258's
cancelled merge for "a later gate" that never runs on that tip); cancelled again, the deploy gate says so and the
owner looks (.github/ci/deploy-walk.mjs, its test in test/unit/verdict.mjs).

A commit's gate is found from its verdict job's check run (2026-12-03, #585): GitHub's runs index
(actions/workflows/gate.yml/runs?head_sha=) can lag minutes behind a Gate that has finished, and the bot, woken by that
very Gate, found no run and skipped #585 until another Gate ended. The check run is current at once; it names the run,
which the bot fetches by its id and trusts only as gate.yml's on that same commit (a PR's own workflow could name a job
verdict). The check answers for the run only if it belongs to the run's current attempt (started at or after the run's
run_started_at): after a re-run of failed jobs the newest check is the first attempt's until the second's verdict job
starts, and read as the run's it would revert main as red twice while the re-run still ran; then the run's own state. The index is only the fallback for a commit with no verdict check yet. A green gate whose gate-verdict artifact
is not listed yet is listed again for half a minute, then waits for the next tick, said so in the tick's plan, never
skipped as not green (bot-rules.mjs gateRunOf and gateAnswer, test/unit/merge-bot.mjs).
A verdict check GitHub leaves at in_progress after its run has completed (2026-12-11, the hub's ruling; #641's read in_progress from 17:16 to 18:59Z, its run completed/success, and the bot waited the whole time) is waited on for bot-rules.mjs's STUCK_MIN, 10 minutes after the run, fetched by its id, completed; then the gate reads 'stuck', with its reason. Never green; not a failure either, so main's red path neither labels a PR broke-main nor reverts it for a stuck record. The bot re-runs the verdict job once (a fresh check: #641's cleared so); a later attempt stuck stays red, said so, for the owner.

**The hub's review lands it (the owner, 2026-11-23: "just auto push stuff and u do everything quickly", choosing "Yes,
everything").** The owner no longer merges each visible PR. Once the hub's review passes, the hub writes the line
`<!-- hub-review SHA -->` into the PR's body, SHA its full head commit. The body edit starts a tick (merge.yml's
pull_request_target `edited`; and merge.yml ticks every 10 minutes on a schedule besides, so a mark waits at most
that long: from 2026-12-02 22:47Z GitHub started no pull_request_target run of it, the hub, 2026-12-03), and the bot lands the PR on its green gate, visible or not, labelled needs-owner or not,
the bot's own files included. A push after the review moves the head, so the line no longer matches: it waits for a
new one. (A body line, not a commit status: the hub's session may edit a PR's body but not write statuses.) The deploy walk counts a reviewed landing as the owner's own merge, so live follows it once
its stills are up. The hub sends the owner a daily note of what went live, and "undo X" lands a revert the same way.
The bot's own files (bot-rules.mjs BOT_FILES) are its workflow, merge-bot.mjs and every module and data file it runs
on: bot-rules.mjs, areas.mjs, areas.json, deploy-walk.mjs, budget-room.mjs and verdict.mjs (the measure and the verdict it lands on; #510 changed verdict.mjs and landed unreviewed), gate.yml, validate.yml and tools/check.mjs (which jobs and checks make the verdict green, and which a branch may skip on main's pass: the hub, 17:28Z Nov 25), and the names guard (.claude/hooks/guard.py, names.json).
Until 2026-11-25 the list held merge.yml and merge-bot.mjs alone, and #435, which changed bot-rules.mjs with a served
build the base's, landed with no review; test/unit/merge-bot.mjs now derives the list from the bot's imports.

**Only a byte-for-byte build lands unreviewed (the hub, 2026-11-24).** Without the hub's line the bot lands a PR only
when its served build is byte for byte the base's (docs, tests, CI, tools: bot-rules.mjs unreviewedLands). "Frames
identical" alone no longer lands one: T1 looks only where its cases look, and #373 (a second bright planet) and #354
(the moon's corona) changed what a visitor sees with every T1 frame the base's. Every PR whose served build differs
waits for the hub's review, whatever T1 says; the review's carry-over through merges of main (#361) and the reviewed
PR's landing without a re-gate (#362) are unchanged.

**The served build decides first (the hub, 17:00Z Nov 25).** The verdict's frames_identical is true whenever the head's served build is byte for byte the base's, whatever input files the change touched (#504, a pure split of 340, waited for a review on the input flag alone: with the build the same, input handling cannot have changed) and even on a push with no open PR, which skips T1 (#482, #506 waited for it), unless the ruler's looks were due (looks_changed: their measuring code moved), which a preview also skips. With the build changed, both still hold it: a preview is not compared, and changed input handling is for the owner to see.

**A file main also changed is re-gated, reviewed or not (the hub, 2026-11-25).** #362 let a reviewed PR merge onto main
at once whatever main changed since its gate. #405, reviewed, changed tools/visit/looks.json and two world sections that
main's #410-#416 had changed since its gate; the bot merged it with no new gate, git joined the two looks.json line by
line in two entry formats, and main's gate went red on the ruler test until the bot reverted it. Now (bot-rules.mjs
regateAnswer) a PR sharing any file with main's commits since its gate's base is brought up to date and gated again,
the review holding through that merge of main (#361); a reviewed PR sharing only an area still merges at once.
A doc only people read is not such a file (the hub, 03:01Z Nov 25: #427, reviewed, was re-gated at 02:54Z only
because #414 had also edited docs/world.md, and nearly every PR edits a doc): docs/*.md is never served, and the one doc
a check holds to the files is docs-drift's docs/structure.md, which still re-gates (bot-rules.mjs mergeSafe). (Two checks
read the others' text: test/unit/ripples.mjs wants the sand's two source links in docs/world.md, and 45-citations reads
every tracked file. Neither can fail from two edits that each passed, joined.) Of the 7
landings on main from 18:00Z Nov 24 that shared a file with main's changes since their base, 3 shared docs/world.md
alone and would not have been re-gated; 2 shared docs/structure.md and 2 shared code.

**A built script both grew, near its load budget's line, is shared too (the hub, 03:50Z Nov 25).** #427, #432 and
#437 each fit world.js's line on their own gates and edited different sections, so the bot landed them with no new gate;
main d5314482 built world.js at 125,005 B, 77 B over the 122 K line (#437 alone: 124,925 B, 3 B under, 183 B over its
base). The plan job now measures each built script of the head's build and the base's (.github/ci/budget-room.mjs:
Brotli 11, as 36-load-budget weighs it, against that check's BUDGET lines) and the verdict keeps it (`budget`). The bot
(bot-rules.mjs budgetShared) counts a built script as a file both changed when the PR's change grows it, main's commits
since its gate base go into it (builtOf: a parts.json folder's out, a plain script its own, the build's tools every one),
and the PR's build of it is within NEAR (2%) of its line: the merged tree is gated, its budget measured whole. A script
far from its line never re-gates. Building the merged tree in the bot instead would run a PR's build tools in the job
that holds the merge token.

Before that rule, the owner's "land it when green" was GitHub's auto-merge (the owner, 2026-11-06: "GitHub auto-merge"): on a PR the
bot leaves to him (needs-owner, visible, or one that changes the bot), he clicks Enable auto-merge, and GitHub merges
it once its gate's `verdict` check is green. A new push does not undo it: GitHub merges the head whose checks pass.
His approval cannot be a review, because the agents open every PR as his account and GitHub refuses an author's
approval. Auto-merge is his alone: the hook (.claude/hooks/guard.py) stops an agent from enabling it or merging, by
the GitHub tools, `gh pr merge` (--auto too) or GraphQL. GitHub's merge commit ("Merge pull request #N") is the
owner's own merge to the deploy gate, as the button's is. It needs, once: the repository's Settings > General >
Allow auto-merge; and a ruleset on main (Settings > Rules) requiring the status check `verdict`, with Repository
admin as a bypass actor so the merge bot's own landings (MERGE_TOKEN is the owner's) are not held. Rulesets on a
private repository need a paid plan (GitHub Pro).

The static checks on ten runners (five from 2026-11-24, eight from 2026-12-09, ten from 2026-12-11): on one 4-core hosted runner validate's 40 checks took about 7.6
minutes, each slowed by the others beside it; on five, by 2026-12-08, the slowest shard took 10.8-17.5 minutes, a 35-birds part (96 tests in three parts, 672-924 s each) and the checks beside it. validate.yml is a matrix of ten shards; each builds once and runs its
share (tools/check.mjs --shard i/10), split by tools/checks/costs.json's seconds, longest first to the least-loaded
shard, so every shard computes the same split (test/unit/check-shards.mjs: each check on exactly one shard, the matrix
the command's n). A check not in costs.json counts 10 s; refresh the table from a validate log when the split drifts. (2026-11-24, from three sharded main gates: the table had the one-runner seconds, so 35-birds, 177 s with its 55 test processes, shared a shard with the wing model, 98 s beside it, and that shard took 3.5 minutes against the others' 1-2; now birds has a shard to itself.) A check whose header has `"parts": N` runs on a push as N checks, slug#0 .. slug#N-1, each with CHECK_PART=i/N, which the shards take side by side; its plants and --only run it whole. 35-birds is six parts (its tests dealt longest first by tools/checks/birds-seconds.json, each to the part with the least so far, by tools/checks/lib/birds-parts.mjs, since 2026-12-10, when by their place in the list part 2 held both the facing test and afterglow's first minute, 632 s locally and 696-706 s on main; the clock test in part 0; two parts until 2026-11-24, when its part 0, 148 s, was the gate's pole; three until 2026-12-09, when its 96 tests made each part 672-924 s, and as long alone on a shard of its own: its processes fill the runner), so no shard waits on more than a sixth of it (403-725 s on costs.json's gates of 2026-12-11), and four of the ten shards are free of it. 24-unit is two parts (2026-11-25: 104 s on one shard, and every lane's iteration waited on it; not three, which would put one beside a part of 35-birds: 119 and 141 s there). A check whose header has `"apart": [<check>, ...]` never shares a shard with those checks, either way round, while a shard free of them is left; a parted check's parts never share one either, and the most kept apart are placed first (24-unit: 35-birds, 37-ground-fresh, 43-dune-census and 42-one-air, so its parts take two of the four shards the six birds parts leave; 37-ground-fresh: 43-dune-census, the sweeps on the other two; 13-rules-data, whose hook timing failed at 1059 ms beside 35-birds: 35-birds): its area files dealt longest first, each to the part with the least so far, by the seconds 24-unit.sh lists for them (a file not listed counts 1 s).
A check whose header has `"inputs": [GLOB, ...]` (2026-11-25, the hub's gate p90: 35-birds, whose three parts took 160-200 s each and set the static pole on PRs that never touch a bird) reads nothing but those files: check.mjs preloads tools/checks/lib/reads.mjs into its node processes, and a run that read a repository file no glob matches fails, wherever it runs (its sim now assembles src/birds alone: the same inkbirds.js, byte for byte, without reading the world). Its key is the sha256 of its script, its header, check.mjs, the preload, its part and its inputs' paths and bytes. Main's gate saves each pass's key (CHECK_CACHE_SAVE; the cache entry checkpass-v1-<shard>-<check.mjs --cache-key>); a branch's restores it (CHECK_CACHE) and does not run a check whose key it finds ("cached: main's gate passed it on these very inputs"). Main always runs every check.
50-props is two parts (2026-12-10, the hub's gate p90: on a PR that touches no bird it was the static pole, 272-354 s beside 24-unit's part 1, validate 1/8 413-553 s against the next shard's 179-242 s): part 0 lists the renamed properties, and each part runs half the twin's 36 cases (tools/birds/twin.mjs --part); both land on the two shards free of 35-birds (three would put one beside a birds part).
The checks run alone (`"alone": true`) are placed last (2026-12-10, the hub's gate p90): longest first, each on the shard with the least summed seconds among those holding a part of a check main's cache can skip (`"inputs"`, 35-birds), never on a shard free of one. Each adds its seconds to its shard's wall after the rest; on a PR touching none of those inputs the birds parts are main's cached passes, so the timed checks wait behind nothing, and the two shards free of 35-birds (24-unit, 50-props) carry the PR: with four timed checks there they took 399 and 415 s, against 195 and 181 without. On a birds shard the part fills the runner, so what runs beside it adds about its own seconds: the summed seconds are the right measure there (test/unit/check-shards.mjs replays the placement). costs.json was refreshed the same day from the medians of the seven gates since 35-birds' tests were dealt by seconds: 38-sound, listed at 35 s and run in 128 s, had sat after 35-birds' longest part on one shard, 650-695 s, the gate's static pole on main.
On main's gate they follow the slack (2026-12-11, the hub's ruling): every part of 35-birds runs there, never a cached pass, and the two shards free of it finish first (163-214 s against the birds pole's 678-730, where a timed check ran after a birds part), so with GITHUB_REF refs/heads/main they go to those shards instead, the one with the least summed seconds. Every shard of a run reads the same ref, so a run keeps one split; every check still runs on every gate exactly once, and only the checks run alone move (their cache keys none: test/unit/check-shards.mjs pins both refs).
Ten shards since 2026-12-11 (the hub's 16:43Z order, after #671 doubled the bird tests' sizes: validate's slowest shard 966 s on #671's gate, 789 s on main's first after it). A birds part's wall follows what shares its runner, not its longest test: each bird test measured on its own, four to a 4-core runner, took at most 422 s (the CPU probe, run 48829935414, never merged), while on main's gate and #671's own at 768cef14 a part beside 63-81 s of other checks took 391-415 s and one beside 316-418 s (37-ground-fresh) 558-759 s, about 1.2 s of wall a second of theirs. Splitting the longest tests would not lower that; two more shards take the ground sweeps (37-ground-fresh, 42-one-air, 43-dune-census) off the birds parts' runners, onto shards of their own, with costs.json refreshed from those two gates so the split sees the birds parts' real seconds.
A check's header is data too (2026-12-28, the same cleanup: before, `# check:`, `# kind:` and the like were comment
lines at the top of its script): tools/checks/NN-slug.json beside it, one object: "check" (its name, which RULES.json's
ci-step entries cite), "kind" (build, fast or schedule), "parts", "alone", "apart", "inputs", "plants-also" (the
unit check's test/unit/*.mjs), "enforces" (the rules it enforces, read by tools/checks/lib/rules_check.py) and, for
"Absences are enforced", "absences" (the numbers of its blocks that RULES.json's absence entries cite).
The plants are data (2026-12-28, the owner's cleanup of every comment: before, each was a `# plant:` comment line in
its check or a `// plant:` line in its unit file): a check's in tools/checks/NN-slug.plants.json beside it, a unit
file's in test/unit/<area>.plants.json beside it, each one JSON object keyed by the test its plants prove, one plant
a line ({"file", "find", "with", "why"}, or "create"; "self", "rebuild", "expect" and a birds plant's "test" as
before). A find matches code alone, never a comment, so a plant finds its place in a tree with its comments taken
out. tools/plants.mjs moves a plant comment line left in a test into its JSON (move), and carries a branch cut
before the move over it (carry: the branch's plant lines out, main merged, the branch's added, re-aimed and dropped
plants applied to main's JSON); test/unit/check-shards.mjs fails on a plant left as a comment line.
A unit plant (in test/unit/<area>.plants.json) runs that area file alone (check.mjs --prove sets
CHECK_PLANT_AT to the area file, its key; 24-unit.sh reads it): it re-ran all 40 files, about two minutes a plant on a hosted runner. All 162
unit plants are still caught so (2026-11-24). A 35-birds plant may name its catching test ("test"): check.mjs hands each check its plant (CHECK_PLANT), and 35-birds.sh runs that test alone; if it passes with the plant in, the plant is MISSED there and then (2026-12-11: the whole suite it ran before, looking for another catcher, took 52 min a plant on #671's gate), and only a plant expected to pass, or one with no name, runs the whole suite (docs/birds.md; 2026-12-10, the hub: prove 2/5 ran 1.5 h, each birds plant the whole suite). The plants a change selects run on runners of their own beside the checks (2026-11-25, the hub's gate p90: after a shard's checks in the same job they doubled static's p90, 445 s against about 200; validate.yml's plants job lists them with --dry and asks for one prove runner per 4, 5 at most, none when there are none), dealt out over those runners whatever their check (every shard holds the
whole checkout and builds the site first): a branch that changed test/unit/sky.mjs ran its 31 plants, 25 s each, on
24-unit's one shard for 13 minutes while the other four sat idle (2026-11-24); then 6 a shard, in turn. Since
2026-12-11 (the hub: prove was a bird-test PR's long pole) they are dealt by cost, longest first, each to the runner
with the least so far (ties to the earlier plant and the lower runner, so every runner computes the same deal): a
35-birds plant costs its named test's seconds as a plant's run, measured (tools/checks/prove-seconds.json, from #671's
prove: 64 tests, 88 plants; a test not there its part's seconds from birds-seconds.json x 0.12, the median of the one
over the other), a unit plant 10 s, any other its check whole (costs.json), a self plant none. On #671's gate the 95
birds plants by their named tests alone dealt in turn would have held the five runners 407-966 s; dealt by cost, 618 s
each. --dry prints each plant's cost and a run each plant's seconds ([N s]), to refresh the table from;
test/unit/check-shards.mjs replays the deal from --dry's costs. A changed plants file (a PR adding a plant) runs only its new or changed plants
A change also runs every plant whose target it touches (2026-12-11, the hub's ruling (c)): the file a plant edits (its "file"), or the build's copy of a changed source (site/ served as written to build/site/, a section to its assembled script, the build's tools to every built file). Before, only a change to the check or to the plant's own line ran it again, and #614 and #626 left plants on main that no longer failed: on the 20 PRs merged before this, 0 to 7 plants more a PR, most of them unit plants of seconds. test/unit/check-shards.mjs also holds every plant on a source to a target that still holds its find string (three did not: handoff's on the bot's verdict(), virga's on the late programs, a birds plant on the give-up; each re-aimed at its line and shown caught).
(--base, the merge base): a PR adding one plant to 35-birds.sh re-ran all 13, each the 55 bird tests, 49 minutes
(2026-11-24). A change to the test the plants prove runs every plant of it; to a check's script or a lib it names,
every plant of the check. The ruleset requires `verdict`, never a job's name, so the shards' names (validate (0/10) ...) need no setting.

Where CI runs (2026-11-23): nowhere on the owner's PC (the owner: "None on my PC", 2026-11-23). The repository is
public, so GitHub's standard hosted runners are free, and every job of the gate, the merge bot, the deploy and the
bakes runs on `ubuntu-latest`; the two iPhone labs, which need Xcode, run on GitHub's macOS runners (ios-sim.yml,
iphone-lab.yml: `macos-15`, `macos-15-intel`). test/unit/fork-guard.mjs fails on any
job that names a self-hosted runner. (From 2026-11-06, while the repository was private and its included minutes had
run out, every job ran on the PC: Linux ones in WSL2 labelled pc-wsl, the GPU ones on its RTX 4090, labelled
gpu-4090 / gpu-exclusive.) With the PC went T2 and T3 (gpu.yml: base against head on Direct3D 11, the changed
shaders read back bit for bit, the stall visits, forced colours off; T3's timings) and the stills bake (below). The
gate is T0 and T1, T1 rendering the canvas in full under SwiftShader, as it already did whenever the 4090 was
offline. T2's and T3's scripts have left tools/gpu/ (git's history keeps them); the bakes and the ground's recorder
stay there. Forks: every `pull_request_target` or `workflow_run` job
skips unless the head repository is this one, so the merge bot runs only for this repository's own branches and
stills.yml only after this repository's own Gate runs (a fork's own workflow named Gate could otherwise start it, with
main's write token). A fork's PR that adds or edits a `pull_request` workflow runs its own copy, on GitHub's runners:
only the setting "Require approval for all external contributors" (Settings > Actions > General) stops that
(docs/security.md).
T1's base records are cached by the
runner's image (ImageOS) as well as its OS and architecture, so a record rendered in WSL is never compared with a
hosted runner's frames.

What keeps a job from hanging (2026-12-29; test/unit/fork-guard.mjs holds it): every job has a time cap (a validate shard
60 minutes, a prove runner 120, the weekly job 360); a git transfer that brings nothing for 60 s is given up and
actions/checkout tries again (GIT_HTTP_LOW_SPEED_TIME); T1, the looks and the paint stop with the gate a newer push
cancels (`!cancelled()`); and no checkout leaves its token on the disk but where a later step fetches main.

T1 on four runners (2026-11-24): T1's four shards ran as four processes on one 4-core hosted runner, 400-435 s each,
the gate's longest job once validate was sharded. They are a matrix now, a shard a runner (gate.yml's t1, `t1 (N/4)`):
each restores and saves its own record (the cache key ends -s<N>), hands off its own artifact gate-t1-s<N>, and writes
its manifest's sha256 as its own job output sha_<N> (handoff.mjs put --as sha_<N>); a leg sets only its own, so the
verdict gets all four and reads each shard pinned to its own. A shard that did not hand off is missing from the
verdict's count, which then says T1 did not report (T1_SHARDS).

The ruler's looks, live (2026-11-25, the hub's ask of 02:09Z): each land's first heading must keep the words and the
name clear of cloud (tools/visit/look-rule.mjs's rule()). The figures were a stored record, tools/visit/looks.json, keyed
by what moves a cloud near the words; every PR that moved the key re-measured it by hand (looks.mjs --table, about 30
minutes) and any other one landing first invalidated it again (#405, #422, #425 and #414 on Nov 24). Of the key's 12
moves, 7 moved no table heading's figure and the largest moved a words share by 0.028, but no narrower key can say in
advance which change moves one. So there is no record: the plan keys base and head (look-rule.mjs looksKey: worldKey,
the table and the measuring code) and, when it moved, gate.yml's looks job measures the head's build on eight runners
(looks.mjs --table --check --shard i/8, every 8th land: about 76 s a heading at --jobs 2 on 4 cores, 3-4 headings a
runner, about 5 minutes and 40 runner-minutes for the 30). The verdict needs it; a gate that did not move the key skips
it. The bot's re-gate of a PR on main's newer tip measures that merged tree, and main's own gate measures each merge
that moved the key. Each shard's record is its artifact looks-s<N> (7 days), for headings.mjs (--looks). Each shard's record is also kept in the cache by the head's looksKey, the runner's image and the shard (2026-11-25, the hub's gate p90: claude/clouds-cumulus-life measured four times that day, world-dead-bytes twice): a push that did not move the key since it was measured, a re-push or the bot's re-gate on a main that moved no key input, weighs that record with the same rule (looks.mjs --from, then --check) instead of drawing its frames again; a record is kept only from a fresh measure that passed. (Caches are a branch's own and main's: main's gate after a landing still measures.)

The first paint's trend (2026-11-25, the hub's ruling (b) on #428): gate.yml's paint job, when the served build changed,
opens base and head (the plan's hand-off) cold in the gates' headless Chromium, 9 loads an arm, in turn (since 2026-11-25, the hub's gate p90: on three runners, paint-loads (N/3), 3 an arm each side by side, and the paint job pools them with --judge, each runner's loads centred on its own median so a faster runner moves both arms alike; on one runner the 18 loads took 231-292 s, the gate's pole in 38% of its runs), and times each
load's words (the first contentful paint), world (the world's first shown frame) and main (the main thread's own work up
to it): tools/paint-trend.mjs. It fails when a head median is slower than max(50 ms, 3 x the measured noise, 1.4826 x
the pooled median absolute deviation). What that catches, measured (4 cores, 7 loads an arm, base against itself): words
80-92 ms, noise 6-18 ms, so its limit is the 50 ms floor: any stall before the first paint of about 50 ms or more fails
(a 200 ms stall in hour.js: +192 ms, failed). world and main are SwiftShader's software boot, 8.3-9.5 s with noise
94-392 ms, so their limit is about 0.3-1.2 s: they catch a boot made slower by about half a second or more, NOT a smaller
one (a 200 ms stall at world.js's top moved them +240-300 ms and passed). Catching that would take about 90 loads an arm
(option (a), about 25 minutes) or a GPU runner; the hub declined both. A byte-identical head fails only by chance beyond
3 sigma.

The hand-off (2026-11-23): the gate's jobs pass each other the two builds and T1's shards as the run's own artifacts,
gate-served and, from each of T1's four runners, gate-t1-s<N>, kept a day (retention-days: 1, hidden files included: the build's .well-known/). Actions
storage is metered for private repositories only; the 2026-11-15 quota that moved the hand-off onto the PC's disk
was the private repository's. .github/ci/handoff.mjs still lays the folder out (gate/<run id>-<attempt>/NAME with a
sha256 manifest, under HANDOFF_ROOT, which every job sets to its own runner.temp/handoff); each reader (T1,
the verdict, the Stills look-up) downloads the artifact and gets it checked against the manifest, failing loudly on a
missing, changed or extra file. The plan job proves the check on the real builds each run (selftest: one byte flipped
must be caught). put writes its manifest's sha256 to its job's outputs, and every reader is pinned to it (--pinned,
HANDOFF_SHA). An artifact is scoped to its run, so no other run's code can rewrite it. The Stills job, a
workflow_run that cannot see the gate's job outputs, fetches the Gate run's gate-verdict and gate-served artifacts
(actions: read) and pins the builds to the verdict's served_sha. The verdict the merge bot trusts is the gate-verdict
artifact (30 days), whose upload fails the verdict job if it fails.

## The smoke and the sets' scripts

Live is built with its sets of stills and clips and the smoke's build without, so live's hour.js and world.js carry
the sets' folders (docs/caching.md) and other content names. The smoke checks those two by the names live's page loads
(.github/ci/smoke-sets.mjs, SPEED, 2026-12-24): each must be 200 with the stored Brotli, and once the set folders are
taken back out its bytes must equal the smoke's own file. So a wrong script still fails, and the folder rewrite is
checked on live. A 404 on a content-named file is asked again for a minute first, because Cloudflare spreads a deploy
over some seconds.

## The smoke and Cloudflare's bot challenge

post-deploy.yml's smoke (.github/ci/smoke.mjs) runs from a GitHub runner, whose datacenter IP Cloudflare's bot
protection sometimes challenges (b4615db and a72acc9, 2026-11-23: / answered 403 with Cloudflare's challenge page,
while elsewhere it answered 200 with the site's CSP). A challenge (.github/ci/cf-challenge.mjs: `cf-mitigated:
challenge`, or a 403 from `server: cloudflare` without _headers' CSP whose body is Cloudflare's challenge page) is not
the site's answer. A WAF block, an Access denial or an edge error is: a visitor meets it too, and the smoke fails on it.
/ is asked again 3 times, 15, 30 and 60 s apart. If it is still challenged, the smoke warns "challenged by Cloudflare:
can't tell" and skips the checks of / and of the files / references. A challenged private path or unknown path is
"can't tell" too, never "behind Access" or the 404 page. A warning fails nothing, so no issue opens, and the run's
summary reads "passed, N can't tell". Every other answer, and every other check, stays strict. A skip rule in
Cloudflare's WAF would let the smoke see the site every time. It would need something a visitor can't send: a secret
header, not the smoke's user agent, which anyone can copy.

## The stills

The openings' stills (the world's first frames, baked by tools/gpu/bake-stills.js, #197) are not
in the repository: each served build's set is a release of it, `stills-<key>` with one asset `stills.pack`, where the
key is tools/stills.mjs worldKey, a sha256 of the plain build but its stills and build.txt.
The Cloudflare build fetches its own key's set with STILLS_TOKEN (a Pages variable of type Text, not Secret: the
owner's steps below) and ships without it on any failure.
The key is the whole served build, so any served change (a sound, a stylesheet, a font) is a new key, and a set is
only ever its own world's:
- stills.yml, after every green Gate run on main: is the set for the tip's key up (one request)? Then the tip's commit
  status `stills` is success. Not up: pending, and the bake jobs make it (never a red main: the status says why).
- The deploy gate (merge-bot.mjs): a tip that has tools/gpu/bake-stills.js waits only while its `stills` status is
  anything but success (bot-rules.mjs stillsReady). No status waits too (the hub, 2026-11-26: since #543 CI bakes
  every tip's set, so no status means no set yet): stills.yml posts none for a commit no longer main's tip, nor where
  main's gate was cancelled, so live moves once the walk reaches a tip that has its set. When the walk's tip has no set yet,
  live goes to the newest earlier tip the walk itself stops on that has one (deploy-walk.mjs bakedTo: the walk run over
  the tips up to each candidate, 20 back at most, so a red tip and its revert never qualify), else stays (the hub,
  2026-11-26). merge.yml ticks when stills.yml completes.
- post-deploy.yml: at a live commit with the bake, one still of live's own set is fetched from derekzhou.com, 200 and
  its sha256; with no set, live must ship without stills cleanly (.github/ci/stills-live.mjs).
The bake (about 76 minutes for all 2,304 stills, seconds a key it cached) ran on the PC's RTX 4090 until 2026-11-23;
from then until 2026-11-26 CI baked none, so every served change shipped without stills and a phone waited for the
world's own first frame (measured: the still on screen by about 1.7 s on a slow phone network, the world's frame 11-15
s on SwiftShader). Since 2026-11-26 stills.yml bakes on GitHub's hosted runners; since 2026-11-30 (the hub: main to live under 30 min)
by Mesa's llvmpipe, not SwiftShader (bake-stills.js --soft --mesa: a headed full Chromium on xvfb, ANGLE's GL backend;
headless Chromium always falls back to SwiftShader; the bake reads its renderer first and stops on anything but
llvmpipe). A still's time is the world's build over its 41 frames in the GPU process (94% of the CPU); measured on a
4-core box like ubuntu-latest, 32 stills: SwiftShader with two processes 3.88 stills a minute, llvmpipe 10.6 with two
browsers, 12.4 with three, 13.2 with four, its stills against SwiftShader's mean 0.03-0.05/255, 99th percentile 1,
0.01-0.05% of pixels over 8/255. And --same: of a set's 2,304 stills 1,536 are distinct (dawn's are day's bytes,
rain's sunset's: those hours land on the same skies), so for each opening the bake draws every hour's cheapest still
first (lo, 393x524) and the hours whose probes are the same bytes are drawn once, the same bytes under each name (the
world reads the hour only for its opening and never the wall clock: test/unit/stills.mjs pins it). 16 jobs, each whole
openings (--shard I/16 by k), three browsers on one queue (--procs 3); then the up job merges them
(tools/stills-merge.mjs: the whole set or none) and puts it up. At most 8 bake jobs at once (max-parallel, the hub,
2026-11-28: at 14 PR gates queued behind the bake), leaving 12 of the 20 hosted runners for gates; short jobs, so a
fast runner takes the next. A job's cap stays 75 min (SwiftShader's 100 jobs of five bakes: 15.5-46.0 min). By hand,
stills.yml's dispatch with measure true bakes a main gate's build whatever is up and releases nothing (timing a change
to the bake before it lands).
A change the stills cannot see bakes nothing (2026-11-30, the hub; the owner: "why do u need to do all that ... if its
just changes to birds"). A still is the world's canvas at its first shown frame, never the page's words or footer, and
the ink birds are never in a first frame (their flights begin from beyond an edge once the world shows), so the bake
holds their scripts back. When a tip's world has no set, stills.yml asks tools/stills-same.mjs about the gate's base
build: if none of the canvas's own files differs (tools/stills.mjs seenDiff: the world, the realms, plan.js, hour.js,
index.html, _headers and any file not named) and, where a page file does (the stylesheet, a font, sound.js, score.js,
site.js), every DOM value the world reads is the same in both builds in all 144 windows and hours the bake draws (the
canvas's box, the words' boxes the moonlit opening keeps its moon clear of, the name's drawing, main's and the footer's
boxes, --svh, --still, <html>'s attributes), the base's set goes up again under the tip's key
(tools/stills-release.mjs --reuse, every blob checked) and the status is success within the need job: a style.css-only
change that moves no word (the sound icon at the footer's end, #561) or an inkbirds.js-only one reaches live minutes
after its gate. A CSS change that moves the words (the name 10 px down, the credit's size) is caught and baked.
test/unit/stills.mjs pins the files' sorting and every DOM read the world makes. No fail-fast: a re-run of the failed jobs keeps the finished shards. The looks against the 4090's last set (stills-9a78065e, commit adf73b15; 16 stills, every sky time
and tier and both a phone's and a desktop's shape): mean 0.26-0.43/255, 99th percentile 3-4, 0.0-0.46% of pixels over
8/255. While a key bakes its tip's `stills` status is pending, so live stays at the last tip with a set; a bake that
does not finish posts failure, saying why. Without a set (a token gone, a failed bake) the build still ships without
stills cleanly (tools/checks/47-first-paint.sh). Later: a key of what the canvas reads (sound and the site's metadata
are outside it; CSS, fonts and the words reach it), so a change it never sees keeps its set.
The bake is made only once no validate job of a main Gate is queued (2026-12-11, the hub's ruling: main's validate never waits behind a bake): the need job waits, 30 min at most, then the bake starts anyway, said so; if main moved on meanwhile nothing bakes and the commit's stills status says why (only main's tip bakes). Measured over 37 main gates from 2026-12-10: main's validate waited a median 3 s, p90 175 s, at most 675 s; of the job-seconds waited, branch gates held the runners 85%, main's own jobs 8%, bakes 7%, and of the bake jobs running through those waits 55% had started while that gate was already queued (GitHub starts queued jobs in the order they were made). A bake already running when a main gate comes still finishes; its 8-runner cap stays.

The stills' sidecars (2026-12-10; the owner's one fetch, #619; the ink birds over the still, #618/#620): each still has a
`<still>.side.json` beside it in /assets/still/, its first frame's camera and land, which the world fetches once before
the show. Each bake job, after its stills, makes a --side twin of served/head (tools/gpu/twin.js --side, the still's
preload put back) and runs bake-stills.js --side on its openings: one sky's sidecars drawn (24 a job, about a minute
and a half), copied under the other five skies' names (the camera and the land are the opening's: one opening's six
skies measured the same bytes), and each opening's first also drawn under the last sky, which must be the same bytes or
the bake stops. They go in bake.json like the stills, ride in the same pack under the same key (tools/stills.mjs: every
still's sidecar or none, checked by the pack, the unpack and the build) and so reach live with their set. The reuse path
carries the base's only when the ink birds' files are the same too: #620's sidecar also holds the birds' programs'
uniforms, which their files set, so when stills-same.mjs finds the same first frames but the birds' files differ (and
the commit's twin makes sidecars), the bake jobs draw only the sidecars and the up job merges them with the base's
stills (tools/stills-release.mjs --fetch: the base's set without its sidecars). A side pass that fails leaves its job's stills as they are; stills-merge.mjs then leaves out every
sidecar with a warning, and the set goes up without them (the world, finding none, flies no birds over the still).

The owner's steps (once; until they are done the build ships without stills, as before):
1. A token: GitHub, Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token.
   Resource owner `zhyuka`; Only select repositories, `zhyuka/derekzhou.com`; Repository permissions, Contents:
   Read-only, nothing else. (When it expires the build ships without stills until it is renewed.)
2. The variable: Cloudflare, Workers & Pages, the project, Settings, Variables and Secrets: Type **Text** (not
   Secret: a Secret reaches Pages Functions at runtime only, never the build, which then says "stills: no STILLS_TOKEN"
   on /build.txt, as it did 2026-11-13), named `STILLS_TOKEN`, the token as its value, for Production. Then retry the
   production deployment; /build.txt's second line says what the fetch did.
3. The watch paths: Settings, Build, Build watch paths: add `tools/stills.mjs` and `tools/clips.mjs` (the list
   above, as .github/ci/deploy-inputs.txt has it).
Optional: a Pages deploy hook stored as the repository secret `STILLS_DEPLOY_HOOK`, which stills.yml calls once a new set
is up. Live rebuilds only for a commit that touches a deploy input (.github/ci/deploy-inputs.txt, Cloudflare's build
watch paths), so without the hook a set goes live with the next landing that touches one; a bump of src/sets.txt (below,
"The clips") is how to publish it without one.

## The clips

The openings' first seconds (docs/world.md, THE CLIP), baked as the stills are and fetched by the build the same way.

- **When.** clips.yml runs after each green Stills run on main, or by hand. Its prep job makes the release
  clips-<key> if missing. The key is tools/clips.mjs clipKey: what a clip can see, which is the canvas's scripts
  (world, realms, plan, hour) by content, so a change to the words, the stylesheet, the sound or the birds keeps the set.
- **By hand** (clips.yml's dispatch). `masters` and `ks` bake some shapes or some openings alone (a run for some
  openings has its own queue and skips the carry-over). `ref` bakes another branch of this repository, so a pull
  request's set is up before it lands: that branch's world, main's tools. `check` bakes only the seven samples below
  and compares them with this key's own set, to show whether the bake is reproducible; no set is touched.
- **The bake.** 12 jobs, all at once (the gates keep the other 8 runners). Each bakes its share with
  tools/gpu/bake-clips.js on llvmpipe and OpenH264 v2.7.0 (BSD-2, built from its pinned commit), in the hub's order:
  iPhone Safari's bands (393x629, 393x676), then the other phone bands, landscape, squarish.
- **The release.** Each clip is uploaded as soon as it is baked, named <sky>-<k>-<shape>.<sha256>.mp4, and a clip
  already up is not baked again.
- **Live never waits.** The build places whatever the release holds when it runs (STILLS_TOKEN, as for the stills;
  CLIPS_DIR or clips/ for a local set), each clip checked against the sha256 its name carries. It places them only
  over a placed set of stills. It puts the page's video back (taken out of every build before the stills' world key
  is read, like the still's preload) and marks the still's preload data-clips, which is hour.js's cue. An opening
  and shape with no clip shows its still.
- **Carry-over.** A world change the bake never runs (the clip's catch-up, the cut) still makes a new clip key. For a
  key whose set is not whole yet (576), clips.yml's carry job first bakes seven sample clips at 393x629 (day at lands 0, 4, 7, 11, 12 and 15, night
  at 15). If every one is byte for byte the last set's clip of that name, it copies that whole set to the new release
  (tools/clips-carry.mjs; the last set is the fullest other one), and the bake bakes only what is still missing. If any differs, nothing is carried over and
  the bake bakes the set as before. The hub approved this on 2026-12-24, with lands 4, 11 and 15 in the sample.
- **Addresses.** Each placed set gets a folder of its own, /assets/still/<8 hex>/ and /assets/clip/<8 hex>/
  (docs/caching.md), because /assets/* is cached for a year.
- **Going live.** Live picks a set up only when it is next built, and Cloudflare builds only a commit that touches a
  deploy input (.github/ci/deploy-inputs.txt, the build watch paths). So a set finished between landings goes live with
  the next landing that touches a deploy input, not with every landing (2026-12-24: #718 touched none, and live kept
  36 of 64 clips at 393x629 with all 64 up). To publish a set without such a landing, bump the one line in
  src/sets.txt (`clips <key 8 hex> <N> of 576`): src/ is a deploy input, and the file is never served, never in an
  assembled script and in neither key, so the build is byte for byte the same and only the set changes. To rebuild
  at once instead, the owner can add a deploy hook, once:
  1. In Cloudflare: Workers & Pages, then the derekzhou project, then Settings, then Builds, then Deploy hooks, then
     Add deploy hook. Name it clips, choose the branch live, and copy the URL it shows.
  2. In GitHub: zhyuka/derekzhou.com, then Settings, then Secrets and variables, then Actions, then New repository
     secret. Name it PAGES_DEPLOY_HOOK and paste the URL.

  clips.yml's last job then calls it once after every bake. Without the secret, that job does nothing.
- **Size and time.** Per clip at 16 s, a phone band is about 0.5-0.9 MB and a wide one about 1.4 MB. The high tier is
  9 shapes x 64 = 576 clips: about 5 h of wall time when 8 runners baked it (llvmpipe is the cost); 12 since
  2026-12-28, each job stopped at 300 minutes.
