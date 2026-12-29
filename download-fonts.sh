#!/usr/bin/env bash
set -euo pipefail
mkdir -p "$(dirname "$0")/site/assets/fonts"
cd "$(dirname "$0")/site/assets/fonts"
VERSION=1.7.2
SHA512=Gu5lDFa3pLRyoBlBPf0QIFHVdWAnpco7fS1bJm41jyLPFoguBgiubseUN2oLXMgqZ7uxAxDoXcHMhCY/fOTTgg==
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL --retry 3 --max-time 120 -o "$tmp/geist.tgz" "https://registry.npmjs.org/geist/-/geist-$VERSION.tgz"
got=$(openssl dgst -sha512 -binary "$tmp/geist.tgz" | openssl base64 -A)
[ "$got" = "$SHA512" ] || { echo "download-fonts: geist-$VERSION.tgz is not the package pinned here (sha512 $got): nothing written" >&2; exit 1; }
tar xzf "$tmp/geist.tgz" -C "$tmp"
cp "$tmp/package/dist/fonts/geist-sans/Geist-Variable.woff2" .
cp "$tmp/package/dist/fonts/geist-mono/GeistMono-Regular.woff2" .
cp "$tmp/package/LICENSE.txt" OFL.txt
ls -l Geist-Variable.woff2 GeistMono-Regular.woff2 OFL.txt
