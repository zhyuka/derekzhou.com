#!/usr/bin/env bash
# check: The ink birds' behaviour, simulated
# test/birds.mjs (about 20 s): the real ink birds module run headless (tools/birds/sim.mjs) over random scenes at
# 960x600, 390x844, 820x1180 and 360x640 (the first arrival and the side-wind sweep on 2560x1440 too: test/birds-scenes.mjs
# CI_SIZES, FA_SIZES, SIDE_SIZES), against the research's numbers. The full run: BIRDS_N=16 BIRDS_LONG=1 node test/birds.mjs.
# (check-speed) each test of test/birds.mjs in its own process, side by side (their names read from the file, so a new
# test runs too): the slowest alone, not their sum
# (CI lane, 2026-11-24) `# parts: 3`: tools/check.mjs runs this as three checks on a push, CHECK_PART=0/3 .. 2/3, each
# the tests whose place in the list (over all five files) falls to it, so three shards take them side by side (177 s on
# one runner: the gate's long pole). The clock test is part 0's. Unset (plants, --only, a run by hand): every test.
# (CI lane, 2026-12-09, the hub's gate wall time) `# parts: 6` on eight shards: its 96 tests in three parts took 672-924 s
# each, about 32 processes on a 4-core runner, the slowest shard's whole time; six leaves two shards free of it.
# parts: 6
# inputs: test/birds*.mjs tools/birds/** src/birds/** test/ground.mjs test/golden/ground/** tools/parts.mjs tools/glslmin.mjs tools/plan.mjs package-lock.json tools/checks/lib/birds-parts.mjs tools/checks/birds-seconds.json tools/checks/35-birds.plants.json
# (the hub's (e), 2026-12-02) a plant's run (tools/check.mjs --prove sets CHECK_PLANT_AT) asks only that some test
# fails, so the population's openings run at 60 visits a sky there, not 1,000 (4.5 min a sky on 4 cores): with every
# plant re-running the whole suite, a change to this file cost hours in prove. Its long stays run as ever.
if [ -n "${CHECK_PLANT_AT:-}" ]; then export BIRDS_VISITS="${BIRDS_VISITS:-60}"; fi
# (CI lane, 2026-12-10; the hub: prove 2/5 ran 1.5 h, each plant here the whole suite, about 12 min) a plant may name the
# test that catches it ("test": its exact name, in one of the five files below). A plant's run (tools/check.mjs hands it
# the plant, CHECK_PLANT) runs that test alone first and is caught at its failure; if the plant names none, the whole
# suite. A plant's run says which test caught it ("plant caught by:", which check.mjs prints under the plant), so a
# plant with no name can be given its own. Every run but a plant's checks that each named test is one of the files':
# a name no file holds fails here, never in a plant's run.
# (CI lane, 2026-12-11, the hub's 15:09Z ask: prove was a bird-test PR's long pole) a named test that passes with the
# plant in ends the run: the plant is not caught (prove says MISSED, and why). Before, it ran the whole suite looking for
# another catcher: on #671's gate (48799090574) two such runs took 52 min each and one 9 min, against 2,961 s for the
# other 88 plants together. Every plant is still shown caught, now by its own named test. A plant that expects a pass
# ("expect": "pass") still runs the whole suite, which must pass.
FILES=(test/birds.mjs test/birds-motion.mjs test/birds-flock.mjs test/birds-wind.mjs test/birds-population.mjs)
named() {   # $1: a plant's JSON line (or this check's plants file, with --all); prints FILE<TAB>^PATTERN$<TAB>NAME of its test
  node - "$@" "${FILES[@]}" <<'JS'
const fs = require('fs'), [a, b, ...rest] = process.argv.slice(2), all = a === '--all', files = all ? rest : [b, ...rest];
const tests = new Map();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/^test\('((?:[^'\\]|\\.)*)'/gm)) tests.set(m[1].replace(/\\(.)/g, '$1'), f);
const pat = (n) => '^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
if (all) {
  const bad = JSON.parse(fs.readFileSync(b, 'utf8'))['tools/checks/35-birds.sh'].filter((p) => p.test !== undefined && !tests.has(p.test));
  for (const p of bad) console.log(`::error::35-birds: a plant names a test none of the five files holds: "${p.test}" (${p.why.slice(0, 60)})`);
  process.exit(bad.length ? 1 : 0);
}
const p = JSON.parse(a);
if (p.test && tests.has(p.test)) console.log([tests.get(p.test), pat(p.test), p.test].join('\t'));
else if (p.test) console.log('#none\t-\t' + p.test);
JS
}
if [ -z "${CHECK_PLANT_AT:-}" ]; then named --all tools/checks/35-birds.plants.json; fi
skip=
if [ -n "${CHECK_PLANT_AT:-}" ] && [ -n "${CHECK_PLANT:-}" ]; then
  IFS=$'\t' read -r nf np nn < <(named "$CHECK_PLANT") || true
  if [ "${nf:-}" = '#none' ]; then echo "birds: the plant names a test no file holds ($nn): the whole suite"
  elif [ -n "${nf:-}" ]; then
    if node --test --test-reporter=tap --test-name-pattern="$np" "$nf" > "$RUNNER_TEMP/named" 2>&1; then
      if node -e 'process.exit(JSON.parse(process.argv[1]).expect === "pass" ? 0 : 1)' "$CHECK_PLANT"; then
        echo "birds: the plant's own test passed ($nn), as the plant expects: the whole suite"; skip=$np
      else
        echo "birds: the plant's own test passed with the plant in ($nn), so that test does not catch it; a plant's run is its named test alone: name the test that catches it"; exit 0
      fi
    else
      tail -n 60 "$RUNNER_TEMP/named"; echo "birds: a plant's run stopped at its own test"; echo "plant caught by: $nn"; exit 1
    fi
  fi
fi
part=0; parts=1
if [[ "${CHECK_PART:-}" =~ ^([0-9]+)/([0-9]+)$ ]]; then part=${BASH_REMATCH[1]}; parts=${BASH_REMATCH[2]}; fi
# (CI lane, 2026-12-10; the hub: the gate's p90) a part's tests are no longer those whose place in the list falls to it:
# tools/checks/lib/birds-parts.mjs deals them longest first by tools/checks/birds-seconds.json, each to the part with
# the least so far (before, part 2 held the facing test and afterglow's first minute, 632 s locally, 696-706 s on main)
declare -A MINE=()
if [ "$parts" -gt 1 ]; then while IFS=$'\t' read -r mf mn; do MINE["$mf"$'\t'"$mn"]=1; done < <(node tools/checks/lib/birds-parts.mjs "$part" "$parts" "${FILES[@]}"); fi
pids=(); i=0; total=0; clock=(); k=0; tn=()
for f in "${FILES[@]}"; do   # (birds-motion.mjs: the drawn motion, frame by frame, at the page's loop; birds-flock.mjs: how a flock flies together; birds-wind.mjs: in the dunes' wind; birds-population.mjs: the sky's birds about a moving eye)
  mapfile -t names < <(node -e "for (const m of require('fs').readFileSync(process.argv[1], 'utf8').matchAll(/^test\('((?:[^'\\\\]|\\\\.)*)'/gm)) console.log(m[1].replace(/\\\\(.)/g, '\$1'))" "$f")
  [ "${#names[@]}" -gt 0 ] || { echo "::error::no test found in $f"; exit 1; }
  ! grep -nE 'test\(`' "$f" || { echo "::error::$f: a test named by a template is never run here (give it a plain name)"; exit 1; }
  for n in "${names[@]}"; do
    pat=$(node -e "process.stdout.write('^' + process.argv[1].replace(/[.*+?^\${}()|[\]\\\\]/g, '\\\\$&') + '$')" "$n")
    [ "$pat" != "$skip" ] || continue   # (a plant's own test, run alone above and passed)
    if [[ "$n" == *"slow phone"* ]]; then [ "$part" -eq 0 ] && { clock=("$pat" "$f"); total=$((total + 1)); }; continue; fi   # (the cost test reads the clock: run alone, after the rest)
    [ "$parts" -eq 1 ] || [ -n "${MINE["$f"$'\t'"$n"]:-}" ] || continue   # (this part's: birds-parts.mjs)
    total=$((total + 1)); tn[$i]=$n
    node --test --test-reporter=tap --test-name-pattern="$pat" "$f" > "$RUNNER_TEMP/b$i" 2>&1 & pids+=($!); i=$((i + 1))
  done
done
rc=0
if [ -n "${CHECK_PLANT_AT:-}" ]; then
  # (the hub, 2026-12-02) a plant's run needs one failing test to be caught: so its tests are waited on as they end, and at
  # the first that fails the rest are stopped and its tail printed. A caught plant costs its quickest failing test, not
  # the slowest test's 388 s; a missed plant, or one expected to pass, still runs every test
  declare -A who; for j in "${!pids[@]}"; do who[${pids[$j]}]=$j; done
  left=${#pids[@]}
  while [ "$left" -gt 0 ]; do
    fin=; st=0; wait -n -p fin || st=$?; [ -n "$fin" ] || break; left=$((left - 1))   # (any of them: wait -n with ids a finished one no longer names fails "no such job")
    if [ "$st" -ne 0 ] && [ -n "$fin" ]; then
      for q in "${pids[@]}"; do pkill -TERM -P "$q" 2>/dev/null || true; kill "$q" 2>/dev/null || true; done; wait 2>/dev/null || true   # (node --test runs each file in a child: it is stopped too; every step || true, check.mjs running this under bash -e)
      tail -n 60 "$RUNNER_TEMP/b${who[$fin]}"; echo "birds: a plant's run stopped at its first failing test (of $total)"; echo "plant caught by: ${tn[${who[$fin]}]}"; exit 1
    fi
  done
else
  for p in "${pids[@]}"; do wait "$p" || rc=1; done
fi
if [ "${#clock[@]}" -eq 2 ]; then node --test --test-reporter=tap --test-name-pattern="${clock[0]}" "${clock[1]}" > "$RUNNER_TEMP/b$i" 2>&1 || rc=1; fi
cat "$RUNNER_TEMP"/b*
ran=$(cat "$RUNNER_TEMP"/b* | grep -cE '^(ok|not ok) [0-9]+ - ' || true)
cost=$(cat "$RUNNER_TEMP"/b* | grep -oE 'cost: [0-9.]+ ms a frame, the lowest of [0-9]+ batches of [0-9]+' | head -1 || true)   # (the runner's quietest batch on the line a passing check shows: the hub, 2026-12-10 16:25Z)
echo "birds: $total tests in $total processes, $ran ran$([ "$parts" -gt 1 ] && echo " (part $((part + 1)) of $parts)")${cost:+; $cost}"
[ "$ran" -eq "$total" ] || { echo "::error::birds: $ran of $total tests ran"; rc=1; }
exit $rc
