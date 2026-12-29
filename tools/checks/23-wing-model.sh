#!/usr/bin/env bash
if [ -z "${GITHUB_ACTIONS:-}" ] && ! { command -v python >/dev/null && python -m pip install --quiet --disable-pip-version-check numpy==2.5.3 >/dev/null 2>&1; }; then
  echo "::warning::the wing model's check skipped here: this machine's python cannot install numpy==2.5.3 (CI runs it)"
  exit 0
fi
python -m pip install --quiet --disable-pip-version-check numpy==2.5.3
python -I tools/birds/form/mkform.py build/facetform.js > /dev/null
if ! cmp -s build/facetform.js src/birds/model/facetform.js; then
  echo "::error::src/birds/model/facetform.js is not what tools/birds/form/mkform.py makes (run it and commit the result)"
  exit 1
fi
python -I tools/birds/model/make.py --check
