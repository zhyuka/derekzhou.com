# World (world.js, realm-kit.js, realm-dunes.js, realm-above.js)

<!-- Moved word for word from CLAUDE.md's section "World (world.js, realm-kit.js, realm-dunes.js, realm-above.js)" (restructure step 7, 2026-11-06). -->

The window is a camera flying through one endless world drawn in WebGL2,
generated in code from the visit's seed (no model file; its only pictures
are its own first frames and first seconds, the openings' stills and clips,
made by the same code at build time and shown until the live world cuts in: see
THE OPENINGS and THE CLIP). Each
file's header comment, its full design as of the build it came from, is
in git's history (no file has a comment since 2026-12-28: no-comments);
where one and the code differ, the code and this file are right. This is
the outline.

## THE WORLD

One world over an endless plane, its land and its sea of cloud
blended by smooth maps (the kits' weights), never a cut between places:
the dunes' kit (a dune sea with its families of dunes, far rock ridges,
mesas and buttes, giant shards, fields of ruins, temples on plateaus,
stupas) and the cloud sea's kit (broad swells and heaps of billows,
towers, canyons of cloud, floating isles, an isle with its temple).
Places come a minute or two apart at the flight's 12 m/s. Cells (landmarks, clouds, creatures) are generated per
world cell from the seed and the cell's coordinates, streamed in about
the camera within a budget a frame and freed behind it. Each frame: the
scene in HDR (4 samples a pixel where the device allows), the land as a
GPU clipmap raised by the kits' height functions (its rings placed from a
whole-cell lattice, (cell + aG) x cell size in one fp32 product, so the rings'
seams meet to the bit however far the flight has gone: origin metres + aG x
cell size parted them by 1.6 cm at 100 km and 12.5 cm at 681 km, the owner's
one-pixel lines (2026-11-14); test/unit/clipmap.mjs replays it in fp32 and
lints the old form), the cloud bodies baked
once each into small 3D textures and marched at half resolution (brought
up by a cubic interpolating spline clamped to the range of the 2x2 texels it lies
between: sharp in the distance, never a ring), bloom, and the composite
(a shoulder that keeps hue, the grade, one fixed 8-bit dither: no bands,
nothing that fizzes). The light shafts' pass is gone: the amount was 0 in all six skies
(see THE TIME OF DAY), and the composite is handed 0.


Terrain-held clouds (delight-weather 3): on a windy visit (the wind over
a far ridge's crest, 100 m up, at least 7.7 m/s and within 30 deg of
square to it) a lenticular stands at the ridge's lee wave's first crest, half a
wavelength out on the crest's normal, turned downwind (pi U / N: U the wind across the crest at the
lens's height, N 0.01/s, a stable troposphere's buoyancy frequency; 1.9-3.0 km on windy visits, at most
3.2 km at the visits' top U10; https://www.eoas.ubc.ca/books/Practical_Meteorology/)
and 1100-1700 m up: one to three smooth lens plates
(120's lens), laid out by the 1500 m cell the lens stands in (the cell scans
the 3 x 3 ridge cells about it), from the ridge's own hashes (dunes-glsl's
ridges(): the land raises the same ridges), never where it would stand over
the cloud sea. It fades with its cell, not by its own distance, so it never
pops in when the cell is made or out when it is freed. Its envelope is held (a world
cell's); only its billows flow through it, at the wind at its height
(410 moves their offset in doubles; the shader reads no clock).
test/unit/lenticular.mjs: the gate, the ridges, the place on the crest's
normal, the held envelope, the flow within 5% of windAt, the plates' shape,
no pop at the cell's birth or freeing, a census of every ridge's lens (each
laid out once, by its own cell), and a census of a flight (windy visits:
about one lens in reach in half the minutes of a flight, at most three;
calm: none).

The gate's 7.7 m/s (the hub's ruling, 2026-11-25: main's gate kept): lee
waves want a flow of at least 25-40 km/h (6.9-11.1 m/s), as near square
to the ridge as it can be, at the crest and above
(https://www.meteoswiss.admin.ch/weather/weather-and-climate-from-a-to-z/mountain-and-lee-waves.html).
The figure often quoted for big ranges, about 10 m/s (20 kt) at the
crest, would shut the gate on every visit: the crest's wind is at most
9.6 m/s (U10 7.5). The world's ridges are low, so the gate stands near
the band's foot: 7.7 m/s (28 km/h), a U10 of about 6.0, about a quarter
of visits. test/unit/lenticular.mjs pins it: no lens under a crest wind
of 7.7 m/s, lenses on every sweep step past it.

Virga (physics: clouds/virga, 213-virga.js; delight-weather 6): rain that
falls from a cloud's base and evaporates before it reaches the ground,
common over deserts, where the air under the base is dry
(https://glossary.ametsoc.org/wiki/Virga). A strand hangs from the flat
base of 30% of the afterglow's new free clouds and 20% of the blue hour's,
chosen by the body's own seed on the sky of its layout. It falls 1-4 m/s,
slowing to 0.4 of that as its drops shrink, and ends 40-70% of the way
down. It rides with its body, and each step leans by atan(dU / w), dU the
air there against the body's own wind (cloudWind, 800 m). The profile has
no shear from 300 to 1500 m, so a strand hangs straight down to 300 m and
only its part below bends, trailing back by at most 1.95 m/s. It is drawn
as one soft strip in its body's own far-to-near turn of the cloud pass
(engine.virga, 410), cut where the land stands nearer, lit as the cloud's
underside, thinning across and along it by place alone, never under three
pixels a side. Its program is late (the hub's ruling, 2026-11-25): made
after the world shows, and only where a program can be late (lateCan), so
no boot pays for it. So only a free cloud laid out after the show carries
one (none at the cut; the stills hold none), and a body in sight before
the program is made drops its strand, so none pops in. Where no program
can be late (no parallel compile: WebKit, the byte-target phones) it is
never made, and those visits have no virga: an absence, never a pop.
test/unit/virga.mjs pins the share by sky, the lowest point, the tilt at
every step (within 5 deg of atan(dU / w)) and those rules.

No cloud falls over the coast (the hub's ruling, 2026-11-25: delight-weather
3's cascades dropped, measured). A cascade is the cloud sea pouring over a
rim whose top it stands above. On the world's coast the land's rim stands
over the sea's top everywhere measured: on the recorded grounds of seeds 3
and 11 (15.5 km of coast, 200 m landward of the coastline) the rim is
7-32 m over the sea's top (p10-p90, median 18-22 m), and the sea clears it
at 1 coast cell of 1,550, by 0.7 m. Seed 3's recording is no longer kept in
test/golden/ground/ (nothing reads it); its data is in git's history, at
main's commit 62400f7fa84c354d7316540bd1c2c4d974bdff66 (test/golden/ground/3.bin
and 3.json there). The physics that would lift it there is
an onshore wind piling the marine layer against the coast by U^2 / 2g'
(g' = g dtheta / theta over an inversion of 5-10 K,
https://doi.org/10.1175/MWR-D-11-00121.1; the reduced-gravity flow,
https://www.eoas.ubc.ca/books/Practical_Meteorology/): 13-166 m at the
visits' winds. But the coast's lee slopes are gentle (the steepest
downhill within 1 km of it 0.18-0.22 m/m at the median), so a top raised
that much floods 1.1-1.5 km inland instead of pouring: it moves the
coastline, the camera's ground (HdCam), the flight band and every
opening. A sheet laid over a rim the sea never reaches would not be the
physics. So there are no cascades until a coast has a steep, high rim
the sea's top can reach.

## THE FLIGHT AND THE CAMERA

Left alone the view holds its heading and flies
straight and level but for the ground's rise; what stands ahead and
cannot be climbed is passed by a slip sideways, planned from first sight
(the owner: "should keep flying same-ish direction unless user drags").
Where the low wind blows up the ground under the way, the camera rides
the ridge's lift 2-15 m over its clearance and settles back in the lee
(270's liftStep, delight-life 9): three first-order stages, all slow, so
the rise holds nothing past 0.1 Hz (24 dB down there; the 0.2-0.4 Hz
sway that sickens most, 39-57 dB), added over the height's spring, never through it; the
heading and the pitch are untouched (test/unit/flight-sim.mjs).
A form too wide for the usual look (500 m or more across, out to 4 km)
stretches the slip's plan to its far side, sampled as often as the usual
plan: left alone, the flight passes forms up to 1.6 km wide met 3.2 km off
at a crab of 14 deg or less, with no push (283's slipGather; the
destination on the horizon, delight-visit 5.3).
A drag anywhere (touch, pen, or a mouse with its main button held; it
starts after 8 px, so a tap stays a tap; a drag begun on a link steers and
never follows it) turns the view and the flight, 90 degrees across the
window's width, the scene following the finger; up and down it tilts the
view and the flight climbs or dives. The horizon stays level through every turn: the view never leans
(the owner, 2026-12-26: "make the world stop tilting when I turn"; a flyer's bank had rolled it up to 2 deg into
each turn; test/unit/flight.mjs). Let go moving, the turn runs on a
little at the finger's speed as it lifts and eases out; let go after it
rested (24 ms or more), it stays where it is. The steering reads a pointer's moves only while it is pressed;
the birds' play reads a hovering one (docs/birds.md: THE POINTER); no key is read, nothing is stored. Two fingers are never steering
(pinch-zoom stays the page's). Only the drag steers: the phone's own turn
and tilt are never read, and no motion listener is added on any device
(the owner, 2026-12-01: "remove anything around using phone tilt stuff
completely pls"; the site's Permissions-Policy denies the accelerometer and
the gyroscope, see Security). Under reduced motion all of it is inert. The camera is a pinhole,
72 degrees across the window's longer side (a tall window's view widened
so it is never a slit, and never more than 80 degrees up); the realm
frames the horizon 55% down a wide window and 58% down a tall one (blended by TALLK, the window's shape: smooth from
0.95 to 1.75 of height over width). On a window 6:5 or wider (a desktop,
a laptop, a phone held sideways: the stylesheet's own query,
min-aspect-ratio 6/5, so the camera and the still sky it cuts in over
agree) the camera is pitched up 9 degrees more (the owner's yes of
2026-10-29): at 1440x900 the horizon about 72% down, the words wholly on
sky. Any other window (an upright tablet, a phone, a window near square)
keeps that framing (to within 0.004 degrees: the drawn world's aspect
rounds a little differently at its new density). A step, not a fade: the credit row stands
54-59% down on those windows, about where the unraised horizon is, so any
share of the 9 between would carry the horizon through it. A resize or a
rotation re-aims at once (a change of height alone eases). Everything
that frames the view reads the same pitch (the camera, the planner's
forecast of it, the moon's place).

## THE TIME OF DAY

The world's sky (the moon, the gradient, the haze, the
cloud's light) is one of six skies, every one with light words (the
owner: "never use any scenes that dont pass white text"): the afterglow
(sunset), the blue hour (dusk), first light (the light before sunrise:
dawn), the moonlit sea, the Milky Way and the aurora (night; SKY_PHASE
2). The skies whose words were dark (sunrise, fair, mist, golden hour;
azure, silver and rose, never compiled in) are gone from the table. Each
is a set of colours and amounts laid over each kit's own light and a
paint of everything the kits paint (land, stones, isles, creatures), with
a time of day, a hold (70-100 s, the moonlit sea's 190 s, x0.9-1.15 by
the draw; a moonlit opening's runs SKY_MOON_AFTER, 480 s, past the cut), a change of 55-60 s and its near skies. A visit opens on the
kept sky nearest the visitor's own time of day (hour.js: night 21-05,
dawn 05-08, day 08-13, rain 13-16, sunset 16-19, dusk 19-21): dawn and day
on first light, rain and sunset on the afterglow, dusk on the blue hour,
night on the moonlit sea, the Milky Way or the aurora (the visit's draw),
as far through its hold as data-sky-at says; after that the order is the
world's own, with no clock: mostly into a near sky, now and then
(SKY_FAR 38%) into any through the mist, never into one of the last
SKY_RECENT 3, a sky not yet seen likelier. Colours blend in OKLab along
the hue's arc (never through grey) on one clock: the twilight waypoint a
change between skies of different words passed, the quick crossing of the
inks' band and the structure's own clock, which ran apart from the light's
only about them, went in the deep sweep (every sky's words are light;
the shaders' low mist for it, uTwM, stays compiled out by NO_TWILIGHT,
so that no vertex shader's text changes).
The skies keep all their own light under a ceiling (uCeil, OKLab L 0.53
with a soft knee, the same everywhere on the window: the world's own
light, never a function of where the words are); the moon is a pale disc
(the owner, 2026-12-28: pale and luminous as a full moon, never a grey-brown
coin): round on the window and the same size wherever it stands (its edge
measured on the image plane, so near a corner it is not the oval a wide lens
makes of a disc), faintly warm white (L 0.62, C 0.008, h 95, for a disc held
at the sky's ceiling; the air dims it low down but no longer tints it), its
maria at MOON_DARK 0.38 of the highlands, with a soft glow close about it
(glow L 0.42: at the limb it stands about 0.12 under the disc, so the disc is
the brightest thing there; a tenth of the glow's light within three of the
disc's radii). The disc alone passes the light ceiling, to its own,
MOON_CEIL 0.85 (225; the owner, 2026-12-28, asked "Can I make the moon
brighter than your white-text rule allows?": "Yes"; light-words-only): a
warm cream white, its maria showing at 33 px, the value chosen by eye on
true-size frames at 402x650 and 402x874 (0.80 read a little grey, 0.88 flat
white). The composite lifts its ceiling to MOON_CEIL over the open disc alone
(the moon's direction, the camera and MOON_R, measured on the image plane as
the sky draws it; no cloud before it, no land: uMoon, never the words), and
the disc's light is drawn scaled by MOON_CEIL over the sky's ceiling so its
maria show. The glow, the stars, the clouds and all else stay under 0.53:
every pixel outside a box the disc's size is the same as with the disc held
at the sky's ceiling, to 3 levels of 255. test/unit/sky.mjs pins the three:
the disc's own ceiling as light-words-only states it, every sky's ceiling
under 0.53, and the opening moon's whole stay clear of the words on every
iPhone window, the bar in and out. Nothing about the sun or
the moon is drawn as a ring: the 22 deg halo, its moon dogs, the corona's
coloured rings and the sun's faint ring are gone (the owner, 2026-12-28:
"this big circle of light around? Is that intentional?"). The glory and the
fogbow on the moonlit cloud sea are gone with them (the hub, 2026-12-28:
rings of light in the same sky); there was none by sunlight. A sun or moon never fades where it stands (the
owner: "yep this. same w sun.").

The moon keeps the sky's one rate (THE CLOCK): where it can be seen it moves
only along its daily path at SKY_RATE, 0.025 deg a second, about half a pixel
a second on a laptop and a quarter on a phone (the owner, 2026-12-28: "y tf
is it still moving so fast?!"), so a visitor who watches it for ten seconds
sees no motion and over a minute it drifts a few pixels. It stands in view
only on a visit that opens on the moonlit sea (the hub's ask, 2026-11-15:
the stills of the moonlit openings showed no moon): there the opening's own
stay is planned ahead, its path culminating at the view's own heading
whatever the key's azimuth, and at the cut the moon stands high on the side
its path leaves by, where the opening's still has it; it drifts toward that
side edge at the sky's rate and leaves through it (3 deg beyond, GLARE, its
glow with it), and then, out of sight, sets quickly behind the sea before the
stay ends (its rising, before the cut, is never drawn). A moonlit opening
holds SKY_MOON_AFTER, 480 s, past the cut whatever the visitor's hour, so
the place at the cut is the still's; it stands as near the middle as it can
and still leave in time (225's sNeed), never moved or faded to get there.
On every later moonlit stay its slow stretch of path lies behind the view
(the heading's opposite) and it rises and sets in the changes, out of sight:
a visitor who turns that way sees it at the sky's rate. Where the window has
no room under its top edge
(the lo tier's wide windows, the words high), the room is taken where the
moon stands, with less of the 12 px keep beyond the footprint and then less of
the 1 deg under the top edge if it must, the footprint itself always clear;
where no row over the words fits at all (the lo tier's 2:1 windows) it
stands beside the words on its leaving side and leaves through the side edge.
It is planned in the still's own window (stillInputs: its size, frustum and
pitch), so the live first frame and the still agree; against the words' boxes
there, the union of the bake window's, its band's smallest window's (the
words keep their CSS size, so a smaller window shows them bigger), and every
phone window with the browser's bars in and out that takes that still
(tools/still-words.mjs's BARS: iPhone Safari's and Android Chrome's real
heights, 360-440 px wide), each in the cut's view and in the window's own
view after the settle. The canvas, the still and the clip are the large
viewport (100lvh), but the words are centred in the small one (100svh), so
with Safari's bars shown they stand up to 110 px above the canvas's middle:
planned against the bake's boxes alone, the moon could fall behind the words
on an iPhone (the owner's screenshot, 2026-12-28), and the bars' union is
the fix. hour.js picks the still by the large viewport's shape (--lvh, read
back in px; the aspect-ratio queries where it cannot be read), the shape
the canvas is, so the bars never pick a still of another shape; clear on
every window of the band from its smallest up, and a smaller window plans
against its own words (STILL_MIN, STILL_WORDS; tools/still-words.mjs
measures them all).
The plan is made in the part of the still every window of its band shows
(STILL_BAND: a wider window loses the still's top and bottom, a narrower its
sides), so the disc is whole on each, and its keep is the band's smallest
window's 12 px scaled into the still's pixels (stillFrame).
The meteors (delight-night §2; src/world/219-meteors.js), on the night skies
only (the Milky Way and the aurora; on the moonlit sea the bright ones only),
each a stay's own (the opening stay's from its seed, every later one's from the
visit's own read), at 1x real time: about one long grazer a stay,
from a radiant just under the horizon, running low and slow (3-5 deg/s) from
under 2 deg up to under 2 deg again (151-173 deg along its path, 30-58 s), so
no drag ever shows it ending in the open sky, its wake a rigid 2 deg
and its light constant, so it shows by crossing the window; and 1-3 short ones
(the owner, 2026-11-15: "Allow short ones too"), 0.3-1 s at 3-25 deg/s anywhere
mid-sky (20-55 deg up), a few a night, their light rising and falling softly over that moment, the one
exception RULES.json's no-fades names. Each is planned when its time comes,
against the view as it is then; none under reduced motion or in a still; drawn
by sky-body.glsl's meteorAt behind the haze, warm white or a fast one's green
head, no pixel past OKLab L 0.50; low down it loses the air's extinction as the stars do
(k (X - 1) at its head's height, a little redder: about half its light at 10 deg up).
The sky's own sun stays below the sea in every sky (THE AIR): through a change into a
night it keeps sinking (to 24 degrees below), and its warm glow, the warm
band low on its side, the haze's warm side and the high veil's brightening
sink with it and weaken with its depth; the Earth's shadow (blue-grey at
the sky's own lightness, drawn with the Belt only in the afterglow and first
light, never the blue hour: physics: twilight/shadow) climbs and dissolves;
the stars hold still, steady in every frame (no twinkle: the audit's rank 4; a slow swing of their light is no scintillation, and nothing on the window sparkles); the noctilucent wisps go dark from below, and the night's own
glow comes in with the night's colours; out of a night into first light
or the blue hour it runs backwards. No sky draws light rays now (the owner
chose no rays at dusk and dawn: the afterglow's 0.1, the blue hour's 0.05
and first light's 0.15 are 0; the three nights' were 0 already). The cycle
runs on the flight's own clock, its draws from the visit's own streams.

The night's bodies (delight-night §1 and §4; src/world/227-night-bodies.js). The
stars' amount no longer blends between skies (every sky's post.stars is 1):
each star comes out by itself, brightest first, once the faintest magnitude
the sky lets through where it stands passes its own (the zenith's limit by the
sky's own sun's depth, -1 at 3 deg, about 1 at the end of civil twilight, 4.5
at nautical's, 7 at the night's 24 deg; lowered further where the sky's own
light is brighter), its light coming in over its first 0.5 magnitude of margin
as the sun's depth moves (a hold holds it). So the twilights show only Venus
and, in the blue hour, the brightest stars; a dark night keeps the whole field.
The bright stars (b over 0.35) take pastel colours by spectral kind, each at
the white's own luminance. Their shares (B/A 36, F/G 26, K 28, M 10%) sit within
5 points of the naked-eye stars' (V under 6.0) in the Bright Star Catalogue,
5th revised (https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html;
counts derived by spectral class: O/B/A 41.0, F/G 27.2, K 25.0, M 6.8%). The evening (or morning, on a visit that opens on
first light) star stands by the drawn sky's sun, its glow (the hub's ruling,
2026-11-15: until one forward clock drives the sun, the stars and the planet
together): on the ecliptic through that sun at the opening's depth, in a
local frame at AIR's latitude and season, 24-46 deg east (or west) of it,
then turned with the sun as it sinks, rigid in the sun's vertical plane, so
it keeps its elongation, stands by the glow and sets by moving, never
fading; steady, a point of the stars' kind with a small glare, its peak
under OKLab L 0.49; its elongation the first of 12 drawn (SEED0's stream)
whose path down keeps clear of the words' boxes at the view's own heading
and pitch, planned in the sky's step (moonStep), never the draw: at the
opening against the still's own window and words (stillInputs, as the
opening's moon), so the still and the live first frame agree, and in the
window's own view and words (the night after the cut is seen there); a new window
plans it again (moonResized; the phone's bar only when its path now crosses
a word). Known gap (kept, 2026-11-24): the drawn sun holds through a hold while the stars turn, so Venus slips against them (the owner's cycle: "All. Cycle through.").
The bright outer planet (src/world/227-night-bodies.js, JUP_*): a second
planet of the same kind, Jupiter's (magnitude about -2.4), on the same ecliptic
through the drawn sun, 90-180 deg from it on either side (an outer planet's
elongation, up to opposition), so on a night it stands high in the dark half of
the sky; steady, pale cream (at luminance 1, C under 0.05), its peak under OKLab
L 0.47 (Y 0.104), under Venus's. It is chosen once a visit with Venus
(bodyPick: of 12 elongations from its own stream, 1201, its side from 1202, the
first whose path keeps off the words in the still's window and the live one,
in view at the cut if one is), drawn by sky-body.glsl's planetAt (Venus's
point and glare, its own top and colour); no clear path, none this visit.
The planets at their true scale (the hub's ruling, 2026-11-25): a planet's
light on the stars' own energy scale (sky-body's planetE: a -1.46 star's,
Sirius, times 10^(-0.4 (m + 1.46)), Venus -4.4 about 15x, the outer planet
-2.4 about 2.4x), the air's k (X - 1) taken from it (physics:
night/extinction: 21% kept at 4 deg up). It is drawn as a steady core at its
head, as wide as that light asks, sigma 0.85-1.4 px (a point, never a disc);
the true light fills sigma 1.4 at the head on every sky, so both planets are
the brightest points in their sky at every height, held under the light's
ceiling. The low air shows their colour, a little redder (extTint).
The airglow (sky-body.glsl, AIRGLOW_Y): the upper air's own faint green light,
a steady band low over the horizon on the night skies, brightest about 6 deg
up and falling away overhead, behind the haze; it comes in by the stars' own
weight (uStarM.w: none until the sun is 15 deg down, whole from 18), its peak
Y 0.0027 at 5.5 deg (AIRGLOW_Y 0.004 times its shape), 0.0034-0.0047 in the
frame after the sky's exposure (SwiftShader, 1440x900 at 22:30, k0-k7): about
a tenth of a dark night's own sky low down; pale green at luminance 1, with no
structure and no clock.
The great comet (227 cometPlan, sky-body.glsl cometAt; delight-night item 6):
in 2 of the 16 openings (COM_K 6 and 7, the two whose twilight views face the
sun's side: measured on the page, as the evening star is seen there too), on the
first visit only, on a twilight opening only (afterglow, the blue hour, first
light). Placed as the evening star is, by the drawn sun and turned with it as it
sinks (it sets with the sun's side): its head 14-50 deg from the sun and up to 35
deg off the ecliptic, the first of 64 places whose head and tails keep off the
words and whose head is in view at the cut. Its tails run along the great circle
from the sun through its head, away from the sun (test/unit/sky.mjs: within 2
deg at every depth; in fact on it): the ion tail straight, narrow and blue, the
dust tail broader, white-yellow and curved to one side, 22 deg of each; a small
soft head; every width at least 1.2 px (no glitter), no clock (it moves only as
the sun sinks), its light under its peak over the sky's own (Y 0.12), behind the
haze, dimmed by the air as the stars are. In a bright twilight near the horizon
it is faint, as a comet there is.

No zodiacal light: at 64 deg north, with the sun 24 deg down in the dark
half of the year, the cone's bright base (within 30 deg of the sun along the
ecliptic) never clears the horizon, and 45 deg out it stands at most 9.5 deg
up (60 deg out: 21 deg; 90 deg: 40 deg), so only its faint outer part could
show, low in the haze (the hub's ruling, 2026-11-25).
No earthshine: every opening's moon is the same 98% gibbous (MOON_PHASE 15,
the Earth seen from it a thin crescent), and the earthlit side is measured 8-12
mag/arcsec^2 below the sunlit side even at Earth phase 30-140 deg
(https://arxiv.org/abs/1306.1218, its section 2), at most 6e-4 of the disc's
light: under 0.2 of one 8-bit level; crescent openings would change the moon's
look (the hub's ruling, 2026-11-25).

The moon's face (sky-body.glsl, moonFace): the near side's albedo, from NASA's
Scientific Visualization Studio CGI Moon Kit (https://svs.gsfc.nasa.gov/4720/,
public domain; docs/licences.md), resampled by tools/night/moonmap.py to an
orthographic 32 x 32 disc at 4 bits a cell (MOONA), read bilinear across the
disc: the maria's true outlines and their varied darkness, Oceanus Procellarum
with them; the map's darkest level at MOON_DARK (0.38) of the highlands' light,
the highlands at the disc's own colour, so nothing passes the disc's ceiling;
lunar north toward the celestial pole (the sky's frame), so the face turns with
the pole's tilt at 64 deg north; lit by the phase (its terminator crosses the
features; its unlit sliver is the sky behind it, never darker: no-darkening). At the disc's 36 px a cell is about a pixel: as the disc slides by
quarter pixels its mean light holds within 2% and no pixel jumps more than half
its contrast (test/unit/sky.mjs).

The air's extinction (sky-body.glsl, airmass, extTint): a star, and the moon's
disc, k (X - 1) magnitudes dimmer through X airmasses, X by the revised relative
optical air mass (https://doi.org/10.1364/AO.28.004735, as pvlib/atmosphere.py
writes it), k in V 0.15 mag/airmass, a clear site's typical value
(https://www.ing.iac.es/Astronomy/observing/manuals/html_manuals/wht_instr/pfip/node244.html),
red and blue by La Silla's curve's ratios to its V (0.07, 0.11, 0.20:
https://www.eso.org/sci/observing/tools/Extinction.html), so low things redden a
little at kept luminance. The field's magnitudes stand as seen overhead, so only
the excess over X 1 is taken: nothing overhead changes, nothing is brighter, the
sky itself is untouched, and the faint stars drop out first as their magnitude
passes the limit (about 0.65 of the field shows 5-10 deg up, 0.36 at 2-5;
test/unit/sky.mjs). The scene's low haze adds about 0.01 mag/airmass of its own. The Milky Way's band takes no
extinction factor: its brightness is the look as seen through the air, tuned by
eye as it stands low in the frame, so an airmass factor would count the air twice
(the hub's ruling, 2026-11-25, closing #490).

Moonlight washes out the stars (sky-body.glsl, moonLim): the moon's light
scattered into the sky at each direction by the published moonlight model
(https://doi.org/10.1086/132921, its equations as specsim/atmosphere.py writes
them: the moon's magnitude by its phase, molecular and aerosol scattering by the angle
from it, the air toward it and along the line of sight), over the dark sky (V
21.8 mag/arcsec^2 at the zenith, brightening toward the horizon); the faintest
star seen falls by 0.3834 of each magnitude the sky brightens
(https://arxiv.org/abs/1405.4209, eq. 54), by the moon's amount, so a moonless
night keeps its limit exactly. Under the near-full moon the limit falls about
1.6 mag beside it and 1 mag a quarter of the sky away: about 0.40 of the field
shows 5 deg from the moon, 0.58 at 90 deg (test/unit/sky.mjs). Only ever a loss;
the sky itself is untouched.

The far storm (physics: weather/far-anvil; src/world/222, 225 anvFlashAt,
sky-body.glsl anvilAt): in about 3 of the 16 openings a cumulonimbus stands
100-150 km away, 80-110 degrees off the sun's bearing, its top 4.0-7.4
degrees up. Its body hides the sky behind it in the air's own colour at its
range (the far land's distance haze); the low sun lights its top above the
Earth's shadow there, under the light ceiling; nearer layers (the 7 km veil,
the Earth's shadow and the Belt) lie over it, farther ones (the wisps, the
galaxy, the aurora, the moon, the stars) are hidden behind it. Its lightning
is the owner's one exception to no-fades ("Soft distant flicker",
2026-11-15; RULES.json no-fades): dim (its light Y +0.02 at most, under the
ceiling), slow (each flash rises and falls over 130 ms or more, at most 2 in
any second, its groups 10-40 s apart from the visit's own read), inside the
storm's cloud only, whole inside a hold with the sun 5 degrees or more down,
never in reduced motion or before the cut (test/unit/sky.mjs).

## THE WORDS

(The owner: "Don't darken the background anywhere ever",
"remove that white background behind the text. it's fine failing
accesibility", and "lets only use white text for everything"): nothing
is done to the world for the words. No lift, no floor, no gain, no veil,
no cap, no calm about them: the composite takes no words input at all
(W7). The words' colours are constants, the stylesheet's own, for every
sky and every moment: no ink is read from the ground, none flips, there
is no dark ink, and the code that once did went in the deep sweep (the
read-back of the frame under the words, its target (the words' ground
at an eighth) and the inks worked out from it, off since stage 2), so
the composite is never read back for them and nothing is set on .stack
or the footer. They are chosen against
the light ceiling itself: on OKLab L 0.53 the text #fdfcf7 reads 5.13:1,
the dimmed grey #ebeffa 4.59:1 and the ring #f4e2b0 4.1:1 (a grey worked
out from a read-back at an eighth fell to 4.27:1 at 1920x1080, a thin lit
edge under the credit averaged away). W8: on every sky no pixel the world
draws stands above OKLab L 0.53 outside the moon's footprint (the ink
birds aside), and the moon's footprint (4.5 degrees about it) stands
clear of every block of words at the view's own heading. So 4.5:1 held
against every ground pixel measured under the words (docs/verify.md; the
credit's lowest at the view's own heading 4.90:1). A visitor's drag can
bring the moon behind them (the condition of the owner's yes of 2026-12-28:
by itself never; a visitor's own drag can put it there), and it stays where
the drag leaves it (the tilt holds; it drifts 0.24 px/s on a
phone, 0.45 on a 1440x900 window) until the next drag or the sky's first
change: over the disc's own L 0.85 the letters it stands behind read about
1.6:1 (1.55:1 over its brightest tenth, measured). The ceiling bounds lightness (OKLab L), not
luminance, so the margin depends on hue: on a saturated green at the
ceiling the credit would be about 4.4-4.5:1. A bird passing behind the
words (since 2026-11-05 nothing masks it there) is not held to these
numbers: a night's light ink under the light words lowers their
contrast for the moment it crosses, which the owner accepted ("it's
completely fine if the birds fly behind/in front of it").

## THE FIRST-PAINT HOLD

(The owner, 2026-11-06: "Yes, build the preview";
"Hold up to ~1 s"): where it runs, the page does not paint until the
world's first frame is drawn; the browser keeps the previous page or a
blank tab, then the words and the world appear in one frame. The world,
the kit and the realms are parser-blocking after the footer (the world
measures the words), and the head's link rel=expect href=#world-end
blocking=render holds Chromium's paint until the empty, hidden marker
right after the last realm's script is parsed (before 2026-11-06 it named
no element and lasted until the parser ended, the same moment, with a
console warning on every visit). The last realm's registration, the page still parsing, runs
the boot at once (holdRun): its staged frames one after another in that
one task, each a hold frame of 68267/4096 ms (no animation frame, the
boot's own logic unchanged), until the canvas shows; the first animation
frame after steps one hold frame. Inside one task WebGL 2 changes no
fence's status, so in the hold the boot makes no fence, counts the GPU
idle and reads at once (each read waits for its own data: RB.fix's way),
and the plan is made on the main thread beside the compiles (the
worker's answer cannot arrive; it is stopped after the first hold frame).
No hold (hour.js takes the link out before the body): reduced motion,
forced colours, no WebGL2, 4 or fewer cores, under 8 GB (deviceMemory),
a hidden tab, Firefox, every WebKit but Safari on a Mac (an iPad behind a
Mac user agent counts as iOS, by its touch points), Android, iOS/iPadOS; and (the world, after stage A)
no KHR_parallel_shader_compile, a phone GPU by name, or a hold foretold
to show the world later than HOLD_WORLD (1000 ms from the navigation's
start): from stage A (38 x A - 150 ms; only a clearly slow A, over
1.3 x HOLD_WORLD, skips there: stage A swings 15-45 ms at 1x on the 4090)
and from the first hold frame (24 x f1 + 425 ms, the probe's wait aside: HOLD_K, HOLD_C), measured on an RTX 4090 with Chrome's CPU throttled
1x-6x. Where a hold may run, world.js makes the canvas's context as its script
ends, so the GPU process starts while the kits come, not inside stage A.
The deadline (2 s from the hold's start, 1.5 s on 5-7 cores; 1 s in Safari on a Mac, HOLD_WK:
the Apple bench's film, 2026-11-16, Safari 26.6 on an M-series Mac with the gates lifted, saw the hold
shown after 298-399 ms and the words and the world together at 0.4-0.6 s, where today's path shows the
world at 1.9 s; a build's first visit compiles the Metal pipelines afresh, about twice the time, and
past the 1 s the page takes the path below) is the last net: past it
the link is taken out and the path below goes on. T2 showed the world's
first frame byte for byte the one without the hold (a world shown in the
page's own load counted as shown at frame 0). The
ink birds stay deferred and join after the show.

## BOOT

(The programs' text, load-perf 2026-11-15: each shader is handed to WebGL
without the functions its main never reaches (src/world/071-glsl-prune.js:
whole top-level definitions only, the rest byte for byte; about a third of
the batch's text; SPEED 2026-12-23: the folds and the prune run a shader a
frame while the boot waits for the opening's still, progPrepSlice in 068,
and the issue does what is left, so the frame that issues the programs
carries about 75-90 ms less at CPU 4x; the text given is the same), and with the parallel compile the programs the show never
waits for (LATE_ALWAYS) are issued last: the lab's phones compile the batch
one program after another, 4.1-4.5 s on the A15, and every GPU job waits
behind it.) (The owner: "should load instantly make it 10x faster"): without the
hold, the page paints at once with the hour's still sky (the stylesheet's, per time of
day, :has(canvas.sky)) and the words, and nothing else is drawn until
the world's first frame: the ink birds fly in the world. The kits, the wing model
and the ink birds only define at their top level (each hands itself
to the world, WORLD.forms, WORLD.realm or WORLD.birds (WORLD.sky is the score's read-only feed: docs/sound.md), or puts its one
global on self); the world's also sets the browser's bar to the top
of the hour's still sky, draws the visit's seed and starts the plan's
worker. The boot starts in the first animation frame after the realms
have registered, once the page has painted (without the hold: the browser's paint
record, observed, at most PAINT_WAIT = 1 s; a page that painted already boots at once.
The owner, 2026-11-12: "make the world boot after the first paint"; on a return visit
the scripts come from cache and the boot used to run before any paint; then, on a page with the opening's still, the programs' batch (its issue and its one flush) waits until the still is on screen too, while the context and the objects (stages A and B) do not (load-perf, the lab's runs 21 and 22: waiting with the whole boot cost the A15 about 2 s): its file in, STILL_SHOW = 150 ms for its decode and two frames, or its largest-contentful-paint entry, at most STILL_WAIT = 1 s more (load-perf, 2026-11-14: the boot's one flush holds a phone's GPU process 2.6-2.7 s, and a still not yet uploaded waited behind it, to 5.75 s on the lab's Nord; test/sims/boot.mjs holds the first program after the still)) (the world, the kit and the realms are fetched first,
at high priority (not Early-Hinted since 2026-11-06: docs/fonts-performance.md), the ink birds' wing model and the ink
birds after them, at low: the boot waits for neither those scripts nor
the page's load), and is staged a step a frame, the context first. The
ink birds join whenever their scripts come (their programs, from stage
C on, issued on a list of their own, polled once a frame and warmed
before they fly; at the end of each boot frame, under the clip or the still,
what is left of BOOT_MS goes to the birds' ahead work, birdsAhead in 490:
docs/birds.md). The visit's first plan (the maps, the director and its
first tick, the weights' grids about the landing: pure CPU, the boot's
longest task, 0.43-0.72 s on a desktop and 1.5-2.5 s at 4x) is made in
a worker, plan.js, which the world starts as its script ends, with
the visit's seed, while the page evaluates the other scripts. The world
adopts the answer only if it is this world's (the worker's stamp, the
md5 of the world's code it copies verbatim), this seed's, the camera at
the landing and no grid made yet: the plan is the same doubles either
way. Anything else (no Worker, an error, an answer for another seed or
world, 8 s gone) and the page makes the plan itself, as before. Where
the browser has KHR_parallel_shader_compile and is not WebKit (Chrome,
Edge): every program issued at once, the probe and the land first, all polled once a frame; each warm-up
draw made as soon as its own program is done, beside the links still
compiling; the programs for what no first frame can show (the ink birds',
and the sand's ribbons where the flight cannot reach sand
in the 30 s after the show) issued with the rest but finished after the
show. On WebKit (Safari on the Mac, every browser on iOS and iPadOS,
told by the user agent: it has the extension, but its queries and first
draws are synchronous): every program issued at once and polled too, with
rules of its own for what may run beside the links (WebKit's boot today,
below). Only a WebKit without the extension takes the old path, one program at
a time, the warm-up after the links and never in the frame the noise is finished in.
Where the extension is missing and the browser is not WebKit (Firefox,
Android's ANGLE-Vulkan, older drivers: EXT.issueAll): every program issued
in one frame and flushed, then one status read a frame, the warm-up after
the links as on the old path. Firefox has no KHR_parallel_shader_compile
(Firefox 160, measured on the RTX 4090, 2026-11-12): its first status read
waits for the whole batch, so a boot frame there holds the page for the
whole serial compile (3-5 s on that PC, cold or return). On every browser the noise is
baked on the CPU, byte for byte the volume the GPU drew (every voxel the
exact double-precision one; its mips made by generateMipmap, as before):
a layer of 1,024 voxels a boot frame from the frame after B, beside C
and the plan, the layers left all in the first frame after C (11-25 ms
of the main thread on a desktop in all). Then, on every browser, stage
D is not paced by frames: once the GPU is free, rounds of its GPU half
and its CPU half in one frame until the world is ready, nothing moved,
64 rounds or the slice is spent (40 ms). The boot's probes and the
landing's ground grid are drawn and read at once (the canvas is hidden;
the same bytes the read-back ring brings two frames later), but only
once the boot's fences show the GPU past C's own frame and every boot
frame but the last, so a read waits on one frame's work at most. The
cells that can be seen (a distance weight over 0 about the landing, the
cell's own or one of its cloud bodies', 30 m nearer) come first, in the
flight's own order, and only they are meshed, uploaded and baked behind
the still (the bake's units a frame from 1,024, doubled while the GPU
keeps up, up to 8,192); the rest build in flight, out in the haze. The
world is ready once every cell is resolved and every cell that can be
seen is whole: no cell, mesh or cloud body with a distance weight over
0 arrives after the show, in any direction, a drag at once included. In
flight a guard builds at once, before the frame that would show it, any
cell in view whose weight will be over 0 within 30 m (one still late
is drawn at once, and counted). There are no timed trials at load: the
render scale starts at the tier's top (THE GOVERNOR), and one frame at
0.35 of the old size, in stage H, which runs in the frame G is done in,
finds a device too slow even there: its world is held (THE GOVERNOR). With forced colours on
at load the world does not boot while they hold and makes none of its
render targets (the ink birds fly alone and read none: see FALLBACKS);
it boots, and makes them, once they end. The show is a cut (the owner:
"There shouldn't be any fade-ins/outs at all"): the frame it shows in is
drawn whole first, with nothing in or near the view still building, and
the canvas is shown in the same task; the ink birds fly from the first
frame shown. The land's grid is read as floats (ANGLE's Direct3D path
compiled the land's vertex program a second time at its first draw for
bytes), and the probe's height is one function (the weights and the
dunes' land made once). Measured at stage 2's end, before fast500,
on an RTX 4090 (Chrome headless, ANGLE on Direct3D 11; live against
stage 2's first shipped build, medians of three): a cold desktop
visit fully in at 4.20 s (live 18.95 s), a return 3 s later at
1.41 s (16.68), a phone's CPU throttled 4x at 6.05 s (21.55)
and 6x at 8.38 s (23.15). The wall left is the Direct3D compile
of the land's and the probe's programs, side by side (1.85 s and 1.33 s
alone). Since world.v5.js the land's height code is written for that
compiler (FXC), the same operations on the same values: the plateaus' two
taps made once per point; the dunes', the massifs' and the cloud sea's
taps in loops, each tap's own multiply kept (a diagonal one by
mat2(scale), a full matrix as itself) and its gradient turn
(dNg: transpose(M) * n.yz) outside the loop with its constant matrix;
the weights' grid's taps (bsGrid) by rotating the weights; every such
loop's bound adds uZ, a uniform never set (0), so FXC cannot unroll it.
On ANGLE's D3D11 path (RTX 4090) the heights read back bit for bit as
before (0 of 47,185,920 values), the native compile of the land's vertex
program 2,172 ms to 797 ms, the probe 1,422 ms to 469 ms. Keep uZ in
those bounds, and keep each tap's matrix a constant at its multiply: a
diagonal matrix read from a table stops FXC folding mat2(s) * p to
p * s, and the heights move (up to 0.155 m) though SwiftShader draws them
alike; such a change is proved by a read-back on ANGLE's D3D path. There
is no noise program now: the noise is baked on the CPU (above). On NVIDIA
under ANGLE's Direct3D 11 (by the renderer's name, with float targets and
parallel compiles) the land's height is split (HPSPLIT in that device's
#defines; each program's source the same on every device, the split under
#ifdef): four small fragment passes into five float textures, read by the
land's vertex program and by the probe. The heights, the gap and the probe
read back exact; the slopes differ by one ulp on about 25% of vertices
(1-level pixel changes), which the owner accepted for the speed ("Yes fast
asf pls"). Every other device draws the land as before.

No iPhone showed the world from stage 1 until stage 2's fixes: the
read-back ring's fences (rbFence) were polled with clientWaitSync(.., 0,
0) but never flushed, a fence signals only once the commands before it
are flushed, and WebKit flushes a context only when it presents a frame.
While the world boots its canvas is hidden and presents nothing, so the
landing's probe (vsOriginRead) waited for ever and the still sky stayed
(Chrome and Firefox flush by themselves, so no harness saw it). rbFence
now flushes each fence. Measured on the owner's iPhone in Safari through
an instrumented copy of the page (2026-11-04, in a claude.ai frame drawn
at 30 fps): without the flush the boot stood at "F warmed" for 280 s;
with it the world was ready 5 s after load, its timed trials choosing
the full scale (13.5 ms a frame). The flush was made in world.v5.js
itself, not cut from the dev build; fast500's dev build carries the same
line, so its cut keeps it.

WebKit's boot today (the BOOT lane, 2026-12-28; the code carries no comment
for it, the owner's rule): every program is issued at once and polled
(progStepWK), and WebKit answers every query (a status, a uniform's
location, a fence, a read-back) by a synchronous message to its GPU
process, which waits for whatever is queued before it. A first draw, or
any call that needs a Metal pipeline (generateMipmap among them), queues
behind the compiles still running, so the next query waits for them. On a
slow compile (the A15 cold: about 8.5 ms a KB over the programs) nothing
that builds a pipeline goes into C: the filter probe is linked in B and
drawn and read once C is through (360's probeOwed); the noise's last
layer, its upload and its mipmaps wait for C's last frame (it once landed
mid-C there, 530 ms after the issue, and held the page 409 ms, Actions run
52280569156); the warm table waits for C. On a fast compile (wkFast: at
least half the programs' KB through at 5 ms a KB or less, a return visit,
its caches warm, about 1.3-3.4 ms a KB on the A15) the filter probe and the
warm table go beside C as they did before, the noise after it. The warm
table's hold after each first draw (wkHold) starts at 2 ms a KB and learns
from each build. Starting it from the device's own rate in C (0.9 x) was
tried and measured on the A15 (Actions run 52415110783): the builds after C
take less than C's rate, so it held too long, and the cold cut came at
5,660 ms against 4,637, about 0.8 s of it from those holds.
test/sims/boot.mjs models the GPU process (test/fakepage.cjs: O.compileLag,
O.buildMs, O.cached) and holds each of these.

## THE GOVERNOR AND COST

(The owner: "everything should be 10x quality"):
the world is drawn at its memory tier's density: a desktop at most 2
device px a CSS px and 6 Mpx (a Retina 1440x900 window's world
2880x1800), a full phone (an iPhone 390-600 px across at 3x, an Android
with 8 GB or more) 2 and 1.4 Mpx (a 393x852 phone's 786x1704, it was
491x1065), a smaller iPhone or an iPad 1.5 and 1.6 Mpx, any other
Android 1.25 and 1.3 Mpx (every device's before); the canvas at the
device's own px (at most 2 a CSS px and 2.5 Mpx, or the world's own size
where that is larger), the world put up to it by one cubic interpolating spline clamped
to the range of the 2x2 texels it lies between (it was bilinear). The scene's
multisample count: the full phone and desktop tiers take the largest the
context offers, over the design's memory caps (no-glitter outranks them). Every
frame's time in a two-second ring, each second the median; three slow
seconds (a median over 1.08 of the pace: under about 55 fps; the owner,
2026-11-15, "Smooth, >=60 fps": at the old 1.35 a 90, 100, 144 or 165 Hz
display, whose sync puts a frame on its own period, sat at 45-55 fps at
the top rung) step the render scale down a rung (the
ladder: the tier's top and its 0.85, 0.72 and 0.6 where they stand 8% or
more above the old size, then the old five, 1, 0.85, 0.72, 0.6 and 0.5
of it), a second and then a third rung tried if the first did not help
(75 Hz's 26.7 ms needs three; the third only when the quickest tenth
of the frames already beat the old median by 15%, so a 30 fps cap, a
CPU-bound phone or a 50 Hz display sees two, as before), all undone and the frame time learnt as
the pace if none did (a 30 fps cap is simply the pace); twenty seconds at
ease (a median under 1.04 of the pace) step back up (three, in the first
twenty seconds shown and until the first step down: every boot
starts at the tier's top now, so only a resize that lands below
it climbs that fast; never while an undone step's cool-down runs);
ten seconds under half the pace at the last rung, or under 15 fps
that the scale cannot help, and the world is held (below).
A resize keeps the density being drawn (the rung nearest it in device
px a CSS px), so a rotation or a window dragged to a new size neither
sharpens nor softens the world. The scatter thins to
0.6 on the rungs under 0.65 of the old size (its 0.6 and 0.5, as on
live: TIER). The first rung is the tier's top (what the boot's timed
trials chose on every arm timed: none run at load now), and one frame
at 0.35 of the old size in the boot's last stage finds a device too
slow even there (over 21.7 ms twice). The density costs
memory: the world's targets for a 393x852 phone at 3 go from about 134 MB
to 201 MB, a Retina 1440x900 window's from 239 MB to 589 MB (a real
iPhone must hold a 10-minute visit at the full phone tier: docs/verify.md). A
renderer on the CPU (SwiftShader, llvmpipe and the like, by its name)
keeps the still sky from the start; so does a first frame doubted twice
or a broken program. A hidden tab draws nothing.

The held world (the owner, 2026-11-12, shown three sketches for the phones
that never showed the world: "a, the still world."): a boot whose 0.35
trial misses the floor, a GPU the Android lab measured too slow every time
(SLOW_GPU, by WebGL's renderer string: the Adreno 619, held from the start
with no trial) and the governor's floor all hold the world instead of
leaving the still sky. It is drawn whole once at the tier's top, however
slow, shown as a cut, then put up again every frame (represent: the
composite or its copy) with the ink birds flying over it on their own fixed
steps. Nothing else moves: no flight, no sky cycle, a drag steers nothing;
the governor does not run. Once held, where the frame lives in TG.win
(the world under the canvas's size: every phone of that tier), the targets
neither that copy nor the ink birds read are freed (heldFree: 14.8 to 7.9 MB
of textures at a 4 GB Android's tier on a 393x852 phone). A resize draws it
whole again, its targets made again first. Reduced motion
keeps its own still (the birds still too).

The CPU's work in flight is cut so that no one slice holds a whole job
(the flight lane, 2026-12-28, measured with tools/perf: frames.js at 4x
CDP throttle, the same values before and after). The near weights'
grid's new raw texels come KW_NEW (32) a slice, from where the last
slice stopped within its row, so a 64 m step no longer bakes a whole row
in one frame (15-28 ms at 4x). A new row is 125 texels out and the
sampled window is 109 (bsGrid's clamp and the shader's), so no read
meets a texel before it is made. The far field's follow visits only each
ring's own cells and derives only when the window or the plan's arrays
change. A cloud cell's lift visits its samples nearest now first and
leaves a side once bandTopMost's bound less LIFT_V times the distance
cannot raise the lift found so far, so a resolve makes one or two
samples where it made 281 (35-70 ms at 1x). Their bars are
test/unit/maps.mjs and test/unit/band.mjs, each beside the code it
replaced, with plants.

## FALLBACKS

No WebGL2: the still sky of the hour (data-sky) and its words,
no bird; no script: the still day sky and the words, no bird; a lost
context: the still sky of the time of day being drawn, until restored;
prefers-reduced-motion: one still frame of the world, drawn again when the
words move, live both ways; forced colours: the world not drawn, the
canvas cleared to the system's Canvas colour and the ink birds alone over
it, in CanvasText at full ink, in a still view of their own (the flight
held); while they hold from the load, no render target of the world's is
made (a world whose forced colours began mid-visit keeps its targets, and
makes them again at a new size on a resize); under reduced motion too one still
frame, drawn again when the system's colours change (read again about once
a second while it stands, as no media query reports a theme switched for
another of the same scheme); forced colours read from a media query list
of their own, never the one listened on (in Chromium a read of a list
takes up its change, and that list then fires no event: the world did not
come back when they ended while the ink birds moved), and the world back
when they end, on at load too; print: none of it.

## THE OPENINGS

A visit opens on one of a set: the hour's sky (hour.js's six times of day)
by N seeds (N 16 in hour.js: 96 openings; the owner, 2026-11-12: "Yes to
both, go with 96"). hour.js's one entropy read, written whole as
data-seed, picks the seed, k = read mod N (opening k's seed: (11 + k *
0x9e3779b9) mod 2^32, the world's OPENN and SEED0), before the first
paint, and asks for that opening's still: the world's
first frame for it, baked in CI (docs/deploy.md, "The stills") for the window's shape (twelve
shapes, hour.js's SHAPES: seven phone bands, 393 wide by 524 to 861 tall, taken by the
canvas's width over its height; 1080x1080; and four wide ones, 1350 to 2268 by 1080) and the memory tier (lo: the
phones the world gives its least memory, Android under 8 GB; hi: the
rest) by tools/gpu/bake-stills.js, named <sky>-<k>-<tier>-<W>x<H>.avif.
The build copies the stills from an input folder (STILLS_DIR, or stills/,
never committed) into assets/still/, and only the bake's own: each named
in the folder's bake.json with its bytes' sha256 (anything else stops
the build), or from the release for its world (tools/stills.mjs). A build
with no stills takes the still's preload out of the page (before the world
key is read, so the key is the same with or without a set; put back where
a set is placed), and hour.js asks for a still only where the preload is. The stylesheet shows the still as
the body's ::before, the canvas's box, cropped as the canvas is; the world
opens at the still's own view (its frustum and pose, cropped as cover
crops it) and settles to the window's own in about a second (SVTAU 0.35
s); reduced motion has no settle. The world cuts in over the still in the
frame it shows and clears it (--still none) for good; without WebGL2 the
still stays. How far through its time of day the visit is (data-sky-at)
moves the first frame by at most one level (the moon's path), so it is
not baked. The land is the opening seed's for the whole visit, one of 16 whatever
the sky (the owner: "Keep 16 lands", 2026-11-13); what follows the cut
over it is the read's own (## THE WEATHER).

## THE CLIP

(SPEED, 2026-12-23; the owner: "Ok go instant everywhere pls") The world's own first seconds, baked at build
time as a clip, play over the still while the world starts, and the world cuts in on the same picture.

- **What it is.** For each opening (dawn's first frames are day's and rain's are sunset's, so four skies of 16),
  tools/gpu/bake-clips.js bakes 16 s at 30 fps from the still's own first shown frame. It uses the stills' page
  (tools/gpu/bake-page.js), their settled twin and their llvmpipe path, reads the canvas back, and never draws the
  ink birds (they begin at the cut). It encodes with OpenH264 at a fixed QP (24 for phones, 26 for wide windows)
  with an IDR every 32 frames: one H.264 file that every browser plays. The bar: no 32x32 block more than about 4
  levels from the same canvas frame, and no frame darker on average.
- **Shapes.** Each phone band has its own clip on its own still, since their frustums and lifts differ. 1080x1080
  has its own. Every window from 1.2:1 takes the 1350x1080 master's, because the frustum is the same at every width
  from 1.2:1, so its crop is the window's own view and nothing moves at the cut. Phone bands are baked at 2x, the
  others at 1.5x.
- **The page.** index.html has one static `<video class="clip">` (muted, playsinline, preload none), which the build
  keeps only over a placed set. hour.js, where the still's preload is marked data-clips, motion is wanted, data is
  not saved and the tier is high, picks the clip's shape and writes its address as --clip. site.js, right after the
  footer, sets the source and starts it a frame later, and shows the video from its first presented frame
  (requestVideoFrameCallback). world.js (456-clip-cut.js) takes that video over when it boots, and starts it itself only
  if site.js did not. A clip not in
  the set, an autoplay refused, reduced motion, Save-Data or print all leave the still as before.
- **Where it plays.** iOS, iPadOS and desktops (Macs, Windows, Linux, ChromeOS). Android phones and tablets are left
  out: on the Galaxy A15's WebView the clip waited for the whole compile, with its first frame at 12.6 s cold; and
  measured on a high-tier phone (the Android lane, 2026-12-28, Test Lab run 52276471493: a OnePlus Nord CE 3 Lite,
  8 GB, its own Chrome 117 and WebView 117, cold visits of a bench page that played the clip while the real world
  booted), the clip stood still for 1.3-2.4 s of the boot by its own clock, the longest stand 0.9-1.6 s, whether it
  played from its address or was fed through a MediaSource (two visits each), so the iPhones' cure does not carry over.
  It also put the world's show at 9.7-11.6 s against 9.3 s without it, and the page's longest frame at 2.0-2.5 s
  against 0.84 s. The WebView stood 1.9 s from its address and 0.14 s through a MediaSource, one visit each; a second
  run settled it (2026-12-29, run 52414973751, six cold WebView visits on that day's boot). Through a MediaSource the
  clip never stood (three visits), but its first frame came only at 2.6-6.5 s, once the whole file was in, and the
  world showed at 5.1, 5.5 and 8.3 s against 5.1 s without a clip; from its address its first frame came at 1.7 s, it
  stood 84 and 0 ms, and the world showed at 5.5 and 5.8 s. A clip that comes late, plays two or three seconds and
  holds the world back buys nothing over the still, so the WebView keeps the still too. (That phone's Adreno 619 is also held from the start, 520, so its clip would have cut to a world
  drawn once.) site.js takes back hour.js's ask (--clip) on Android, and test/unit/clips.mjs pins it. The rule lives
  there, outside the clips' key (hour.js and world.js are in it), so opening Android later keeps the set.
  Desktops play it from its address, Safari on a Mac too (iOS and iPadOS through ManagedMediaSource, site.js). The
  same bench in desktop browsers on GitHub's runners (2026-12-28; virtual machines, so their times are only
  indications) gave no reason to widen the media source. On an Apple-silicon runner (run 52278998297, its virtual GPU)
  Safari's clip from its address did not stand during the compile, in one visit; through ManagedMediaSource the
  page stopped answering for 609 s, in its one visit. Chrome, Edge and Firefox there stood about as long either way
  (0.5-2.5 s, early in stage D). On an Intel runner, whose WebGL is drawn on the CPU (the world never showed), Safari
  stood 0.28-0.83 s from its address and 0-0.17 s through ManagedMediaSource, with no hang in six visits (runs
  52291219639, 52295238162). The Apple-silicon run was had the next day (2026-12-29, run 52418658841, macos-26,
  Safari 27.2, three cold visits each, alternating, on that day's boot): ManagedMediaSource did not hang, but the clip
  stood 0.69, 1.84 and 0.98 s by its own clock through it (longest 0.62-1.64 s) against 0.34, 0.10 and 0.09 s from
  its address; first frames 1.2-2.4 s against 1.4-1.7 s, the world shown at 6.1-7.7 s against 6.0-8.1 s. (Safari
  gave the media source's frames a presentation time with an offset; their gaps, 0.31-0.85 s, agree that it stood.)
  So Macs keep the address.
- **The feed (iOS and iPadOS).** (The hub, 2026-12-29: "the first moving frame no longer waits for the whole 400 to
  640 KB".) site.js reads the clip as it comes (its one fetch's body, read chunk by chunk) and appends its head, the
  init segment, the index and the first eight fragments (1.07 s, 15-55 KB), the moment the eighth fragment is in. The
  rest goes in once all of it has come, in one append, as before; on a link too slow for that, what has come goes in,
  eight whole fragments at least (a head's 1.07 s), whenever less than 0.7 s is left ahead of the playing frame, so a
  clip that ran dry stands once and then plays a second or more, never on in steps of 0.133 s (the hub). The head
  stays small and first even when the whole clip is in hand: WebKit took 4 s to take in a whole clip in one append
  while the world booted. Before the head, the source is given the clip's whole length from its segment index (sidx):
  WebKit otherwise takes the length to be what has been appended, and a clip whose buffer ran dry ended there and
  stayed paused (the iOS Simulator, the slow fault, 2026-12-29). On a link slower than the clip itself (about 25-40
  KB/s) it stands where it runs dry and goes on as bytes come, which the hub took (2026-12-29: "a standing frame is
  the still they would see anyway"); site.js reads no clock, so it cannot tell beforehand. test/unit/clips.plants.json
  plants the three: the head waiting for the whole clip, top-ups of one fragment, and no length.
  Where the body cannot be read as it comes, the clip is read whole and goes in head first, as before; a refused
  fetch, a body cut off or a codec WebKit cannot play leaves the plain address, as before. test/unit/clips.mjs pins
  the appends. Measured headless (Chromium as an iPhone at 375x667, its MediaSource standing in, a day clip of
  638 KB, two cold and two return visits a link, base against head): on a 2.6 MB/s link at 90 ms the first frame came
  at 0.47 s against 0.74 s cold and 0.27 against 0.52 return; at 375 KB/s and 150 ms, 1.26 s against 3.03 s cold;
  at 94 KB/s and 300 ms, 3.9 s against 11.0 s cold; at 8 MB/s with the CPU slowed four times, 0.34 s against 0.37 s.
  The clip never stood (no gap over 100 ms by its own clock) on any of them.
- **The clip first.** (The hub, 2026-12-28; the owner, on cutting the wait before the opening moves: "Yes".) Where a
  clip is on its way, the world's boot waits for the clip's first frame on screen, two frames on (456 clipFirst, asked
  by 520 bootSoon after the page's paint). On a real iPhone (SE 3, cold) stage B's filter probe held the page from 382
  to 680 ms, and the clip's bytes waited behind it: its first frame came at 926 ms. The world cuts in later by as much
  as it waited, under a clip of 16 s. A clip refused or failed holds nothing; one that is late, no more than CLIP_WAIT
  (600 ms). The hold (Chromium desktops) does not wait. test/sims/boot.mjs pins all four.
- **The cut.** Once stage H passes, the world catches up with the clip's time. Each pass does a frame's own work
  without a draw (streaming, probes, the ground's grid, the flight), one sim step at a time under an 8 ms slice a
  frame. A CPU-only jump ends metres off: the flight follows the ground streamed each frame. That frame is then
  drawn and shown, and the video goes in the same frame: a cut, no fade. A clip that ends first holds its last
  frame, and the world opens there.
- **Before the cut.** PRE's ink birds stay off and no drag steers. A press is kept and steers from the cut; once the
  catch-up runs, the press holds the clip where it is, so the cut comes as soon as the flight gets there. The
  visit's own randomness (AFTER) and the ink birds begin at the cut.
- **Measured** (headless, opening day-3 at 393x861): still 0.10 s, the clip's first frame 0.42 s, the cut at the
  clip's 10.7 s on the same picture (seam 0.8 levels mean). At 4x CPU the catch-up's 8 ms slices made no long task.

## THE DESTINATION

Each land has one colossal form on the horizon ahead, on the landing's
heading (airHeading0, SEED0's), 7-8 km out (217: destOf, { x, z, d,
bearing }, the seed's alone). So it stands in the first frame, and the
flight, held on its heading, meets it in 9.7-11.1 minutes at 12 m/s. It
is never aimed at: a drag takes the flight anywhere, and the slip passes
it as any form. On the sand it is an inselberg, a bornhardt (realm-dunes: bornG; over the cloud sea, an isle: below): a
dome of bare rock 620-720 m tall and about 1.2 km across. Its flanks
steepen to a sharp foot on the sand (a superellipse, exponent 1.5-1.9: a sugarloaf, its crown off centre so one flank is the steeper, its skyline uneven),
its sides are fluted by the runoff, and its crown is smooth and a little
off centre. It is outsized beside the land's formations (35-90 m), as
the Namib's inselbergs (https://en.wikipedia.org/wiki/Spitzkoppe) stand
over their plains. Far off, the cell's coarse build gives it 16 columns
and 10 rows a dome, about 580 faces with a lower dome on its shoulder (a silhouette at 7 km); in full, 44 and 23 a dome. It is pale granite (D_PALE): its sunlit side lighter than the haze before it, its shaded side darker, two tones where the strata's rock read as one.
An earlier volcanic neck on its shoulder read as a steeple and was
dropped (hub, 2026-11-25). Its draws are its own, so each land's
differs. Its kind (217: destKind) is read once from the maps: 'isle' where the cloud sea's weight at
the point is over 0.5 (5 of 16 lands on today's maps), else 'rock'. Scale
5 (180) hands an isle's cell to the above kit's dest, and a rock's to the dunes
kit's. The isle (realm-above.js, aDest) is one great floating isle at the point,
640-690 m in radius, its keel 150 m over the flight's cruise there, so the
flight passes under it; no other isle stands within 10 deg of its
bearing nearer than it (destClear; test/unit/dest-isle.mjs).

It is laid out by its own layout scale (the sixth: 16 km cells reaching
12 km), which makes only the cell that holds it (one: true, 236's
streamCells), kept whatever the density draws. The scale's other cells
in reach (three, empty) changed which cloud bodies the boot baked before
the show: +88 bake slices and +36k voxels on the phone, +138 ms to the
world's first frame on the gate's paint (load-perf, 2026-11-25). With
only the one cell, the boot bakes exactly what main does. The scale's fade starts at 9.3 km, so
at 7-8 km it is whole and never pops in. 6 km cells reaching 14 km
spent the boot's layout budget on about 17 empty cells and showed the
phone's world a frame later. Through main's haze (green, eye 18 m) the
form keeps 14-16% of the contrast at its foot and 30-40% at 400-700 m.
Its rock against the horizon sky shows at about 17-25% at 7.5 km
(tools/physics/destination.mjs). test/unit/destination.mjs checks the
bearing, the distance and the minutes for all 16 openings, path
independence, and the scale's dispatch. Every land's still shows it.

## THE AIR

The owner (2026-11-15): "they should follow real physics, clouds moving
(when/how they move), same w auroras, sand, etc. ... make sure there are
0 disconnects." The world keeps one state of its air and light in one
section, src/world/215-air.js, and every other system reads it there
(RULES.json one-world-state; test/unit/air.mjs by value, 16 seeds by six
skies; tools/checks/42-one-air.sh: the air's names written only there, no
wind or sun literal in any other section, the realms or the billows'
shader; the billows read no clock at all: they ride with their body,
physics: clouds/drift). It holds:

- The wind: one direction a visit (airDraw, the dunes' field stream's
  first draw, as before), blowing toward V.windAz, and its speed by height,
  windAt(x, z, y, t), y over the ground. U10, the speed 10 m up, is the
  visit's own (V.u10), drawn once from its own stream (subseed(V.seed,
  61)): the speed distribution of a two-dimensional normal wind vector of mean 5 m/s mapped by its CDF into
  3.0-7.5 m/s (the hub's ruling, 2026-11-15: the 40 m wind then stays
  under about 8.8 m/s, under every bird kind's airspeed, so no bird flying
  upwind goes backward; truncated, so nothing piles at the ends). Whether
  the sand moves at a given speed (its threshold, about 6.2 m/s at 10 m,
  the crests' speed-up 1.5x) is the sand's to decide. Under 100 m the
  log law over sand, u(z) = U10 ln(z / z0) / ln(10 / z0) with z0 = 0.003 m
  (0.1 m 0.43 of U10, 0.87 m 0.70, 2.5 m 0.83, 26 m 1.12, 60 m 1.22), in
  the surface's direction; from 100 to 300 m it eases to the low cloud
  layer's 1.3 U10, veered 20 deg, held to 1500 m; from 1500 to 3000 m to
  2 U10, veered 40 deg (the wind turns clockwise with height toward the
  free air's; https://www.ecmwf.int/sites/default/files/elibrary/2016/16644-wind-turning-boundary-layer.pdf,
  https://www.eoas.ubc.ca/books/Practical_Meteorology/prmet102/Ch18-abl-v102.pdf).
  Above 3000 m, the winds aloft (AIR_ALOFT): over the boundary layer the
  wind is nearly geostrophic and grows with height by the thermal wind
  (the westerlies' shear from the pole's colder air) to the polar jet's
  core, about 9 km up, its 3-month average about 40 m/s
  (https://www.eoas.ubc.ca/books/Practical_Meteorology/prmet/Ch11-General.pdf).
  The speed rises in a line from 2 U10 at 3000 m to 40 m/s at 9 km, held
  above, still veered 40 deg. It is not a share of U10 (the jet is the
  planet's, not the visit's surface wind), so the profile gives the speed
  as U10 s + add. The table, m/s at U10 3 / 5 / 7.5:

  | height | m/s |
  |---|---|
  | 10 m | 3 / 5 / 7.5 |
  | 100 m | 3.8 / 6.4 / 9.6 |
  | 300 to 1500 m | 3.9 / 6.5 / 9.8 |
  | 3000 m | 6 / 10 / 15 |
  | 5000 m | 17.3 / 20 / 23.3 |
  | 7000 m (the cirrus) | 28.7 / 30 / 31.7 |
  | 9000 m and up | 40 |

  Each reader has a declared height (AIR_H); at a U10 of 6.5 m/s: the
  veils 5 m (5.9), the birds their own height (HOST.wind(o, y); 40 m by
  default, 7.6). Before physics: air/wind-profile the readers kept their
  own speeds. The dunes' crests, the veils, the birds and the water's ripples read
  it; so do the clouds (AIR_H.clouds 800 m, the low layer's free clouds,
  and AIR_H.deck 7000 m, the cirrus, which lie along it: cloudWind,
  physics: clouds/drift).
- No diurnal veer (the hub's ruling, 2026-11-25): the wind's direction does
  not turn with the sky. Measured on main: a night veer would move the
  clouds' drift 0 px in 60 s, under the one-pixel line. windAt
  (215-air.js) is airBase scaled by airShare, one number, so the sky sets
  the wind's speed and never its way. The clouds drift on airBase, the
  day's wind (cloudWind, 212-cloud-drift.js), so each cloud's place stays
  a function of the clock alone. The profile has no veer under 100 m, so
  the veils (5 m) and the birds at their default 40 m would see nothing.
  Only birds over 100 m (the cloud-sea flocks, about 150 m) would feel a
  night turn. Adding one would mean the clouds and those birds reading a
  wind that depends on the sky, and a cited source for the turn by night.
- No billows on the cloud sea's top (measured, 2026-11-25): a shear
  layer rolls into billows only where Ri, the ratio of the air's
  stability to its shear, N^2 / (dU/dz)^2, is under 1/4. Over the sea's
  top the air gives too little shear for it. From the sea's own wind
  (AIR_H.sea, 100 m) to the low layer's (300 m), the wind changes by
  1.35 m/s at U10 3 and by 3.37 m/s at U10 7.5 (its 1.3 U10, veered 20
  deg). With the weather's N of 0.01/s, Ri is 2.2 at U10 3 and 0.35 at
  U10 7.5, never under 1/4. The 100-200 m and 200-300 m halves give the
  same, 50-150 m gives 1.4 or more, and the change up to 1500 m is no
  larger. Billows would need the sea's top to be a thin capping
  inversion that carries that whole change, and whether they formed
  would then turn on the inversion's temperature jump and thickness, two
  numbers the world does not have (with a 5 K jump, a layer under about
  17 m; with 8 K over 20 m, none on any visit). So the sea keeps its two
  long low waves (physics: clouds/sea) and no rolls.
- The cloud streets (physics: clouds/streets): a boundary layer's roll
  vortices lay its clouds in rows along its mean wind, within 30 deg of it
  and most often within 10 (https://doi.org/10.1007/BF00705527). The
  dunes' ranges lie along the air's wind at AIR_H.clouds, +- 15 deg
  (dAirDir). ABOVE's canyon walls do the same (aStreet): the wind at
  AIR_H.clouds, turned by the site's own draw on a triangle over +- 30 deg
  (56% within 10). Before, their axis was the site's random one.
  test/unit/drift.mjs holds every canyon wall within 30 deg of the wind
  (with most within 10) for winds from every way and strength. With the
  canyons moved, land 4's first heading (airHeading0) went from 35 deg,
  where a wall stood behind the name (21% of its box under cloud), to
  headings.mjs's pick of 235 deg (0%, a near pass at 30 s); land 11's from
  305 deg (a wall behind the words: 25% of their boxes, 36% of the name's)
  to 210 deg (0% and 0%), chosen over a sweep of every 15 deg.
- The cirrus (physics: sky/cirrus; sky-body.glsl HI_H): the high veil stands
  7 km up (cirrus: 5-13 km in temperate regions, 3-8 km in polar ones: WMO
  International Cloud Atlas), its streaks along the air's wind there (the
  winds aloft: 29 to 32 m/s, veered 40 deg) and drifting with it; a
  noise tile 204.8 km along the wind and 51.2 km across (its texels 3.2 km by
  800 m), faded out under rd.y 0.105-0.44 where its texels would come under a
  pixel. A change's cover comes in by place: a front carried along that wind
  from 120 km upwind of the camera to 120 km downwind as the change goes (224's
  HIP, the shader's uHiP), 12 km wide, the new cover upwind of it; in a hold
  the cover is uHi.x everywhere.
- The readers still apart (AIR_APART, each with the change that joins
  it): the maps' own wind field (mc.wind: the
  director's cover and the plan's dunes read it, so it is not dead: taking
  it out moves the plan's anchors; it turns over about -57 to +126 deg,
  while the visit's wind, AIR_DIR, is any of 360 deg; the drawn dunes lie
  across the visit's wind (realm-dunes.js's A.draw) and the veils run along
  it, so the sand always blows square to the crests: the maps' field steers
  only the plan's coarse dunes and the director's cover, never drawn) and the wing gusts' private 25 s timers
  (birdwing.js). The list still names the score's gusts, though the score
  has read the field at the camera since 2026-11-25 (score.js: the feed's
  wind; its own walks play only with no world: docs/sound.md). The
  test fails when a listed reader it knows (the dunes, the veils, the birds,
  the clouds, the deck) is joined and still listed.
- The gusts (physics: air/gust-field): one field of turbulence, frozen
  and carried downwind at the mean wind (the frozen-turbulence
  hypothesis, https://glossary.ametsoc.org/wiki/Frozen_turbulence;
  gustAt, the shaders' airGust: the same hash and constants, held equal
  by value at 4096 points a visit, tools/checks/44-gust-glsl.sh), so a
  point 100 m downwind meets each gust 100 / U10 later on the surface's
  clock (airClock), 100 / (s U10) later in flight time (s the sky's
  surface share: 1 by day); each visit on its
  own slice (its salt). One reference speed, the visit's U10, carries the
  field and sets its scale (22 U10 m) at every height, so a bird over a
  veil feels the veil's gust; the height sets only its size (physics:
  air/gust-profile): 0.26 U10 exp(-1.5 z / h) times unit noise. That is
  the boundary layer's turbulence, sigma_u = 2.5 u* exp(-1.5 z / h) in
  neutral air (https://www.eoas.ubc.ca/books/Practical_Meteorology/prmet102/Ch18-abl-v102.pdf,
  eq. 18.25a): with the friction velocity u* (U10's), held through the
  surface layer (within 6% from 2 to 60 m) and falling toward the layer's
  top, h 1500 m (the profile's own, where it meets the free air; there a
  fifth of the surface's), all but gone aloft (under 0.1% at 7 km).
  Before, it was 0.26 of the mean wind at every height, growing with the
  log law and to 10 m/s in the jet at 9 km. The veils divide by the same
  size (airGustW), so they look as they did. The 3-s gust over the 10-min mean
  1.43-1.68 (median 1.54), its e-fold by day 10-23 s (on a sky of
  surface share s, the day's over s), nothing faster than 0.11
  W a second; none in still air. Every reader carries it on one clock,
  the surface's wind clock (airClock; the shaders' uAir.x), and by the
  wind by sky its size is the sky's share times its gustiness. The sand veils rise with it: as a gust
  passes over a brink its sheet lifts and streams out, and as the air
  calms it settles flat onto the sand (the saltation layer collapsing);
  its opacity is the visit's alone (its U10), so a veil never fades in
  place (their private 5.6-8.4 s cycles are gone). The birds read
  HOST.gust (the excess along the wind, m/s), HOST.gustPhase (the
  field's own clock there, the same at every height) and HOST.gustSigma.
  No particles are drawn (physics: air/particles-seen). The dunes' grains
  and motes never reached the screen: the camera cruises about 14 m up,
  pitched about 11.6 deg up, so its nearest ground in frame is about 59 m
  ahead, past the grains' box (within 45 m, faded from 32 m); on T1's
  three views and ten dune openings an occlusion query and a pixel compare
  put both sets at no more than one level on 19 pixels. So the dunes
  dropped them (#394), and the particle pipeline went with them (its
  vs-particle and fs-particle, its draw, its late and warm programs, the
  weather kinds and NO_PKWX, the grains' hop on the gust, airHop). For
  when rain arrives: a realm's rain will need its own draw again. It
  should read the gust field as the veils do (airGust on the surface's
  clock, uAir.x, in the day's sigmas times the sky's gustiness, uAir.z;
  the field is coherent over 22 U10 m, so in view the rain thickens
  together as a gust passes, never on a cycle of its own), guard its wind
  direction against a windless set (never normalize a zero vector), and
  wrap its box from the JS's doubles as the veils do (uPm). The git
  history keeps the old shader (vs-particle.glsl's rain(), before this
  change).
  The score hears the field through the feed (the air heard, below); the
  perched lean is not on it yet.
- The twilight key stays direct (physics: light/twilight-key, the physics
  audit's rank 8; tried in #422 and dropped by the hub's ruling of
  2026-11-25). The land's key is a held, stylised low sun (5-14 deg up)
  through the twilights, though the sky's own sun is 3-7 deg down. Measured:
  the painted twilight sky is a horizon ring, at 3 deg up only about 30%
  brighter on the sun's side than away from it (the zenith about a third of
  the horizon), so its light reduced to an ambient part and one vector points
  mostly up (its vertical part 0.73-0.91 of its length). Any diffuse share of
  the key, the level face held at the key's height, flattens the near sand's
  relief roughly as (1 - the share): in T1's frames, high-pass std of OKLab L
  at a 12 px blur, x0.50 at first light and x0.48 in the blue hour, and still
  x0.61 with a forced low arch at 4x the dome. A share small enough to keep
  0.75x (about 0.25) would show nothing; a brighter painted arch would change
  a sky's look. The land's relief at twilight is kept over the physics row.
- The clouds' shadows on the land (physics: light/cloud-shadow;
  src/world/262-cloud-shadow.js, vs-cshadow, fs-cshadow). The owner,
  2026-11-15: "No, natural light is fine": the world's own cast shadows
  are free under the light ceiling, and nothing is darkened for the words
  (RULES.json no-darkening). Every cloud body's lobes (its cells' soft
  spheres, where its layer's wind has carried them: cellOff on the clouds'
  own clock) cast the key's light off the land along the live key (uSun:
  the sun, or on the moonlit sky the moon's disc, the land's own light).
  One pass a frame draws each lobe as the ellipse a sphere throws on one
  level plane (the ground under the camera): R across the key's way,
  R / sin(elevation) along it. Its light there is exp(-k chord), k 0.05/m
  (the clouds' march extinction, 0.19, over the lobes' eroded fill, about a
  quarter). The chord is the cut the key's ray makes through the lobe, its
  edge softened over the key's own disc (0.53 deg: the penumbra, the ray's
  length times 0.0046). The lobes are multiplied together (the exp of their
  summed depth, stored over 32 so 8 bits hold a cloud's) into a 1024 x
  1024 map 40 km across, about the camera (past the land the eye sees, so
  its easing-off lies under the far haze). The sand, the stones and the
  rock read it where their own point, carried along the same key, meets
  that plane (so any height of land lines up with its cloud). They lose
  only the key's direct share of their light, n.l / (n.l + q), with q the
  sky's diffuse light over the beam's from the clear-sky model
  (https://www.nrel.gov/docs/legosti/old/761.pdf, SERI/TR-642-761: the
  beam is 47 to 67 % of the light on level sand under the 5 to 14 deg
  key). They get part of it back, scattered through the cloud: the
  two-stream diffuse transmission 1 / (1 + 3/4 (1 - g) tau), g 0.85
  (https://doi.org/10.1119/1.15109). So at a low key a shadow is weak (level sand keeps 0.55 to 0.7 of its light under a
  mean cloud, tau 20), and a face turned from the key loses nothing. The
  soft edge is the key's disc: the penumbra's width across the key's way,
  stretched by 1 / sin(elevation) along it, so a low key's far and near
  edges are long and soft. The map eases off over its last quarter (a
  place's distance, never the clock's). Nothing under a key at the horizon.
  The composite takes no input from it (no-darkening, W7).
- The key light, keyAt(V): one direction for every sky, 5-14 deg up within
  55 deg of upwind (AIR_KEY_EL, AIR_KEY_AZ), made once a visit
  (airKeySet). The clouds' bake, the kits' lights (the land's uSun, the
  birds' HOST.light), the sky's sets, the sun's change and the cells read
  it; the cloud sea's kit has no sun of its own. At night it is the moon's
  light from the same place.
- The sky's own sun, airSkySun: the twilights' sun under the sea
  (AIR_SUN_EL: the afterglow and first light 3 deg, the blue hour 7), on
  the key's azimuth; a night's is the key's place; through a change into a
  night it sinks to AIR_SUN_NIGHT, 24 deg (THE TIME OF DAY). The key over
  the land and the sky's own sun are two lights on purpose: the land is lit
  by a low key, the sky's glow stands where the sun is under the sea.
- One light at night (physics: air/night-light): the moon is the
  moonlit sky's light, so on that sky the live key the land, the veils
  and the wings shade by (the shaders' uSun) stands on the moon's disc
  as drawn (moonDir), its elevation held to 5 deg or more, so nothing is
  lit from under the horizon. Its weight is the sky's moonlit share (1
  through the moonlit sea's hold, 0 on every other sky, eased with the
  light through a change), and the key moves to it low across the sky,
  never through it: its azimuth turns about the vertical (the way round
  taken once a change, toward the disc at the moonlit hold's edge) and
  its elevation eases between the two ends', so the light never stands
  higher than both (a great circle between a key and a disc 150-160 deg
  apart runs overhead). On the real route (225's moonPlan, 400 stays
  into and out of the moonlit sea, the band ahead and behind) the live
  key stays 5.00 deg up or more, never higher than both ends, and turns
  within each stay's own bound (1.5 x its arc over the change, plus the
  disc's own rate): at most 4.92 deg/s, 0.08 deg a frame. Off the moonlit sky it is
  the visit's key (keyAt), computed once a frame. The clouds stay on the
  baked key: their light depths are baked along keyAt, and fs-vbody's
  phase, rim and wrap read the same direction (uKey). The sky's own sun
  (uSkyS) and the birds' HOST.light().sunDir stay on the key. The cloud
  sea (realm-above's shading) reads uSun, so it is lit by the moon too.
- The sky's frame (physics: air/sky-frame): one celestial sphere for the
  sun, the moon, the planets, the stars and the galaxy. The place is 64
  deg north (the aurora is one of the skies), so the celestial pole
  stands 64 deg up in the north; the season, from the visit's own stream,
  puts the sun on the ecliptic in the dark half of the year; north is set
  once a visit so that the evening sun stands on the sky's own sun's
  azimuth. The sphere turns forward only, at SKY_RATE times the sidereal
  rate, never stopping and never turning back; at sky time 0 its hour is
  the opening sky's, so the frame's sun stands at the opening's drawn sun;
  on a milkyway opening the hour is chosen instead so that the band
  arches across the opening's view, flat and well above the horizon in
  frame, with its brightest stretch that rises here in view (the Cygnus
  star cloud and its rift, galactic longitude 60-90; the core never rises
  at 64 deg north) (airGalLst, on a 16:10 desktop and a phone at the
  opening's heading; a level band crosses 37 deg up or more, above a
  desktop's top, so it leans: a median of 37 deg, 83 before; Cygnus in
  frame on about half the openings, the rest the heading's;
  test/unit/air.mjs). The band's brightness follows a dark site: the
  Cygnus stretch about 1 mag/arcsec2 over the natural sky beside it (21.0
  against 22.0), about 36% contrast in OKLab L, 37% measured in T1's night.
  The drawn sky's sun keeps its depth by sky until the night's true order
  lands; the planets are placed by the drawn sun. The ecliptic leans
  23.44 deg to the equator; the galactic pole and centre are J2000's (the
  pole 60.2 deg from the ecliptic's, the centre 5.5 deg south of the
  ecliptic). skyFrame(tS, V) is the frame as the night sky's shader reads
  it (226's uSkyF: row-major, equatorial to world); skySphere(tS, V) is
  the same with the pole, the ecliptic's pole, the galactic pole and
  centre and the frame's own sun.
- The air heard (physics: air/heard; airHeard, WORLD.air.heard): the one
  air where the listener is, for the score: windAt's wind there, the gust
  arriving (gustAt), its sigma and the field's clock (gustPhase), a fresh
  object, and carry, the speed the gusts pass at (U10 x the sky's surface
  share). The score's feed carries it at the camera, at its height over
  the ground, with the wind's bearing from the eye's way and the apparent
  wind (WORLD.sky().wind, docs/sound.md). test/unit/air.mjs holds it to a
  hand-computed wind for a fixed visit, and its gusts to carry.
- One moon direction (physics: air/moon-dir), AIRAPI.moonDir(): the
  moon's disc as drawn this frame (its direction, its weight on show,
  az and el), at the very moment and on the very route the night sky's
  uMoon is drawn at, so a moonlit edge stands on the
  disc. The key light (keyAt) is the moon's light on the land at night
  from a low, fixed place (5-14 deg up); it is not where the disc is.
- The wind by sky (physics: air/wind-by-sky): the sky is the time of
  day, and the wind follows the day as the boundary layer does. By day
  the surface's wind is mixed down from aloft; at dusk the mixing dies,
  the ground's air slows and the air 100-300 m up speeds past its day's
  speed (the nocturnal jet); first light is the stillest at the ground.
  AIR_BYSKY gives each sky its shares of the visit's day wind: the
  surface's (to 20 m), the jet's (100-300 m), the gusts' intensity (set
  by eye within row 6's band): the afterglow 1, 1, 1; the blue hour 0.7,
  1.2, 0.65; the moonlit sea 0.5, 1.4, 0.6; the aurora 0.45, 1.4, 0.55;
  the Milky Way 0.4, 1.5, 0.5; first light 0.35, 1.3, 0.5. The gust
  field is carried at the mean wind on every sky (row 6), never slid
  across it: on a calm sky it passes a point at the surface's share of
  U10, so a gust's e-fold there is the day's over that share (the day's
  median 14 s; the moonlit sea's 28 s, first light's 41 s). No source
  found gives a stable night's shorter eddy scale in this form, so the
  longer e-fold stands (the hub's ruling). Up the profile the share
  eases from the surface's to the jet's (20-100 m, in log height) and from
  the jet's to the free air's 1 (300-1500 m); the veils, at 5 m, take the
  surface's, the birds at 40 m a blend. Over a hold a
  sky's shares hold; through a change they ease into the next sky's with
  its light (weather(t)). Whatever the wind carries is carried by its
  integral, a clock of each share in closed form over the sky's order
  (airClock; the shaders' uAir: the surface's clock, its share, the
  gustiness), so a change of sky never jumps a veil or a gust: the gust
  field is carried by it, the veils' sand
  streaks run at the veils' own wind on it, and the veils lift past the
  day's sigma, so in a night's weak air seldom. The score's
  breeze is the same table, handed it read only by its feed
  (docs/sound.md); WORLD.air.BYSKY() hands any reader a copy. windAt's t
  now counts: it is the hour's wind, the sky's share at t. A reader that
  wants the day's wind whatever the sky (CLOUDS' drift and lens gate)
  asks for WORLD.air.day(x, z, y, V), the sky's share 1.
- The weather the wind makes (physics: air/weather), AIRAPI.wx(t): from
  the visit's own U10 and the sky (no new draw). mist (m deep): radiation
  mist on a still clear night, thickest before sunrise; each sky's depth
  set once a visit (AIR_MIST: first light 10, a night 3.5, the blue hour
  1, the afterglow 0) scaled by the visit's own moisture (moist, 0-1),
  which carries the wind's mixing too (a visit moist enough for mist has
  a surface wind under 3 m/s on every sky with mist): radiation fog needs air near saturation as well
  as a calm clear night (https://glossary.ametsoc.org/wiki/Radiation_fog),
  and a coastal fog desert's is mostly advective: marine boundary-layer
  air from over the cool upwelling coast, carried inland, at its most in
  the early morning and gone soon after sunrise
  (https://acp.copernicus.org/articles/20/3415/2020/). So the moisture
  is the visit's air, not the land in view: whole on a calm synoptic day
  (U10 under 4.02 m/s), none past 4.1 (AIR_MOIST, set with LAND for pools
  at the cut on 3 of the 10 dune lands, the hub's ruling; the visit's own
  U10, no new draw). First light gets 5 m of mist or more, deep enough for
  pools, on dune openings 3, 10 and 14 (10 m each, by the live visit's
  seed, RNG(subseed(seed, 1000)).seed(), which airDraw and airU10 read),
  the other dune openings under 2 m; 1 m or more on 6 of the 16 openings,
  and on 28% of visits over the winds' own spread. AIRAPI.MIST()
  hands a reader a copy of the depths, as AIRAPI.BYSKY() does of the
  wind by sky. Through a change its level moves
  toward the next sky's at 0.18 m/s (a closed form of the sky's clock:
  never a jump, never a race). oro (0-1): the orographic gate, the
  visit's own from U10 alone: the ridge-top wind is the log law's 100 m
  share of U10 (1.28), and past 7.7 m/s there (U10 about 6) the ridges
  stand lee waves, lenticulars and banner clouds (about a quarter of
  visits). vis (km): the visit's own, 10 in clean air, 4 in blown sand
  once U10 is past the sand's threshold (5.8-7 m/s; about one visit in
  six). The gate and the haze never change with the sky, so the far land
  never fades in place. It carries the lee wave's numbers too: oroU (7.7
  m/s over the ridge, where the gate opens) and N (0.01/s, the buoyancy
  frequency CLOUDS' lens takes), so the lens reads one weather. LAND's
  mist, CLOUDS' lenticulars and banners and the aerial perspective's
  aerosol (370's aerU, ## THE AERIAL PERSPECTIVE) read it.
- The moon on show (AIRAPI.moonAt: the moonlit stay's route).
- The events (physics: air/events; src/world/216-events.js, WORLD.events):
  the rare sights a visit may come on, each a site on the ground placed
  by where it is, never by when or by the way flown (path-independent).
  Each tier of rarity is a hex lattice of its own, one site a cell
  jittered within 0.24 of the spacing: common 8 km (fog pools in hollows),
  uncommon 19 km (a dusk murmuration), rare 43 km (no kind yet). At most
  one rare site is in reach (4 km) anywhere: a tier's sites stay over
  twice the reach apart and a rare site yields to a rarer one within
  twice the reach. A common site is in reach over about 82% of the
  ground, an uncommon one over 16%. The sites are the read's own
  (SEEDR's stream): none before the cut and none within 6 km of the
  landing, so the opening's frames never show them. A site says only
  where and what; its reader (LAND, BIRDS) decides when it shows, by the
  air (WORLD.air.wx) and the sky. A fog pool is the visit's mist drained
  into one hollow: its site carries its basin's radius (500-900 m), and
  the mist over a ring twice that radius, gathered in, stands four times
  as deep there as on the flats, up to 145 m (WORLD.events.poolDepth(site,
  mist)). It has no clock of its own: no mist, no pool. LAND fills the
  lowest ground within the radius to that depth, under the basin's rim.
  test/unit/events.mjs.
- The landing's heading, airHeading0 (drawn once from its own stream: the
  flight, the first plan, the galaxy's lie, a milkyway opening's hour and
  the boot read it), and the
  flight's cruise band, AIR_CRUISE (14 m over the sand to 32 m over the
  cloud sea).

THE CLOCK. Physical motion (the wind, the clouds, the birds, the
sand's veils, the aurora's own motion) runs at 1x real time, the flight's
SIM.t. The sky's light (the moon, the stars, the galaxy) runs at one
declared rate together, SKY_RATE, 6x (100x until the owner's "Slower moon",
2026-12-28). The stars and the galaxy turn with the sky's frame at exactly
SKY_RATE times the sidereal rate, and the moon, wherever it can be seen,
moves along its path at that rate (0.0251 deg/s; test/unit/sky.mjs holds it
within 1% over 400 planned stays). Its legs out of sight, rising and
setting, are fitted to the stay (225's mrPace) and quick. The sun's depth
through a change is the change's own (about 70-90x real), and Venus is
turned with the drawn sun; test/unit/air.mjs's clock test is marked todo
for them.

## THE MIST POOLS

delight-weather 1 (src/world/229-mist-pools.js). Mist lies in the dunes'
troughs and about the mesas' feet. The pool's top is the ground the
dunes stand on (the swell, sunk with the basins and toward the cloud
sea) plus a depth, times the sand weight. The depth is the weather's
one model, AIR's airWx(t).mist (## THE AIR, "The weather the wind makes"): 10 m at first
light, so the crests stand out as islands; 3.5 m at night; 1 m in the
blue hour; none in the afterglow (AIR_MIST), times the visit's
moisture, and through a change moved toward the next sky's at
AIR_MIST_RATE. The pools keep no table or rate of their own. The depth
is a pure function of the sky's time, so the rim is a moving
shoreline, never a fade (the hub's ruling 1).

By the wind (measured on main, 2026-11-25): the pools come only on a
near calm visit. The visit's moisture is whole under a U10 of 4.02 m/s
and none past 4.1, so the mist, and the fog pools filled from it, are
whole in the calm and absent on every windy visit, on every sky and
through every change: of 20000 visits, the 5230 with U10 of 6 m/s or
more have no mist at first light, and the 5080 under 4 m/s all do. The
cut lies between the surface winds that strongly favour dense valley
fog, 7 kt (3.6 m/s) or less in the evening, and those that make it
highly unlikely, past 10 kt (5.1 m/s)
(https://www.weather.gov/media/crh/publications/TA/TA_1601.pdf). It is
the visit's own U10, so a pool never comes or goes by the wind in
place. test/unit/air.mjs holds it (none from 4.1 to 7.5 m/s, whole at
4.02 and under), and a plant that makes the moisture blind to the wind
must fail it.

The top is opaque within 1.5 m of depth, the same at every depth, so
nothing thickens in place (mistOver, world-glsl). The rim's ramp is
widened to two pixels' worth of the surface's depth, so far shorelines
never crawl. It is lit by the sky's own cloud light, as the cloud sea's
flat tops are, and drawn over the land (FS_TERRAIN, from the floor its
vertices carry, vMB) and over the stones and the landmarks
(FS_LANDMARK, the top worked per vertex, vMT). The split path carries
the basins' change to the floor in P7. The camera's ground never reads
the pools (HdCam, HdProbe, the split's probe): it is the same under
every sky (the recorded ground, the flight's grid, the birds'). The
flight keeps over the pools: its least clearance rises with them
(leastAt, 280: the depth, 1 m and MIST_OVER 5 m), so a held dive eases
onto it by the height's own spring, and the hard rule's floor, the land
and the pools' depth and 1 m (270-flight.js), stays a net that never
acts in flight. Both hold since the land never lies under the pools'
floor (the basins scale and sink the floor as they do the land, the
plateaux and the ridges only raise it). At depth 0 there is no pool at all.

Measured by tools/physics/mist-sim.mjs (the page's own probe, the 16
openings' land within 1 km of the landing, at first light): see its PR
for the numbers. test/unit/mist.mjs holds that the pools read AIR's level, the
opacity's ramp and the camera's ground; test/unit/air.mjs holds the
level's rate.

## THE FOG POOLS

src/world/234-fog-pools.js, the reader of AIR's fog-pool sites
(216-events.js, ## THE AIR, "The events"). A site is placed by AIR about 8 km from the
next, with its basin's radius (500-900 m), the ring it drains (twice the
radius) and its depth for the mist now (evPoolDepth: four times the flats'
mist, at most 145 m; none with no mist). AIR places it without the land's
height, so at the site itself the land rarely holds a pool
(tools/physics/fog-sim.mjs, lands 3 and 10: the rim held every pool, a
median 3.5 m deep over 0.9% of the basin). So the pool takes the hollow the
site drains: of 9 x 9 centres over the drained ring, over land (the cloud
sea's weight under 0.5), the one whose rim (the lowest land on its circle
at the radius) stands highest over its floor (the lowest centre within the
radius). The pool's top is that floor plus AIR's depth, held 0.5 m under the
rim, so it never spills and no edge shows at the radius: the shoreline is
the ground's own. No hollow over land, no pool. Read once a site by the
realm's probe (1,377 points), asynchronously, as the surface drawn (mode 1:
the land, or the cloud sea's top where it covers the land; the land under
the sea, mode 0, put a basin's pool under the sea's top, never seen: posed
in one, base and head frames were the same bytes). Measured on the 16
openings' sites within 12 km, at 10 m of mist: 91 of 96 hold a pool, a
median 6.7 m deep (to 21 m) over 17% of the basin; the rim holds every one
under AIR's 40 m. It is drawn by
the mist pools' shading (fogTopAt beside mistTop, world-glsl), over the land
and the stones, and it moves with the one mist, a moving shoreline, never
a fade. The camera's ground never reads it; the flight keeps over its top
as it does the mist pools' (280's height climbs onto it as onto a rise, by
MIST_OVER; 270's hard rule 1 m over it; the ceiling over its least).
test/unit/fog.mjs.

## THE AERIAL PERSPECTIVE

lib-air.glsl's atmos, the one function the land (350), the landmarks and
stones (353), the cloud bodies (fs-vbody), the storm's anvil, the ribbons,
the creatures and the ink birds' air take. The air between the eye and a
point takes its light by extinction and gives the sky's back by in-scatter,
per channel: L = c T + Linf (1 - T), T = exp(-od). Two scatterers:

- the gas, by wavelength (the inverse fourth power): its sea-level
  scattering at 680, 550 and 440 nm, 5.8, 13.5 and 33.1 per 1,000 km
  (https://doi.org/10.1364/AO.34.002765), thinning with an 8 km scale
  height along the path (gasPath: the slant integral from the eye's height,
  so a cloud 3 km up at 30 km is seen through 17% less gas, the cirrus at
  7 km through a third less). At 20 km level it takes half the blue and a
  tenth of the red: far ridges turn blue on their own.
- the aerosol: its amount the look's, its colour physics'. The amount is
  the realm's tuned haze (uFog, the look the owner has seen: about 10-15
  km of visual range at the eye on the day opening), times uAer.x, the
  visit's own by AIR's weather: the look's baseline over the visit's vis
  (AIR's 10 km is that baseline, not clean air's range: clean desert air
  runs 100-250 km, https://vista.cira.colostate.edu/Improve/, so physics
  would make it clearer, never hazier; 4 km in blown sand is 2.5 times
  it), times the particles' growth with humidity, ((1 - RH) / (1 -
  0.3))^-0.3 (https://doi.org/10.1016/S0065-2687(08)60142-9), RH 0.3 to
  0.9 by the visit's moisture (1.8 on the moistest). By wavelength (the
  particles' scattering) it goes as (lambda / 550 nm)^-alpha, green's
  extinction the amount's, with the wavelength exponent alpha 1.3 for
  dry fine aerosol, falling to 0.3 in blown dust and with the growth
  (https://doi.org/10.1029/1999JD900923: continental 1.2-1.5, desert
  dust 0-0.5). So a dry air's haze takes more blue than red, and a moist
  or dusty one is even. It only adds the sky's light: each channel takes
  the brighter of the coloured air and the grey air of the same amount,
  so nothing goes darker than the grey air left it. Neither changes with
  the sky, so the far land never fades in place.

Linf, what a path long enough gives back, is the sky's own colour toward
the horizon (fogCol, the sky drawn there), so far ridges dissolve into the
sky behind them. Since the gas takes and gives blue first, a thin air is
blue and a thick one the horizon's colour: the old hand-set tint (uFogB) is
gone. The aerosol's forward peak toward the key light (the one-parameter
phase of https://doi.org/10.1086/144246, asymmetry 0.7 for desert dust,
AER_SUN 0.05 of the light) only adds light, its share over an even
scatter (the sky's colour holds the even part), so far land toward a low
sun or the moon brightens. Nothing veils with grey: in-scatter is the
sky's light. fogAmt, the share a light's own glow loses, is the green's.

## THE SAND'S RIPPLES

src/glsl/dunes-glsl.glsl, shadeSand; measured in #420
(tools/physics/ripple-size.py, review/420 on its crops branch). Two classes by
the sand:

- impact ripples on all the loose sand, RIP_I 0.15 m apart (wind ripples
  run about a thousand grain diameters: https://arxiv.org/html/2501.10643v1);
- megaripples, RIP_M 0.9 m apart, only where the sand is poorly sorted,
  coarse grains among the fine (https://arxiv.org/pdf/2208.00888): the
  interdune floors, level ground (n0.y 0.97-0.99) within RIP_FLOOR (1.5 m,
  out by 3) of the dunes' troughs' floor (gAF, the land's height over the
  mist pools' floor, set by 350's terrain stage), in patches.

Neither draws on a slip face: the ripples go between 22 and 25 deg of the
surface's slope (the face as the fragment rebuilds it, sand/S2), since a
slip face's avalanches wipe them; the stoss (median 9, 90th percentile 13.5
deg) keeps them. The faces stand at sand's angle of repose, measured on
barchans' slip faces as 32 deg at rest and 34 critical
(https://doi.org/10.1002/2015JF003636); the census (tools/physics/dune-census.mjs,
test/unit/dunes.mjs, and on the shipped GLSL check 43) puts the lee's mode at
32. Each is faded by how many pixels its wavelength spans in its own direction
(the wind's coordinate's change a pixel, from the footprint and the grazing angle: whole from 5 px a wavelength, gone under
2.5), never by range: the old fade by footprint (0.012-0.05 m a pixel) lost
the 0.9 m ripples where they resolve and never drew any on a phone. From the
flight (14 m up, ground from 59 m) the impact ripples are a faint fine texture
side-on near the bottom of a laptop frame and nothing facing or far. The
megaripples read to about 112 m facing and much further side-on. Neither
draws at the landing's range (its nearest ground 137-249 m). test/unit/ripples.mjs
renders both classes on the laptop's and the phone's render targets and
holds each, point-sampled with the shader's own fade, to the shading
filtered at the pixel in motion: no more than half a level of flicker over it
(from 4 and 2 px the impact ripples flickered 1.3).

## THE SAND'S COLOUR (crest against interdune)

Measured on main (2026-11-25), the page's own colours over its land grid
(openings 4 and 3, a 10 m grid within 600 m of the landing, by the height
over the troughs' floor, gAF):

- the lit sand's luminance takes the light's angle alone (SAND_LIT to
  SAND_LIT2, 0.028 to 0.035), with no term in place, height or gAF;
- the shaded sand's (SAND_DEEP to SAND_SHADE by the absolute height,
  -40 to 50 m) runs 0.0089 to 0.0093 from the interdune floors (gAF under
  1.5 m) to 15 m up, within 4%: flat.

The brief asked for darker interdunes and paler crests (coarser, damper
floors; the finest, palest grains on the crests) if a measurement holds
it. None found does:

- across three dune fields the crest to interdune differences are minor
  and broadband, and at one site the crests are a few percent darker than
  the corridors (https://repository.si.edu/server/api/core/bitstreams/feec4ecd-aed7-4787-b0fa-1772258ca9f5/content);
- at the gypsum dunes the interdunes are the finer grained and the crests
  the coarser (https://www.usgs.gov/publications/modeling-grain-size-variations-aeolian-gypsum-deposits-white-sands-new-mexico-using);
- crest contrast reverses through the dry season on stabilized dunes
  (https://repository.si.edu/items/19aa41c6-f59a-4fe2-8817-7f4ed167a8a8);
- the dune to interdune colour of a sand sea follows its grains' iron
  coatings and provenance, not moisture
  (https://www.sciencedirect.com/science/article/abs/pii/S0169555X06003990).

So the sand's albedo stays flat in gAF: no measured, consistent ramp to
draw, and a darker floor would darken part of the land for no physics. A
crust or damp floor with a measured reflectance would be a new item.

## THE SAND VEILS

The veils of sand off the brinks (vs-ribbon, realm-dunes' ribbons) blow on
the air's own wind at their height (A.H.veils, 5 m) and lift with its
gusts. Since 2026-11-25 they're there only when sand moves:

- sand moves only past its threshold friction velocity, about 0.2-0.25 m/s
  for fine dune sand, which the log law over a sand bed (z0 about 0.1 mm)
  puts at U10 5.8-7.2 m/s (both: https://arxiv.org/pdf/1201.4353);
- that is AIR's own dust (airWx(t).dust, eased over U10 5.8-7.0), and the
  veils take it whole (414: the sand under the camera times dust). The old
  opacity, 0.4 + 0.6 x smoothstep(3, 7, U10), never went below 0.4.

By opening (the opening's U10): 11 of the 16 have no veils (0, 1, 2, 3, 5,
6, 7, 10, 11, 13 and 14, at 3.5-5.7 m/s). Opening 4 keeps 0.31 (6.25 m/s),
8 keeps 1 (7.31), 9 keeps 0.98 (6.89), 12 keeps 0.75 (6.61) and 15 keeps
0.38 (6.30). It is the visit's own (U10 alone), so a veil never fades in
place; reduced motion draws none, as before. test/unit/air.mjs holds dust
at 0 under 5.8 m/s, rising past it and whole from 7, and the veils taking it.

## THE SALTATION LAYER (measured, not drawn)

The question (2026-11-25): on a windy visit, can a visitor see blowing
sand? The veils don't read. On opening 8 (U10 7.31, AIR's dust 1, laptop
@2), switching them off changes no pixel at the landing and 8 at one
level at a cruise pose 14 m up.

A saltation layer sized by the physics was built and measured (#459,
closed). Grains in hops are densest within about 10 cm of the bed and
thin over decimetres; in gusts they gather into streamers
(https://arxiv.org/pdf/1201.4353; https://doi.org/10.1029/2004JF000270).
It was modelled as a column of optical depth 0.05, seen through 1/g of it
at the grazing cosine g, that lifts the sand toward its lit colour.
Opening 8 against main:

| frames | pixels changed | most lift |
|---|---|---|
| laptop @2, cruise | 30,872 | 1.2 levels |
| laptop @2, landing | 8,649 | 1.0 |
| phone @3, cruise | 18,666 | 1.2 |
| phone @3, landing | 14,866 | 1.0 |

It is invisible at true size and at 2x. That is the physics' honest
answer: saltation at U10 up to 7.5 m/s, seen from 14 m at 60 m and
beyond, doesn't read. The hub's ruling (08:38Z): not drawn. It would cost
shader work on every sand pixel for nothing a visitor sees. Scattering
forward into a low sun, or a layer past its physical size, would be a
look, not physics. The branch claude/land-saltation and the crops
(claude/review-459-crops) keep the work.

## THE LAND'S LEVEL OF DETAIL (no pop at a handoff)

The land is 10 rings of 96 cells, 0.35 m doubling. Each vertex morphs
toward the next ring's lattice over 37 to 45.5 cells from the camera
(VS_TERRAIN, VS_TERRAIN_SPLIT, hp-gridw). Measured in cruise
(tools/physics/lod-pop.mjs: the clipmap replayed in doubles over the
dunes, 2 flights of 60 s at 12 m/s, 1500 fixed points 50-600 m ahead,
laptop size 2880 x 1800), the rule before (each odd vertex to c - 1) did
pop. Every step over 0.5 px came where a point passed from one ring to
the next, up to 10.9 px of edge motion and 75 shading levels: 117 and 94
steps over 0.5 px in the two minutes. Fully morphed, that rule laid the fine ring on
one diagonal in every coarse cell, but the coarse ring alternates its
diagonals, so half the cells changed shape at the handoff. Morph off
was worse (up to 12 px).

Now an odd vertex goes toward its coarse lattice's multiple of 4 cells
(c + (c mod 2)((c mod 4) - 2)). Fully morphed, the fine ring is the
coarse ring's own triangles, diagonals and all; an exhaustive search of
the rules over a 4-cell period found this one depends on the vertex's
own coordinate alone. The same two flights: 1665 handoffs, 0.00 px and
0.00 levels at every one. The worst step anywhere is 0.19 px, a
vertex's continuous slide inside its band. The vertex normals still
turn fast where a sliding vertex crosses a slip face's brink (up to 13
levels in a frame, 53 steps over 2 in 2.3 million). That is the morph's
own motion, not a ring change, and the fragment rebuilds the main
dunes' slope at its own phase there (s1Slope). test/unit/clipmap.mjs
flies both paths for 4 s: no handoff over 0.5 px or 2 levels; the c - 1
rule must pop, and the plant (morph off) fails it.

The brinks, shaded as FS_TERRAIN shades them (lod-pop.mjs --brink: 800
fixed points within 2 m of a brink, the fragment's rebuild replayed line
for line, the same 2 flights at laptop and phone size), did shimmer.
The footprint cp, which sets the brink's rounding and B, divided by the
grazing term |n.rd| of the vertices' interpolated normal. A morphing
vertex's normal drifts about 0.004 a frame across a brink, so where the
view grazes (|n.rd| near 0.03) the rounding swelled 15% a frame, and a
point inside it stepped 8-11 levels. Before: 0.016-0.157% of brink steps
over 2 levels, up to 7.8 levels; 1.7-5.4% of the worst point's frames;
94 of 800 points over 0.1% of their frames (laptop, flight 1). Now cp
reads the fragment's own slope at the vertices' rounding (one more
s1Slope a land fragment): 1 step over 2 levels in 1.44 million (4.0
levels), and no point over 0.1% of its frames on either size.
test/unit/clipmap.mjs flies 5 s at both sizes; the plant (cp from the
vertices' normal) fails it.

The near dunes' crests (the 64 m family) shimmered the same way, and
nothing in the fragment rebuilds them. Their profile (duneWave) kept a
kink in slope at the crest (1/0.7 a cycle on the stoss, 0 on the lee),
so a vertex morphing across one turned its normal by the whole jump in
a frame. Measured with lod-pop.mjs --near (800 fixed points within 1 m
of a crest, the same 2 flights at both sizes): 0.023-0.115% of steps
over 2 levels, up to 12.2 levels, at 470-630 m (level 5, 11 m cells),
with 10-202 of 800 points over 0.1% of their frames. Now the crest is a
cubic over 2 m that matches both sides' height and slope (the main
dunes' brink is rounded over 2 m too). The crest stands at most 1.4 cm
lower. A vertex morphs about 0.024 m a frame, so the turn spreads over
the frames it takes to cross: 0 steps over 2 levels, at most 0.66
levels, and no point over the bound at either size.
test/unit/clipmap.mjs flies both sizes; the plant (the kink sharp again)
fails it.

With the three in (#467, #470, #472), the whole land, swept
(lod-pop.mjs --all: 1500 fixed points anywhere in the corridor, the
fragment replay, the same 2 flights x 60 s at both sizes): 3.70 million
steps, 5 over 2 levels (0.00014%), the worst 2.37. All 5 are one point,
the toe of a main dune 600 m out at the range's far edge, drifting a
steady 2.35-2.37 levels a frame for 5 frames: a smooth turn, not a pop.
Phone: none over 2 (worst 1.92). Nothing else on the land turns more than
2 levels in a frame.

The land's far edge holds too. The outermost ring (179 m cells) ends
8.2-8.9 km out (to 12.6 km on the diagonals) and moves in 358 m steps,
so a strip of far land appears or goes at each. lod-pop.mjs --edge
reads the horizon's land line in 48 columns over the drawn mesh, at the
frames either side of every step, on the same 2 flights at both sizes.
At 8 steps, 6 of 384 columns moved over 0.5 px, the worst 2.0 px at 9.8
km (laptop) and 0.86 px at 10.7 km (phone). The camera's own steady
motion moves the line up to 1.0 px a frame. At 8-11 km the haze leaves
the land line 1-3 codes off the sky (2-8% of the contrast in green), so
no step shows. Left as it is.

## THE LARGE WORLD

A 2-hour visit flies 86 km from the origin, where fp32 rounds a coordinate
to 8 mm. Every vertex stage's clip position goes through eyeRel
(frame-u.glsl): the exact difference from the camera's fp32 (uCam), less
what fp32 dropped of it (uCamL, from the JS's doubles). So the camera's
own rounding never reaches the screen; it was a 1.3 px judder at 3 m. The
ribbons' anchor is whole boxes plus the rest, the same
while the camera moves. Noise domains are left in world coordinates: 86 km
out they are off by under a centimetre (tools/precision/far-origin.mjs).
test/unit/largeworld.mjs replays the arithmetic in fp32.

## THE WEATHER (=rand())

One crypto.getRandomValues, in hour.js, written whole as data-seed: it
picks the visit's opening (## THE OPENINGS) and seeds all that follows.
The opening's seed (SEED0) is the world's for all that is on screen at the
cut: the land and its cells (the land's field and the cells' hashes hang
on it for the whole visit), the opening sky, its light, the moon's side,
the galaxy's lie, the first heading, the ink birds' noise and the flocks
on show. The frame after the show (afterCut) the read itself (SEEDR)
takes over the rest: the sky order after the skies on show, the events on
the way, the ink birds' later flocks and the population's stream, the
score's seed and the idle's ease. Both are split into splitmix32 streams
and integer hashes (the same in JS and GLSL, bit for bit). So the land
along a visit's flight is one of 16 (the opening's seed; the sky is the
hour's), and what happens over it is the visit's own. The owner's pick,
of land seeded past the cut's far plane or a seam: "Keep 16 lands"
(2026-11-13). The world, the realm and kit files, the wing model, the ink birds and the
plan's worker draw nothing of their own (the worker is
handed the visit's seed): the hour's is the page's one entropy read. The
world's one clock is clockNow() (performance.now, its one read), read
for budgets only, never for what is drawn; time is requestAnimationFrame's
own.
