#!/usr/bin/env bash
bad=0
node tools/checks/nocomments.mjs --check || bad=1
python3 tools/strip-comments.py --check || bad=1
exit $bad
