#!/usr/bin/env bash
if [ -n "${CHECK_PLANT_AT:-}" ]; then export BIRDS_VISITS="${BIRDS_VISITS:-60}"; fi
FILES=(test/birds.mjs test/birds-motion.mjs test/birds-flock.mjs test/birds-wind.mjs test/birds-population.mjs)
named() {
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
declare -A MINE=()
if [ "$parts" -gt 1 ]; then while IFS=$'\t' read -r mf mn; do MINE["$mf"$'\t'"$mn"]=1; done < <(node tools/checks/lib/birds-parts.mjs "$part" "$parts" "${FILES[@]}"); fi
pids=(); i=0; total=0; clock=(); k=0; tn=()
for f in "${FILES[@]}"; do
  mapfile -t names < <(node -e "for (const m of require('fs').readFileSync(process.argv[1], 'utf8').matchAll(/^test\('((?:[^'\\\\]|\\\\.)*)'/gm)) console.log(m[1].replace(/\\\\(.)/g, '\$1'))" "$f")
  [ "${#names[@]}" -gt 0 ] || { echo "::error::no test found in $f"; exit 1; }
  ! grep -nE 'test\(`' "$f" || { echo "::error::$f: a test named by a template is never run here (give it a plain name)"; exit 1; }
  for n in "${names[@]}"; do
    pat=$(node -e "process.stdout.write('^' + process.argv[1].replace(/[.*+?^\${}()|[\]\\\\]/g, '\\\\$&') + '$')" "$n")
    [ "$pat" != "$skip" ] || continue
    if [[ "$n" == *"slow phone"* ]]; then [ "$part" -eq 0 ] && { clock=("$pat" "$f"); total=$((total + 1)); }; continue; fi
    [ "$parts" -eq 1 ] || [ -n "${MINE["$f"$'\t'"$n"]:-}" ] || continue
    total=$((total + 1)); tn[$i]=$n
    node --test --test-reporter=tap --test-name-pattern="$pat" "$f" > "$RUNNER_TEMP/b$i" 2>&1 & pids+=($!); i=$((i + 1))
  done
done
rc=0
if [ -n "${CHECK_PLANT_AT:-}" ]; then
  declare -A who; for j in "${!pids[@]}"; do who[${pids[$j]}]=$j; done
  left=${#pids[@]}
  while [ "$left" -gt 0 ]; do
    fin=; st=0; wait -n -p fin || st=$?; [ -n "$fin" ] || break; left=$((left - 1))
    if [ "$st" -ne 0 ] && [ -n "$fin" ]; then
      for q in "${pids[@]}"; do pkill -TERM -P "$q" 2>/dev/null || true; kill "$q" 2>/dev/null || true; done; wait 2>/dev/null || true
      tail -n 60 "$RUNNER_TEMP/b${who[$fin]}"; echo "birds: a plant's run stopped at its first failing test (of $total)"; echo "plant caught by: ${tn[${who[$fin]}]}"; exit 1
    fi
  done
else
  for p in "${pids[@]}"; do wait "$p" || rc=1; done
fi
if [ "${#clock[@]}" -eq 2 ]; then node --test --test-reporter=tap --test-name-pattern="${clock[0]}" "${clock[1]}" > "$RUNNER_TEMP/b$i" 2>&1 || rc=1; fi
cat "$RUNNER_TEMP"/b*
ran=$(cat "$RUNNER_TEMP"/b* | grep -cE '^(ok|not ok) [0-9]+ - ' || true)
cost=$(cat "$RUNNER_TEMP"/b* | grep -oE 'cost: [0-9.]+ ms a frame, the lowest of [0-9]+ batches of [0-9]+' | head -1 || true)
echo "birds: $total tests in $total processes, $ran ran$([ "$parts" -gt 1 ] && echo " (part $((part + 1)) of $parts)")${cost:+; $cost}"
[ "$ran" -eq "$total" ] || { echo "::error::birds: $ran of $total tests ran"; rc=1; }
exit $rc
