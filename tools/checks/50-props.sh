#!/usr/bin/env bash
part=0; parts=1
if [[ "${CHECK_PART:-}" =~ ^([0-9]+)/([0-9]+)$ ]]; then part=${BASH_REMATCH[1]}; parts=${BASH_REMATCH[2]}; fi
if [ "$part" -eq 0 ]; then node tools/props.mjs; fi
node tools/birds/twin.mjs --part "$part/$parts"
