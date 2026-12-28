# Licences

<!-- Moved word for word from CLAUDE.md's section "Licences" (restructure step 7, 2026-11-06). -->

Code and data the site uses or keeps: MIT, BSD, Apache, ISC, zlib,
Unlicense or CC0, and (the owner, 2026-11-06: "Allow CC BY with credit")
CC BY for research data, credited where it is used: the wing model's
data (tools/birds/model/data/, its LICENSES.md files) carries each
source's licence, and the served model.js one credit line naming the
CC BY sources (the owner: "Strip notes, keep 1 credit line"): the string
WINGMODEL_DATA.credits, read by nothing, since the code holds no comment
(no-comments). Every
credit names its source by the licence and a DOI or a stable URL, never
by a person's name (CC BY 4.0 section 3(a)(2) allows the attribution to
be a URI to a resource that carries it; the owner: no person is named in
the repository, credit lines included). Facts that
a study-only (rights-reserved) source states are cited, never its files
or digitised curves: the barnacle goose's are kept as facts alone
(data/kinematics/goose_barnacle_facts.json). The fonts: OFL (docs/type.md).

tools/strip-comments.py, which takes the comments out of a branch's tools
and tests, fetches its tokenizers at pinned versions into a cache outside
the repository, never kept or served: tree-sitter and its JavaScript,
TypeScript, bash, YAML, Java, Swift, XML and Groovy grammars, all MIT.

## Recordings (the sound icon's sheet of notes, 2026-11-12)

site/assets/sound/notes-N.mp3 (docs/sound.md) is cut from two sample libraries, both CC0 (public domain dedication),
which ask for credit and get it here and in docs/sound.md:

- VS Chamber Orchestra: Community Edition (Versilian Studios; VSCO-2-CE on GitHub): the cello, viola and
  violin sections, the clarinet, the horn, the solo contrabass, the tuba and the harp.
- The Versilian Community Sample Library (VCSL on GitHub): the grand piano.

Only their recorded notes are used, shortened, filtered and mixed into one file by tools/sound/sheet.py. Their own
organ set is not used: its notes file does not plainly state CC0.

## The moon's face (2026-11-25)

sky-body.glsl's MOONA, a 32 x 32 orthographic map of the moon's near side at 4 bits a cell, is resampled
(tools/night/moonmap.py) from the 1k colour map of NASA's Scientific Visualization Studio CGI Moon Kit,
https://svs.gsfc.nasa.gov/4720/ (the LROC WAC colour mosaic). The studio states its content is in the public domain unless
otherwise noted, and asks for credit to NASA's Scientific Visualization Studio, given here (the shader holds no comment:
no-comments).
A US federal work in the public domain is no more restrictive than CC0. Only the derived 1,024 cells are kept; the map
itself is not in the repository.

## Two formulas checked against open code (2026-12-28)

sky-body.glsl writes two published formulas itself, in GLSL; their papers are in docs/world.md. It copies no code from
the two libraries that it was checked against. They were named in the shader's comment, and are named here instead:
- the relative optical air mass (https://doi.org/10.1364/AO.28.004735), as pvlib's atmosphere.py writes it
  (https://github.com/pvlib/pvlib-python, BSD-3-Clause);
- the moonlight model (https://doi.org/10.1086/132921), as specsim's atmosphere.py writes it
  (https://github.com/desihub/specsim, BSD-3-Clause).
