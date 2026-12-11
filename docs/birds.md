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

THE FLOOD'S CALL (spec 6.1, the 210/212 line; BIRDS.call(B, ox, oy, speed), the
module's own method (300), as 346 calls BIRDS.flood; 212 birdsCall). A front leaves the tap
(ox, oy: CSS px from the window's top-left) and grows at speed CSS px/s (FLOOD2 draws it:
2,000 +-20% on a phone, 3,000 on a laptop) on the birds' own step clock. Each flock in
flight with a bird in view (drawn last frame, its body's image inside the window) whose
image the front passes takes an ordinary goal, a commute with heading B (the world's, as
psi: atan2(dx, dz)) at its height for 60 s, then its own life, after its leader's own
latency (CALL_LAT 80-250 ms, as clearOfEye's notice: a hash of the flock's key and the
call's count, so no stream is drawn). The integrator flies it: its own bank, no lerp, no
snap. Per flock, not per bird: the followers fly places off the one goal. Perched,
landing and approaching birds are 264's (the flood's own call and lift), and the Work bird
FLOOD2 launches itself. A crossing reached lets go of its meeting. A called gull does
not slope-soar off the call, homeStep leaves the call its way, disperse passes a called
flock by (sending no other out in its place), and recruit never sends one by the eye;
a bird split off a reached flock (to come down on the words) carries the call's mark.
One call at a time: a second re-aims from its own tap, a flock still pending on the first
left to the new front; birdsClear and afterCut drop it. Measured (birds-motion.mjs, the
natural scene at 960x600 and 390x844, called at 20 s; seeds 1-3, and from the by-eye
review's PR seeds 1-20, the hub's ruling: with the horizon's far specks gone about one
flock a scene is in reach at 20 s): 98 flocks reached on seeds 1-3, 63 on seeds 1-20 now,
latencies 0.100-0.250 s; every bird's way over the ground on B (within 15 deg) by 1.36 of
its modelled turn time at most (its kind's K.w and bank limit at its speed, 1.1/s of
error, the roll in and out and 2 s; the bar 1.5): a crow's half turn about 8 s, a goose's
reversal about 24 s, so before the flood's cover (1.4 s) a far goose's turn has only
begun; the same seed and call give the same bytes; while the call acts no flock it has
not reached changes (afterwards the sky's own choices, disperse and recruit, rank flocks
the call has moved). At 144 Hz the worst form step of a called bird is 0.27 of its bound.
Its plant (the latency at 0: the reached sky turning as one) is caught.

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
that catches it ("test": its exact name, in one of the five files): its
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
with its reason: the first e has 14.7 % of its ink in a seated gull's
reach; the r's shoulder is sharp, its flanks 42-45 deg; the u's tail
slopes 21-33 deg, and where it is under 22 deg its own arm puts 13.4 %
of the ink in reach. A landing on the name draws its letter first,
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
fly on. By day it may be up to 900 m off and 55 s from the perch (PFAR,
PFAR_K: the perch moves with the eye, so one ahead closes slowly), turns
overlap, and up to 8 are on the name at once; at dusk and night the
roost's rules hold as they were (one approach at a time, 200 m and 20 s,
a crow coming to roost 400 m and 40 s, every 3-8 s at dusk; 6 at once).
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
flying from 0.10-0.20 s (the hub, 2026-12-11 14:17Z). Its raised glide mixes toward a pose of its own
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
it begins (a glide into the touch), and over its last 0.15 s the wings fold
into the seat (the hub, 2026-12-10): the landing test's 36 scenes show the
flare readable on 43 % of main's ledges (from 37-39) and 47 % on the name's
letters, with the touch where it was (no slide, no overshoot).
A change of what the wings do (a burst, the approach's beats and glide,
the flare, the perch, the leap) carries the last drawn pose over and eases
into the new one over 0.22 s (the owner, 2026-11-14: "the birds sometimes
feel choppy at times (esp when they land/takeoff ...)"); test/birds-motion.mjs
bounds the drawn motion frame by frame. Everything posed reads the frame's
own time (between the last two steps), never the step's clock: the wings,
the flare, the attitude, the perched life, the crouch; a bird stepped this
step is drawn between where it was and is (at 144 Hz the wings move on every
frame, not on the 42 % with a step). Getting up to leave, its rest is held.
If the perch gets away it goes round once, far out, then flies on. At
most 6 on the letters, one coming down at a time. On the perch it faces
any way round (the owner, 2026-11-30: "Shouldn't they be 360°"), the wind
a bias only (a step toward it now and then), turns by
steps of 10-40 deg and now and then hops round 90-180 deg, scans with its head, raises its wings or rouses (a tenth
of its time at most, at gaps of its own; never on the name, where its raised or shaken wings would stand in the
letters: the hub, 2026-12-10 09:44Z, 13:08Z), walks a stroke (planned to stay on
its flat middle, never onto the shoulder where it ends), steps aside
for a newcomer, keeping 0.6 of a span from any other. It leaves by its own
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
graded tone and the night floor (GLOW_ENC 0.72, as encoded), each facet then a fixed step of its own about it (+-6 %,
by its index: 21 tones over a perched bird's 27 facets, the folded planes read as planes; the hub's audit, 2026-11-30:
all 638 px of a perched bird exactly 184; fs-paper-2.glsl, test/unit/bird-paper.mjs): the floor stands above the brightest tone the key could give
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
the flare's open wings 84 % at worst, from 35 %; run by run no more upright or out of view than main but for one named in
test/birds-wind.mjs);
its stop itself faces the wind (its way over the ground braked to 0 over 2.0-2.6 s, its way through the air turns to
the wind, square across the view, its wings along the eye's ray), so the readable bar is the 2 s before the flare: wings
30 deg or more off the eye's ray on every side-wind run (+6.5 seed 5 named at 24.1), and the flare's 40 % test has the
side-wind scenes;
it touches facing any way round, two in five within 70 deg of into the wind (touchYaw), and never hops round of its own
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

THE SEAT (the owner, 2026-11-28: "Y do the birds look like that when perched lol wtf?"; 2026-11-30: "Why do the
birds look fat when perched lol. And why r they always either facing left/right? Shouldn't they be 360°"; 2026-12-01,
taking back the small body and head while perched: "nvm don't use the small body/head bump"; the hub, 2026-12-10: the
gull readable at the name, by pose alone). A perched bird is the same ink form as in flight: the wing model's own
vertices for its pose (LB.geom), nothing moved off them, no body and no head. The pose (PERCH.poses.fold, 260) is a gull
seated: its body near level (pitch 18 deg, its sway 2 deg), the arms swept back and the wrists folded along its back,
the hands crossed low behind as its tail, the tip's pleats closed: side on long and low, higher at the breast; from
before or behind a soft M; nothing thin standing up from any side. It was found by search on its silhouette at 24 yaws
(and 6 deg between them) at both perched sizes, then held by the real sims. Each bird's own rest is its pleats' spread
alone and a breath that lifts its hands only (a pose of its own on every number had opened sky or thin parts at some yaw). The
rest rule stands it on the wings' root (230 restSolve, its soft-max 1.4 below the lowest point: nothing more than 2 px
into the ink by a taller neighbouring glyph), and on a sloped stroke it leans with the ledge (ledgeTilt, 230: the
stroke's slope at its feet, at most 15 deg, a turn in the window's plane), so its long axis lies along its letter. It
folds over the flare's last 0.15 s and touches down already seated (the hub's route B, 2026-12-10 19:58Z): no settle on
the perch, whose in-between shapes (touch, half folded, loose) each broke a bar from some side; it leaves from the seat
through the take-off's crossfade (wingXF), its depth's flattening held through the crouch (no lean in it) and eased out
over LVT once in the air. Its stretch reaches its wings out low, never up (raised, they stand as thin strokes), and never while it faces within 35 deg of end-on (264 endOn; the hub, 2026-12-10 23:13Z): from behind or before, the stretched wings stood as an upright Y, the long axis up to 90 deg off its ledge and a thin part up to 9.3 px on a phone's link; it stretches once it has turned, or not that stay. Pinned by "the stretch never breaks the seated bars": asked to stretch at every 10 deg, on the name and on a link, both sizes, every frame under the three bars (on the name never, the letters' rule; on links 44 stretches, 56 waits end-on; thin 2.7 px at most, axis 23 deg, side on 0.51). Pinned
(test/birds-motion.mjs, the hub's three bars, on every perched frame of the perch, drop and click scenes, 16 seeds,
both sizes, sampled every third frame: over 20,000): no part narrower than 2 CSS px running more than 4 CSS px within
45 deg of upright (the longest 3.7); its long axis within 25 deg of its ledge (at most 22); side on (within 45 deg),
no taller than 0.8 of its length (none). Its plant, the M of before (pitched 70 deg, the arms up 45), fails all three.
No background pixel is enclosed by its facets on any settled frame or any leaving frame; the seal (fs-paper-2's
1-device-px close) is still needed: off, 2,398 of 75,769 perched and flying frames of 16 seeds show sky it closes, at
most 3 px (a gull seated at yaw 178), and its test is aimed at the worst place, a gull seated on a name ledge at yaw
172-190 on the laptop (29 of 80 poses show sky without it, 39 px; none with it; the phone's seated gull seldom opens one
there, so the guard is the laptop's).
THE WAY IT FACES: any way round. Each landing picks its heading over the whole circle (touchYaw, 262: in a wind over
1 m/s two in five within 70 deg of into it; the rest anywhere); on the perch its step turns go through any angle
(10-40 deg; a hop round 90-180 deg; no clamp to a profile), toward the wind now and then (wantYaw: a bias, never a
rule; the row's end look-out is gone, for the bytes), and it leaps off the way it faces (toward the eye, half as
much). It never rests within SIDE 20 deg of side on (the hub, 2026-12-01: side on, the settled M is a small sliver):
a landing's heading in that band goes out past its nearer edge, and a turn that would end in it goes on through past its
far edge (restYaw, 260: to 20-32 deg off side on, by how far in it was, so no two birds stand at the one edge), so it
passes through the band in a turn and never rests there. Nor do two neighbours stand as one stamp (the by-eye review,
3b): a bird landing or turning within 2 spans of a perched one that faces, or is turning to face, within 12 deg of its
way stands 14-24 deg off it (apartYaw, 260), and each has its own rest (230 perchPose: a few degrees of its own on each
wing, only ever more forward or raised, so its wings stay over its feet) and its own breath's pace; main held two
neighbours in one pose and yaw on 56 looks of 24 stays (birds-motion.mjs's bound: none). Over 1,000 landings of the
perch scene (winds 2-6 m/s): by 45 deg octant 10.8-14.2 % at the touch and 11.2-13.6 % of perched time (the test's
bounds: 10-22 % for the six octants off side on, at most 25 % for the two about it, which keep the band's edges); and
its drawn silhouette shorter than 0.22 of its span (a sliver: 0.16-0.17 side on, 0.66-0.76 front on, 0.25 at the
band's edge) on 0.1 % of perched time, from 9.3 % (bound 5 %). Its depth along the view is drawn at a tenth about its feet
(placeAt, s.flat: eased in over the flare's second half and out over the crouch, on the drawn points and never the basis, which blends a change through an orthonormal one), as seen, nothing: a bird is near flat at its distance,
and so at any yaw no point of it nearer the eye than its feet hangs below them by perspective (with the depth drawn
whole, a three-quarter bird low on a phone hung its tips 9.6 px under its feet). The landing turns its target yaw from
its heading's to the perched one across the flare, and the take-off out of the perched one to its heading over LVT
(0.8 s, 230 poseFly; 264 toAir keeps lvY, lvT): a blend straight between two attitudes facing far apart flips
through a degenerate frame (10.7x the form bound at 240 Hz), and the take-off had none (the hub's audit, 2026-11-30:
80 deg in a step); now its drawn heading turns at most 6.2 deg a 1/60 s frame (bound 15).
SPACING (the hub's audit, 2026-11-30: birds standing inside each other; its head scans went with the head, 2026-12-01). It lands 0.7 of a perched span from any other, the settled M's own width (0.68; 0.6 with the body) (pickLedge; an individual
distance, about 0.75 of a body length:
https://sora.unm.edu/sites/default/files/journals/condor/v054n04/p0177-p0199.pdf), makeRoom steps a neighbour aside
to that, and a walk stops that far short of a neighbour ahead: same-row pairs at first light 0.86 of a span apart at
the 5th percentile, the closest 0.72 (main before #564 0.43; bound 0.7); their drawn silhouettes never touched in 1,831
same-row samples (at 0.6, 2 % of them drew into each other, by up to 7.5 px).
Pinned by "the M itself", "seated on its letter", "faces any way round", "keep their distance", "a take-off turns out of
its perched facing smoothly", "no sky shows through a perched bird", "little sky shows through the crouch" and the
stands-on-top tests (nothing below the feet by more than 2 px, nothing over 2 px into the ink).

THE ROOST ON THE NAME (delight-life 1). Crows come in to roost on the letters
at dusk and leave as one at first light, on the sky's state, never a timer:
- afterglow and blue hour: a crow flock passing is much likelier to send
  1-3 down (the letters look every 3-8 s, from up to 40 s away; one landing
  at a time; 6 at most); more crows commute at blue hour;
- afterglow, blue hour and night: a crow on the name never leaves of its own
  wish nor to a passing flock; it stays settled,
  with a rare rouse (every 12-30 s at most, no walks);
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

THE FLOOD (work-flood; the owner, 2026-11-30: "clicking/navigating to work page makes the screen fill up w birds until
full page is white"; on the first build, 2026-12-01: "Wow that flood looks terrible and so corny/uniform/not
delightful at all... r u sure u explored all possible ways..? U need to think bigger."; and on the flood of 12-03,
2026-12-09: "So wtf is this bird smacking into the screen when clicking work? ... And none of the birds look like
that...?" The hub's brief from it: the flood is made of the same birds as the world, their form, tones and scale; no
bird ever comes at the screen, none nearer or larger in the window than the world's own birds get; no hero, closers,
feathers, bodies, heads, fanned tails or feet. src/birds/inkbirds/245-flood.js, src/birds/flood/ (flood.js, its own
late script: the ink birds hand it one handle, 245-flood.js), src/world/346-work-flood.js). A plain primary click or
Enter on the Work link, while the world runs and the context is alive, is held by the world's one click listener; anything else (a
modified or middle click, reduced motion, forced colours, no WebGL2, a lost context, a third concurrent flood) goes to
/work at once, a cut.
  - The press: a pointerdown on Work (onDown, no new listener) crouches the bird(s) on it a few px; nothing is
    committed, and with no click within 400 ms they settle by their own idle.
  - The click: the bird on "Work" lets go (crouched, at once; from a key, the startled crouch first), or with none
    there one ordinary bird from the link (the click-spawn rule on this one link, at a perched bird's size, climbing
    at 60 deg at 1.45 its cruise); its call runs out from the link at 2,000 px/s (+-20 %), each perched bird taking off
    as it reaches it, 45-75 ms a hop at least, nearest first: a call, never a flush (264 floodCall). F2, the leap at
    the fingertip (the hub's ruling, 2026-12-03 08:36Z): the Work bird's top edge at least 10 px above the link's
    centre by 50 ms and 24 px by 150 ms, measured by .github/ci/flood.mjs.
  - The world's scale: no flood bird is ever wider on the window than the world's largest bird, a gull perched on the
    name (260's perchSpan at k 1: SPAN x PERCH.scale x the gull's size x 040's view; flWorldPx): 70 CSS px on a 390 x
    844 phone, 108 on a 1440 x 900 laptop. Each group's nearest depth is that bird's distance at the cap plus the
    eye's own way to the cover, and the plan then flies no bird whose span on the window (a sphere of its span,
    projected, from its nearest point) would pass the cap at any time it is in the view, the eye flying on past the
    cover as Back's ebb flies it. In practice the flood's birds are 10-30 px across, as the world's flying birds are.
  - The plan (a pure function of the flood's substream, subseed(SEEDR, 0xF100D + n) for the page life's n-th flood, the
    window, the sky's class, the link's box and the camera at the click; no clock, no DOM, no Math.random): every bird
    a closed-form path in metres in the level frame at the click (two cubics in time, C1 lines before, between and
    after), the eye flying on at its own velocity with its heading held, so what is drawn is what the proofs raster.
    The cast is the sky's own (LIFE's kinds: no crows or ibis at night):
      the flock, one body of one kind (crows or gulls), a blue-noise sheet along the side away from the link, from
        beyond the cap's depth out some 24-32 m more, held inside the view's height whatever the camera's pitch,
        its rim densest, crossing at 60-75 deg to the heading toward the link, its rim over its side at 200-400 ms; a wave
        from the rim bird nearest the released bird's way at 650-750 ms, quickening from 8 to 28-40 hops a second
        (doi:10.1038/309344a0), each bird it reaches turning 30-40 deg away and rolling to the bank that shows the
        eye its underside most, never past edge-on; a bird under 45 px of span by the cover glides, its wings spread;
      the other flock: a skein of 7-11 geese (the beat's wave down each arm), a line of ibis, or one heron, in over
        the flock's side and flying with it toward the link, beyond the cap's depth;
      the flow (step 2: the hub's 2026-12-09 19:51Z, every bird's way converging on the link, no edge a wall; 22:47Z,
        every bird the M, mostly beating and seen from below; and 2026-12-10 00:21Z, readability over arrival: the
        flood at the world's own pace, banked only as the world's own turns bank it, it need not reach Work, its densest
        part at the cut on the link's side): 90-140 ways in (more on a wider window) along the top and both sides, side
        ways only 10 deg and more above the eye line, weighted toward a band on the link's side 2 deg below to 8 above
        it (the top's ways 0.3 of that, the far side's 0.25-0.4), a few birds a way (more nearer the link) of the sky's
        kinds, geese the most (the fastest at their own pace; no ibis, no crows on a wide window, a gull beating on: drawn near and overhead the ibis
        and a gliding gull's long flat wing read as dashes, BIRDS' measure of 00:51Z). Each bird is at its own depth beyond the cap's distance
        and two spans more, held past it off the axis (the window stretches a bird by 1 / cos^2); it comes in on the
        edge itself, its entry held late enough that its sphere was wholly outside at the click (a slow bird comes in
        later; one that would never cross its edge is not flown). It flies straight, by the eye, for a point on the
        link's side 5-35 % of the window's width in from the link and 2 deg below to 6 above the eye line, between its
        kind's cruise and 1.2 times it (FL_PACE), never falling over 20 deg: w = vc + s u, the eye's own velocity in its
        way, so it neither drifts back out over its edge nor comes nearer as the eye flies on. No steady bank or pitch
        of its own: its way is straight to the cover. Every flood bird beats 65 % of its bout or more, its glides short.
        Readable gulls, not scratches (the hub, 2026-12-10 03:25Z: at 1:1 the edges were birds piled on each other, and
        head-on or tail-on birds drew as X shapes, zigzags and tall upright arcs; fewer birds if need be): the plan makes
        2.4 times the ways in and keeps, in order (the flock, the skein, then the flow), only a bird whose centre on the
        window stays 0.95 x the larger span drawn from every bird kept, every 100 ms to the cut (the count follows from
        it); beside the cap no bird is flown that would draw over 15 px with its longest line within 30 deg of upright
        (each posed on the wing model's own rows, 16 beat phases and the glide a kind, by its phase, glide and trim, as
        it is drawn), nor a flow bird flying under 45 deg to the eye's ray for over 50 ms, nor one under 4 deg above the
        eye line to 1 s or 3 below it after. Bank and the wave's roll are at most 35 deg; the flock flies across at 35-50
        deg to the eye's heading (square across, its span lay along the ray and its beat drew upright). Past the cover each turns
        onto the eye's own heading, faster than the eye (at its kind's pace), so it draws away and is never nearer, as
        Back's ebb flies on; the flock does the same. The flock comes in over the side away from the link, flying
        toward it, and the skein with it. No bird in the view at the click. The proofs (test/unit/flood.mjs): the flow
        (no 100 CSS px of an edge, 48 deep, holds over 25 % of the birds in view, in frames with 20 or more; 60 % or
        more of the moving birds toward the link from 500 ms; by the cut the densest of the window's six parts on the
        link's side; no 100 CSS px square over 24 birds), the M level (no frame with 10 birds or more over 15 % of
        their spans within 30 deg of upright), the M drawn (the beat share, the elevation) and readable gulls (12 seeds,
        the four skies, every 100 ms: a bird nearer another than 0.75 x the larger drawn length at most 2 % of the
        bird-frames; a flow bird under 45 deg to the eye's ray at most 3 %, and none so two frames running; no upright
        span over 16 px, at most 5 % upright in all). The flat share itself
        (height under a quarter of length, against the world's own birds' plus 10 points: the hub's 00:21Z) is
        measured on the ink birds' drawing, by their pass replaying the flood's hand-off (BIRDS' tool); this raster's
        stand-in pose judges the flock's and skein's slivers and edge-on, not the flow's.
  - Wings and attitude: the ink birds' kinds' beat rates (+-3 %) at wall time, flap-glide bouts (gulls, crows, ibis),
    every glide with trims (two slow sines: bank SD over 3.2 deg, the arm by the beat's rows). The body lies along its
    way through the air; its bank is the coordinated turn's, read off the way over +-0.15 s (so it never pops where a
    cubic meets a line), plus its own steady bank and pitch (flFace: the least that turn its up 0.62 or more along the
    ray to it), with the wave's roll the one exception. Every bird is one of the world's birds, drawn by the ink
    birds' own pass, no body, head, tail, feet or feathers. One flood in four one goose of the skein whiffles
    (FL_WHIFF).
  - The drawing (the hub, 2026-12-09, route B, agreed with the ink birds): the flood draws nothing itself. Each
    frame it is on, the ink birds' draw calls FM.birds() just before their pass, and the flood hands them its live
    birds through FLH.extra (246): each where the plan's eye sees it laid on the live camera (so the window shows
    what the proofs measure, whatever the camera does: the held world, Back's ebb), its velocity turned the same way,
    the plan's bank and pitch, its beat and glide (a steep glide's wings spread as the M). The ink birds' pass draws them as the world's own birds (the pen along the M, the outline's
    filter, lodK's tone, the night halo, the wing model's poses), each born and retired out of view; under the
    governor's top rung it draws the rung's share, nearest first, decided once a bird (246, the hub's 20:35Z).
  - The bars, each a proof in test/unit/flood.mjs (Node raster): the world's scale (12 windows x 8 seeds x 7 pitches:
    no bird's model span or drawn length over the world's largest, from its birth to its retirement; every bird a
    flock's, the skein's or the flow's, no flare); the cap's numbers the ink birds' own; the near plane; the
    kinematics; no bird a sliver (over 30 px long; a wing's chord is 7.3 % of its span, so a smaller bird face
    on is about 2 px through its wings, as the world's own are); never edge-on (no bird of 12 px span or more under
    40 % of its planform for more than 100 ms); the flow and the M level (above). The posing for these proofs is
    tools/birds/flood-pose.js (dev only: the plan's attitude and beat on the wing model's rows, as the flood's own pass
    once drew it), the stand-in for the ink birds' drawing, whose own tests judge it. .github/ci/flood.mjs (check 52)
    measures the world's scale again in the gates' browser, on the birds the flood hands the ink birds' pass (read by
    the gate's own init script, the flood's maker wrapped as the ink birds call it) with the live camera of each
    hand-off, with the no-darker twin, the cut, the flash counter, F2, Back and the fall-throughs.
  - The clock (346): each flood a slot with its own story time off the frames' timestamps (a gap over 100 ms counted
    as one frame: the story pauses, never jumps), rate 1 on a page's first flood and 1.556 after (the cover at 900
    ms); a second click re-times the rest to land within 350 ms (a monotone warp). The world is held 200 ms before the
    cover (at once on a device already over its pace). At the cover, a cut, in that frame's task: data-white (the
    words and the canvas hidden, the ground the paper), the theme colour the paper, the loop stopped, the link's own
    click(); a resize, a lost context or the 2,400 ms backstop cut to the paper at once. If the score plays, its
    let-go lasts to 100 ms before the cover.
  - Back (pageshow, persisted): the plan's own future from the cover's end, never run backwards: its first frame the
    paper (the page's paper away in that task), the flock flying on, each bird retired only out of view; drags steer
    from that frame, the birds anchored in the world.
  The flood's exceptions, each this one time only: its birds are born beyond the view's edge or behind the eye, and
  they are planned once, not flown by the one integrator. tools/birds/flood-frames.mjs rasterises the plan in Node to
  contact sheets at any story ms.

THE FLOOD'S BIRDS, DRAWN BY THIS PASS (246-extra.js; the hub, 2026-12-09: the flood made of the world's own birds, route
B, agreed with the flood): the flood plans its own birds, exact in time, and the ink birds draw them. While a flood is on,
300's draw calls FM.birds() just before the pass, and the flood hands its list in through its handle, FLH.extra(list, n).
An item: id (stable), kind, k (its size of its kind's, at most 1), p and v (world m, m/s, at the frame's own time), bank
and pitch (rad, optional; pitch nose up on its climb, so the flood can turn an underside to the eye), beat (0-1), flap (0
gliding to 1 beating), fold (0-1, optional: a stoop, the glide eased toward 246's stoop: the wrists a little ahead of the
shoulders and drawn in, the hands swept hard back, the pleats closed, so the planform is a narrow arrowhead and side on a
short swept dart; the hub, 2026-12-09 20:15Z; flap 0 then). Each is
a bird of its kind's own shape (210 birdOf, with its own negative id, never the world's count), kept by its id, drawn
where it is given by the same pass as the world's birds (the pen, the outline's filter, lodK's tone, the night halo, the
wing model's poses) and never stepped, planned or met by the world; let go 1 s after its id stops coming (by the call,
or by the pass once the calls stop). A change of flap or fold eases over 0.22 s from where it is, at rest at both ends,
as 230's wing hand-overs. Nothing is drawn under forced colours or reduced motion. The sim has it too (sim.B.extra,
before sim.frame). Tested (birds-motion): a fed flock of the flood's five kinds within the world's form and body bounds
at 60 and 144 Hz, none larger than the perched gull, the world's own birds drawn byte for byte as with none fed, the fed
let go once they stop; plants for the snap and the keeping.

The birds fly for as long as the page is open, as the world moves. That
is automatic motion over five seconds beside content, which WCAG 2.2.2
(Level A) answers with a pause control; the owner chose a page without
one. prefers-reduced-motion is the stop.
