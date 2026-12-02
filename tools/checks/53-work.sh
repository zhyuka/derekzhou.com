#!/usr/bin/env bash
# check: /work's projects are whole, and the page is their render
# enforces: work-projects
# (2026-12-02, the owner: "Will have Projects I'll send"; "Client names ok") /work's projects have one source,
# src/work/projects.json, and one command, npm run work (tools/work.mjs). Fails when an entry is not whole: a required
# field (year, title, line) missing, a year not four digits, a link not https, an empty field, an unknown field, a
# letter its face lacks, an arrow; or when the page's projects are not exactly the source's render (a hand-edit, or a
# source changed without npm run work). Reads the plain build (build/site/work.html). The words: "The page says what it
# says"; the letters: "Every letter the pages show is in its font"; the bytes: "The page loads within its budget".
# plant: {"file": "src/work/projects.json", "find": "\"projects\": []", "with": "\"projects\": [{\"year\": 25, \"title\": \"A project\", \"line\": \"Its line.\"}]", "why": "a two-digit year"}
# plant: {"file": "src/work/projects.json", "find": "\"projects\": []", "with": "\"projects\": [{\"year\": 2025, \"title\": \"A project\", \"line\": \"Its line.\", \"link\": \"http://example.com/\"}]", "why": "a link that is not https"}
# plant: {"file": "src/work/projects.json", "find": "\"projects\": []", "with": "\"projects\": [{\"year\": 2025, \"title\": \"A project\", \"line\": \"\"}]", "why": "an empty field"}
# plant: {"file": "build/site/work.html", "find": "\n  </main>", "with": "\n    <section aria-labelledby=\"projects\">\n      <h2 id=\"projects\" class=\"fact\">Projects</h2>\n    </section>\n  </main>", "why": "projects written into the page by hand"}
node tools/work.mjs --check build/site
