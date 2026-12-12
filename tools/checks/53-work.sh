#!/usr/bin/env bash
# check: /work's projects are whole, and the page is their render
# enforces: work-projects
# (2026-12-02, the owner: "Will have Projects I'll send"; "Client names ok") /work's projects have one source,
# src/work/projects.json, and one command, npm run work (tools/work.mjs). Fails when an entry is not whole: a required
# field (the title) missing, years not four digits or a range without its en dash ("2022–2023"), an empty or
# unknown field, a letter its face lacks, an arrow; or when the page's cards are not exactly the source's render (a
# hand-edit, or a source changed without npm run work). (2026-12-11: each project a plain card, title and client · years.) Reads the plain build (build/site/work.html). The words: "The page says what it
# says"; the letters: "Every letter the pages show is in its font"; the bytes: "The page loads within its budget".
# plant: {"file": "src/work/projects.json", "find": "\"years\": \"2025\"", "with": "\"years\": \"25\"", "why": "years not four digits"}
# plant: {"file": "src/work/projects.json", "find": "\"years\": \"2022\u20132023\"", "with": "\"years\": \"2022-2023\"", "why": "a range written with a hyphen, not an en dash"}
# plant: {"file": "src/work/projects.json", "find": "{\"title\": \"B2B Commerce Platform\", ", "with": "{\"name\": \"B2B Commerce Platform\", ", "why": "a card without its required title (an unknown field in its place)"}
# plant: {"file": "src/work/projects.json", "find": "\"client\": \"Allstate\"", "with": "\"client\": \"\"", "why": "an empty field"}
# plant: {"file": "build/site/work.html", "find": "<p class=\"title\">B2B Commerce Platform</p>", "with": "<p class=\"title\">B2B Commerce Platform, by hand</p>", "why": "a card's words edited in the page by hand"}
node tools/work.mjs --check build/site
