#!/usr/bin/env bash
if node tools/checks/lib/installed.mjs; then echo "packages: as the lock has them"
elif [ -L node_modules ]; then echo "node_modules is a link and not what package-lock.json asks for: npm ci would empty the folder it points to"; exit 1
else npm ci --no-audit --no-fund --ignore-scripts; fi
node tools/parts.mjs assemble src build/src
node tools/parts.mjs assemble --ship src build/ship
