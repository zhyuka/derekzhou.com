# The hub's review of this spec (2026-12-02): read this first

This file is temporary: PR 1 folds what is built into docs/birds.md (THE FLOOD) and deletes this file before it
leaves draft.

Why it exists: the owner saw the live flood (#565, #574) and wrote, verbatim: "Wow that flood looks terrible and so
corny/uniform/not delightful at all... r u sure u explored all possible ways..? U need to think bigger." The live
flood passed every meter in its spec. A meter proves the numbers, never the fit. This spec came from five research
lenses (real flocks, film craft, web craft, this engine, big ideas) and three judges (the owner's taste, craft,
feasibility).

The hub's rulings, each yes (the hub's flood clauses; no owner question):
1. work-flood: the rewrite in section 6.9 item 1, as written.
2. no-darkening, the flood clause: as in 6.9 item 2. A nearer flood bird hiding a farther ink bird is not darkening
   the background; nothing may ever be darker than the world without birds under it.
3. no-fades: the page's light, a function of distance alone, is not a fade.
4. one-entropy-one-clock: a substream per flood in a page life; story time from the frame clock, gaps over 100 ms
   absorbed.
5. load-budget: inkbirds.js's line moves to what PR 1 measures plus at most 512 B, never above 38 K (main will be at
   35,976 B once #577 lands; the spec's 34,502 is before it).
6. PR 2 (prerender, a same-origin Speculation-Rules header): not a URL hook or a network call of the page; yes, if CSP
   allows it with no new source.

How to build it (the hub's notes on top of the spec):
- Build tools/birds/flood-frames.mjs FIRST and iterate the look there, one minute a round. Then the Node proofs (6.7),
  then the shaders, then CI frames.
- Look at true-size frames of every moment in section 7 yourself before you ask for review, and say in the PR what
  you saw in each, not only the numbers. Put the contact sheets (phone and laptop, afterglow and milky way at least)
  in the PR body as links to the gate's artifacts or to committed PNGs under a path the PR deletes before ready.
- The two places most likely to fail by eye, judged by the hub at 1:1:
  (a) the closers' and the hero's wings below 1.5 m are a few large flat planes (46 points, 58 triangles). If at true
      size they read as crude low-poly shards or a white blob rather than a wing with its folds, give the near birds a
      finer form (the near range is at most 64 birds, so more triangles there cost little); never fewer.
  (b) the hero's flare must read as a big bird braking to land just in front of you, never as a bird pressed flat on
      the glass or a white splat. If it cannot at true size, the fallback is a passing wing: the hero glides just over
      the lens and its broad underside slides down across the window (the same foreground wipe, no hold). Decide by
      the frames, and say which and why in the PR.
- #577 (BIRDS: crossings, birds on every sky) touches 210, 212, 264 and 030 and lands within hours. Branch work that
  touches those files after it lands (merge main in only on a real conflict). BIRDS (session_01DnUCpDGju9Tm9ojN8F4nE4)
  owns src/birds/: tell it directly what you change in 210/212/264 (the call, the press crouch).
- The workspace repository may be closed to you. Then report to the hub by create_trigger (persistent_session_id
  session_01DnUCpE4E7AXc5ZkDyPhb3J, run_once_at a minute out), not by CHECKIN.

---

# The Work flood, rebuilt: "Over the shoulder". The build spec (2026-12-02)

Status: decided, ready to build. This replaces §2 (the flood) and §3 (rendering) of the 2026-11-30 spec (the one built in #565 and #574; the hub holds it). Everything else stays as built: the footer, /work, the hand-off (data-white, the link's own click(), theme colour, fall-throughs, backstop, bfcache eligibility), and data-flood. Window numbers come from the world's own frustum (`386-frustum-resize.js frustumFor`):
- **Phone 390×844:** f = 508 CSS px, a 42° × 79° view.
- **Laptop 1440×900:** f = 991 CSS px, a 72° × 49° view.

On screen, a bird's span is f × span_m / distance. World spans are `B_SPAN 3.2 × SORTS.size × MODEL_K`: gull ≈ 4.0 m, goose ≈ 4.5 m, crow ≈ 3.0 m, ibis ≈ 3.6 m, heron ≈ 5.3 m. The planner reads these from the code and never hard-codes them.

---

## 1. The idea

**In two sentences.** The tap lets the bird on "Work" go, and its call runs through every bird the visitor can see. A flock of the sky's own kind sweeps in from the side the bird flew toward, and a wave of turning birds rolls through it as white light. Meanwhile bigger birds come over the visitor's shoulder from behind, so close that their wings cross the glass. The last one brakes and flares right in front of the eyes until its paper wing is the whole window, and /work is printed on that paper.

**The premise changes: this is not a fill.** The crowd never has to cover the window. The live flood's coverage proof is what made it look the way it did: the lattice, the rows, the swelling and the bar code. Here the crowd is free to be a real flock with sky between its birds. The white comes from one bird nearer than 0.3 m, the only white that is not striped by geometry. That is because the M's chord is 7.3% of its span, so any cover made of many birds is stripes. The hand-off is a film's natural (foreground) wipe, with the cut hidden inside a wing that is already the page's colour:
- https://howtofilmschool.com/dictionary/foreground-wipe/
- https://en.wikipedia.org/wiki/Wipe_(transition)

**How the judges' verdicts were folded in:**
- Two of the three judges picked "Over the shoulder".
- The third judge's favourite, "the Turn", is kept as the climax: one wave of rolling birds through one shaped flock. It does not do the whitening, for three reasons:
  - a face-on mass of Ms is thin chevrons, the bar code again;
  - a roll reverses within about 0.3 s, so the cover would flicker;
  - a flock turned toward the eye is edge-on.
- The camera holds, as all three judges required. Nothing looks up, pushes or speeds up.

**Against the hub's six-point diagnosis:**

| # | The live flood | This build |
|---|---|---|
| 1 | One flat gull stamp cloned thousands of times | The world's own kinds, from the sky's LIFE table (crows commuting at dusk, geese at night, gulls, ibis, a heron). They use the ink birds' wing model, posed in 3D, banked by their own turns. Every bird has its own size, phase, beat and trims. Each flock is one kind, and variety comes from flock to flock. About 15-25 near or individual birds are distinct; the rest belong to one shaped body. |
| 2 | Everyone flies sideways in bands; density rises everywhere at once | There are three flows: the flock crossing from one side, the overtakers converging on a vanishing point at the name's height, and a skein or heron crossing the other way. Headings fan out in true perspective. Every change starts somewhere and travels: the call front from the tap, the wave from one rim bird. |
| 3 | Birds come from the screen edges, with no cause | The cause is at the fingertip: the Work bird leaps on frame 1. The call reaches the letters' birds and the sky's ink birds first, in order. Flood birds arrive from behind the eye (over the shoulder, through the top edge) and from the side the released bird flew toward. |
| 4 | Birds swell in place; no perspective; the last frames are a bar code | Size comes only from true distance through the world's camera. Birds come from behind and recede, fast in and slow away, and there is no speed cap. The hero grows only because it really nears, while its image travels down the window. The last frames are one wing, not stripes. |
| 5 | No arc: a linear fill, then a pop | The arc is anticipation (the press crouch), action (the leap and the call), gathering, the first peak (the wave of light), the curtain of near wings, the second peak (the landing), then the hidden cut. Cover holds back, builds, surges and closes. The tenth visit is shorter, and a second tap hurries the rest. |
| 6 | The same paper white whatever the sky | Flood birds take the ink birds' own colour path (the same air, grade, night floor and ±6% facet steps), so they match the birds already in that sky. Only the page's light, a function of distance alone, turns the nearest birds to paper. |

---

## 2. The storyboard

Times are story ms from the click, on a page's first flood. Phone is 390×844@3 and laptop is 1440×900@2. Where the laptop differs, it is in the right column; "=" means the same.

| ms | Phone | Laptop |
|---|---|---|
| −90 to 0 | **Press** (pointerdown on Work, through the existing capture `onDown`; no new listener).<br>- The bird(s) on "Work" crouch: at most 4 CSS px down, wings lifting at most 6 px.<br>- Nothing is committed. With no click within 400 ms, a drag past 8 px or a pointercancel, they settle by their own idle.<br>- Keyboard Enter skips this beat.<br>- Chromium starts prerendering /work (PR 2). | = |
| 0, the click frame | The pre-built plan is anchored to the camera (at most 1 ms on the runner), and data-flood is set (an existing cut).<br>Frame 1 (16.7 ms or less): the crouched Work bird leaps with its own take-off burst (3-5 beats, a fifth quicker). On Enter it takes the startled crouch (50-120 ms) first.<br>With no bird on "Work", one ordinary bird lets go from the link's centre (`clickBird`, the click-spawn rule applied to this one link).<br>If the score plays, its let-go starts. | = |
| 0-200 | At least 24 CSS px of upward motion above the link by 100 ms. Until 200 ms, at least 80% of changed pixels lie within 250 CSS px of the tap. | within 400 px |
| 60-450 | **The call.** A front leaves the tap at 2,000 CSS px/s (±20% a visit).<br>- It reaches each perched bird (credit, Email, LinkedIn, the name), which lifts with its own take-off, 45-75 ms a hop with its own jitter.<br>- Each flies to the join point J on the flock's near rim, toward, away from or past the viewer as J lies, never all sideways.<br>- Each ink bird already flying in view turns onto the bearing B when the front reaches its image. | front 3,000 px/s; 60-350 ms |
| 200-400 | **The flock's leading rim crosses the click-side edge** (left, where the link is, on 70% of visits; otherwise the right, and the Work bird flies across to it). It enters as one curved, dense edge of birds at 18-70 m, 30-115 px wide. | 57-220 px |
| 420-650 | **Heralds.** 2 geese overtake from behind the eye and come over the TOP edge, 2.5-5 m above it: 290-590 px wide, entering at about 700 px/s and slowing as they recede toward the name. On 30% of seeds they are gulls in a descending glide. They glide with trims, far from the thumb. | 3 heralds, 300-600 ms, 370-750 px |
| 350-700 | **The other flock** enters from the far side or the top. It is one goose skein (7-11 birds) at 30-45 m, crossing at 40-60° to the flock, its beat phase stepping down each arm. On 30% of seeds (where the sky flies herons) it is instead one lone heron at 25-40 m with its slow, deep beat. | = |
| 350-1,050 | **Near overtakers.** 6 geese or gulls at 4-15 m (100-500 px) come over the top and upper side edges, staggered, converging on the vanishing point at the name's height. They are fast in and slow away. | 10 birds, 200-1,000 px |
| 650-750 | **The wave starts** at the rim bird nearest the released Work bird's flight line. It begins slow (8 hops/s) and quickens to 28-40 hops/s within about 250 ms. | = |
| 750-1,150 | **The band of light.** Each bird it reaches rolls once (55-80°) into a 30-40° turn away from the eye, showing its underside to the eye. Each bird's visible area grows ×4-6, so a broad white band runs through the body, ragged and curved by its depth. Behind the band, the turned birds fly on, thinner. | = |
| 1,020-1,250 | **The curtain.** 2 closers, a different kind each where the sky allows, overtake 0.4-1.0 m above and beside the eye, 80-140 ms apart. Their bodies stay outside the view; one near wing each crosses the upper window as broad folded planes (paper on the nearest planes, down to about 209 on the outer ones). They slide down and thin as they draw ahead. | 3 closers |
| 1,120-1,200 | **The hero** comes over the top edge from just above and behind the eye, enormous and gliding, left of centre on 70% of seeds (the side where /work's heading will paint). | = |
| 1,200 | The world is held (`represent`); cover is at least 65% here by design. On a device already over its pace it is held from frame 1, as today. | = |
| 1,200-1,360 | **The flare.** The hero lifts its nose, spreads its wings forward (the flare pose) and brakes at constant deceleration (tau-dot 0.5) onto the window's centre ray. Its image slides down and grows as it truly nears. The last sky is an irregular strip along the bottom edge, by the link that was tapped, closed by the wing's descending edge. Cover passes 80% at 1,280-1,330 and from then on only grows. | = |
| 1,360-1,550 | **The hold.** The hero sits at d_c (about 0.17 m on a phone, 0.25 m on a laptop) for at least 150 ms past the cover. Its wing root fills the window, exact #fdfcf7 in the page's light. | = |
| 1,400 | **The cover frame** (the first frame with story T of 1,400 or more): every device pixel is #fdfcf7. In that frame's task: data-white, the theme colour set to paper, the loop stopped, and the link's own click(). | = |
| 1,400 + 1-2 frames | /work paints whole and still: in 1-2 frames where prerendered (Chromium). In Safari the paper holds perfectly still for one round trip. | = |

**Back** (pageshow, persisted), in ms from the restore. It is never the flood run backwards; it is the plan's own future.

| ms | What happens |
|---|---|
| 0 | The first frame drawn is the plan at T_c (all paper), and data-white and the theme colour go in that task, so nothing blinks. The plan's clock resumes at T_c at rate 1, re-anchored to the live camera (§6.2). Drags steer again from this frame. |
| 0-150 | The hero lets go: its nose drops out of the flare and it dives ahead and down. Its image slides off the bottom and shrinks, so the top uncovers first and the name is clear by 150 ms. |
| 150-600 | The hero banks away and recedes; closers and overtakers draw ahead and out of view. At least 85% of the window is the world by 600 ms. |
| 600-1,200 | Every near bird is out of view. The turned flock and the skein fly on across the sky. |
| up to about 6 s (phone) or 9 s (laptop) | The flock leaves by the far side edge. A flood bird is retired only after it has been outside the view (frustum plus its own span) for 250 ms or more. |
| later | The Work bird and the letters' birds come back to perch by their ordinary perch life. There is no scripted re-perch. |

**Repeat and hurry:**
- **A later flood in the same page life** runs the plan at rate 1.556, so the cover comes at 900 ms. It uses a fresh substream, so the side, cast and kinds change.
- **A second tap during a flood** sets rate = max(rate, (T_c − S)/350 ms), so the cover comes at most 350 ms later. That is a monotone time warp: no restart, no jump and no second navigation. Wingbeats keep wall time, so wings never flutter fast.
- **A frame gap over 100 ms** is absorbed: the story pauses instead of jumping. The 2,400 ms wall-clock backstop stays.

---

## 3. The look

### 3.1 The cast

| Group | Phone | Laptop | Distance from the eye | Enters | Motion |
|---|---|---|---|---|---|
| Perched birds (ink birds) | 0-8 | 0-8 | their letters | 0-450 ms, by the call | Their own take-off, then a goal: J, then B |
| The sky's ink birds | as present | as present | as present | (already flying) | Turn onto B as the front reaches them |
| **The flock** (one body, one kind) | 220 | 450 (scaled by window area; at most 520) | 18-70 m; near rim 18-24 m | Its rim over the click-side edge at 200-400 ms | Crosses at 60-75° to the camera's heading; the wave turns it 30-40° away from the eye |
| The other flock | a skein of 7-11 (70%) or 1 heron (30%) | = | 30-45 m (heron 25-40 m) | From the far side or the top, 350-700 ms | Crosses at 40-60° to the flock; at least 2 spans above or below its plane |
| Near overtakers | 6 | 10 | 4-15 m | Over the top and upper side edges, 350-1,050 ms | Relative +2 to +6 m/s forward, climbing gently toward the vanishing point |
| Heralds | 2 | 3 | 2.5-5 m above the eye | Over the top edge, 420-650 ms (laptop 300-600) | Relative +4 to +6 m/s, gliding |
| Closers | 2 | 3 | 0.4-1.5 m (bodies 0.6-2.0 m off the axis) | Over the top and upper sides, 1,020-1,250 ms, 80-140 ms apart | Relative +2 to +4 m/s, braking glide |
| **Hero** | 1 | 1 | to d_c (0.17 m / 0.25 m) | Over the top edge, 1,120-1,200 ms | Constant-deceleration approach, then a hold of at least 150 ms |

- **Separately visible birds.** Flood birds outside the flock body that are at least 12 CSS px wide number at most 25 at any moment, far under the counting limit of about 80 on a phone and 160 on a laptop (doi:10.1177/0956797613501520). Beyond that, birds belong to the body.
- **The flock's shape:**
  - a thin sheet with proportions about 1 : 2.8 (width to length), its long axis along its heading, 1-2 layers thick (layers offset by half a span);
  - its outline an ellipse whose radius is modulated by two low-frequency sines (±15%);
  - interior spacing 2.0 spans ±25%, and on the rim (the outer 15% of birds by radius in the sheet's plane) 0.7 of that, because real flocks are densest at the border (doi:10.1016/j.anbehav.2008.02.004);
  - no two birds closer than 1 span in 3D;
  - the sheet's height is the larger of the camera's height plus 4-14° of elevation and the ground plus 15 m (three height probes along its path). Seen from a little below, its birds are never pure slivers.

### 3.2 Kinds by sky

These come from `LIFE` (010-constants.js). The world has no day sky. If skyCls ever falls back to 'day', it flies the afterglow rows, as the ink birds do.

| Sky class | The flock | The other flock | Overtakers and heralds | Closers drawn from | Hero |
|---|---|---|---|---|---|
| Afterglow ('glow') | crow 60% / gull 40% | goose skein 55% / ibis line 15% / heron 30% | goose 70% / gull 30% | goose, gull, ibis | goose 50 / gull 50 |
| Blue hour ('blue') | crow 75 / gull 25 (crows commuting to roost) | skein 60 / ibis line 15 / heron 25 | = | goose, gull, ibis | goose 50 / gull 50 |
| First light ('first') | crow 70 / gull 30 (crows leave the roost together: doi:10.1016/j.cub.2022.04.032) | skein 80 / heron 20 | = | goose, gull | goose 60 / gull 40 |
| Night: moonlit, milky way, aurora ('moon') | gull (no crows or ibis fly at night) | skein 70 / heron 30 | goose 70 / gull 30 | goose, gull | goose 70 / gull 30 |

Only kinds faster than the camera's 12 m/s overtake: goose (about 16.7 m/s) and gulls in a descending glide (13-15 m/s) (doi:10.1371/journal.pbio.0050197). Gulls and crows in the flock cross; they never hang at the camera's speed.

### 3.3 Sizes by true depth (gull, 4.0 m)

| Distance | 0.25 m | 0.5 | 1 | 3 | 5 | 10 | 18 | 30 | 45 | 70 |
|---|---|---|---|---|---|---|---|---|---|---|
| Phone, CSS px | 8,128 | 4,064 | 2,032 | 677 | 406 | 203 | 113 | 68 | 45 | 29 |
| Laptop, CSS px | 15,856 | 7,928 | 3,964 | 1,321 | 793 | 396 | 220 | 132 | 88 | 57 |

Size and screen speed change together, both as 1/distance. Nothing is sized in screen space and nothing grows on a clock. Each bird varies by up to 8% in size (SIZE_VAR).

### 3.4 Wings

- **Rates.** Each kind beats at its ink-bird rate, `LB.rate(kind)`: the world's class rates, which are a common slowing of the measured rates with the real order kept (heron slowest; then gull, crow, goose, ibis). Each bird varies ±3% (`VAR.SPREAD`) with a free phase drawn uniformly from [0, 1).
- **Flap-glide bouts:**
  - gulls: 2-4 beats, then a glide of 0.3-0.8 s;
  - crows: 4-8 beats, then 0.2-0.4 s;
  - geese: continuous, gliding only when descending or turning;
  - heron: continuous and deep.
- **The skein** follows the existing FLYING TOGETHER rule (wake bouts at the spatial phase f·d/U − 0.18 cycle about a third of the time; antiphase directly behind; doi:10.1038/nature12939), so a beat wave runs down each arm.
- **When birds glide instead of beating:**
  - a bird glides or flares, and never beats, once its image span exceeds 20% of the window's short side (78 CSS px on a phone, 180 on a laptop), or once it is nearer than 3 m;
  - closers and the hero never beat;
  - birds under 12 device px glide, so no speck twinkles;
  - during its roll, a flock bird glides.
  The live flood's phase-in to the glide over 150 ms is kept.
- **Trims (the owner's glide rule).** Every glide has bank SD of at least 3.2° and arm-angle SD of at least 5.6°: two slow sines per bird (0.35-0.9 Hz), the arm trim made by blending the glide row with the neighbouring beat rows by ±w(t). The builder calibrates w in Node until the posed arm-angle SD over 2 s is at least 5.6°.
- **The rare flourish.** On 1 flood in 4, one goose in a descending part of the skein whiffles: a smooth 160° roll over 0.35 s, then it rights itself (https://en.wikipedia.org/wiki/Whiffling). Only when its image is over 80 CSS px. One constant (`FL_WHIFF = 0.25`) turns it off if the true-size frames read it as a glitch.

### 3.5 Banking and attitude

- **The body lies along its world velocity** (through the air), not its velocity relative to the camera.
- **Bank** is the coordinated-turn bank of its own path, φ = atan(v·ω/g), from the horizontal curvature of the path, clamped at 70°, plus trims. The one exception is the wave's roll (up to 80°).
- **Pitch** is the path's climb angle plus a flare term:
  - closers: 15-30° nose-up (a braking glide);
  - the hero: blends over its last 250 ms into the hold attitude, its wing-root plane within 12° of square to the eye ray. On a level or upward view that is a 55-80° nose-up flare; landing pigeons pitch up about 80° (doi:10.1242/jeb.038109).
- **No head and no tail, ever.** The M's wings only; no fanned tail.

### 3.6 Paths, per group

All paths are closed-form, C1 and in metres, in the flood frame (§6.2).

| Group | Path |
|---|---|
| Flock birds | A line along the crossing heading; one cubic over [tw, tw + 0.7 s] for the turn; a line on the turned heading. The flock bends as the wave passes through it. Each bird adds a slow positional wander (±0.3 span, two sines). |
| Overtakers and heralds | Born behind the eye or beyond the top or side frustum plane (50 ms before their silhouette first touches it). A gentle line or cubic: relative forward +2 to +6 m/s, climbing so the focus of contraction sits at the name's height (phone about 12° up, laptop about 6°). |
| Closers | A line, then a braking cubic: relative speed falls from +4 to about +2 m/s as they pass. Their bodies stay outside the view; only a near wing crosses it. They recede toward the centre and pass behind the hero. |
| Hero | A line overtaking from behind-above (start about 0.7-1.0 m above the lens, x within ±0.3 m), then a cubic to H = d_c on the window-centre ray at constant deceleration. Tau-dot 0.5 gives r(t) = r0(1 − t/T)², a quadratic, exactly a cubic Bézier; it arrives at T_c − 40 ms with relative speed under 0.3 m/s. Then a hold line through T_c + 150 ms, then the Back let-go cubic. The final drift is under 3 mm. |
| The other flock | A line or a gentle arc crossing from the far side or the top. |

### 3.7 The wave

- **Arrival times.** Hop distance D_i is the distance in the sheet's plane from the origin bird divided by the mean spacing. The front's hop count after u seconds is D(u) = v_max·u − (v_max − 8)·τ·(1 − e^(−u/τ)), with v_max drawn per visit from 28-40 hops/s and τ = 0.12 s. That is slow at one bird, then about 3× faster, because birds time their move to the coming wave: doi:10.1038/309344a0 and doi:10.1038/nphys3035. tw_i is the inverse of D(u) at D_i, plus the bird's own lag of 0-40 ms.
- **The roll.** Each bird rolls once to Φ_i (55-80°) with its underside toward the eye: in over 0.25 s, held 0.15 s, out over 0.30 s (doi:10.1007/s00265-015-1891-3). Its refractory time covers the whole flood and the ebb, so no bird rolls twice. The heading change comes from integrating g·tan(φ)/v (about 30-40°).
- **Why it is white.** The band is area, not light. A wing seen from 4-14° below and rolled toward the eye shows ×4-6 more paper, which is how the dark bands of a murmuration form, and on white birds the band is white. The ink birds carry no key light (docs/birds.md, THE KEY LIGHT), so no "lit underside" exists in this pipeline; the band comes from the geometry alone.

### 3.8 The camera

It holds. It keeps its own flight and its heading, and a drag steers nothing from the click to the paper. There is no look-up, no push, no speed change and no shake. Flood birds are drawn through the flood frame (§6.2), so the cover proof is exact whatever the camera's small terrain-following moves.

### 3.9 Light on the birds, per sky

- **To the birds, every one of the six skies is night** (HOST.night(); docs/birds.md THE KEY LIGHT). The flood takes the ink birds' colour path line for line:
  - the air between (`atmos`, affine in the light);
  - `gradeOut`;
  - then the larger of that and the night floor, exactly as the ink birds compute it for a bird at that distance (GLOW_ENC 0.72 as encoded);
  - then each facet's fixed ±6% step by its index (`fract(facet·0.618034)`).
- **So on afterglow, blue hour, first light and the three night skies,** a flood bird at any distance has the tone of an ink bird at that distance: 184 as encoded, ±6% a facet, with the haze's sky tint wherever it rises above the floor. Per sky, what differs is the cast and the behaviour (§3.2), never a tone on a timer.
- **Night:** no halos in the flood pass. Thousands of soft halos sum into a glowing haze, a fade by stealth. This is a deliberate difference from the ink birds, checked at true size (frame F13).
- **Day:** none exists. If a sky is ever not night to the birds, the flood takes the path the ink birds take (graded key light), floored at OKLab L 0.60.

### 3.10 The colour path to #fdfcf7, with no fade

The flood adds one light the world lacks: **the page's light**, a light at the eye. On each facet, G = (0.6 m / d)² · max(0, n·v), with d the facet's distance and v the direction to the eye. It is added in linear light: c = min(encode(lin + G·PAPER_lin), PAPER), with PAPER = (253, 252, 247)/255, the final min taken in the encoded output space as fs-flood does now.

| Distance | Face-on tone (as encoded) |
|---|---|
| 4 m | 186 |
| 1.5 m | about 209 |
| 1.0 m | about 235 |
| 0.84 m and nearer | exact paper on any eye-facing facet |
| 0.17-0.25 m (the hero) | G = 6-12, so every facet within 84° of facing the eye is exact paper |

- Tone is a pure function of distance, facet index and orientation, never of time, like the world's haze (the owner's rule, verbatim: "Any distance haze follows distance alone, never a timer"). A bird held at a fixed relative pose never changes tone.
- (0.6/14)² × 0.99 is under 0.5/255, so for any ink bird (none comes nearer than 14 m, AVOID) the page's light rounds to zero. The ink-bird pass therefore omits it with no change to any frame (a unit test proves it).
- **How the last pixels become paper:**
  - the hero's eye-facing planes are paper from about 0.8 m on;
  - its wing-root core holds the window at d_c, proven by raster, with every covered pixel exact paper;
  - CSS paper (data-white) then replaces identical pixels in that frame's task;
  - /work paints the same paper.
  Nothing anywhere changes opacity.

### 3.11 The cover curve

Cover is the share of device pixels covered by any flood bird; it is checked in Node.

| ms | Target | Kind |
|---|---|---|
| 150 | ≤ 1% | hard |
| 400 | ≤ 6% | hard: no early wall |
| 700 | 6-18% | median, calibrated |
| 1,000 | 15-35% | median: the wave |
| 1,200 | ≥ 65% (35-75% while the closers are crossing) | hard at 1,200 |
| 1,280-1,330 | crosses 80%, then monotone | hard |
| 1,400 | 100% exact paper | hard |

- **A surge, not a progress bar:** the largest 100 ms increase between 300 and 1,300 ms is at least 3× the median 100 ms increase.
- **Local onset:** at 600 ms, at least 60% of the covered pixels lie in the click-side half or the top third.

---

## 4. The rest of the page during the flood

| Element | What it does |
|---|---|
| **The world** | Keeps flying on its own path with its heading held, and drags are inert from the click to the paper. It stays live until T_c − 200 ms, then is held (`represent`), or held from frame 1 on a slow or over-pace device as today. It is never darkened or veiled. Its ink birds in view turn onto B when the call reaches them: an ordinary goal in the existing integrator, not a new type. |
| **The perched birds** | Press: the Work birds crouch (reversible). Click: the Work bird leaps on frame 1, or the click-spawn bird lets go from the link. The call lifts the rest in nearest-neighbour order, 45-75 ms a hop. They fly to J, then along B, as ordinary birds from then on: "a call, never a flush". This follows the owner's rule that birds are friendly and "only a jab startles". They come back to perch by their own life. |
| **The words** | The DOM is unchanged and always above the canvas, so birds pass behind the words. data-flood (an existing cut at the click) makes the dimmed ink the paper colour, so at the cover every word is paper on paper and changes no pixel. Focus stays on the Work link. At data-white, main and footer are hidden. |
| **The sound icon** | Unchanged; hidden with the footer at data-white. |
| **The score** | Only if it plays: the existing `SOUND_LETGO`, its length set to T_c − 100 ms (1,300 ms on the first flood, 800 on later ones), so it is silent at the paper; then the context is suspended and aria-pressed is false. With sound off, nothing is made, resumed or fetched. No new voice and no whoosh in this build. A wing-air answer would be a later sound-lane PR, measured on its own. It answers and never sets timing. |
| **/work** | Paints whole and still on the paper; nothing animates. It reads no referrer, storage or URL. |
| **Back** | §2. |

---

## 5. Never (what must never be seen)

**Uniformity and pattern**
1. Rows, a lattice, bands, a grid, equal spacing, parallel screen headings, or density rising everywhere at once.
2. Many same-sized white Ms tiling any part of the window, including a face-on flock reading as an even snow of chevrons with no rim, core or near individuals.
3. A cover made of many birds at the end. Only the hero's wing root makes the last white.
4. A composition mirrored about the name, or an iris closing on the name. The last sky is an irregular strip at the bottom, closed by a passing wing edge.

**Kinds and life**

5. One kind, size or pose cloned; mixed kinds inside one flock; lockstep or shared beat rates.
6. A stiff, held M in a glide (trims below 3.2° bank SD or 5.6° arm SD). A head, or a tail.
7. A whiffle or roll that reads as a glitch at true size. A flock bird rolling twice.

**Space and motion**

8. A bird sized or moved in screen space; a bird growing without nearing, or shrinking without leaving; any speed cap that makes near birds crawl.
9. A bird born in view, or rising out of the land, dune crests or the cloud sea (the owner, 2026-11-06). A bird removed or faded in view.
10. A bird holding station with the view (relative speed under 0.5 m/s while in view) for more than 200 ms, except the hero's single hold, at most 190 ms. That is the escort role the owner removed.
11. A bird flying straight at the eye's centre at constant speed, a whole mass rushing the lens, a bird pressed flat on the glass, or birds converging on the tap ("magnetized").
12. A turn without bank, or a bank without a turn; a kettle or vortex spinning visibly within 2 s.
13. A vertex nearer the eye than 0.1 m in view, or any in-view triangle with a vertex behind the eye.

**Cause and arc**

14. An onset from the screen edges with no visible cause, or a ripple ring centred on the pointer (a UI cliché).
15. Birds fleeing the visitor: a flush or startle framing.
16. An ease-in start, a dead frame before the cover, a cover later than 1,400 ms (900 ms on later floods, never later than 1,600), a second tap ignored, or a canned film that repeats the same cast, side and kinds.

**Light and photosensitivity**

17. A tone that changes with time, a flat paper on every bird whatever the sky, dark wingtips, any flood pixel darker than the world (sky, land, cloud) under it, a veil or a dimming.
18. Summed halos glowing into haze.
19. A bird with an image wider than 20% of the short side beating its wings; a speck twinkling; random per-bird flips.
20. Any area over 25% of a 10° field reversing luminance by 10% or more more than 3 times a second; moving high-contrast stripes; any bird's image moving more than 25% of its own span in one 60 Hz frame (https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).

**The hand-off**

21. A cut from a window that is covered but not yet exact paper (a full-window flash at night).
22. Any non-paper frame between the cover and /work's first paint.
23. Anything animating on /work's arrival, a white overlay element, a crossfade, cross-document View Transitions, opacity changes, CSS keyframes or transitions.

**The camera and the rules**

24. The camera moving by itself (look-up, push, speed change, shake), or the world held before T_c − 200 ms on a device that can run it.
25. A new listener (hover, visibilitychange, keys); sound made, resumed or fetched while off.
26. Any game, studio, painter or person named in a file, commit or PR.

---

## 6. Engineering

### 6.1 Files: reuse, replace, add

**`src/birds/inkbirds/245-flood.js`, rewritten.**
- **Reuse:**
  - `floodRnd` (the stream);
  - the FL_TOPO builder, generalised to the two topologies (one-surface: gull; slotted: goose, ibis, heron, crow), both 46 points and 58 triangles;
  - `floodPoses`, generalised to kinds and baked in chunks;
  - FLD and its program, boot, warm (exact blend), lost and ready plumbing;
  - the instanced draw;
  - `floodAt`'s role as the CPU mirror of the shader for the tests.
- **Delete:** `floodSilOf`, `floodTriAt`, `floodBandSpans`, `FL_BAND`, `FL_YMAX`, `floodLattice`, `floodSettled`, the screen-space `floodPlan`, the area-based hold estimate, `uEbb`, and the perched-bird startle ripple in `floodStart`, which becomes the call. That is about 40% of the file.

**`glsl/vs-flood.glsl`, rewritten.**
- **Keep:** the corner push of 1 px; the three flat edge equations; the outline mask from FL_BND.
- **Replace:** the screen-space path, the exp2 growth (the "swell" line) and the fixed 90° pitch.
- **Add:** the 3D path, the pose (kind rows), the attitude, the projection, the near-plane cull (a triangle with any vertex at z < 0.05 m becomes degenerate), and the flat facet colour.

**`glsl/fs-flood.glsl`.** Keep the edge logic and the premultiplied output exactly. The colour becomes a flat varying, not a constant PAPER.

**Shared GLSL.** Factor the ink birds' last tone lines (fs-paper-2.glsl 122-125: the night floor and the ±6% facet step) into one function, for example `birdTone(graded, floorEnc, facet)` in `grade-glsl.glsl`, called by both passes. It is the same maths, so the ink birds' frames stay byte-identical (T1).

**`src/world/346-work-flood.js`:**
- the story clock (absorbs gaps, rate, beats at wall time);
- the second tap (re-time instead of swallow);
- the flood count per page life (rate 1.556 after the first);
- the hold from the plan (T_c − 200 ms);
- the ebb as the plan continued and anchored (§6.2);
- two plan slots (an ebbing tail and a new flood). A third concurrent flood falls through to a plain cut.
- Delete `floodEbbR`, `FL_EBB_MS`, `FL_GONE_MS` and the hole.

**Other ink-bird files:**
- `264-perch-life.js`: the press crouch (a reversible state of at most 400 ms) and the call (a take-off whose goal is J then B, through the existing take-off and goal code).
- `210`/`212`: `BIRDS.call(B, origin, speed)`, which gives each flying ink bird in view goal heading B when the front reaches its image.
- `300-hooks.js`: the flood API gains `press`, `anchor` and `ebb`.
- `345-input-each-step.js onDown`: a pointerdown on #work-link calls `BIRDS.press`. It commits nothing.

**Tools.** A new `tools/birds/flood-frames.mjs` (dev only, never shipped) rasterises the plan's flood birds in Node, as flat tones over a sky colour, to PNG contact sheets at any T. It is the one-minute iteration loop for composition, timing and cover.

### 6.2 The flood frame

- **During the flood.** At the click, the flood frame F is fixed to the camera: its origin is the camera's position, its axes the camera's basis, and it moves along the camera's velocity at the click, c(t) = v_cam·t (the heading held). Every flood bird lives in F's world coordinates. The pass draws with one uniform, `uView` = [I | −c(t)], plus `uTan` (tanX, tanY), so the cover proof uses exactly what is drawn.
- **During the ebb.** At the ebb's first frame, M = View_live⁻¹ · View_F(T_c) is computed once. From then on uView = View_live · M, so the first ebb frame equals the cover frame. After it, flood birds are world-anchored: a drag turns the view and they stay where they are.

### 6.3 The planner

It is a pure function: no clock, no DOM read in the plan, no Math.random.

**Built in idle after the show.** It is rebuilt on a resize or a change of sky class, and contains everything that depends only on the seed substream (`subseed(SEEDR, 0xF100D + n)`), the window, the sky class and the link's box:
- the flock's points in its own frame (a Poisson-disc fill, with the rim at 0.7× spacing);
- the hop distances from the origin rim bird on the link's side;
- the kinds;
- the closers' and the hero's offsets and timings;
- d_c, from the FL_CORE table (below).

**At the click** (at most 1 ms on the runner), the plan is anchored:
- F from the camera;
- the flock's height from three ground probes;
- J and B;
- the call order of the perched birds;
- the bird table uploaded once.

**Constraints the planner meets:**
- every bird is born outside the frustum (plus its span) or behind the eye;
- no two flood birds are closer than 1 span in 3D (a grid check, re-drawn up to 8 times);
- no two closers cover the same screen region within 300 ms (the flash budget); otherwise one is dropped;
- airspeed stays within each kind's band, at most 23 m/s;
- deceleration is at most 2 g (at most 4 g at the later-flood rate).

**FL_CORE[kind].** For 24 log-spaced aspect ratios (0.3 to 3.5), it holds the largest centred rectangle (w, h in spans) inside the posed flare form's projected union with a 1 device px erosion, rounded inward. It is re-made and checked by the unit test, as FL_BAND was. Then d_max = min(w·S / (2·tanX), h·S / (2·tanY)) and d_c = 0.94 × d_max. A hero kind whose minimum vertex depth at d_c is under 0.1 m on that window falls back to the gull; failing that, to the kind with the deepest core.

### 6.4 Data layout

- **The bird table.** An RGBA32F texture, 12 texels per bird (48 floats, 192 B):
  - path cubic 1 (P0 to P3) and cubic 2 (Q0 to Q3), with their four times; lines before, between and after them follow C1 from the endpoints;
  - birth time, kind and span;
  - group and flags (flock, near, closer, hero, whiffle);
  - beat (rate, phase0, bout period, flap share);
  - flare (pitch, from, full);
  - roll (tw, Φ, ΔH);
  - trim seed.
  At N ≤ 800 that is at most 154 KB.
- **The pose table.** An RGBA32F texture, 46 × (66 × 5): 64 beat phases, glide and flare for gull, goose, crow, ibis and heron. That is 243 KB, baked from `LB.cycle` + `flexOf` in chunks of 8 rows per idle frame after the show (330 rows, about 42 frames). Until it is done, `floodReady` is false and the click is a plain cut. RGBA16F is refused: its 2 mm error on a 4 m bird is about 6 px at 0.17 m.
- **Ids.** One instanced uint16 attribute `aId` indexes the table.
  - The far range (the flock and the other flock) uses a static id buffer, sorted back to front by planned mean depth.
  - The near range (at most 64 ids: heralds, overtakers, closers, hero) is sorted on the CPU each frame from `floodAt` depths and uploaded (at most 128 B).
  - No depth buffer (the canvas has depth: false).
  - Flood birds draw after the ink birds. A flock bird wrongly drawn over a nearer ink bird has the same tone and cannot be seen.

### 6.5 Shaders

- **Per vertex:** evaluate the path (position, first and second derivative); build the basis (forward along the world velocity, coordinated bank plus trims, pitch plus flare, the hero's hold slerp); fetch the pose (3 corners × the beat rows r0 and r1, plus the glide and flare rows); project.
- **Flat per triangle:** the facet normal (one cross product), atmos, gradeOut, `birdTone` (floor and facet step), the page's light G, the min against PAPER, and the 3 edge equations.
- **Per fragment:** 3 edge evaluations, box-filtered on the outline and hard on inner edges, premultiplied. There are no loops in the fragment shader.
- **Uniforms per frame:** uView (mat4), uTan, uOut, uT (story ms), uTw (wall ms, for beats), and the frame's bird-light inputs, which are the same ones the ink birds receive.
- **Draws:** 2 per plan slot (far, near), at most 4. Nothing else is uploaded per frame.

### 6.6 Budgets

| Item | Budget |
|---|---|
| Flood birds / vertices | Phone ≤ 300 / 52k; laptop ≤ 600 / 104k; hard caps 70k (windows up to 0.6 Mpx CSS) and 140k above that. No level of detail in v1; a coarse 16-triangle list is the fallback only if the frame-time check fails. |
| GPU at the peak (estimate) | ≤ 1.5 ms on a mid phone (fill ≤ 3× the canvas: the hero 1×, closers 0.3-0.6× each), plus the world (live, or held at 0.3-0.5 ms) |
| CPU | Click ≤ 1 ms (runner × check 38's pace); per frame ≤ 0.1 ms (sort ≤ 64, uniforms); idle pre-plan ≤ 3 ms, in chunks |
| GPU memory | Pose table 243 KB plus the bird table ≤ 154 KB |
| Bytes | inkbirds.js is at 34,502 B against its 35 K line. Net target ≤ +1.5 KB brotli after the deletions; the line moves to 37 K (hub ruling, load-budget). No new runtime dependency. |

### 6.7 The fastest proof for each risk

| Risk | Proof | Where | Time |
|---|---|---|---|
| A hole at the cover | Raster of the posed hero at 1/120 s steps over [T_c, T_c + 150], 12 windows (320×568@2 to 3440×1440@1, both orientations) × 500 seeds × 7 camera pitches (−60° to +50°), with a 1 device px erosion: 0 holes, and every covered pixel exact paper (G ≥ 0.52 on every in-view triangle of the hero) | Node | ms per window |
| The near plane | Any triangle with a vertex nearer than 0.1 m lies wholly outside the view, for every bird at every step | Node | ms |
| Kinematics | Airspeed per kind band; turn rate g·tan(bank)/v within 10%; deceleration ≤ 2 g (≤ 4 g at the later rate); births outside the view or behind the eye; retire only outside; spacing ≥ 1 span (grid); no in-view relative speed under 0.5 m/s for more than 200 ms (the hero ≤ 190 ms); each flock bird rolls exactly once; wave arrival monotone in hop distance and within its speed band | Node, 500 seeds | seconds |
| Darkening | Minimum flood facet OKLab L ≥ 0.60 on all six skies; a flood bird and an ink bird at the same distance, sky and facet give the same 8-bit tone (±1); the page's light under 0.5/255 at ≥ 14 m | Node | ms |
| Darkening (frames) | Two twins: luminance ≥ the twin without birds everywhere, and ≥ the no-flood twin except where the twin pixel is an ink bird | CI, SwiftShader | minutes |
| A fade by stealth | A bird held at a fixed relative pose never changes tone over 2 s | Node | ms |
| Flashes | No bird with a span over 20% of the short side beats; flood-frames run through the WCAG counter at 1/4 resolution | Node, then CI | seconds |
| Uniformity | At the frames where cover first passes 30% and 60%: box-count dimension of covered pixels in 1.25-1.65 (wallpaper is near 2: doi:10.3389/fnhum.2016.00210); span range of visible flood birds at 1,000 ms ≥ 15:1 with a log-log N(>s) slope ≤ −1; screen headings at 1,000 ms spread ≥ 120°; the surge and onset tests (§3.11). The live plan from main is the plant and must fail. | Node, flood-frames | seconds |
| Timing | Every 1/60 s frame up to T_c changes at least one flood or ink pixel (no dead frames); locality in the first 200 ms; cover ≤ 6% at 400, ≥ 65% at 1,200, monotone from 80% | Node, then CI | seconds |
| Cost | Analytic vertex and fill counts per window (Node); shader census (`birds:flood` linked after the show, 0 compiles in the click frame); flood frame ≤ 1.5× the world frame, base against head | Node, CI | minutes |
| Back | First ebb frame all paper; name clear by 150 ms; uncover only grows over 0-1,200 ms (Node, from the plan); notRestoredReasons null | Node, CI | minutes |
| The look | True-size frames (§7): the hub's eyes, last, never for iterating | CI frames | once |

### 6.8 The existing flood checks: keep, change, drop, add

**test/unit/flood.mjs**

| Status | Check |
|---|---|
| KEEP | Same seed gives identical plan bytes. |
| KEEP | Baked table = `LB.cycle` + `flexOf` to 1e-6, now per kind. |
| KEEP | Plan and per-frame time budgets. |
| KEEP | "No pixel centre less than 1 device px inside a bird at the cover, 12 windows × 500 seeds", now the hero raster plus colour plus pitches. |
| KEEP | "The ebb only uncovers, the name clear by 150 ms", now the let-go. |
| CHANGE | "The flare outline; FL_BAND/FL_YMAX are its own" becomes "FL_CORE per hero kind is the posed flare form's own". |
| CHANGE | "At most 400 birds and 70k vertices, each born beyond the window" becomes the caps in §6.6 with births in 3D. Its "nearing no faster than doubling in 200 ms" clause is dropped. |
| DROP | "Every window has a lattice", replaced by "every window has a hero kind whose core holds it at d_c with min depth ≥ 0.1 m". |
| DROP | "The flock fills the window spread out: the 8×6 grid", replaced by the uniformity, surge and onset metrics. |
| DROP | "Every gull level on the glass, head first, under the speed cap", replaced by kinematics. The speed cap was the cause of the swelling. |
| NEW | Every row of §6.7 marked Node. |

**.github/ci/flood.mjs (check 52)**

| Status | Check |
|---|---|
| KEEP | Cover frame 0 non-paper pixels. |
| KEEP | Cover to /work: 0 non-paper screencast frames. |
| KEEP | Census, with 0 compiles in the click frame. |
| KEEP | 0 CSP violations and 0 console errors. |
| KEEP | Flood frame time ≤ 1.5× the world's. |
| KEEP | WCAG flash counter. |
| KEEP | Back: notRestoredReasons null, name by 150 ms. |
| KEEP | The fall-throughs: reduced motion, no WebGL2, modified click, forced colours. |
| KEEP | Lost context gives paper within 1 frame, then /work. |
| KEEP | Sound on ≤ −60 dBFS at the cover; sound off makes 0 contexts and 0 requests. |
| KEEP | The WebKit run. |
| CHANGE | The per-pixel twin becomes the two-twin test (rule wording, §6.9). |
| NEW | Frame 1 changes pixels near the tap. |
| NEW | Locality over the first 200 ms. |
| NEW | No dead frames up to T_c. |
| NEW | A second tap gives a cover within 350 ms. |
| NEW | A later flood covers at 900 ms ± 1 frame. |
| NEW | A forced 300 ms stall is absorbed (the story does not jump to the cover). |
| NEW | A press without a click: no flood, no navigation, and the Work birds still perched after 600 ms. |
| NEW | Prerender activation in Chromium (PR 2 only). |

**T1.** Frames up to the click are identical, base against head, including the ink birds after the `birdTone` refactor. The served build differs, so the PR lands on the hub's review.

### 6.9 RULES.json, docs, and the hub's rulings

**Rulings, each recommended yes, to be written by the hub (these are the hub's own flood clauses; no owner question is needed):**
1. **work-flood rewrite.** Proposed text:

   > "The Work link's way to /work. The world's own click listener holds a plain primary click or Enter on it while the world runs; then it follows the link's own href by its click(). (Fall-throughs as now.) The Work click lets the bird on the link go (or, with none there, one ordinary bird from the link: the click-spawn rule on this one link), and the call lifts the perched birds and turns the sky's ink birds. The flood is the world's own birds: the sky's LIFE kinds, the ink birds' wing model and colour path, sized only by true distance through the world's camera, in one instanced pass, planned once at the click as closed-form paths in the camera's frame (not flown by the integrator); born behind the eye or beyond the view's edge, retired only outside the view. The camera holds: no look-up, push or speed change. Near the eye the birds enter the page's light, (0.6 m/d)² on facets facing the eye, clamped at the paper: a function of distance, never of time. At 1,400 ms on a page's first flood (900 on later ones, never later than 1,600), one bird braking in front of the eye holds every device pixel at #fdfcf7; in that frame the page sets data-white and follows the link. Back restores the page with the same birds flying on, never run backwards. This is the one time birds come within 14 m, fill the window or cross its edge, and the one time the world goes above the light ceiling."

2. **no-darkening, the flood clause.** It becomes: "per pixel, the flood's luminance never falls below the world's without birds, nor below the no-flood twin's except where a flood bird lies nearer than an ink bird it hides." The owner's words are about the background; a nearer bird hiding a farther one is not darkening it.
3. **no-fades:** append "the page's light, a function of distance alone, is not a fade."
4. **one-entropy-one-clock:** append "a substream per flood in a page life; story time from the frame clock, gaps over 100 ms absorbed."
5. **load-budget:** inkbirds.js moves to 37 K.
6. **absence-network / csp-scoping (PR 2 only):** a same-origin Speculation-Rules response header is not a URL hook.

**Docs:**
- docs/birds.md: THE FLOOD rewritten (its exceptions, the page's light, the flood frame).
- docs/sound.md: the let-go length follows T_c.

---

## 7. Frames the hub must look at, true size, before it ships

**The set-up:**
- Windows: 390×844@3 and 1440×900@2.
- Skies: afterglow (the brightest), blue hour, moonlit (night geese) and milky way (the darkest).
- Seeds: 3 per sky.
- Times: story ms on the first flood, stepped by `page.clock` at 1/120 s.
- Look at 1:1 crops, not thumbnails.

| # | Moment | What it must show | What fails it |
|---|---|---|---|
| F1 | Press −40 ms (phone) | The Work bird(s) crouched by at most 6 px; nothing else changed | Any flood bird; any change elsewhere |
| F2 | +50 and +100 ms | The leap at the fingertip; at least 24 px of upward motion clear of the thumb by 100 ms | An unchanged fingertip; motion starting at the edges |
| F3 | +300 ms | The call: letter birds lifting in order outward from "Work", in 3D directions; the sky's ink birds banking; at most the flock's rim at the click-side edge | Birds all leaping sideways; flood birds from every edge |
| F4 | +550 (phone), +450 (laptop) | 2-3 heralds over the top edge, gliding, with differing pose, size and trim; readable as geese or gulls | Identical twins; a stiff M; a bird swelling in place |
| F5 | +850 | The flock as one body with a crisp, denser rim and graded sizes by depth; the skein's phase stepping down its arms (or the heron); overtakers fanning toward the name | Rows, bands, an even snow, hatching, parallel headings |
| F6 | +1,000, plus a crop of the band | A ragged white band of rolled birds inside the body, curved by depth, starting near the released bird's path; the birds ahead of it still read as birds | A straight wipe line, a venetian blind, scratches, glitter |
| F7 | +1,200, plus a crop | 2-3 near wings of different kinds crossing the upper window at different angles, their folds visible, tones from about 209 to paper by distance | Strobing, a beating large wing, flat stamps |
| F8 | +1,330 | The hero's flare holding more than 80%; the last sky an irregular strip at the bottom; paper planes at its edges | A centred hole, an iris on the name, a splat |
| F9 | +1,400 | 100% #fdfcf7, every device pixel measured | Any non-paper pixel |
| F10 | Cover to /work first paint (prerendered and not) | Only paper, then /work painted whole | A blink, a grey frame, motion on /work |
| F11 | Back +0, +150, +400, +800 | Paper, then the hero diving away down with the name clear, then sky returning only where birds left, then the flock flying on | A hole opening, a bird flying backwards, a pop |
| F12 | Later flood +450 and +900 | Shorter, with a different side, cast and kinds | The same film again |
| F13 | Milky way +1,000 and +1,330 | The night floor tones; no haze of halos; no glitter | A glow ramp, twinkling specks |
| F14 | A 60 fps strip from 900 to 1,400 ms (31 frames, phone, afterglow) and the whiffle seed's goose before, during and after | Steady, calm motion; one smooth roll | Flicker, strobe, a flip that reads as a glitch (then set `FL_WHIFF = 0`) |

---

## 8. The PR plan (two PRs)

1. **PR 1: "The Work flood, rebuilt: the world's birds come over your shoulder"** (visible).
   - **Contents:** everything in §6.1-6.9 except prerender. That covers the planner, the pass and the shared `birdTone`, the press beat and the call, 346 (clock, rate, second tap, later floods, ebb and anchor, slots), the tests, check 52's changes, the RULES amendments, docs/birds.md and sound.md, and the budget line.
   - **Process:** a draft until the gate is green. The hub looks at §7 at true size, then writes `<!-- hub-review SHA -->`, and the bot lands it. Call subscribe_pr_activity on open.
2. **PR 2: prerender /work** (on home it changes headers only, nothing visible).
   - **Contents:** a `Speculation-Rules: "/speculation.json"` header on `/`; `site/speculation.json` = `{"prerender":[{"urls":["/work"],"eagerness":"conservative"}]}`, served as `application/speculationrules+json` (its own _headers block); docs/security.md and docs/caching.md.
   - **Gate:** the prerender activates (activationStart > 0 on /work) with 0 CSP violations.
   - **Rule:** absence-network needs the hub's ruling. If it is refused, or CSP blocks the rule, drop the PR; Safari already holds the paper for one round trip.
   - https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Speculation-Rules
   - https://developer.chrome.com/docs/web-platform/prerender-pages

---

## 9. For the owner (3 lines)

1. The new flood is built. Tap Work and the bird sitting on it takes off, the other birds follow it, and a real flock sweeps in with a wave of light rolling through it. Big birds come over your shoulder, and the last one lands right in front of your eyes so its white wing becomes the page.
2. They are the world's own birds, in different kinds, sizes and depths and in the sky's own light. There are no rows, no stamps and no fades. It takes 1.4 seconds, and 0.9 seconds the next time.
3. Back plays it forward: that bird lets go and the flock flies on. You don't need to decide anything; you'll see it on the site.

---

### Sources (DOI or URL only)

**Flocks:**
- doi:10.1016/j.anbehav.2008.02.004
- doi:10.1073/pnas.0711437105
- doi:10.1038/nphys3035
- doi:10.1038/309344a0
- doi:10.1007/s00265-015-1891-3
- doi:10.1038/nature12939
- doi:10.1016/j.cub.2022.04.032

**Flight:**
- doi:10.1371/journal.pbio.0050197
- doi:10.1242/jeb.038109
- doi:10.1126/science.171.3973.818
- https://en.wikipedia.org/wiki/Whiffling

**Perception and safety:**
- doi:10.1177/0956797613501520
- doi:10.3389/fnhum.2016.00210
- https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html

**Film and the web:**
- https://howtofilmschool.com/dictionary/foreground-wipe/
- https://en.wikipedia.org/wiki/Wipe_(transition)
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Speculation-Rules
- https://developer.chrome.com/docs/web-platform/prerender-pages

**Code checked for this spec** (main at 3341b9c3): src/birds/inkbirds/245-flood.js, glsl/vs-flood.glsl, glsl/fs-flood.glsl, glsl/vs-paper-2.glsl, glsl/fs-paper-2.glsl (lines 122-126), glsl/grade-glsl.glsl, 010-constants.js (LIFE, SORTS), 264-perch-life.js (clickBird, startleT), src/world/346-work-flood.js, 340-input-drag-anywhere.js (CLICKQ), 345-input-each-step.js (onDown), 386-frustum-resize.js, docs/birds.md (THE KEY LIGHT, THE FLOOD), RULES.json, tools/checks/36-load-budget.sh.

**The finding the dossier missed:** the ink birds carry no key light. Every sky is night to them: the night floor of 184 with ±6% steps per facet index. So a "lit underside" band cannot come from lighting; the spec makes the wave's band from area (rolling birds), and the white from the page's light, by distance.