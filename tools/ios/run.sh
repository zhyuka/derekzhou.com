#!/bin/bash
set -euo pipefail
URL=$1; OUT=$2; SECS=${3:-30}
here=$(cd "$(dirname "$0")" && pwd)
b=$(mktemp -d); trap 'rm -rf "$b"' EXIT; app="$b/Lab.app"; mkdir -p "$app"
arch=$(uname -m); [ "$arch" = arm64 ] || arch=x86_64
xcrun -sdk iphonesimulator swiftc -parse-as-library -O -target "$arch-apple-ios16.0-simulator" "$here/Lab.swift" -o "$app/Lab"
cp "$here/Info.plist" "$app/"; cp "$here/../android/app/src/main/assets/observe.js" "$app/"
codesign -s - --force "$app" >/dev/null
udid=${SIM_UDID:-$(xcrun simctl list devices available -j | python3 -c '
import json,sys
d=json.load(sys.stdin)["devices"]
import re
num=lambda n:int((re.search(r"iPhone (\d+)",n) or [0,0])[1]) if re.search(r"iPhone \d+",n) else 0
c=[(k,x) for k,v in d.items() if "iOS" in k for x in v if x["name"].startswith("iPhone") and "Plus" not in x["name"] and "Max" not in x["name"]]
c.sort(key=lambda kx:([int(n) for n in kx[0].split("iOS-")[1].split("-")],num(kx[1]["name"]),"Pro" not in kx[1]["name"]))
sys.exit("run.sh: no iPhone among the available simulators: "+(", ".join(sorted(k.split(".")[-1] for k in d)) or "none at all")) if not c else print(c[-1][1]["udid"])')}
name=$(xcrun simctl list devices -j | python3 -c "
import json,sys
for k,v in json.load(sys.stdin)['devices'].items():
  for x in v:
    if x['udid']=='$udid': print(x['name'].replace(' ','-')+'_'+k.split('iOS-')[-1])")
echo "simulator $name ($udid)"
xcrun simctl boot "$udid" 2>/dev/null || true
xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl uninstall "$udid" com.derekzhou.lab 2>/dev/null || true
xcrun simctl install "$udid" "$app"
xcrun simctl launch --terminate-running-process "$udid" com.derekzhou.lab -url "$URL" -secs "$SECS" ${LAB_CLIP:+-clip 1} ${LAB_NOMMS:+-nomms 1} ${LAB_FAULT:+-fault $LAB_FAULT}
data=$(xcrun simctl get_app_container "$udid" com.derekzhou.lab data)
for _ in $(seq 1 $((SECS * 2 + 60))); do [ -f "$data/Documents/done" ] && break; sleep 1; done
[ -f "$data/Documents/done" ] || echo "::warning::the lab app did not finish both visits"
mkdir -p "$OUT"
if compgen -G "$data/Documents/wv-*.txt" > /dev/null; then mkdir -p "$OUT/$name"; cp "$data"/Documents/wv-*.txt "$OUT/$name/"
else echo "::warning::the lab app wrote no readings (it never began a visit): nothing for $name"; fi
xcrun simctl terminate "$udid" com.derekzhou.lab 2>/dev/null || true
ls -la "$OUT"/*/ 2>/dev/null || true
