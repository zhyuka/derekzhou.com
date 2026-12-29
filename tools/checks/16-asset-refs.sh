#!/usr/bin/env bash
cd build/site
fail=0
refs=$(grep -ohE '(href|src)="/[^"#]+"' index.html 404.html work.html | sed -E 's/^(href|src)="//; s/"$//')
refs="$refs $(grep -oE 'Link: <[^>]+>' _headers | sed -E 's/Link: <//; s/>//')"
refs="$refs $(grep -ohE "url\(['\"]?/[^'\")]+" style.css | sed -E "s/^url\(['\"]?//")"
refs="$refs $(grep -ohE "[\"'\`]/assets/[^\"'\`]+\.[a-z0-9]+[\"'\`]" ./*.js | tr -d "\"'\`")"
refs="$refs $(grep -oE '^/[A-Za-z0-9._-]+\.(css|js|woff2|svg|png)$' _headers)"
for ref in $refs; do
  if [ ! -f ".${ref}" ] && ! { [[ "$ref" =~ ^/[a-z0-9-]+$ ]] && [ -f ".${ref}.html" ]; }; then
    echo "::error::Reference $ref does not exist as a file"
    fail=1
  else
    echo "OK: $ref"
  fi
done
for f in style.css hour.js sound.js score.js world.js realm-*.js facetform.js facetpose.js wingmodel.js model.js labbird.js birdwing.js inkbirds.js; do
  if [ -f "$f" ] && ! grep -q "\"/$f\"" index.html; then
    echo "::error::$f exists but index.html does not reference it"
    fail=1
  fi
  if [ -f "$f" ] && ! grep -qx "/$f" _headers; then
    echo "::error::$f has no immutable cache block in _headers"
    fail=1
  fi
done
for f in $(find . -type f \( -name '*.js' -o -name '*.css' \) | sed 's|^\./||' | sort); do
  if ! grep -qE "(src|href)=\"/$f\"" index.html 404.html work.html && ! { case "$f" in plan.js) grep -q "new Worker(./$f.)" world.js;; *) false;; esac; }; then
    echo "::error::$f is shipped but no page loads it"
    fail=1
  fi
done
[ "$fail" -eq 0 ] && echo "All references resolve"
exit $fail
