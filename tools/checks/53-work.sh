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
# plant: {"file": "src/work/projects.json", "find": "\"paragraphs\": [\n    \"", "with": "\"paragraphs\": [\n    \"\",\n    \"", "why": "an empty paragraph"}
# plant: {"file": "src/work/projects.json", "find": "\"paragraphs\": [\n    \"", "with": "\"paragraphs\": [\n    \"<a href=x>", "why": "HTML in a paragraph (a link is [words](https://...), never <a>)"}
# plant: {"file": "src/work/projects.json", "find": "\"paragraphs\": [\n    \"", "with": "\"paragraphs\": [\n    \"[A link](http://example.com/) ", "why": "a link to an address that is not https"}
# plant: {"file": "src/work/projects.json", "find": "\"paragraphs\": [\n    \"", "with": "\"paragraphs\": [\n    \"A line\\nbreak ", "why": "a line break inside a paragraph"}
# plant: {"file": "src/work/projects.json", "find": "\"paragraphs\": [", "with": "\"projects\": [", "why": "the cards' old key in place of the paragraphs"}
# plant: {"file": "build/site/work.html", "find": "<div class=\"prose\">\n      <p>", "with": "<div class=\"prose\">\n      <p>By hand: ", "why": "a paragraph's words edited in the page by hand"}
node tools/work.mjs --check build/site
