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

Job title, company, and dates only. No per-role project or client lists.
The credit row is a mono caption (Geist Mono 400, .8125rem, dimmed) —
no uppercase, no tracking; the text is unchanged.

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
link, no sound icon). Version 1 holds only what is true today: one section, "Now", and
its one entry, the credit row word for word ("Team Lead · Accenture Song · 2022 – Now").
The rest of /work waits for the owner's answers; the rule above holds there too (job
title, company and dates; never a client's name). Title "Work — Derek Zhou"; the
description, og and twitter text "Selected work by Derek Zhou, a hands-on technology
leader in Agentic and Generative AI, Platform Engineering, and Product Development.";
canonical https://derekzhou.com/work; its JSON-LD a WebPage about the home page's Person
(@id https://derekzhou.com/#person).
