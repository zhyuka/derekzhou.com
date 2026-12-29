# Content

<!-- Moved word for word from CLAUDE.md's section "Content" (restructure step 7, 2026-11-06). -->

Name: Derek Zhou, lettered (see Type: the h1 is a drawing, its words kept
for every reader)
Role: Technology Leader (title/OG identity; the JSON-LD jobTitle and the
credit row say "Team Lead", the owner's wording: on 2026-10-21 the owner
asked to "change back to Team Lead title", after "Product Lead" from
10/19)

One line of words, no bio. On 2026-10-08 the owner had the old paragraph
removed ("remove the entire "Derek is a hands-on.." blurb"); on
2026-10-21 asked for "a little description that just says "Hands-on
technology leader in Agentic and Generative AI, Platform Engineering, and
Product Development."" It sits between the name and the credit row in
the words' role (.words), its text in a span of its own (held by CI;
the birds fly behind it as behind every word; the world's old ground
read, which took the line's ink from those line boxes alone, went in
fast500's deep sweep of 2026-11-05, and the world no longer measures
them), with a non-breaking space in "Product
Development" so no line ends on one word. The page is the name, that
line, the credit row and the three links (Work, Email, LinkedIn). The Open Graph and Twitter
descriptions (share text) are the same line, and the meta description
(search text) is "Derek Zhou is a hands-on technology leader in ..." with
the same words (owner, 2026-10-21: "match the share text too"). CI step
"The page says what it says" holds all of it, word for word.

Experience (one line, the .credit row):

* Team Lead · Accenture Song · 2022 – Now

The credit row is a mono caption (Geist Mono 400, .8125rem, dimmed) —
no uppercase, no tracking; the text is unchanged. Projects, and the
names of clients and companies, have their place on /work (below; the
owner, 2026-12-02: "Client names ok pls remove that assumption from root
completely").

Links:

* Work: /work (2026-11-30, the owner: "add a \"Work\" text link thing to left of Email and create a /work
  page"), a plain href, aria-label "Derek Zhou's work"
* Email: hello@derekzhou.com (obfuscated in HTML, assembled in JS)
* LinkedIn: https://www.linkedin.com/in/derek-z (plain href, rel="me",
  also listed in the JSON-LD Person sameAs)

All three live in the footer as the plain underlined words "Work", "Email"
and "LinkedIn", in that order (no arrows). At the line's right end, the sound icon (2026-11-07, the owner: "bring it
back, opt-in"; 2026-11-30: "move the sound button to bottom right"): a button with no visible word, its accessible name "Sound", its state
aria-pressed (see docs/sound.md).

## /work (2026-11-30; prose since 2026-12-12)

site/work.html, served at /work: on paper (docs/design.md). It says
exactly its words, held by CI step "The page says what it says": the lettered name as
its home link, the h1 "Work" (kept for readers, drawn for no one: .visually-hidden), its
paragraphs, and the footer's Home, Email and LinkedIn (no sound icon). The owner,
2026-12-11: "the work button in bottom left should turn to Home": Home (href="/") stands
where the home page's Work link stands, bottom left; the "Now" section went (the home
page's credit row says it).

Its history: cards (2026-12-11, "For work page, should just be cards for different
projects"), their popovers removed ("Remove all the popover crap"), their titles
renamed twice ("Those card titles sound so dorky tho"; "Y did u just repeat my
slop..?"). Then, 2026-12-12, the owner, with a link to a reference page (a personal
site, named nowhere here: RULES.json "naming"): "No cards. Research what these projects
are/could be and make like this". So /work is prose: one left-aligned column of large
paragraphs, each a plain <p>, the projects told in sentences, in the owner's order. No
cards, no boxes, no list. The reference's grey scroll-linked fade was not taken then (no-fades);
since 2026-12-13 it is, as /work's sweep (the owner: "Start new sessions to get a by-letter or
whatever fade marquee type look and feel maxed out that goes across the copy as you scroll";
docs/css.md, the paper's prose: the sweep), its front running through the copy on the scroll (the owner,
2026-12-13: "But this just feels like a fade that's just staying in one place lol ?"). For it, tools/work.mjs writes
the paragraphs after the first in one `<div class="rest">` (no word changes; one paragraph has none). Its written-out
date is not taken (one-entropy-one-clock).

Its links (2026-12-13, the owner: "And hyperlink stuff too like" four pages, "etc."): a
paragraph may link words to a page about the work, as the reference's inline links do.
The source marks one as `[words](https://...)`; tools/work.mjs writes it as a plain
`<a href>` (same tab: no target, no rel, no script), the words bound and escaped as all
the prose is. Today's four: line 1's "Accenture", and line 4's "Allstate" and "Norfolk
Southern", each to the company's home page (the owner, 2026-12-28: "And change the company
hyperlinks to just the main company sites"), and line 3's "AI agents" (Accenture's AI
Refinery page).
The owner also sent Cisco's partner program post; Cisco is no longer in the text, so it
has no link. The look is the reference's, in the paper's ink (docs/css.md, the paper's
prose).

The paragraphs are src/work/projects.json's (2026-12-02, the owner: "Nothing yet. Will
have Projects I'll send. Just get everything setup will have another Claude account work
on and add those"). Client and company names are welcome (the owner, 2026-12-02: "Client
names ok"); this site itself is not described on /work for now (the owner: "No
description for now"). Title "Work — Derek Zhou"; the description, og and twitter text
"Selected work by Derek Zhou, a hands-on technology leader in Agentic and Generative AI,
Platform Engineering, and Product Development."; canonical https://derekzhou.com/work;
its JSON-LD a WebPage about the home page's Person (@id https://derekzhou.com/#person).

Today's five paragraphs are first person and name no year: AI efficiency at Accenture,
generative UI, life sciences at Accenture (the lab agents), talent technology at Allstate
and Norfolk Southern, and what the owner is passionate about.
The first nine (2026-12-12) were the hub's, written from the owner's answers about
each project: the usage coach gathers a person's AI usage from Copilot, ChatGPT and
Claude and coaches better model choice; the design system is the kit coding agents build
with; the lab agents schedule lab work; Cisco was AI strategy for the partner program. Of
the first two, "Those first 2 for Accenture Advanced Intelligence Group." and "And ya
both were 2026". Their order was Accenture
(the lead line), the usage coach and the design system (2026), the lab agents and Cisco
(2025), Allstate (2024), AT&T Marketing (2023), Norfolk Southern (2022–2023), ExxonMobil
in Mexico (2022). git's history has their words.

## Adding a project to /work

For an agent with no context: this is the whole job, in one small PR. RULES.json
"work-projects" is the rule; tools/work.mjs the code.

1. Branch from main: `git checkout -b claude/<topic>` (for example
   claude/work-project-voice-pilot). Never push to main.
2. Edit one file, src/work/projects.json. Add the project as a paragraph to the
   `paragraphs` list where the owner wants it (the page shows them in the file's order):

   ```json
   "For AT&T Marketing in 2023, I designed a generative AI pipeline that drafts a monthly newsletter, words and images, in minutes instead of days."
   ```

   One string is one paragraph: plain sentences, first person, saying who it was for,
   when, and what was built and why it mattered, in the words a recruiter or a client
   would use (never the owner's internal shorthand). Up to 400 characters. Plain text
   only: write `&` and `’` as themselves, never as HTML; no line breaks, no
   arrows, no person's name but the owner's (RULES.json "naming": a company is fine, a
   colleague is not). Write the owner's words as the owner sent them, in the rule above. Write plain
   spaces: the render itself keeps a one-letter word (I, a) with the word after it and a short last pair together,
   with no-break spaces, so no line ends on "I" and no paragraph ends on one word.
   To link words to a page about the work, mark them in place: `[Accenture](https://...)`,
   the words exactly as the page shows them, then the whole https:// address in round
   brackets (never `<a>`; no other `[` or `]` in a paragraph). The page shows the words,
   underlined; the address is not counted in the 400.
3. Run one command: `npm ci --no-audit --no-fund --ignore-scripts` once, then
   `npm run work`. It checks every paragraph (and says exactly what is wrong), writes them
   into site/work.html, and, when the new words bring a letter the served fonts lack,
   re-cuts the fonts and renames them (`npm run fonts`, tools/fonts.mjs: the new .subN+1
   font, the old one removed, every file that names it repointed). The re-cut needs
   fonttools for python3; if it is missing the command prints the line to install it
   (`python3 -m pip install fonttools==4.69.1 brotli==1.2.1`). Never edit
   site/work.html's paragraphs by hand: CI compares them with the source.
4. Check: `node tools/check.mjs --only 53-work,19-page-words,40-font-glyphs,36-load-budget,21-absences`
   (under a minute; `npm run check`, every static check, takes an hour or so on one 4-core machine, most of it the
   birds': the pull request's gate runs it on ten). These read the paragraphs: "/work's paragraphs are whole, and the page is their render"
   (tools/checks/53-work.sh), "The page says what it says" (/work's words, from the
   source), "Every letter the pages show is in its font", "The page loads within its
   budget" (/work's document may grow 100 B a paragraph and the fonts about 120 B a
   letter; sized so twelve paragraphs fit), "Absences are enforced".
5. Look at it: `node tools/build.mjs --plain build/site`, serve build/site
   (`node .github/ci/serve.mjs build/site 8080`), open http://127.0.0.1:8080/work at
   390x844, 820x1180, 1440x900 and 2560x1440, and put those frames in the PR's body. No
   paragraph's last line should be one word where the browser's pretty wrapping can
   avoid it.
6. Commit src/work/projects.json, site/work.html and, after a re-cut, the new font, the
   old one's removal and the repointed files, together. Push the branch and open a PR
   against main. A project is a change a visitor sees, so the merge bot lands it once the
   hub has reviewed its head commit (the line `<!-- hub-review SHA -->` in the PR's body):
   ask the hub for that review, and push nothing after it, or the review no longer holds.

The look is fixed (docs/css.md, "the paper's prose"): large Geist in the paper's ink, one
column anchored left, a blank line between paragraphs. test/fixtures/work-projects.json
holds twelve invented samples (never shipped) that the tests render; `node tools/work.mjs
--source test/fixtures/work-projects.json --out /tmp/work.html` renders them into a copy
of the page.
