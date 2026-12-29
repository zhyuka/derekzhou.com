#!/bin/bash
set -e
R=$1; O=$2
case $R in /*) ;; *) R=$PWD/$R ;; esac; case $O in /*) ;; *) O=$PWD/$O ;; esac
rm -rf "$O"; mkdir -p "$O"
( cd "$R" && node tools/build.mjs --plain "$O/site" >/dev/null )
( cd "$R" && node tools/parts.mjs assemble --ship --min-glsl src "$O/ship" >/dev/null )
cp -r "$O/site" "$O/rd"
for f in world.js realm-kit.js realm-dunes.js realm-above.js inkbirds.js; do cp "$O/ship/$f" "$O/rd/$f"; done
node -e '
const fs=require("fs"),f=process.argv[1];let t=fs.readFileSync(f,"utf8");
const a="cellsDrawn: 0, ringIdx: 0, ringAll: 0, vols: 0, flocks: 0, gc: 0, volFrag: 0 }, PROF = null;";
if(t.split(a).length!==2) throw new Error("PROF line not found once");
t=t.replace(a,a.replace("PROF = null","PROF = (window.__PROF || null)"));if(t.split("\n  function recMark() {}").length!==2) throw new Error("recMark");t=t.replace("\n  function recMark() {}","\n  var REC = null;\n  window.__W = function () { return { t: SIM.t, kwPart: !!KW.part, kwRest: KWR ? KWR.length - KW.ri : -1, late: LATE.n, cells: SIM.V && SIM.V.cellList ? SIM.V.cellList.length : 0, rung: RUNG, held: HELD, fx: DRAG.x, fy: DRAG.y, down: INP.down, lat: REL.lat, yaw: Math.atan2(CAM.f[0], CAM.f[2]), yawS: CS.yawV, yawP: CSP.yawV, a: SIM.alpha, clk: CLK[1] }; };\n  function recMark() {}");fs.writeFileSync(f,t);' "$O/rd/world.js"
echo ok
