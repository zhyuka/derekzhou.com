#!/usr/bin/env bash
# check: No author-style citation in a tracked file
# kind: fast
# enforces: naming
# (CI lane, 2026-11-15) the owner's naming rule has no exemption, not even a licence's credit: a credit is its DOI or
# URL, never its authors (tools/checks/lib/citations.mjs; check-quick.mjs runs it too)
node tools/checks/lib/citations.mjs .
