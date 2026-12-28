#!/usr/bin/env bash
python3 .claude/hooks/guard.py --selftest-messages
python3 .claude/hooks/guard.py --messages
