#!/usr/bin/env bash
py=
for p in python3 /usr/bin/python3; do if "$p" -c 'import yaml' 2>/dev/null; then py=$p; break; fi; done
if [ -z "$py" ]; then
  python3 -m pip install --quiet --disable-pip-version-check --target "$RUNNER_TEMP/pyyaml" 'pyyaml==6.0.3'
  export PYTHONPATH="$RUNNER_TEMP/pyyaml"; py=python3
fi
"$py" tools/checks/lib/workflows_yaml.py
