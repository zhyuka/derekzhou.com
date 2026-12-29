# Birds (inkbirds.js and its wing model)

<!-- Moved word for word from CLAUDE.md's section "Birds (inkbirds.js and its wing model)" (restructure step 7, 2026-11-06). -->

The birds are the ink birds, and there are no others: the world draws
them, in its canvas, so before the world's first frame, and wherever it
does not run (no WebGL2, no script, a lost context, a CPU renderer, a
device too slow), the page is the still sky and the words, with no bird on
it, and in print the name, the line and the credit on the paper, no bird
(docs/design.md); under forced colours the world draws them alone, in
CanvasText (docs/world.md, ## FALLBACKS). No script, SVG or rule of the old 2D
birds is left in the page, its stylesheet, its headers or the world's
scripts, and CI fails if one comes back (docs/security.md).

THE ONE BIRD (inkbirds.js, 2026-11-06; the design and every gap it
closes: docs/birds-design.md). Every bird is one record for its whole
life in the world (210, its flocks 212): its kind, its own stream from the
visit's one seed, its own age (its wings' clock), where it is and how it
moves (m, m/s), its heading, climb and bank, its flock and its place in
it, its goal and its state. One integrator flies every bird in the air:
it turns only through its bank (rate = g tan(bank) / airspeed, the bank
leading), climbs and sinks within its kind's limits, at its kind's
airspeed (its own pace, +-8-12 %) through the wind; gliding (the measured
schedule's glide) it cannot climb. A flock's leader flies a goal (commute
on a bearing, wheel round a place of the world (HOST.places: the temple,
the islands) or a patch of air, loiter about a home, go down into the sea
of cloud, climb out into the distance, now and then pass by the eye); its
birds steer to their places in its pattern (a V, a line, a pair, a loose
cloud), drifting about them, so any bird can join a flock or leave it and
a flock can change its leader. No bird lets the eye pass nearer than
14 m: it steers out of the way by its own bank. Nothing in a bird reads
how it was born, or the window.

The world keeps them. A bird lives in the world on screen and off:
turning the view never adds, removes or fades one, and a bird that
leaves the view keeps flying. Birds are added and taken out only where
no one can see it happen: so far off that the world's own air leaves
nothing of it on any pixel of the largest window (2560 CSS px at 2
device px a CSS px): a new flock is made there and flies in (addFar);
none is ever made near the viewer, under the land or in the sea of cloud
(the owner, 2026-11-06). One is taken out there, or once it has gone down
into the sea of cloud and is wholly hidden; it goes down there only on a
way of sea long enough for its whole descent, the one nearest its heading,
and only gently until it is on it. No bird flies below the land under it
and 15 m (CLEAR, floorUp): flying, in a flock's place, and on the way to a
perch (there never above the perch itself). The population is kept about the visitor in
the world (so many flocks within 2.6 km, by the sky, those flying in
counted); every 8-16 s by day (24-48 s at dusk and night) one of them,
of a kind that perches where the sky has one, is sent by the camera's way
60-140 m wide of it (recruit), aimed 25 s ahead of the eye by day (4 s at
dusk and night), and, the eye flying, on its flank: at least 1.2 times its
distance to the side, so its way is 50 deg or more off the line from the
eye till it is near (PASS_OFF, the by-eye review (2): aimed straight in, far off and
gliding, it was drawn across the words as a scratch, 1,139 looks in one
stay) and, by day, only one ahead of it and within 5.2 km (one
behind a moving eye never catches it up); a turn of the letters that
finds no bird in reach sends one too. From such flocks the words' birds
come down. At a visit's start, before its first frame, the sky is filled.

THE CROSSINGS (PR C, the hub, 2026-12-02: ink birds on every sky, no
empty spell over 60 s, about a moving eye). A flying eye passes the
sky's flocks once, so while it flies (3 m/s or more, straight: nothing
new is sent while it turns faster than 0.6 deg/s) the sky sends flocks
across its way (crossStep, 212): each a straight crossing square across
it (90 deg off its way, give or take 10; a kind no faster than the eye,
which could never catch a place ahead of it so, 110: the by-eye review,
2026-12-02, (2): a crossing coming at the eye aslant was drawn edge on, a
scratch across the words, and far off a speck on the horizon), of at most
CROSS_N 7 birds, drawn from the kinds faster than the eye (1.1 times its
speed) where the draw allows, timed to pass ahead of
where the eye will be at a readable distance (crossAt, B2: where its kind
is drawn CROSS_PX 8 px across on this window or a little larger, within
CROSS_A 70-320 m; its height above the eye a part of the view's own),
CROSS_GAP 30-45 s after the last, sent on a horizon as long as a crossing
beyond sight takes to come in on this sky's air (300-720 s: a clear
night's sight asks ten minutes). Each starts beyond sight (sightD: none
is ever made near the viewer), over the land where it starts, or, before
the visit's first frame, anywhere; its birds seated in their places as
they will be flown, each in the wind where it is (seatPlace). A draw
the wind would hold under 7 m/s over the ground, or a quarter under its
pace, or that is not 1.6 times the wind (too slow to wheel and wait), or
whose time would fall more than a few looks after its slot, is drawn
again next step (after 30 and 60 such steps, any). An awake crossing of a
fast kind (planned at CROSS_SP 0.92 of its pace, for room either way)
flies straight to its place as that will be at its time, at the pace
that takes it there then over the ground in its own wind, smoothed
(CROSS_PACE 0.85-1.2 of its own: no wheel to wait; early past its
slowest pace, it flies angled off its line to its place, up to 75 deg,
on the side away from the eye's way), and is done once it is across the
line of the eye's way anywhere. Late for 3 s running, its time moves on
to the first its best pace still meets (at most CROSS_LATE 120 s at a
time; with none for 10 s more, it is let go): let go at its time, a late
one passed beside the window and the sky stood empty 79 s; a slow
kind's is aimed afresh at its meeting place (the least T of |D + V T| =
gs T, its ground speed smoothed), one more than 6 s early wheeling where
it is till it is 2 s early, never in its last 45 s, and is done once it
has crossed the eye's way near its place (within 2.5 times its distance).
One that cannot reach its place, or is a minute past its time, is done
too (crossDone, B2, the hub's (iii)): it leaves across the eye's way
(90-120 deg off it, never forward of square, on the side it is on: 60
deg off it, a bird out to the side flew away down the line from the eye,
a scratch), at its height, and down into the sea of cloud once 3 km off where
one lies under it (CROSS_SINK; nearer, the domes passing under it let it
out again in sight); it is put to sleep (crossGone) once every bird of
it is more than the widest window's half-angle (45 deg) and a drag's
turn of a second (70 deg) off the eye's look, and beyond its sightD:
never while any window, at the eye's heading or after a drag either way,
could draw it (birds-population.mjs checks every sleep against the
largest window's frustum, 2560x1440, turned 0 and 70 deg each way). So
the world holds no more than the sky's own flocks and a few crossings
under way: the cost bound stays 64 flocks and 256 birds. A turn of the eye's way over 25 deg starts
the schedule from where it heads now. The crossings have their own
stream (vstream 8802) and flock keys (70000 on), as the night's passage
has, so the sky's other draws are as they were; they never count in the
sky's own number, are never thinned, sent by (recruit) or come down on
the words, and keep their way through sleep; a flock 600 m behind a
moving eye is no longer the sky's (it will not be seen again), and the
flocks made far off come from one side of its way (55-85 deg off it) to
a place 150-450 m ahead of where it will be, out of the window all their
way in (from ahead, within 60 deg, they were specks on the horizon for
minutes: the by-eye review, (1)). The first sky's far flocks, the eye
flying, are placed within 50 deg of its look by the size they are drawn
(SEED_OFF, SEED_D 120-600 m: a gull 4-20 px across on a laptop) and
elsewhere over the 2.6 km as before (ahead, nearly all were specks, rows
of them on the horizon); an eye held still seeds as before, draw for
draw. A done flock sent out (disperse) leaves across the eye's way as a
done crossing does. Main's sky held 52-140 birds under 2 px in one 30 px
band above the horizon and 0-4 % of the birds in view at 4 px or more;
now at most 11 (the night's passage, at the first frame) and a median
of 100 % (birds-population.mjs's long stays, 6 visits of 900 s on six
skies, phone and laptop, bound them at 12 and 25 %); the longest spell
with no bird at 4 px is 50.5 s (main 36-42 s; the bar 60), and the world
held at most 50 flocks and 253 birds. With no
bird in view 4 px across or more for 20 s and none coming within 30 s, one is sent by
(recruit, from as far as 7.8 km). The morning's roost departure draws
from its own stream (vstream 8803). Three fixes the crossings brought
out: a speck holds its glide (its wing paused) only with its whole flock,
since a wing locked to a paused one, woken, ran it over the whole pause;
a perched bird joins a passing flock (never a crossing) only once a turn
it is in has ended; and a turn a bird leaves in is held where it was last
drawn (the frame's time, a step behind the step's). At night a speck's
halo is never wider than a sixth of its span (B2: a gliding speck 2-3
CSS px across on a phone wore a halo as wide as itself). Measured in the
sim (test/birds-population.mjs: the natural scene on a laptop, 960x600,
and a phone, 390x844, with the page's own frustum, frustumFor; the eye at
12 m/s; a bird in view at 4 CSS px or more): the numbers are in the PRs.
A plant's run of 35-birds.sh runs the population's openings at 60 visits
a sky (CHECK_PLANT_AT), its long stays as ever. A plant may name the test
that catches it ("test": its exact name, in one of the five files; its
plants are tools/checks/35-birds.plants.json, beside the check): its
run runs that test alone first (check.mjs hands the check the plant,
CHECK_PLANT) and is caught there in seconds, not the whole suite's
minutes. If that test passes with the plant in, the plant is MISSED: its
named test does not catch it, and the run ends there (2026-12-11: before,
it searched the whole suite for another catcher, 52 min a plant on #671's
gate). A plant expected to pass, or one with no name, runs the whole
suite. Prove prints the test that caught each plant ("by ..."), so a
plant without a name can be given one; a name no file holds fails
35-birds (CI lane, 2026-12-10).
Under forced colours (the world not drawn, the camera held) a bird may
come and go beyond the view's side. No bird fades: the only change of
its ink with distance is the world's own air, in metres, the same on
every window.

PERCHES (260-264). A perch is a place on the window, a ledge of a
letter's ink or the pointer's tip, seen at the depth where a perched
bird is its size there: a point in the world that moves as the camera
and the pointer move. The ledges come from what is served
(255-perch-ink.js, made by tools/birds/perch/make.mjs from the name's
drawing in site/index.html and the link words and the credit in the
served fonts; CI makes it again): every column's stroke tops of the
name, curves and slopes included, every glyph top of the links and the
credit, never an underline. The name's ledges are found fresh, never a
table (the owner: "it shouldnt be any set value"; the hub, 2026-12-10
12:00Z): the ink tops chained column to column, 3 columns each side,
kept where the ink in a perched gull's reach above the feet (72 of the
name's units to each side, 120 up) is at most 1.5 % of it and the ledge
slopes 15 deg or less: 18 ledges on 6 letters at both sizes (the D's swash,
the second e, the k, the Z's top, the h, the o), none under a stroke,
inside a counter or under a crossbar. Above the name's box is open sky,
so ink that reaches the box's top (the D) is read as a top with room
over it. The first e, the r and the u hold none, each named in the test
with its reason: the first e has 14.7 % of its ink in a perched gull's
reach; the r's shoulder is sharp, its flanks 42-45 deg; the u's tail
slopes 21-33 deg, and where it is under 22 deg its own arm puts 13.4 %
of the ink in reach. (For the upright bird, since 2026-12-26: THE LIFE ON
THE WORDS, below. Its reach is 45 units each side and 114 up, no ink in
it at all, on strokes to 30 deg: 28 ledges on 7 letters, the first e
among them; the r and the u still none.) A landing on the name draws its letter first,
each letter with a ledge alike, then a ledge on it (the hub, 13:08Z: by
ledge alone the Z's top, 9 of the 13, took most of them); measured where
it is made, every letter 10 % of 1,000 draws or more (test/unit/letters.mjs),
and in flight every letter 5 % of the name's landings or more (about 120 a
run: an even letter's share wanders 8-14 % by chance, the hub, 2026-12-11). A bird on the name rests at a
facing whose settled form, drawn there, leaves no point in a stroke
beside or above it (0.06 of a span about each point; else the nearest
facing that does, 15 deg a step either way) and never turns into one
(230 inkPts: side on, a gull on the o stood its front 11 px into the h's
stroke at 390x844). The letters' turns come at random, an exponential wait of
mean 9 s (PNOTICE: memoryless, never a metronome; the owner, 2026-11-28:
"isn't it supposed to be random"), and at each a bird of a perching kind
(gull, crow, swallow, finch) in front of the camera may notice the
letters: a lone bird, or one to three of a passing flock while the rest
fly on (since 2026-12-26 every word's, and 3 to 8 together: below). By day it may be up to 900 m off and 55 s from the perch (PFAR,
PFAR_K: the perch moves with the eye, so one ahead closes slowly), turns
overlap, and up to 8 are on the name at once (since 2026-12-26 PMAX on
the words: 14 on a laptop, 10 on a phone by day, 8 at dusk and night;
the name's letters still 8 at most); at dusk and night the
roost's rules hold as they were (nothing new called while one is coming down, 200 m and 20 s,
a crow coming to roost 400 m and 40 s, every 3-8 s at dusk; 8 at once, PMAX).
Measured (tools/birds/sim.mjs, 20 visits of 10 minutes a sky at 960x600,
after the first 30 s): by day the name empty 29% of the time (main
before: 56%), 2.35 arrivals a minute (0.85), the longest empty spell's
median 61 s (173); first light 27% (53%), 2.34 (0.92); afterglow, blue
hour and moonlit as before. What still empties it is supply: flocks come
in only from the edge of sight (km off), so a sky whose near flocks have
all turned away waits for them. The visit's first arrival is placed (the
hub, 2026-12-09: "make it instant"; firstArrival, 264, from the seed at
the cut): a gull (at afterglow and blue hour a crow coming in to roost: the hub, 2026-12-11 00:10Z; a gull there took
the dusk roost's places, 3 crows on the name by dusk in 2 of 12 nights, from 6), a pair one visit in four, just beyond the window's edge
(in a side wind its downwind one, else the one nearer its letter), a
little over the letter and 12 m behind its perch, closing on it, its last
leg begun at once, so it is in view within a fraction of a second and
down on a letter by 3-4 s at the perched gull's size; after it the turns
are the memoryless ones above. It has its own stream and flock keys (the
sky's other draws as they were), and none comes under reduced motion or
forced colours. Measured (test/birds.mjs, 7 skies x 6 visits a window): a
bird of 12 px or more moving in view by 2 s in 42 of 42 visits at 390x844
and at 960x600 (main: 1 in 20 on a phone by day), down by 4 s in 42 of
42 (median 3.35 s on the phone, 3.10 s on the laptop), on a letter of the
name (never the credit or a link: pickLedge's kind; any letter but the D,
whose swash lies under the box's top: on a held eye its way in is drawn
upright, 17 px on the laptop where a pair's second crosses the name with its
bank held to 10 deg, 42-46 px on the phone where its short way dives 17-18
deg; the hub, 2026-12-11 02:01Z: the D's ledges stay for every later
landing), perched at the
name's size, 70 px on the phone and 92 px on the laptop. Before the
world's show (the birds over the opening's still) the eye is held still,
and a perch that stands still in light air is slower than a gull's
slowest flight, so under the landing's rule it could not be held and the
gull flew on (12 of 30 visits landed): the first arrival alone comes
down on such a perch as onto a post, flaring (P.still, 262). With the eye
held, 42 of 42 a window moving by 2 s and down by 4 s (median 2.75 s on
the phone, 3.05 s on the laptop). In a wind toward the eye on the phone,
the eye held, every usual way in turned its heading through the air across
the view, its wings' line down the ray (seeds 4 and 6 had no first arrival
on any sky): where no draw has a way in from just past the edge, it comes
from farther out (FA_OX: 0.15, 0.3, 0.5 of the width), where the way out
from nearer has its room (the hub, 2026-12-10 23:13Z: the readable bars
whole; the test holds moving by 2 s in 95 % of runs and down by 4 s in
every one). Where no draw's way keeps its wings off the ray even so (360x640 seed 12, and
seed 4 held: every way within 16 deg of it, and the visit had no first arrival), the first gull
flies the best of them (a pair's second is let go); on a window wider than 1920 it is down by
4.7 s, its letter deeper (58 m from the eye against 44) and its way in 0.5 s longer, in view and
flying from 0.10-0.20 s (the hub, 2026-12-11 14:17Z). Its way in is solved in the frame after the cut
(faSolve): each edge's depths are scanned once for each of its two ways and every angle tried over that
scan, not the scan made again for each of the seven angles (the same way in, bird for bird, from a seventh of the samples: the solve
7-31 ms of that frame at 1x down to 3-10, test/unit/bird-first.mjs). The same frame takes each flying kind's beat
mean (W.mean, 360 poses a kind): the wingbeat's pose takes its cosine and sine once a pose and sets its two
sides together, the same bits (the cold means of gull and crow 7.5 to 6.1 ms in Chromium; the same test).
Some of that is done before the cut instead (FLIGHT, 2026-12-28; the hub, 12:59Z): ahead() (250), called by the
world at the end of a boot frame while the clip or the still is up, with what is left of its 8 ms (BOOT_MS) and
never in a frame already past it (birdsAhead, 490), makes each kind's beat mean in slices of 45 poses (W.mean's
third argument: the same sums in the same order) and the name's ledges a column at a time (nameLedgesTo), a slice
a call while more is left than the most a slice of its kind has cost (from 1.5 ms, at most 4: cold in a fresh V8 a
column took up to 3 ms and a beat mean's slice 1.3). The name's ledges were the boot's (prebuild, in the birds'
boot block: 13-15 ms in a fresh V8, 23 in Chromium on a phone at 1x); whatever the boot frames leave undone is
finished where it is first wanted, the same ledges and means. The words' ledges stay the first step's: one pass of 5-30 ms cold, larger than a
slice. The visit's seed is then
spread over the first steps after the show: seed() makes the two near flocks and the visit's first arrival at once
and queues the rest (SEEDQ),
which the next steps make (seedMore) from the seed's own snapshot (its camera, sky, fog, flight, the eye's place
and wind, its time and streams, and the world's wind and gust held where and when the seed was: HOST.hold), the
flock by flock, the crossings last, each step's units weighed at about 4 ms at 1x
(SEED_W: a unit's own cost and 0.2 ms a bird it adds, 0.6 a far flock's, whose wings' first second is worked out
in its first step: measured, 0.3 ms a bird on the phone and 0.6 on the laptop), a flock
whole in its step, put in the lists where the seed would have put it (after the seed's own birds, before the first
arrival and anything made since: seedPut). Every bird is made as the seed made it all at once, bit for bit, and the
birds and flocks are in the seed's order (113,192 birds over 1,800 scenes), each starting from its own step, all in
by the tenth step after the seed's (170 ms; test/unit/bird-first.mjs); a bird's way from there is the seed's within
6 cm at 1 s in 95 % of birds, 13 cm at 3 s, as the world's wind and the far birds' step phase are those of its later
start (the most, 46 m at 1 s, a far crossing skein beyond sight). The birds tests that count a bird made in sight
count none of the seed's (sim.B.seeding()). A sky that changes its class while the spread is under way has the rest
made at once in that step, before the turn's own draws (the roost's and the night's passage's streams are the
spread's too: 250). Reduced motion and the forced draws seed all at once as before. Its raised glide mixes toward a pose of its own
(PERCH.poses.raise, the flare before #650): toward today's flare, its arms
20 deg up, the entry drew flat in 100 % of its frames on a flying laptop;
now 5.4 % (the world's gulls 37.0 %), 42.7 % on a flying phone (47.2 %),
28.0 and 27.8 % held (49.8, 34.8), every frame 48 deg or more off the
eye's ray and no upright line over 16 px. It first matches the perch's motion, then closes on it, down a
little (its low point 61 % of the way in, 3.2 % of the way below) and
up into it, its closing at a constant tau-dot (0.72), its wings braking
in the flare, its feet out at the end; from the touch its feet are the
perch's, solved every frame from where the perch is drawn (no easing).
Its rest over the perch is solved in the step, once, at the start of the
last leg (the touch pose on the perched attitude it will stand in, its
yaw decided then), never from what was drawn; over the flare its attitude
eases into that perched one. The flare opens its wings (arms about 20 deg up,
spread full, a little forward, braking with the hands) and beats no more once
it begins (a glide into the touch), and over its last 0.3 s the wings fold
into its fold (the hub, 2026-12-10; its last 0.15 s until the hub's review of #727, 2026-12-26, so the eye can follow the
fold close round the breast: 260 PFOLD): the landing test's 36 scenes show the
flare readable on 43 % of main's ledges (from 37-39) and 47 % on the name's
letters, with the touch where it was (no slide, no overshoot). Onto the perch the
crossfade starts from where the flare ends, its kind's fold at rest (230
wingXF: its own curve carried on), not from its last drawn frame, whose last degrees still moved at 500
deg/s: carried on from it, the wings swung 17 deg past the fold, the arms to
-105 deg, over the first 0.15 s down.
A change of what the wings do (a burst, the approach's beats and glide,
the flare, the perch, the leap) carries the last drawn pose over and eases
into the new one over 0.22 s (the owner, 2026-11-14: "the birds sometimes
feel choppy at times (esp when they land/takeoff ...)"); test/birds-motion.mjs
bounds the drawn motion frame by frame. Everything posed reads the frame's
own time (between the last two steps), never the step's clock: the wings,
the flare, the attitude, the perched life, the crouch; a bird stepped this
step is drawn between where it was and is (at 144 Hz the wings move on every
frame, not on the 42 % with a step). Getting up to leave, its rest is held.
If the perch gets away it goes round once, far out, then flies on. How
many may be down, and come down together: THE LIFE ON THE WORDS. On the perch it faces
any way round, at random (the owner, 2026-11-30: "Shouldn't they be 360°";
2026-12-25: "they should face in random directions"), no wind in it, turns by
steps of 10-40 deg either way and now and then hops round, 90 to 180 deg, shifts its weight, raises its wings or rouses (a tenth
of its time at most, at gaps of its own; never on the name, where its raised or shaken wings would stand in the
letters: the hub, 2026-12-10 09:44Z, 13:08Z), walks a stroke (planned to stay on
its flat middle, never onto the shoulder where it ends), steps aside
for a newcomer, keeping 0.7 of a span from any other (SPACING, below). It leaves by its own
wish, to a flock of its kind passing (it joins it), or startled: a crouch
and a lean, a leap, a few strong beats, then on in the world on any
bird's goal (out into the distance, by the eye, down into the cloud, on).
Each click or tap on the page that is not a drag and not on a link lets
a bird go into the world from there, an ordinary bird from its first
frame; none under reduced motion. There is no limit on them (the owner,
2026-11-13: "there shouldnt be any limit"): what a bird costs is what it
takes to be seen. A flock no one can see (every bird flying, past the eye's
160 m, out of the view by 20 degrees and its breadth) steps every 0.5 s and
works out no wing; back in the view's margin it steps every frame again from
where it is, with a wing begun at its age. Every bird the window can show is
drawn (the draw's stores double when more are in view); a held pose's flexing
form is kept from frame to frame. The flock passes grow with the count, not its
square (joinStep by x).
A crowd thins from its far edge (the owner, 2026-11-13: "1 and yes to cheaper
specks"; option 1, his own: "the birds furthest away start flying further
away"): while the sky holds more flocks than its count, every 1.5 s a twentieth
of the excess (one at least), the farthest first, takes an outward goal away
from the eye and is never turned home. A flock gone where no pixel of it is left
is not thrown away (the owner: "if you fly towards those birds ... theyll get
back to normal"): it sleeps, out of the lists, its wing and draw stores freed
(about a kilobyte a bird kept), flying on in a straight line worked out only
when it wakes; one the eye could see again wakes where its way has brought it,
still beyond sight, over the land and the cloud, the same birds, on a goal of
its own. A speck (under 2 device px) poses its wings and lights itself one frame
in four, its points carried with its body between; a flock of specks steps one
frame in four, the draw carrying each bird on along its way; far, off-view and
speck birds pause their wing (BW.skip: it goes on from where it paused).

THE KEY LIGHT (physics map, disconnect 3; #399, closed). The ink birds carry no key light, on purpose: their paper is lit
by the sky's ambient and bounce only (230 lightFrame takes the sky's sunVis, 0 in every sky). To the birds every one of
the six skies is night (HOST.night(): the zenith's luminance under 0.04), so each bird is drawn at the larger of its
graded tone and the night floor (GLOW_ENC 0.72, as encoded), each facet then a fixed step of its own about it in the
air (+-6 %, by its index: 21 tones over 27 facets; fs-paper-2.glsl, test/unit/bird-paper.mjs), and a perched bird's by
what its fold leaves (ITS BODY, below: settled, one tone with its body's soft light round it): the floor stands above the brightest tone the key could give
(white paper's lit side at afterglow, 0.37 linear), so the stroke's tone hides it and the key would change no pixel
(#399's crops: base and head identical with gulls at 9 m and 40 m).

FLYING TOGETHER (the hub's flock physics spec, 2026-11-15: .work/hub/physics/birds.md; the owner: "some types of birds/flocks
flap their wings mostly in sync too sometimes, right?"). Real flocks almost never beat in lockstep. An ibis or a goose in
a skein beats with the bird ahead on its own leg in wake bouts, about a third of the time, median 2 s, at the spatial phase
(f d / U - 0.18 cycle); in a line, directly behind, in antiphase (+0.46); everywhere else free, each at its own rate (+-3 %),
so neighbours' offsets hold for seconds and drift. BW.relock (birdwing.js) points a wing at the wing ahead, worked out
whenever a flock's birds change (flockLocks, 120): only the nudge's target, never a phase. An ibis in a skein or a line
flies the ibis-in-a-V schedule (gliding about 3 %). A formation turns where its leader turned: each member flies its
leader's heading from back / c ago (c 1.5 V in a skein or a line, 2.5 V in a loose flock), on a ring of the leader's way
(210). test/birds-flock.mjs measures both.
LEAVING TOGETHER (physics: birds/leaving together). A take-off's strong beats (a burst: 3-5 beats a fifth quicker than
the level beat, the first the biggest) end on the beat; the bird's own schedule is then skipped on (BW.skip) so its phase
continues the burst's, within 0.02 cycle, and only the beat's size eases from the burst's into the schedule's over XF_T
(0.22 s): no half-beat, no frozen pose (before: up to half a cycle off, median 0.33, eased over by the last pose held).
A row startled off together keeps its 120-250 ms ripple and then drifts at its birds' own rates (test/birds-flock.mjs).
IN WIND (physics: birds/wind; the dunes realm's wind only, still air elsewhere). A goal asks for a speed through the air,
0.2 m/s more a m/s of headwind (gulls 0.16: doi:10.3354/meps14431), along its track over the ground, crabbed against the
side wind (goalVel, 210): into the wind a flock or a commuting kind slows over the ground, never held to its still-air
pace (before: air speed rose 0.82 m/s a m/s of headwind). A lone bird that perches, or one with a landing in hand or
begun in the last 30 s, works the view and keeps its pace over the ground. The body is drawn along its way through the air (230), so it crabs. In a side wind
over 1 m/s a landing on the letters comes in against it (to the pointer's moving tip, however it can): its gate on the perch's downwind side (gateFor), straight in only from that
side (approachStep), and to a still perch never while its heading through the air runs with the wind: past the perch to
its downwind side so, it turns into the wind where it is and away from the eye (on the far side of its perch), that time not
counted against its time to the gate, and once turned it is gated only at its gate point (withWind; carried off a still
perch, it goes round once, never a loop behind the eye and a third way in: BACKLOG row 28, perch 960x600 seed 5 at +6.5, down
at 23.8 s, from 55.4; the side-wind sweep against main 8bbc408d: 0 carried off, from 2, out of view 17.2 s, from 50.2,
the flare's open wings 84 % at worst, from 35 %; run by run no more upright or out of view than main but for those named in
test/birds-wind.mjs: the 22 over main's at pitch 71, at their measure (the hub's next review of #727, 2026-12-26: the
flare eases into a perch 6 deg more upright; 34 of the 64 runs draw less than main's, 22 more, the summed upright line
1410.1 px against main's 1524.1; at 65, after random facing, 1527.7));
its stop itself faces the wind (its way over the ground braked to 0 over 2.0-2.6 s, its way through the air turns to
the wind, square across the view, its wings along the eye's ray), so the readable bar is the 2 s before the flare: wings
30 deg or more off the eye's ray on every side-wind run (+6.5 seed 5 named at 24.1), and the flare's 40 % test has the
side-wind scenes;
it touches facing any way round, at random, the wind no part of it (touchYaw; the owner, 2026-12-25: "they should face in
random directions"; before, two in five within 70 deg of into the wind), and never hops round of its own
in its first 2 s down (264). test/birds-wind.mjs: 93 % of landings against the wind (before 54 %), none turned round within
2 s of the touch (before 4 of 13).
THE SKY'S DAY (physics: birds/day; this world keeps only white-word skies, no day: afterglow, blue hour, night, first
light, each 70-190 s, in no day's order). At afterglow and in the blue hour commuters fly toward the roost's bearing
(POP.line, drawn afresh at each change of sky): 90 % and 75 % of commutes (roost flights peak 15-30 min after sunset);
at first light 90 % fly away from it. The way down to roost (sink) is 12 % of goals at afterglow, 25 % in the blue hour,
10 % at night, none at first light; a wheel never climbs on a timer (no thermal at dusk or night). At night only geese,
gulls and herons fly, about 4 flocks (LIVE_N); a crow, swallow or finch still up goes down to roost (or away) at its next
goal, off the words too, and is never sent across the eye. In the blue hour no crow wheels; at first light crows leave in
loose flocks. A change of sky takes effect only at each flock's next goal (the one clock, no shared timer).
test/birds-flock.mjs: afterglow 90 % of commutes within 30 deg of the roost's bearing (before 38 %), first light 92 %
away (before 19 %), night 4.1 flocks (before 5.0).

THE SIM (2026-11-06, the owner: "stop relying on films that take forever to test"). tools/birds/sim.mjs runs the
real module headless in Node on a stub host, over the world's recorded ground (test/golden/ground/, world seed 11,
+-1500 m about the landing; tools/checks/37-ground-fresh.sh reads the same probe under SwiftShader and fails a
recording off today's world by more than 5 cm; BIRDS_GROUND=stub for the old low hills): a camera flying its heading, the words' boxes as the served page lays
them out at 960x600, 390x844, 820x1180, 360x640 and 2560x1440 (CI flies the first four, and the first arrival and
the side-wind sweep on the last too: test/birds-scenes.mjs CI_SIZES, FA_SIZES, SIDE_SIZES; the hub, 2026-12-11), a
scripted pointer, clicks and drags, laid out on each window's own size, the 50 ms clock. test/birds.mjs measures it
over random scenes against the research's numbers (CI: about 30 s; BIRDS_N=16 BIRDS_LONG=1 for the full run), and
`node tools/birds/sim.mjs --case C --size S --seed N --svg F` replays one scene with its paths in the perch's frame.
Its timings are the page's: the module runs on a plain global (vm DONT_CONTEXTIFY), never a contextified sandbox,
whose interceptors made every global read (Math's) some 60 times slower and the birds look 6 times dearer than they
are (2026-11-12: 0.058 ms a frame, step and draw, not 0.35; test/birds.mjs prints it against the slow phone's 1 ms).
What it pins: a landing comes in by a gate in view (wide of the perch, beyond it, a last leg of 30 m in view; to a slack
perch, one running within 1 m/s of the gull's slowest through the air, beside it at its own depth where that fits on
the window, 9 m or more off it: 262 slackPerch, click 960x600 and 390x844 seed 12; a ledge
(a link or a letter's) on the half of the window a gull is leaving by, its way as the turning eye will see it out past
the margin within 1 s, is not offered to it while it is beyond the perch and within the last leg's length of the ledge
(one nearer the eye than the perch goes round it, and one farther off, beyond the edge or not, has its gate planned as
ever: each is offered every ledge): 260 edgeAway, BACKLOG rows 31 and 29, perch 960x600 seed 15's 32 links back in
view 5-25 m out on main), comes into view 25 m or more from its perch (but a gull already in view within 25 m of it at
the pick: out of view no more than 3 s in all after it, and in view at the touch; the hub, 2026-12-11, row 29), closes
by a closed-loop tau-dot law (the closing a constant tau-dot gives at the range left), takes out its drift across
the line, and ends on a curve to rest in the perch's frame (its place and motion at both ends: no jump, no
overshoot); a bird ahead lets the perch come to it (never flying against the camera's way); feet fixed on the
perch (the pointer read before the birds step); standing on its feet, the wings' root, on a letter and on the pointer
alike, its perched poses (touch, settling, folded, wings raised) keeping its wings at or above them, so it stands on
top of the ink and no drawn point hangs below it (the hub's re-review 3, option c: within 5 px, the feet's own sink
included); turns only by bank; births and removals unseen; no object made in a
frame's step or draw, and no wing history growing without end.

THE TURN GLIDES (the hub's audit, 2026-11-30). Geese and herons never
glided in a turn (the owner: "only on descents and turns"): their turn rates hold their bank to 14 and 8 deg, under the
turn glide's 15. A bird now glides rolling into a turn once its bank passes 15 deg or 0.6 of the bank its turn rate
allows (glideWhen, 212; geese and herons only, every other kind as before), once a turn toward a way over 20 deg off
(again once it levels off or banks the other way): geese glide in 92 % of their
turns over 30 deg (from 15 %) and beat 93 % of the time (from 97 %), herons in 93 % (from 20 %) (test/birds-flock.mjs).

HOW IT STANDS (the owner, 2026-12-25, with a photo of blackbirds on wires: "Also the birds should be more like this with
part of body below where they land and in an upright-ish position (not horizontally flat...) and they should face in
random directions"; before: 2026-11-28, "Y do the birds look like that when perched lol wtf?"; 2026-11-30, "Why do the
birds look fat when perched lol. And why r they always either facing left/right? Shouldn't they be 360°"; 2026-12-01,
taking back the small body and head while perched: "nvm don't use the small body/head bump"). A perched bird's wings are
the same ink form as in flight: the wing model's own vertices for its pose (LB.geom), no bump on them; its body is its
laid round its body (ITS BODY, below): the body is only the head and the breast the folded wings cannot give. It stands upright-ish, as a bird on a wire: its body pitched up 71 deg (PERCH.pitch, 260: the photo's median; its sway 2 deg, and the
perch's 4 deg elevation toward the eye; since 2026-12-26 each bird its own, THE LIFE ON THE WORDS), the arms short and swept down its sides, the hands folded down its back to the
tail, the pleats closed. Side on: a slanted body, the breast and crown at the top, the tail hanging down behind; from
before or behind: an upright body tapering to its tail. The arms sweep 2 deg past straight back (-88), so the two wings
meet edge over edge down its middle: at -90 they met edge to edge, and from before or behind a seam of sky ran down it.
(Since the hub's review of #727, 2026-12-26 05:16Z, the wrap lays its folded wings round its outline whatever the sweep:
their overlap down its back is 235 WRAP.te, 106 deg, past its spine.)
The fold (PERCH.poses.fold) is the gull's and the finch's; the crow and the swallow each have their own (PERCH.folds,
foldOf): in the gull's, the crow's long fingers stood apart as slots of sky, so its pleats close further and its hands
lie lower, and the swallow's fork met down its middle in a seam, so its arms lie a little tighter. Each was found by
search, first on its silhouette at 24 yaws against the photo's (an upright body, the tail hanging below the wire), then
on its enclosed sky: every 2-3 deg of yaw, 52-120 px, its own rest's pleats and breath, pitch 60-70, a quarter-pixel's
offsets. The gull's and the finch's show none anywhere, folded or stretched; the swallow's 1 px in under 1 % of those
cases, the crow's 2-4 device px in about 1.5 % (from 2,806 px over the sweep in the gull's fold).
It stands on its feet (230 restSolve, solved every frame from where the perch is drawn, no easing): FOOT_K 0.6 of the way
from its shoulder (the wings' root) to its tail's end (the two tips), on its fold, so two fifths of it hangs below where
it lands, its belly and its tail, behind the letter's stroke as a wire passes before a bird. The ledge's slope no longer
tilts it (ledgeTilt gone): it stands to the air's up, as a bird on a wire does, on any stroke (15 deg at most).
Each bird's own rest (230 perchPose; the by-eye review, 3b: two neighbours never one stamp) is a spread of its pleats,
its arms' own lie (+-4 deg, both alike: with one spread for both wings, a crow turning past its neighbour's facing stood
as one stamp with it for a look) and a breath at its own pace. Standing, its two wings meet down its middle, so the spread is the same on both and only
closes them (0-10 deg): a wing's own, or one opened, drew a seam of sky between them, or between a crow's fingers. The
breath lowers its hands a little (0-0.9 deg): lifted, they drew apart, from before a slit of sky up its breast (960x600
seed 1, a gull at yaw 179: 12 px). Its rouse shakes both wings' pleats together, only closing them (1.5 Hz). Its stretch
lets its arms down from the shoulders (to -40 deg) and out a little, its hands and pleats as folded, so it opens no sky
at any point of it (stretched to the sides, the gull's in-between poses opened up to 112 px over the sweep); it stands
taller as it does, so it stretches facing any way, on the links (never on the name, the letters' rule), after 20 s of a
stay (264; the end-on wait, endOn, is gone: from behind the flat seat's stretched wings stood as an upright Y).
It folds into its kind's fold over the flare's last 0.3 s and touches down already perched (the hub's route B,
2026-12-10 19:58Z); it leaves through the take-off's crossfade (wingXF), its depth's flattening held through the crouch
and eased out over LVT once in the air.

ITS BODY (235-perch-body.js; the hub's reviews of #727, 2026-12-26: folded wings alone, at true size, "a post with a bar
on top, a square shoulder and two bars below: a closed umbrella. Pose alone can't give it, because folded wings have no
head and no breast"; then a drawn shape over the wings, which "swaps our bird for another one at the touch"; then, from
the owner's question, 05:16Z: "one bird. The perched bird is OUR flying bird with its wings folded, seen to be the same
paper-and-ink bird before, during and after. The photo gives the pose and the proportions, not a new body"). The hub
measured 25 birds of the owner's photo: the long axis 51-88 deg from level (median 71). The outline is the hub's (its
review of #746, 2026-12-28 12:38Z, shot at 402x874 3x: a beak, a head of its own and stations asking few wing points
for a soft outline read "as a cut crystal or a surfboard, with a nub on top"; this one, "simple and flat and still a
bird at a glance"): no beak, no head of its own to turn, the neck running into the body, one soft swell, the tail
tapering; then, from behind and roosting on the page it read as a leaf (the hub, 15:46Z), so a slight neck and a fuller
taper. Its width over its length in twenty equal parts from the crown to the tail's end, at each part's middle,
.105 .133 .17 .22 .258 .285 .302 .315 .313 .313 .3 .28 .258 .233 .205 .16 .13 .11 .092 .077 (its own figure, drawn as
the pass draws it). The owner's photos before it (2026-12-26, pigeons and blackbirds on wires: "Ur birds on wire looks
off. Idk the proportions and shapes or something. And ur heads look huge lmao") gave a small head, widest from 30 to 55 %.
Its own two wings, folded, make most of what is seen: its back, its sides and its tail (wingWrap, applied in placeAt
after the pose). Each wing point is laid on the outline the hub drew beside the photo (BODY, in shares of its length
from the crown, toward the breast: the crown .125 of the outline's spans over the shoulder, so the neck slopes into
the shoulders; a head sphere at .066, r .066; eight spheres down it, .12 to .68 (r .071 at its neck), fullest r .158 at
.385; a tail from r .105 at .69 to .04 at its end; their sections ellipses, the wings' 0.96 as broad as deep): down the axis by its place in the fold, and about the axis at its own share of its chord, from its leading edge's angle there
(WRAP.le: just below the side at the wrists, so the wrists are its shoulders, and a little further under toward the
tail, so the crossed hands close round it with depth from the side: laid flat on its back, side on they read as a stick) to past the spine (WRAP.te 106 deg: the two wings overlap down its back), 0.95 of the outline
out (just inside the breast, which rounds the outline between their points), the section closing to .92 of itself over
the outline's last sixth (WRAP.tu, end): the tail tapering with the outline. Its share of its chord is its depth below the highest of its wing there in its kind's fold (its leading edge, the
M's chain, or higher: a crow's fold dips its edge to its tip under its hand), over the deepest (chordShares, once a
kind); its hands' tips reach 0.95 of the outline (WRAP.tip: each kind's own stretch, a crow's fold laying them shorter).
Past .9 of it (WRAP.tq) its hands' tips turn to its sides, level with its axis, and are drawn .35 of the way together (WRAP.tz):
one squared tail, its end the breast's root's (below), with no notch between two tips (the hub's review of 3fd80e4c,
2026-12-26 11:33Z: the gull's two tips ended apart, from before and behind "two legs with a gap"; the crow's crossed at its
back, "a small round ball after a pinch"). Its wings' root (point 0, where the pen's line turns) is laid on the axis in
its neck as they fold, not left behind its head ("the wrist stands up behind the head as a second bump on the nape").
The pen along its leading edge (230 floorPx: 1.5-2.5 CSS px, so a large share of a small bird) is laid inside the
outline by its own half width (235 PEN_IN, from the last frame's pen at its distance; never past 0.4 of the section in):
its outer edge the outline. Laid on it, the pen's turn at the wrists stood out as small corners at a finch's and a
swallow's shoulders, before and behind (the hub, 21:33Z: "Lay them flush as the gull's"), and fattened the smallest birds
(a swallow 14 px high read .39 of its length across from behind, its own outline .32). Its feet fall .59-.62 of its
drawn length from the crown (the crow's .555; the photos' 60-65 %; .58 before the new length), so FOOT_K stays.
Its own facets and planes, its own light: the wings as in the air, closed
neatly along it, the hands crossed and coming together as its tail.
The body is only what folded wings cannot give: the round head, and the breast between the wings
(the same spheres, as broad as deep: just outside the wings' facets seen from before, inside their pen; its root narrowing on down under
the hands, BODY.tk, or a slit of sky showed between them at the tail's root at 3-4 of 384 facings; its end .05 of the
outline past its hands' tips, its taper a monotone curve through its three stations, BODY.tail, joined to the breast's
last disc by a round fillet a quarter of its root's radius wide: a curve steepest at its root, flat at its middle station,
stepped where the tail left the body at 45-120 deg of yaw, the hub, 12:38Z). The pass draws it under each
facet of the wings on the eye's side of it and over those past it (wingNear: each facet's flag, the mean of its points'
offsets from the axis along the view, in its light texel's alpha; every bird in the air 0, as before): seen from behind
it is nearly all wings, the head above them; from before, the breast between the two wings' edges; side on, the wing
along its side, the breast before it, the tail below.
One number, the fold: how far its wings are folded (bodyGrow: its hands' tips drawn in toward its midline from where its
flare holds them to where its fold lays them, eased), not a clock of its own. Wings open, no body; closing, the wings
lie round the outline and the breast and head come out from between them by that share, its size alone (never its
opacity; under 0.002 none); at the leap the same in reverse as they open (never growing again in the air, and no
more than the fold's share left in its drawn wings, 230 wingXF: a finch's or a crow's beats never spread its tips as
wide as its flare, and held to them alone it flew on with a fifth of its body, to drop it 0.8 s off the perch). The wings
fold over the flare's last 0.3 s (260 PFOLD, 0.15 s before: too quick to follow); before it a landing's fold never
grows, so the approach's beats (its tips in nearer than its flare now and then) give none, and a landing begun inside a
leap lets the leap's fold go as its drawn wings open (a perched gull sent in again 3 frames off its perch dropped it in
1/144 s: 2.36x the form bound; back in view, a bird's fold begins afresh). The stretch lets them out of the
wrap as they leave the fold (s.wOut). A landing given up in its last 0.3 s (its perch gone from under it, 262 giveUp)
takes its body with its wings, which leave the fold at once as before.
No beak and no head turn (the hub, 12:38Z; the head turn, its looks round and the beak, 264 headPick and 235's beak,
are gone): its facing is told by its lean and its shifts of weight (264's pitches). Reduced motion draws one still frame.
It is not a mesh: a chain of spheres seen near flat (230 placeAt's flattening) outlines as the hull of their discs on
the window, and the pass (fs-paper-2) draws that hull exact from twelve points a bird (its row's texels BODY0 to
BODY0+11: the nine spheres' centres and drawn radii, and three stations of its breast's root narrowing down under its
hands (the wings' hands are its tail)), antialiased as the wings' outline, the night's halo about it.
The pass draws the edges its wings share inside a bird hard, with no antialiasing (a seam drawn half and half shows
the sky through it), but a perched bird's folded wings turn their facets away from the eye along their sides, so its
outline there runs along shared edges, and drawn hard it stepped (the hub, 11:33Z: "small stair nicks along both
edges", a phone frame at 3x). So each triangle knows, across each edge it shares, the far point of the triangle there
(240 PASS_TOPO's T.w, six bits an edge); a perched bird's shared edge whose far point lies on the same side as its own
triangle's (the mesh folds back there: its outline) is antialiased as an outline edge, and a pixel just inside it
takes the coverage of what lies beyond (another facet, or its body under a near facet); every bird in the air the same
as before.
Its light changes smoothly round it: bodyLight lights six sides about its axis as the wings' facets are lit
(facetpose's light; each side its own normal's, never flipped toward the eye), and the pass blends between their
middles by the point's angle about the axis (the eye's angle, aL.w, and the point's offset across it; aL.z its sign on
the window, 0 for no body: every bird in the air). Across the join the two read as one: every cell wholly its body against every cell wholly its wings within a pixel of
it, 6.2 levels of 255 apart at most (the fair sky, every kind at 8 yaws, landing and leaving).
Its folded wings are as quiet as its body (the hub, 12:38Z: from behind their facets drew "a pale panel with a dark
notch, like a label on a bottle"; in flight a bird is nearly one tone): each facet's light goes to its body's at that
point (its six sides' blend, above) by the share its wings lie in the fold (230 placeAt's s.wq: its body's size, less
its stretch's way out of the wrap), and its facet's own step (+-6 %) by what is left. Its row carries that share in
its first side light's alpha (texel NV+NFAC, 240 packBird), 0 for every bird in the air, whose bytes are as before.
Settled, the whole bird is one tone under its body's soft light, nothing to jump at the touch.
Pinned (test/birds-motion.mjs): the four kinds set down on a name and a link ledge, both windows, at every 15 deg of yaw
(384 birds), as drawn (its pen as the pass draws it: none once settled, 240 packBird's floor by 1 less its body's size;
main's test drew it whole): each kind's median at each twentieth off the hub's by at most 0.012 of its length (the
gull), 0.012 (the crow), 0.015 (the swallow), 0.011 (the finch), each pinned 0.005 past it; widest at .375-.425 of its
length (within 30-55 %); side on (within 45 deg of it), each kind's median tail narrowing over each of its last five
twentieths by 0.0095 of its length at least (the swallow's last; pinned 0.007; the hub's .16 .13 .11 .092 .077); its head
(the wider of its first two twentieths) at most 0.157 of its length on every bird (pinned 0.19, the hub's; #727's 0.28);
its tail's notch (how far its end dips, across it, between two reaches farther down) 0.0087 of its length at the most
(a swallow; pinned 0.02, the hub's; on 3fd80e4c 0.13); side on, its nape's line from the crown to its
back's widest falling after a hump 0.0030 at the most (pinned 0.01; 3fd80e4c's swallow 0.026, its wings' root behind its
head) (both at 8 cells a pixel); no sky enclosed (a pixel at 2 cells); seen from behind its wings at least 0.40 of it
(pinned 0.375, the trailing edges' plant under it; main's 0.56 counted their pen, which the pass does not draw on a settled
bird, and with it the plants of its pen at rest: its hands' tips apart, laid on the outline, its wings' root behind its
head, none of which moves a settled outline now), from before its breast
and head at least 0.78 of what its facets and its body draw (pinned 0.7); no part of it apart from the rest; a perched
bird's row carrying its wings' share of the fold (every drawn frame of the perch scene, 3 seeds, both windows, 20 s:
7,647 rows settled, all 1; 115,722 rows in the air, all 0);
every drawn frame of the same scenes (26 s) and of each perching kind flown down near the eye and sent off 1 s after its
touch (2 seeds; the scenes' leaps are all gulls'; 1,065,440 frames): its body's size none in the air and all of it
perched, growing only in a landing once its wings fold and going in only on a leap, gone by 0.24 s off the perch; landing,
never faster than its tips draw in (0.995 of ease's steepest times their step at most), its step a frame at most 0.194
of itself (a swallow's quicker fold; a gull's 0.184; FOLD_STEP 0.2), leaping 0.248 (LEAP_STEP 0.3); and every flying bird's instance and row (its 46 points and 30
facets' light) the same bytes as before the body (88,775 rows of the world left to itself, c577d81's digest pinned; a
bird off a perch in the run left out: its tone eases out of the perched one over its first seconds of flight). Its
plants: a fat breast, its wings not laid round it (folded flat down its middle), their far side drawn over its breast,
its body on a clock of its own, gone at the leap in a frame, held to its tips alone on the leap, the fold back in
0.15 s, a landing begun inside a leap dropping the leap's fold in a frame (the second landing's test: 2.36x the form
bound; since the life on the words no scene's landing begins so, and a test of its own asks for it: each perch scene's
bird, 3 s down, sent at once to another ledge of its word, its last leg at once, 10 landings begun inside the leap, the
fold's largest drop 0.109 a 144 Hz frame, 0.2 its bar, the plant's 1.0), a flying bird's instance changed, its tail as
wide at its middle station as at its root, its row without its wings' share (test/unit/bird-paper.mjs: the facets' own
light and step back, and the tail's old curve, each in the pass).
The change, landing and leaving, measured on the pass's twin (tools/birds/strip.mjs: the real module's frames drawn as
the pass draws them, each frame's outline at the page's own size) against main's for each kind at 8 yaws, 60 and 120
fps (the frames where its body's size changes, against main's fold: a landing's last 0.15 s, a leap's first 0.2 s):
its outline's area steps at most 0.34 of itself a frame at 60 fps (main 0.43-0.54) and 0.25 at 120 (main 0.29-0.39);
its width and height at most main's in pixels, three cases but half a pixel past (one cell of the measure). As a share
its width steps more on the leap side on (0.40-0.44 at 120 fps, main 0.27-0.31): an upright bird side on is 5 px wide
where main's level one was 24, and its wings open 4 px a frame. Its head never apart from its wings, on any frame.
Render it with tools/birds/strip.mjs (its options: --kind, --yaws, --px, --fps; --still for the settled sheet; --json
for the measures).
Pinned (test/birds-motion.mjs, every perched frame of the perch, drop and click scenes, the four CI windows): its long axis
55-90 deg from level and solid (its wings and its body as drawn; an opening of 1 CSS px keeping 60 % of it, a swallow
45 %), 16 seeds (160,238 frames: the least 63 deg; solid at least 96 %; its wings alone, laid round its breast, read 0 %
side on as a stretch begins); 30-50 % of
its drawn height under its feet, 6 seeds (31.9-40.1 % on 163,426 frames); its feet never over 1 px in the air above the
ink for more than 0.15 s (none on 159,938 frames; into the ink at most 0.31 px); asked to stretch at every 10 deg, on a
link it stretches at every yaw (144 of 144; its long axis at least 65 deg, solid at least 96 %), on the name never. Its
plants: the flat seat back (pitch 18, the wrists along its back) fails the upright test; its feet at its tail's end
(FOOT_K 1), the part-below test. No background pixel is enclosed by its facets and its body on any settled frame (8,691, none), nor leaving (463 crouch
frames, none; the grid over its body too: its head above its wings cut a corner off one over its wings alone), and a
gull or a swallow set down on a name ledge at every 6 deg of yaw shows none with the seal or without it: the seat's seams
the seal was made for (a gull seated at yaw 172-190, 39 px on the laptop) are gone. The seal (fs-paper-2's 1-device-px
close) stays for the stretch's and the crouch's cracks; on the crow's fold it closes a gap's mouth into a pocket about as
often as it closes one (1 px). Its depth's flattening (s.flat) and the name's facing clear of the strokes (230
inkPts) are kept, but neither guards a case on the standing fold: with the depth drawn whole its share under the feet
is 39-44 % (inside its bar), and on the name at any facing no bird stands behind a stroke (0 of 32,674 frames); their
plants, aimed at the stands-on-top test, went with it. So did REACH_INK's (260: name ledges let through with strokes in
reach): the ledges are still read for a seated gull's reach, but a standing bird is narrow, and on ledges with half its
reach in ink it stood behind none (every name ledge's test passed). The pleats' plant (spread 60) opened no sky on the
standing fold, its hands fanned down its back still overlapping (drawn at 24 yaws: solid); it is aimed instead at the
fold's crossing: its folded wings' trailing edges at its spine (235 WRAP.te 90), edge to edge, not crossed, which the
outline test fails (with the wrap the arms' sweep no longer parts them: swept straight back, -90, its test passed).
THE WAY IT FACES: any way round, at random (the owner, 2026-12-25: "they should face in random directions"). Each landing
picks its heading evenly over the whole circle (touchYaw, 262: the wind no longer in it), and on the perch it turns at
random, a step of 10-40 deg either way or now and then a hop round, 90 to 180 (264; wantYaw, the wind's bias, gone).
Standing, it is no sliver side on (the seat's settled M was, 0.16-0.17 of its span), so no facing is kept from it (SIDE
and restYaw gone). Its heading is kept within a half turn of 0 (yawN, 260): turns at random wound it past -560 deg, and
a forced turn then spun 1,131 deg in one hop. Nor do two neighbours stand as one stamp (the by-eye review, 3b): a bird
landing or turning within 2 spans of a perched one that faces, or is turning to face, within 12 deg of its way stands
14-24 deg off it (apartYaw, 260), and each has its own rest and its own breath's pace. A landing neighbour counts too
(since the flocks come down together, 2026-12-26): its facing is fixed at its flare's start, and a crow on the sentence
turned to within 2.2 deg of one landing beside it, the two as one stamp until it was perched. Over 1,002 landings of the perch
scene: by 45 deg octant 11.4-14.3 % at the touch and 11.9-13.4 % of perched time (the test's bounds 9-16 % each); its
drawn silhouette shorter than 0.22 of its span (a sliver) on 0.0 % of 200,385 perched steps (bound: none). Its depth along the view is drawn at a tenth about its shoulder
(placeAt, s.flat: eased in over the flare's second half and out over the crouch, on the drawn points and never the
basis, which blends a change through an orthonormal one), as seen, nothing: a bird is near flat at its distance, so at
any yaw its form is its own, not the perspective's (with the depth drawn whole, a three-quarter bird low on a phone hung
its tips 9.6 px lower; footWin draws its feet so too). The landing turns its target yaw from
its heading's to the perched one across the flare, and the take-off out of the perched one to its heading over LVT
(0.8 s, 230 poseFly; 264 toAir keeps lvY, lvT): a blend straight between two attitudes facing far apart flips
through a degenerate frame (10.7x the form bound at 240 Hz), and the take-off had none (the hub's audit, 2026-11-30:
80 deg in a step); now its drawn heading turns at most 12.1 deg a 1/60 s frame (bound 15).
SPACING (the hub's audit, 2026-11-30: birds standing inside each other; its head scans went with the head, 2026-12-01). It lands 0.7 of a perched span from any other, the settled M's own width (0.68; 0.6 with the body) (pickLedge; an individual
distance, about 0.75 of a body length:
https://sora.unm.edu/sites/default/files/journals/condor/v054n04/p0177-p0199.pdf), makeRoom steps a neighbour aside
to that, and a walk stops that far short of a neighbour ahead: same-row pairs at first light 0.86 of a span apart at
the 5th percentile, the closest 0.72 (main before #564 0.43; bound 0.7); their drawn silhouettes never touched in 1,831
same-row samples (at 0.6, 2 % of them drew into each other, by up to 7.5 px).
Pinned by "the M itself", "its outline the hub's", "carries its wings' wrap", "the body grows over
the flare", "in the air nothing changes", "stands upright on its letter", "part of it below its ledge", "stands in the air", "faces any
way round, at random", "keep their distance", "a take-off turns out of its perched facing smoothly", "no sky shows
through a perched bird", "the standing fold shows no sky down its middle" and "little sky shows through the crouch".

THE LIFE ON THE WORDS (the hub, 2026-12-26 21:33Z, "PR 2, THE LIFE", from the photos of birds on wires: "In the photos
no two stand alike"; and an older rule of the owner's, "why doesn it perch on other letters too why is it only some
spots").
Poses (264 ptInit, ptPick, ptNow). Each perched bird its own pitch, picked at the landing: about two in three 68-85 deg
(PT_UP), one in four 45-60 (PT_LEAN, its tail out behind), the rest between (PT_MID); now and then (every 6-20 s, PT_GAP)
a shift of its weight to another pitch of its band, over 0.3-0.6 s eased (PT_D). Its feet stay its feet: restSolve
stands it on its ledge every frame, the pitch about them. On the small text always upright (a lean puts its tail into the
glyph beside); on a name ledge narrower than the upright bird's reach (260 NAME_PMIN, rw) only the pitches it holds (pmin:
the gull's half width 104 of the name's units leaning at 45 deg, 85 at 60, 68 at 71, 45 at 85, PITCH_HW).
Roosting (235 ROOST, 264 roPlan). A bird down a while draws its neck in, fluffs up and sits still: one
number from 0 (awake) to 1 (roosting) blends the two bodies (bodyNow) over 1.5 s (RO_IN), and wakes in 0.3 s (RO_OUT);
awake before any turn, walk or leave, and on a startle at once (the crouch waits for it). By day one perched bird in four
(RO_DAY) roosts after 15-40 s down (RO_AFTER), its stay made long enough to hold it (20-50 s roosting); at afterglow, blue
hour and moon 0.8 of them (RO_DARK), any perching kind, 60-150 s. No turns and no comfort moves while
roosting. The roosting body is the hub's too (its review of #746, 2026-12-28 12:38Z; #736's first, its head drawn into
the shoulders, "shows a pale bullet, not a bird"): shorter and rounder, its head r .073 sunk to .033 over the axis
against the awake .066 at .05, its breast fluffed to r .178 against .158, its stations drawn up nearer the crown. Drawn,
it is at most 0.949 of the awake bird's length (pinned RO_SHORT 0.97), its widest over its length at least 1.127 of the
awake one's (RO_ROUND 1.08), its head 0.146 of its length across (RO_HEAD 0.19).
Ledges on every word (260 ledges). The sentence's lines, the credit and the links, from the page's own laid-out boxes
(the sentence's span's getClientRects, which wrap by window: WLINES) and the font's glyph tops (PERCH_INK), as the links'
always were; never on an underline. Each ledge carries its block (name, line, credit, links), its word (numbered across
the page) and its letter; every word holds one at every window (test/birds-motion.mjs, 7 windows: the sentence's 12 words,
the credit's 6, the links' 3; 134-135 ledges). On the name the reach was measured again for the upright bird: 45 of the
name's units each side and 114 up (REACH, its most upright), no ink at all in it, on strokes to 30 deg (SLOPE): 28 ledges
on 7 letters, the r and the u none (the r's shoulder too sharp, the u's tail steep and its own arm in the reach).
The pick (260 pickIn). A text block by its share of the ledges, then a word of it, then a letter of the word, then a ledge
of the letter, so no spot is a favourite: of 40,000 draws every word 0.97-1.03 of its share, every letter 0.87-1.24.
The name's letters are the drawing's own (260 NAME_LT: D e r e k, Z h o u by their extents along its 1310 units) and its
words split at the space after the k; a run of ledges along one stroke (PW.nameG) is a walk's, not a letter (the k's stem
and arm are two runs of one letter, and the widest gap between runs fell at the r, which holds none, so the D and the
first e had been a word of their own, a quarter of the name's draws each).
The visit's first arrival draws its letter so too (by word, then letter). A way in longer than FA_LEN (46 m) is taken
only where no draw has another with its wings off the ray (2560x1440 held drew the first e from 49.1 m, down at 5.10 s;
the base's ways at most 44.5 m). On 2560x1440 held, seed 1 (every sky) has no other: its six draws are 47.5-51.8 m out
or have their wings on the ray, and its second e's is down at 4.75 s against the 4.7 s bar (test/birds.mjs names it).
Since the last fixes (the last leg near the eye, below; a landing neighbour's facing) seed 1 comes from the same way with
any length allowed, and the rule now changes only seed 2 there: 3.95 s down against 4.65, from 39.2 m or nearer against
46.8 (all 42 skies' runs under the bar either way). Its number, tested: of the 623 first arrivals on every window, sky
and seed, the eye flying and held, 14 come from over 46 m (seed 1's pair on every sky, 46.7 and 48.1 m a step in), the
next longest 39.2 m; with any length allowed, 21.
Past the test's seeds (found re-aiming the plants, 2026-12-27; not changed here, for the hub to rule): the eye held, the
fair sky, seeds 7-40 on four windows (136 runs), the first gull is late on 3 here and 2 on b8b9ccb. Here 360x640 and
390x844 seed 31 and 960x600 seed 24 are never down by 6 s; on the base 390x844 seed 31 at 4.15 s and 820x1180 seed 24
never. The same case each time: a wind toward the eye (seed 31: 5.7 m/s) over the gull's slowest pace (5 m/s), its way in
from farther out (FA_OX) beyond its perch, so landing into the wind it hangs still and drifts back (seed 31 on 390x844:
down at 9.9 s). With the fallback's best draw instead it is down in time, but its wings lie on the ray. The test keeps
its seeds 1-6, and 360x640 held seed 35 (the fallback's case now).
The last leg near the eye (262 NEARER). Gated beyond its perch, a gull too fast across its line to turn in swung round
the perch in front of it, out of the window's side and back into view 8.4 m from the eye (a 137 px stroke; perch
960x600 seed 5, wind +6.5, the h): the last leg kept no distance from the eye because it was meant never to come
nearer it than the perch. Now, once nearer the eye than its perch by 2 m, it keeps off the eye as anywhere (clearOfEye);
that run passes 15.7 m off, out of view, and comes in with the wind behind it (named in test/birds-wind.mjs). The
visit's first arrival keeps its own way.
The side-wind sweep's ledges (test/birds-wind.mjs sideLand). Its gull went where the base's own draw sent it, so with the
draw by word and letter no run kept its ledge and no table its meaning. It is now sent to fixed ledges, one a run: the
middle ledge of the name's D, second e, k, Z, h and o, and of the links' row its first, middle and last, by seed and
wind's side (the next of them if its pick declines one). The base sent to the same ledges: 45 of the 64 still-perch runs
and 168 of the 233 into-the-wind landings fly a ledge it also offers that bird, and measure as its runs do but for each
bird's own pitch (the last 2 s upright line, -24.7 to +21 px a run); the rest fly ledges it never offered that bird,
measured alone. The tables are this branch's measure on them, each run named with its reason where it passes an older bar.
Together (260 notice, 262 landGap). When a flock passes in reach a real share comes down together, 3 to 8 (GROUP): by day
all of a flock under five, three in four of a larger one (the hub's review of #736, 2026-12-27 05:19Z: "more of a flock
comes down"; the brief's "up to half" before), at afterglow and blue hour half as before (the roost's crows 1-3 at a time,
delight-life 1: with the larger share 8 groups of 4 or more in 12 dusks); and recruit sends a bigger flock of a perching
kind first (its distance squared over its size squared, up to 8). Over different words, a third of them (SIDE_P) beside one already taken, as on a wire; they set off 0.1-0.5 s
apart (PEEL) and touch 0.2-1.5 s apart (GAP), each paced to its own slot, on perches of one depth class (K_BAND, 0.4 of the
first's size: a word's bird and a name's are 4 times apart in depth, and one group can't close on both together). They
leave in ones and twos (a neighbour following 0.3-1.2 s after, PAIR_P 0.4), together when startled; a join waits 1.5 s
(JOIN_W) after the first of the last two calm leaves, any kind (with the larger groups a pair's follower and two joins
went within 1.05 s, 390x844 seed 4). Each touches its gap after any of its group already on its landing curve or down,
planned before it or not (one planned later began its curve 0.05 s sooner and the two touched 0.05 s apart, 960x600 seed
3). A visit with no flock in reach stays as quiet as before: a lone bird now and then
(recruit). Birds on the words at once, at most (PMAX): 14 on a laptop and 10 on a phone (the narrower side under 600 CSS
px) by day, 8 at dusk and night; the name's letters still 8. Measured (test/birds-motion.mjs, 8 visits of 300 s by day): at
960x600 108 groups ({1: 85, 2: 7, 3: 9, 4: 4, 5: 2, 6: 1}; before the hub's review 113, {1: 90, 2: 14, 3: 7, 4: 2}), 38
of 50 touch gaps in 0.2-1.5 s (the least 0.35 s), 12 of 93 side by side on one word, at most 14 perched; at 390x844 118
({1: 90, 2: 9, 3: 9, 4: 8, 5: 1, 6: 1}), 42 of 60 gaps (the least 0.30 s), at most 10; by moonlight at most 3.
The cost at the cap (the hub asked: "if the frame time allows"). The birds' step and their instances built, in the sim
(tools/birds/sim.mjs, the real module) with the words filled to the cap by day and held there, 3 seeds of 3,000 frames at
1/60 s, on a 4-core cloud machine, idle, b8b9ccb at its 8 against this at its own, each run twice: on 390x844 at 10 the
mean 0.210-0.226 ms a frame (the quietest 500 frames 0.164-0.186, p99 0.52-0.61) against 0.220-0.231 (0.161-0.168,
0.57-0.70) at 8, the same within the runs' spread; on 960x600 at 14 0.391-0.411 (0.301-0.312, 0.86-1.06) against
0.287-0.322 (0.188-0.235, 0.63-0.83), about 0.1 ms more. test/birds.mjs's own bar on the phone's frame (the quietest
batch under 0.12 ms here, a slow phone 4 times slower) holds at 0.068 ms. The GPU's side, the one instanced pass with 2
to 6 perched birds more in it, is not measured here (no GPU on this machine): a real phone's frame is the owner's to
read (docs/verify.md).
The small text (260 ledgeSize, FOOT_TOP). A bird on the sentence, the credit or a link is smaller, its line's gap setting
it: its top at most the gap less 1.5 px into the line above (INK_GAP 1 px clear of it), 0.66 of a gull's span tall
(HK_TOP); on a phone about 4-11 px tall, 40 m out. It stands on its letter's top, not hung below it: its feet the share
FOOT_TOP of the way from its shoulder to its tail's end (gull 1.23, crow 1.37, finch 1.24, swallow 1.12; at 1.0 the gull
put 17.5 % of itself below its feet, into the glyphs under it), at most 5 % below; a ledge whose bird would touch another
glyph's box is dropped; on the links, whose birds are the links' size (30-42 px tall), the stand line is UP_BELOW
(3.2 %) of the bird's reach over the glyph's box where that is more than the ledge's 1.5 px less the overshoot (a link's
gull put its tail's end 1.07 px under its line, 2.84 % of 42 px, onto the glyph's box; since #746's tapered tail no
bird's drawn box reaches below its feet, so the rule is kept for where birds stand, its plant gone: with no gap at all
none touched a glyph's box); it turns round on its feet, no hop (a hop lifted it into the line above); no rouse or stretch on
the sentence or the credit (a raised wing stands into the line above; the links keep them). The words are drawn over it,
always, and nothing masks it. Readable (test/birds-motion.mjs): its drawn box clear of every glyph's box (0.00 % of any,
the nearest 0.1-0.74 px) and into the line above at most 0.5 px; the only light it adds is its night halo (HALO_A 0.14),
and on the worst night and dusk ground measured under the words (tools/visit/word-contrast.mjs, every opening, phone and
laptop: the sentence's Y .143, 5.29:1; the credit's .139, 4.84; the links' .124, 5.87) a word keeps 4.5:1 while the halo's
mean over its glyphs' ground stays under .034 (sentence), .014 (credit) and .053 (links): measured .0064-.0076, .0033 and
.0102-.0198.

THE ROOST ON THE NAME (delight-life 1). Crows come in to roost on the letters
at dusk and leave as one at first light, on the sky's state, never a timer:
- afterglow and blue hour: a crow flock passing is much likelier to send
  1-3 down (the letters look every 3-8 s, from up to 40 s away; no new
  call while one is coming down; 8 at most); more crows commute at blue hour;
- afterglow, blue hour and night: a crow on the name never leaves of its own
  wish nor to a passing flock; it stays settled,
  with a rare turn until it roosts (every 12-30 s at most; no walk, and no rouse on the name);
- first light after the night: the crouch runs down the row (left to right)
  within 0.25-0.7 s and they leave as one loose flock (each joining the
  first up); one bold bird now and then stays on; a row of more than 3
  leaves in pairs over 10-30 s instead a quarter of the time (264
  morningPairs, RO_PAIRS).
test/birds.mjs scripts afterglow, blue hour, night and first light at both
sizes (12 nights) and pins: no own-wish leave from dusk to dawn, no group
over 3, the crows on the name at dawn (39 with the dusk's first arrival a
crow), and every morning not drawn as pairs leaving as one (8 of 8; the
hub, 2026-12-11 00:10Z: the old "all but one" counted the eligible rows,
not the departure). The pairs share is bounded where it is drawn
(test/unit/roost.mjs, 1,000 eligible rows: 22.4 %, bar 30 %).

THE SCORE'S READ (delight 2, 266-feed.js). WORLD.birds.feed(o) fills the
caller's own arrays and changes nothing in the world (test/birds.mjs: two runs,
one reading every step, end the same): o.f, 8 x 6 floats, the nearest flocks
nearest first (kind as o.kinds' index, range m, bearing rad + right of the eye's
way, elevation rad, radial speed m/s + away, count), o.n of them; o.w, 4 x 6,
the nearest birds (state 0 flying 1 coming in 2 landing 3 perched 4 leaving,
beat Hz 0 when gliding or its wing unseen, phase 0 at the downstroke's start,
bearing, range, span px), o.m of them. The score may call it as often as it
likes; it allocates nothing.

THE POINTER (the owner, 2026-11-05: "the birds should be more interactive
with the mouse"; and, 2026-11-06: "why is the bird flying away when i
just get near it instead of actually going on top of it?"). Friendly and
curious, not skittish:
- a pointer slow (under 40 px/s) for a second anywhere but the window's
  edge may bring a bird of the sky to its tip (from 3 s into the visit,
  12-22 s apart), flying the same approach, the tip led, never chased: on
  it its feet are the tip's every frame and its body swings to the tip's
  motion: it leans to the tip's pull, atan(a / g) of it (a, the tip's
  acceleration over 0.1 s at the perch's depth; up to 60 deg), beats its
  wings to keep its balance past 1 g and lets go past 2 g (the hub's audit,
  2026-11-30: a 200 px/s sweep pulled 4 g and it leaned 0.5 deg; it lets go
  no longer at a 300 px/s jab, which startles the letters' birds only); it
  leaves too when the tip moves fast (over 900 px/s), on a press,
  a drag or the pointer leaving the window. On a phone a press held
  0.8 s without a drag stands for a resting pointer above the fingertip.
- only a fast jab (over 300 px/s) at a bird on the letters startles it,
  and the startle runs down the row, bird to bird 120-250 ms apart, a bold
  one or two staying; at most once every 30 s.
The world reads a hovering pointer with one passive listener of its
moves and one of its leaving the window, both added and removed in
hoverSync only, only where the device hovers (any-hover: hover) and
never under reduced motion or forced colours; they only store, and the
birds do the rest in their own step. The words and the links react to
nothing.

THE FLOOD: removed at the owner's word, 2026-12-11 ("Remove swoop stuff completely E2E"). From
2026-11-30 a Work click held the link while the world's birds filled the window to the paper, then followed
it; that hand-off, its drawn-only birds, its call through the sky's flocks and the Work bird's leap are all
gone. The Work link is a plain link to /work, and nothing in the birds answers it.

The birds fly for as long as the page is open, as the world moves. That
is automatic motion over five seconds beside content, which WCAG 2.2.2
(Level A) answers with a pause control; the owner chose a page without
one. prefers-reduced-motion is the stop.
