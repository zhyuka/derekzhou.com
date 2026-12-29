#!/usr/bin/env bash
python3 tools/checks/lib/rules_check.py
python3 .claude/hooks/test_guard.py
python3 .claude/hooks/guard.py --scan
