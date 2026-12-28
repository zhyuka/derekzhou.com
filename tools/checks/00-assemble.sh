#!/usr/bin/env bash
npm ci --no-audit --no-fund --ignore-scripts
node tools/parts.mjs assemble src build/src
node tools/parts.mjs assemble --ship src build/ship
