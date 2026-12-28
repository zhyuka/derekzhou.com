#!/usr/bin/env bash
# check: /work's paragraphs are whole, and the page is their render
# enforces: work-projects
# (2026-12-02, the owner: "Will have Projects I'll send"; "Client names ok") /work's words have one source,
# src/work/projects.json, and one command, npm run work (tools/work.mjs). (2026-12-12, the owner: "No cards. Research
# what these projects are/could be and make like this": the projects told as prose, one paragraph a string.) (2026-12-13,
# the owner: "And hyperlink stuff too": a link marked [words](https://...), a plain <a href> in the page.) Fails
# when a paragraph is not whole: empty, not text, a line break or an unusual space in it, HTML or an arrow, a letter
# Geist lacks, over 400 characters, a link that is not [words](https://...), an unknown key; or when the page's
# paragraphs are not exactly the source's render (a hand-edit, or a source changed without npm run work). Reads the
# plain build (build/site/work.html). The words: "The page says what it says"; the letters: "Every letter the pages show
# is in its font"; the bytes: "The page loads within its budget".
# (plants find the source's structure, never a paragraph's words, so new words never leave a plant's text gone: #689)
node tools/work.mjs --check build/site
