#!/usr/bin/env bash
f=site/.well-known/security.txt
exp=$(grep -oP '^Expires: \K.*' "$f") || { echo "::error::$f has no Expires line"; exit 1; }
[ "$(printf '%s\n' "$exp" | wc -l)" -eq 1 ] || { echo "::error::$f has more than one Expires line"; exit 1; }
at=$(date -d "$exp" +%s) || { echo "::error::$f: Expires \"$exp\" is not a date"; exit 1; }
if [ "$at" -le "$(date +%s)" ]; then
  echo "::error::security.txt Expires ($exp) is in the past — update it"
  exit 1
fi
echo "security.txt valid until $exp"
