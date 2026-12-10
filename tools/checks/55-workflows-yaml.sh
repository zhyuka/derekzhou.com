#!/usr/bin/env bash
# check: Every workflow and action parses
# kind: fast
# (the hub, 2026-12-10: #612's b7fae5a put a colon in a plain step name; gate.yml no longer parsed, GitHub ran it as a
# file with no jobs and posted no check run, and nothing said why) every .github/workflows/*.yml and
# .github/actions/*/action.yml read as YAML (tools/checks/lib/workflows_yaml.py: PyYAML, duplicate keys refused as
# GitHub refuses them), a workflow with its triggers and its jobs, an action with its runs; each failure as
# FILE:LINE:COL and the parser's message. tools/check-quick.mjs runs the same, so the Stop hook stops one before a
# push. A broken gate.yml or validate.yml never runs this check (GitHub cannot read the gate that would): that is
# check-quick's to catch; here, the other workflows and the actions. PyYAML: a python that has it (the runner's
# own), else pinned from PyPI into this check's temp.
# inputs: .github/workflows/* .github/actions/** tools/checks/lib/workflows_yaml.py
# plant: {"file": ".github/workflows/stills.yml", "find": "      - name: This job's openings' sidecars", "with": "      - name: This job's openings: sidecars", "why": "an unquoted colon in a step's name: the workflow no longer parses (GitHub runs no job of it, and says nothing)"}
py=
for p in python3 /usr/bin/python3; do if "$p" -c 'import yaml' 2>/dev/null; then py=$p; break; fi; done
if [ -z "$py" ]; then
  python3 -m pip install --quiet --disable-pip-version-check --target "$RUNNER_TEMP/pyyaml" 'pyyaml==6.0.3'
  export PYTHONPATH="$RUNNER_TEMP/pyyaml"; py=python3
fi
"$py" tools/checks/lib/workflows_yaml.py
