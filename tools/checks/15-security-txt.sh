#!/usr/bin/env bash
exp=$(grep -oP 'Expires: \K.*' site/.well-known/security.txt)
if [ "$(date -d "$exp" +%s)" -le "$(date +%s)" ]; then
  echo "::error::security.txt Expires ($exp) is in the past — update it"
  exit 1
fi
echo "security.txt valid until $exp"
