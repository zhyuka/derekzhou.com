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

## /work (2026-11-30)

site/work.html, served at /work: the paper the flood leaves (docs/design.md). It says
exactly its words, held by CI step "The page says what it says": the lettered name as
its home link, the h1 "Work", its entries, and the footer's Email and LinkedIn (no Work
link, no sound icon). Its first section, "Now", holds one entry, the credit row word for
word ("Team Lead · Accenture Song · 2022 – Now"). Its second, "Projects", holds the
projects of src/work/projects.json (2026-12-02, the owner: "Nothing yet. Will have
Projects I'll send. Just get everything setup will have another Claude account work on
and add those"), and is not on the page while that list is empty. Client and company
names are welcome there (the owner, 2026-12-02: "Client names ok"); this site itself is
not described on /work for now (the owner: "No description for now"). Title "Work — Derek Zhou"; the
description, og and twitter text "Selected work by Derek Zhou, a hands-on technology
leader in Agentic and Generative AI, Platform Engineering, and Product Development.";
canonical https://derekzhou.com/work; its JSON-LD a WebPage about the home page's Person
(@id https://derekzhou.com/#person).

## Adding a project to /work

For an agent with no context: this is the whole job, in one small PR. RULES.json
"work-projects" is the rule; tools/work.mjs the code.

1. Branch from main: `git checkout -b claude/<topic>` (for example
   claude/work-project-voice-pilot). Never push to main.
2. Edit one file, src/work/projects.json. Add the project to the `projects` list, newest
   first (the page shows them in the file's order):

   ```json
   { "year": 2025, "title": "Voice ordering pilot", "client": "Quarry Foods",
     "line": "Generative voice ordering in 120 stores, with a fallback to staff in under two seconds.",
     "link": "https://example.org/voice" }
   ```

   - `year` (required): four digits, a number or a string.
   - `title` (required): up to 80 characters.
   - `line` (required): one sentence, up to 200 characters.
   - `client` (optional): the client or company, up to 60 characters. Leave the field
     out when there is none; never write it empty.
   - `link` (optional): a whole https:// address; the title becomes the link.

   Plain text only: write `&` and `’` as themselves, never as HTML. No line breaks, no
   arrows, no person's name but the owner's (RULES.json "naming": a company is fine, a
   colleague is not). Write the owner's words as the owner sent them.
3. Run one command: `npm ci --no-audit --no-fund --ignore-scripts` once, then
   `npm run work`. It checks every field (and says exactly what is wrong), writes the
   projects into site/work.html, and, when the new words bring a letter the served fonts
   lack, re-cuts the fonts and renames them (`npm run fonts`, tools/fonts.mjs: the new
   .subN+1 font, the old one removed, every file that names it repointed). The re-cut
   needs fonttools for python3; if it is missing the command prints the line to install
   it (`python3 -m pip install fonttools==4.69.1 brotli==1.2.1`). Never edit
   site/work.html's projects by hand: CI compares them with the source.
4. Check: `npm run check` (every static check, about a minute). The ones that read the
   projects: "/work's projects are whole, and the page is their render"
   (tools/checks/53-work.sh), "The page says what it says" (/work's words, from the
   source), "Every letter the pages show is in its font", "The page loads within its
   budget" (/work's document may grow 100 B a project and the fonts about 120 B a
   letter; sized so twelve projects fit), "Absences are enforced".
5. Look at it: `node tools/build.mjs --plain build/site`, serve build/site
   (`node .github/ci/serve.mjs build/site 8080`), open http://127.0.0.1:8080/work at
   390x844 and 1440x900, and put those two frames in the PR's body.
6. Commit src/work/projects.json, site/work.html and, after a re-cut, the new font, the
   old one's removal and the repointed files, together. Push the branch and open a PR
   against main. A project is a change a visitor sees, so the merge bot lands it once the
   hub has reviewed its head commit (the line `<!-- hub-review SHA -->` in the PR's body):
   ask the hub for that review, and push nothing after it, or the review no longer holds.

The look is fixed (docs/css.md, "the paper's projects"): each project a fact line in mono
(the year, and the client after a middle dot), the title in the words' ink (underlined
where it links), its line in the dimmed ink. test/fixtures/work-projects.json holds
twelve invented samples (never shipped) that the tests render; `node tools/work.mjs
--source test/fixtures/work-projects.json --out /tmp/work.html` renders them into a
copy of the page.
