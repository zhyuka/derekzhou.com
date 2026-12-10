#!/usr/bin/env bash
# check: The ink birds' behaviour, simulated
# test/birds.mjs (about 20 s): the real ink birds module run headless (tools/birds/sim.mjs) over random scenes at
# 960x600 and 390x844, against the research's numbers. The full run: BIRDS_N=16 BIRDS_LONG=1 node test/birds.mjs.
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "LB.geom(s.kind, s.P22, s.B3, s.V46, 'this'); V = s.V46; }", "with": "LB.geom(s.kind, s.P22, s.B3, s.V46, 'this'); V = s.V46; if (b.st === 'perch') V[44] += 0.05; }", "why": "a point moved off the M while perched: a body or head bump again (the M itself)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "if ((dark && PW.appr) || t < PW.nextT", "with": "if (PW.appr || t < PW.nextT", "why": "the letters' turns one at a time by day again: a bird far off is a while coming, so the name stands empty (the by-day test: 2.80 arrivals a minute fall under 2)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "function airLo(b) { return 0.45 * b.K.v; }", "with": "function airLo(b) { return 2.5 * b.K.v; }", "why": "a landing that can never happen (#89's own plant)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "if (b.st !== 'fly' || b.offT > t) continue;", "with": "if (b.st !== 'fly') continue;", "why": "a crow that left the roost at first light picked to come down again at once (the roost test: 8 back on the words within a minute)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "(Math.abs(wr) > 1 && Math.cos(a) * Math.sign(wr) < 0.5 ? 100 : 0)", "with": "5 * Math.max(0, -Math.cos(a) * wr)", "why": "a side-wind gate over or under the perch: 80% against the wind on 32 seeds"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "if (s.xKey >= 0 && k !== s.xKey", "with": "if (false && s.xKey >= 0 && k !== s.xKey", "why": "the wings snapped at a change of what they do, a landing's among them (the second-landing test at 144 Hz: 2.40x the form bound)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "if (roost || P.wake) return;", "with": "if (P.wake) return;", "why": "a crow on the name left of its own wish between dusk and dawn (the roost not held: delight-life 1)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "MV[0] = V * Math.sin(g) + cx; MV[1] = L.v[1] + cy; MV[2] = V * Math.cos(g) + cz;", "with": "MV[0] = V * Math.sin(h) + cx; MV[1] = L.v[1] + cy; MV[2] = V * Math.cos(h) + cz;", "why": "a member flown along its leader's heading through the air, not its track: a formation slides apart in a side wind (the side-wind places test: median 18.79 spans)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "foldHalf: side([30, 62,", "with": "foldHalf: side([30, 20,", "why": "the half-folded wing's arm let down: its wrist hangs below the feet over a taller neighbouring glyph just after a touch (the held half-fold test)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "var cx = k * ex, cy = k * ey, cz = k * ez, cn = Math.sqrt(cx * cx + cy * cy + cz * cz), cs = cn > cap ? cap / cn : 1;", "with": "var cx = clamp(k * ex, -cap, cap), cy = clamp(k * ey, -cap, cap), cz = clamp(k * ez, -cap, cap), cs = 1;", "why": "the pull to a member's place clamped by axis, not by length: 0.176 of its speed off on every axis (the side-wind places test)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "fold: side([25, 45,", "with": "fold: side([25, -45,", "why": "the settled M's wings swept back and down, hanging below the feet through the letters (the hub's re-review 3)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "if (ok && headroom(c, T[i])) out.push(U);", "with": "if (ok) out.push(U);", "why": "every name ledge kept, those under a stroke too: a bird inside a closed counter (the PC's #314 frames, a crow inside the Z)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "n = Math.min(n, Math.floor(Math.max(0, (x - P.x) * dir) / step));", "with": "n = n;", "why": "a walk not planned to the stroke: it stops past the stroke's end, on the shoulder where the ink curves away (the planned-walk test: 2,029 of 2,216 walks end past the ink)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "if (P.yawTo !== undefined && t - P.yawT < P.yawD && t >= P.yawT) {", "with": "if (false) {", "why": "a leave in the middle of a turn: the turn drawn on, the crouch and the lift coming in at once at its end (1.89x the 144 Hz bound, the hub's round 8)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "var y = surfY(Lg.pts, P.x); o[0] = P.x; o[1] = y === y ? y : Lg.y;", "with": "var y = surfY(Lg.pts, P.x); o[0] = P.x; o[1] = (y === y ? y : Lg.y) + 2.5 * (P.li % 2);", "why": "a ledge's support 2.5 px off its neighbour's: a walk handing on from one to the next snaps its body (the walk-across-ledges test: 2.39x the 144 Hz bound)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "(P.hopTurn ? 0.16 : 0.035) * Math.sin(Math.PI * clamp((TD - P.yawT) / P.yawD, 0, 1)) : 0, wh * 0.05);", "with": "(P.hopTurn ? 0.16 : 0.035) : 0, wh * 0.05);", "why": "a hop-turn's lift in at once, not along its arc: the body kinks at the turn's start and end (the narrow hop-turn test: 5.38x the 144 Hz bound)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "vy = b.V * Math.sin(b.gam) + b.lift, vz", "with": "vy = b.V * Math.sin(b.gam), vz", "why": "the rising air over a windward face carries no bird: a soaring gull sinks in the lift (slope soaring)"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "if (!L || L.st !== 'fly' || F.passage || F.crossA || (F.goal", "with": "if (!L || L.st !== 'fly' || F.crossA || (F.goal", "why": "the night passage sent on passes by the eye (recruit): it circles near the eye for minutes, 5 of 20 flown on (the night passage test, bar 75 %)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "s.haloE = s.spanPx < SPECK_W ? 0 : Math.min((W < 600", "with": "s.haloE = Math.min((W < 600", "why": "a night speck given its halo again: a skein's specks sum into one glowing streak (at night a speck draws no halo)"}
# plant: {"file": "src/birds/inkbirds/glsl/vs-paper-2.glsl", "find": "uMode.x > 0.5 || aM.x <= 0.0 ? 0.0", "with": "uMode.x > 0.5 ? 0.0", "why": "the paper shader draws a halo at a 0 e-folding (at night a speck draws no halo)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "      else return newGoal(F, 'commute', r, cls);", "with": "      else { g.R = 50; g.cx = x; g.cz = z; }", "why": "a wheel round a drifting patch of air at dusk and first light: a thermal with no sun-heated ground (no bird wheels in a thermal)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "b.tumT = -1; b.tum0 -= TAU * b.tumS; b.tum = 0;", "with": "b.tumT = -1; b.tum = 0;", "why": "a crow's tumble ends by spinning a whole turn back in one frame (crows tumble only in a rim's strong lift)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "b.kind === 'crow' && b.lift > TUM_W && b.r() < TUM_P * dt", "with": "b.kind === 'crow' && b.r() < TUM_P * dt", "why": "crows tumble anywhere, in no lift (crows tumble only in a rim's strong lift)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "HOST.gust(b.p[0], b.p[2], hg)", "with": "HOST.gust(b.p[0] + 977 * b.id, b.p[2], hg)", "why": "a gust of each bird's own, a per-bird jitter, not the air's one field (one wind)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "HOST.wind(BWV, hg); w =", "with": "HOST.wind(BWV); w =", "why": "every bird in the wind at the birds' one height, not its own (one wind)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "if (va > 0) { VV[0] += va", "with": "if (va > 1e9) { VV[0] += va", "why": "a landing drifting back through a tail wind drawn along that air velocity: its attitude flips in a frame (gale flips)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "var k = Math.min(1, dt * 4 || 1);", "with": "var k = 1;", "why": "a landing's wind switched at once to the step's 40 m one: a low bird's velocity steps by the wind's rise (gale flips)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "for (var it = 0; it < 3; it++) {", "with": "for (var it = 0; it < 1; it++) {", "why": "one step to the schedule's phase, as before: up to 0.028 cycle off (burst hands over)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "Math.sin(TAU * 1.5 * ua * A.T)", "with": "Math.sin(TAU * 12 * ua * A.T)", "why": "a rouse shaken at 12 Hz, a flicker at a few px (a rouse on the name is slow and small)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "T: 0.8 }; P.rz = 0;", "with": "T: 0.8 }; P.rz = t + 3;", "why": "a rouse again and again through a stay (comfort moves)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "!roost && t - P.tt > 20)", "with": "!roost && t - P.tt > 2)", "why": "a stretch before it has stayed 20 s (comfort moves)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "fold: side([25, 45, 30, 0.53, -10, -58, 0, 0, 0, 0, -55])", "with": "fold: side([0, 78, 88, 0.48, 0, 14, 0, 0, 6, 0, 0])", "why": "the M folded flat again, the thin upright sliver: one wing behind the other front on (reads from every side)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "fold: side([25, 45, 30, 0.53, -10, -58, 0, 0, 0, 0, -55])", "with": "fold: side([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0])", "why": "the wings held out flat: a hairline side on (reads from every side: its mean width under the floor)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "s.flat = P.leaving ? 0.9 - 0.9 * smoothK(0, 0.7, (TD - P.leaving.t0) / Math.max(0.05, P.leaving.tc)) : 0.9;", "with": "s.flat = 0;", "why": "its depth along the view drawn whole: a three-quarter bird low on a phone hangs its tips under its feet (stands on top)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "? Math.atan2(-wr, -wf) / DEG + (b.r() - 0.5) * 140 : (b.r() - 0.5) * 360;", "with": "? 95 : -95;", "why": "every landing in profile again, left or right (faces any way round: the octant about 0 deg 0.0 %)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "if (perchTaken(Lg.x, Lg.y, 1.4 * w)) continue;", "with": "if (perchTaken(Lg.x, Lg.y, 1.6 * w * 0.35 + 6)) continue;", "why": "perched birds 0.28 of a span apart again, standing inside each other (keep their distance)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "LVT = 0.8;", "with": "LVT = 0.01;", "why": "the take-off's attitude handed to the flight at once: it spins in a frame (a take-off turns out of its perched facing smoothly)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "fold: side([25, 45, 30, 0.53, -10, -58, 0, 0, 0, 0, -55])", "with": "fold: side([10, 45, 30, 0.55, -10, -60, 0, 0, 0, 0, 0])", "why": "the settled M's pleats open and its arm lower: dots of sky between them (no sky shows through a perched bird)"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "var thr = 0.6 * Math.atan(b.V * b.K.w * DEG / G);", "with": "var thr = GLIDE_BANK;", "why": "the turn glide at 15 deg alone: geese and herons, their bank held under it, never glide in a turn (glide in their turns)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "ag > 2 ||", "with": "ag > 9 ||", "why": "a bird on the pointer held on past 2 g (lets go past 2 g)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "(-Math.atan(aw / G) / 0.8 - P.swing)", "with": "(-0.01 * aw - P.swing)", "why": "a bird on the pointer barely leaning to its pull, a sticker (leans to its pull)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "  var SIDE = 20;", "with": "  var SIDE = 0;", "why": "perched birds rest side on again, a small sliver about 1/9 of perched time (faces any way round but rests off side on)"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "    if (FORCED) return;\n    if (first) { var fl", "with": "    return;\n    if (first) { var fl", "why": "no crossings: a moving eye leaves the sky's flocks behind and sees none for minutes, 374 s on a long stay (a long stay keeps birds on every sky)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "if (s.lyOn && Math.abs(dy - s.lyW) > Math.PI) dy += dy < s.lyW ? TAU : -TAU; ", "with": "", "why": "a landing's blend into its perched yaw by the shorter way alone: a heading passing behind it turns the blend the other way round in a frame, the bird drawn mirrored (240 Hz: a landing whose perched yaw is opposite its heading turns one way round (no mirrored frame))"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "var lim = Math.cos(CROSS_VIEW + CROSS_DRAG), j;", "with": "var lim = Math.cos(CROSS_VIEW), j;", "why": "a done crossing put to sleep once it is out of the widest window at the eye's heading, with no room for a drag: after a second's turn a window would draw it (birds-population: a crossing put to sleep where a window could draw it)"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "CALL_LAT = [0.08, 0.25]", "with": "CALL_LAT = [0, 0]", "why": "the flood's call with no latency: every flock the front reaches turns in the frame it is reached, the reached part of the sky turning as one (birds-motion: a latency outside 80-250 ms)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "    b.V = Math.max(0.75 * b.K.v, Math.sqrt(ax * ax + b.v[1] * b.v[1] + az * az));", "with": "    // b.V = Math.max(0.75 * b.K.v, Math.sqrt(ax * ax + b.v[1] * b.v[1] + az * az));", "why": "the take-off's reset inside a comment again (as from 2026-11-30 to 2026-12-03): a take-off keeps its approach's speed, descent and bank (the take-off start test)"}
# plant: {"file": "src/birds/inkbirds/230-paper-every-bird-3d-cut.js", "find": "(b.st === 'fly' || b.st === 'appr') && TD - b.lvT < LVT", "with": "b.st === 'fly' && TD - b.lvT < LVT", "why": "the take-off's attitude ease cut when an approach begins inside it: the form snaps (the approach-inside-a-take-off test, 16x the 144 Hz bound)"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "n = free ? w[2] : Math.min(w[2], BIRDS_MAX - BIRDS.length);", "with": "n = w[2];", "why": "nothing holds the birds in the world under the cost bound: first light's seed 2 holds 258 at t 632 s (the long-stay test, laptop)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "catchUp(J); J.m.push(b);", "with": "J.acc = 0; J.m.push(b);", "why": "a bird taking off to join a flock off view throws away the time the flock has not yet flown: its birds stand still a step (the lost-steps test, click seed 9)"}
# plant: {"file": "src/birds/inkbirds/260-perches.js", "find": "if (P.li < 0) { o[0] = PW.fx; o[1] = PW.fy; return o; }", "with": "if (P.li < 0) { o[0] = PTR.x; o[1] = PTR.y; return o; }", "why": "a bird coming down onto the pointer follows its raw tip: stopped dead at the window's edge, the landing's way stops in a step (cursor 960x600 seed 12, 1.84x the form bound at 240 Hz)"}
# plant: {"file": "src/birds/inkbirds/210-one-bird.js", "find": "    if (Math.abs(LVC.w) > 0.02) {", "with": "    if (false) {", "why": "the eye's way taken as the line it is on while a drag turns it: seed 5's gull dodges into the turn and passes 10 m over the eye (B17)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "if (d > P.pb || len3(P.v[0], 0, P.v[2]) < 1) P.pb = d;", "with": "if (true) P.pb = d;", "why": "a chasing bird's progress judged from where it began: one that flew off first is sent round at 14 s while it nears its perch (click 960x600 15)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "AV[1] = floorUp(b, AV[1], b.K.v, b.P.at[1]);", "with": "AV[1] = AV[1];", "why": "a gull coming to a page perch low over the land is not held over its floor: on a phone it flies 1.1 m into the land (natural 390x844 seed 6)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "if (++P.go > 3) { goRound(b, 0, dt); return; }", "with": "if (++P.go > 1e9) { goRound(b, 0, dt); return; }", "why": "a bird never gives up its way in: carried off its last leg it plans again pass after pass, chasing its perch on and on (a gull carried off its last leg again and again goes round on its fourth way in, never chasing its perch on and on)"}
# plant: {"file": "src/birds/inkbirds/262-approach.js", "find": "(len3(P.v[0], 0, P.v[2]) < 1 || len3(ux, uy, uz) * len3(ux, uy, uz) - cn * cn < 64)", "with": "true", "why": "a clicked bird handed to its last leg drifting 9.5 m/s across its line: swung past, carried off and planned again (click 390x844 8)"}
# plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": " || F.crossA || (F.goal && F.goal.k === 'sink')) continue;", "with": " || F.crossA) continue;", "why": "a perched bird leaves to join a flock going down into the cloud (life 5: a perched gull flies off after a sinking flock it cannot see)"}
# plant: {"file": "src/birds/inkbirds/212-flocks.js", "find": "        for (var j = F.m.length - 1; j >= 0; j--) if (F.m[j].st === 'fly' && hidden(F.m[j])) dropBird(F.m[j]);", "with": "        for (var j = F.m.length - 1; j >= 0; j--) if (false) dropBird(F.m[j]);", "why": "a sinking bird kept flying hidden in the cloud while its flock straggles above (click 12: out of a patch's edge in clear air at once)"}
# plant: {"file": "src/birds/inkbirds/240-pass-one-instanced-draw-every.js", "find": "      if (b.st === 'fly' && (unseen(b) || hidden(b))) continue;", "with": "      if (b.st === 'fly' && unseen(b)) continue;", "why": "a bird drawn while hidden inside a cloud (no bird drawn inside a cloud)"}
# (check-speed) each test of test/birds.mjs in its own process, side by side (their names read from the file, so a new
# test runs too): the slowest alone, not their sum
# (CI lane, 2026-11-24) `# parts: 3`: tools/check.mjs runs this as three checks on a push, CHECK_PART=0/3 .. 2/3, each
# the tests whose place in the list (over all five files) falls to it, so three shards take them side by side (177 s on
# one runner: the gate's long pole). The clock test is part 0's. Unset (plants, --only, a run by hand): every test.
# parts: 3
# inputs: test/birds*.mjs tools/birds/** src/birds/** test/ground.mjs test/golden/ground/** tools/parts.mjs tools/glslmin.mjs tools/plan.mjs package-lock.json
# (the hub's (e), 2026-12-02) a plant's run (tools/check.mjs --prove sets CHECK_PLANT_AT) asks only that some test
# fails, so the population's openings run at 60 visits a sky there, not 1,000 (4.5 min a sky on 4 cores): with every
# plant re-running the whole suite, a change to this file cost hours in prove. Its long stays run as ever.
if [ -n "${CHECK_PLANT_AT:-}" ]; then export BIRDS_VISITS="${BIRDS_VISITS:-60}"; fi
# (CI lane, 2026-12-10; the hub: prove 2/5 ran 1.5 h, each plant here the whole suite, about 12 min) a plant may name the
# test that catches it ("test": its exact name, in one of the five files below). A plant's run (tools/check.mjs hands it
# the plant, CHECK_PLANT) runs that test alone first and is caught at its failure; if it passes, or the plant names none,
# the whole suite as before, so a MISSED is as sure as ever. A plant's run says which test caught it ("plant caught by:",
# which check.mjs prints under the plant), so a plant with no name can be given its own. Every run but a plant's
# checks that each named test is one of the files': a name no file holds fails here, never in a plant's run.
FILES=(test/birds.mjs test/birds-motion.mjs test/birds-flock.mjs test/birds-wind.mjs test/birds-population.mjs)
named() {   # $1: a plant's JSON line (or this script, with --all); prints FILE<TAB>^PATTERN$<TAB>NAME of its test
  node - "$@" "${FILES[@]}" <<'JS'
const fs = require('fs'), [a, b, ...rest] = process.argv.slice(2), all = a === '--all', files = all ? rest : [b, ...rest];
const tests = new Map();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/^test\('((?:[^'\\]|\\.)*)'/gm)) tests.set(m[1].replace(/\\(.)/g, '$1'), f);
const pat = (n) => '^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
if (all) {
  const bad = fs.readFileSync(b, 'utf8').split('\n').filter((l) => l.startsWith('# plant: ')).map((l) => JSON.parse(l.slice(9))).filter((p) => p.test !== undefined && !tests.has(p.test));
  for (const p of bad) console.log(`::error::35-birds: a plant names a test none of the five files holds: "${p.test}" (${p.why.slice(0, 60)})`);
  process.exit(bad.length ? 1 : 0);
}
const p = JSON.parse(a);
if (p.test && tests.has(p.test)) console.log([tests.get(p.test), pat(p.test), p.test].join('\t'));
else if (p.test) console.log('#none\t-\t' + p.test);
JS
}
if [ -z "${CHECK_PLANT_AT:-}" ]; then named --all "$0"; fi
skip=
if [ -n "${CHECK_PLANT_AT:-}" ] && [ -n "${CHECK_PLANT:-}" ]; then
  IFS=$'\t' read -r nf np nn < <(named "$CHECK_PLANT") || true
  if [ "${nf:-}" = '#none' ]; then echo "birds: the plant names a test no file holds ($nn): the whole suite"
  elif [ -n "${nf:-}" ]; then
    if node --test --test-reporter=tap --test-name-pattern="$np" "$nf" > "$RUNNER_TEMP/named" 2>&1; then
      echo "birds: the plant's own test passed ($nn): the whole suite"; skip=$np
    else
      tail -n 60 "$RUNNER_TEMP/named"; echo "birds: a plant's run stopped at its own test"; echo "plant caught by: $nn"; exit 1
    fi
  fi
fi
part=0; parts=1
if [[ "${CHECK_PART:-}" =~ ^([0-9]+)/([0-9]+)$ ]]; then part=${BASH_REMATCH[1]}; parts=${BASH_REMATCH[2]}; fi
pids=(); i=0; total=0; clock=(); k=0; tn=()
for f in "${FILES[@]}"; do   # (birds-motion.mjs: the drawn motion, frame by frame, at the page's loop; birds-flock.mjs: how a flock flies together; birds-wind.mjs: in the dunes' wind; birds-population.mjs: the sky's birds about a moving eye)
  mapfile -t names < <(node -e "for (const m of require('fs').readFileSync(process.argv[1], 'utf8').matchAll(/^test\('((?:[^'\\\\]|\\\\.)*)'/gm)) console.log(m[1].replace(/\\\\(.)/g, '\$1'))" "$f")
  [ "${#names[@]}" -gt 0 ] || { echo "::error::no test found in $f"; exit 1; }
  ! grep -nE 'test\(`' "$f" || { echo "::error::$f: a test named by a template is never run here (give it a plain name)"; exit 1; }
  for n in "${names[@]}"; do
    pat=$(node -e "process.stdout.write('^' + process.argv[1].replace(/[.*+?^\${}()|[\]\\\\]/g, '\\\\$&') + '$')" "$n")
    [ "$pat" != "$skip" ] || continue   # (a plant's own test, run alone above and passed)
    if [[ "$n" == *"slow phone"* ]]; then [ "$part" -eq 0 ] && { clock=("$pat" "$f"); total=$((total + 1)); }; continue; fi   # (the cost test reads the clock: run alone, after the rest)
    mine=$((k % parts)); k=$((k + 1)); [ "$mine" -eq "$part" ] || continue
    total=$((total + 1)); tn[$i]=$n
    node --test --test-reporter=tap --test-name-pattern="$pat" "$f" > "$RUNNER_TEMP/b$i" 2>&1 & pids+=($!); i=$((i + 1))
  done
done
rc=0
if [ -n "${CHECK_PLANT_AT:-}" ]; then
  # (the hub, 2026-12-02) a plant's run needs one failing test to be caught: so its tests are waited on as they end, and at
  # the first that fails the rest are stopped and its tail printed. A caught plant costs its quickest failing test, not
  # the slowest test's 388 s; a missed plant, or one expected to pass, still runs every test
  declare -A who; for j in "${!pids[@]}"; do who[${pids[$j]}]=$j; done
  left=${#pids[@]}
  while [ "$left" -gt 0 ]; do
    fin=; st=0; wait -n -p fin || st=$?; [ -n "$fin" ] || break; left=$((left - 1))   # (any of them: wait -n with ids a finished one no longer names fails "no such job")
    if [ "$st" -ne 0 ] && [ -n "$fin" ]; then
      for q in "${pids[@]}"; do pkill -TERM -P "$q" 2>/dev/null || true; kill "$q" 2>/dev/null || true; done; wait 2>/dev/null || true   # (node --test runs each file in a child: it is stopped too; every step || true, check.mjs running this under bash -e)
      tail -n 60 "$RUNNER_TEMP/b${who[$fin]}"; echo "birds: a plant's run stopped at its first failing test (of $total)"; echo "plant caught by: ${tn[${who[$fin]}]}"; exit 1
    fi
  done
else
  for p in "${pids[@]}"; do wait "$p" || rc=1; done
fi
if [ "${#clock[@]}" -eq 2 ]; then node --test --test-reporter=tap --test-name-pattern="${clock[0]}" "${clock[1]}" > "$RUNNER_TEMP/b$i" 2>&1 || rc=1; fi
cat "$RUNNER_TEMP"/b*
ran=$(cat "$RUNNER_TEMP"/b* | grep -cE '^(ok|not ok) [0-9]+ - ' || true)
echo "birds: $total tests in $total processes, $ran ran$([ "$parts" -gt 1 ] && echo " (part $((part + 1)) of $parts)")"
[ "$ran" -eq "$total" ] || { echo "::error::birds: $ran of $total tests ran"; rc=1; }
exit $rc
