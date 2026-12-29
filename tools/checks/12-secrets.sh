#!/usr/bin/env bash
q="[\"']"; nq="[^\"']"
patterns=(
  'A[KS]IA[0-9A-Z]{16}'
  'sk-[a-zA-Z0-9]{20,}'
  '(^|[^a-zA-Z0-9])sk-(ant|proj|svcacct|admin)-[a-zA-Z0-9_-]{20,}'
  'gh[pousr]_[a-zA-Z0-9]{36}'
  'github_pat_[a-zA-Z0-9_]{40,}'
  'xox[abeoprs]-[a-zA-Z0-9-]{20,}'
  'AIza[0-9A-Za-z_-]{35}'
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  "password$q?[[:space:]]*[:=][[:space:]]*$q$nq{8,}"
)
found=0
for pattern in "${patterns[@]}"; do
  rc=0; git grep --untracked -nIE -e "$pattern" -- . || rc=$?
  case $rc in
    0) echo "POTENTIAL SECRET found matching: $pattern"; found=1 ;;
    1) ;;
    *) echo "::error::git grep could not search for $pattern (exit $rc)"; exit 1 ;;
  esac
done
if [ "$found" -eq 1 ]; then
  echo "::error::Potential secrets detected in tracked files"
  exit 1
fi
echo "No secrets found (${#patterns[@]} patterns, every tracked text file)"
