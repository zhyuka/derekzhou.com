#!/usr/bin/env bash
patterns=(
  'AKIA[0-9A-Z]{16}'
  'sk-[a-zA-Z0-9]{20,}'
  'ghp_[a-zA-Z0-9]{36}'
  'password\s*[:=]\s*["\x27][^"\x27]{8,}'
)
found=0
for pattern in "${patterns[@]}"; do
  if { git rev-parse --is-inside-work-tree >/dev/null 2>&1 && git grep -nE "$pattern" -- '*.html' '*.css' '*.js' '*.json' '*.yml' '*.yaml' '*.md' '*.txt'; } || { ! git rev-parse --is-inside-work-tree >/dev/null 2>&1 && grep -rEn "$pattern" --include='*.html' --include='*.css' --include='*.js' --include='*.json' --include='*.yml' --include='*.yaml' --include='*.md' --include='*.txt' . 2>/dev/null | grep -v node_modules; }; then
    echo "POTENTIAL SECRET found matching: $pattern"
    found=1
  fi
done
if [ "$found" -eq 1 ]; then
  echo "::error::Potential secrets detected in source files"
  exit 1
fi
echo "No secrets found"
