# Berumus core

One Rust library that reads, writes, converts and typesets equations, shared by the Word add-in and the LibreOffice extension.

| File in `dist/` | For |
|---|---|
| `berumus.wasm` | Word: Microsoft 365 and Word 2019 with the Edge engine |
| `berumus-fallback.js` | Word 2019 with the Internet Explorer engine, which has no WebAssembly. The same code as plain ES5 |
| `libberumus-x86_64.so`, `libberumus-aarch64.so` | LibreOffice on Linux, glibc 2.17 or later |
| `berumus-x86_64.dll`, `berumus-i686.dll`, `berumus-aarch64.dll` | LibreOffice on Windows 10 or later, 64-bit, 32-bit and ARM |
| `libberumus-aarch64.dylib`, `libberumus-x86_64.dylib` | LibreOffice on macOS 11 or later, Apple silicon and Intel |

Loaders are in `bindings/`: `berumus.js` (ES5, picks the build that works) and `berumus.py` (ctypes only). Usage is at the top of each.
The WebAssembly module needs `'wasm-unsafe-eval'` in the page's content security policy, if the page has one.

## Requests

`call(op, {...})` takes and returns JSON values. Trees have the JSON shape of the Word add-in (`{"t":"Row","items":[...]}`), plus `Color {body, colour}` and `Size {body, factor}`. Wherever `tree` is wanted, `latex` may be given instead. Bytes are base64 (`bindings/berumus.py` converts them for you).

| op | Request | Answer |
|---|---|---|
| `fromLatex`, `toLatex` | `latex` / `tree` | tree / text |
| `readFile` | `data`: equation object (.bin) or picture (.wmf), or bare MTEF | tree |
| `fromMtef` | `data` | tree |
| `toOle`, `toMtef` | `tree`, `inline`, `size` (points) | bytes |
| `fromMathml`, `toMathml` | `xml` / `tree`, `display` | tree / text |
| `fromOmml` | `xml`: one `<m:oMath>` with the prefixes m: and w:, `around`: size of the text around it in points | tree |
| `toOmml` | `tree`, `size`, `colour` (RRGGBB), `font` | text |
| `restyleOmml` | `xml`, `size`, `colour`, `font` | text |
| `toStarmath` | `tree` | `{text, warnings}` |
| `toAsciimath` | `tree` | text |
| `setStyle`, `hasStyle` | `tree`, `style`: b i bi up bb cal frak ... | tree / true or false |
| `dress` | `tree`, `letters`, `sup`, `sub` (factors) | tree |
| `picture` | `tree`, `font`, `size`, `display`, `colour`, `halfPoint`; wanted: `svg`, `wmf`, `polygons`; `shared`: write each outline once in the SVG, not for pictures put into a web page; `equation`: store the equation in the WMF as MathType does | `{width, height, ascent, descent, missing, svg, wmf, polygons}` in points |
| `splitRelation` | `tree` | `[left, right]` |
| `alphabet` | `style`, `text` | text |
| `commands`, `version` | | list / text |

- **Fonts.** Load the font file itself (`.otf`, `.ttf`, `.ttc`) with a MATH table before `picture`. An installed `cambria.ttc` can be loaded as it is.
- **`halfPoint`** rounds the part below the line up to half a point, the step in which Word lowers objects.
- **`polygons`**: `[{colour, contours: [[x, y, x, y, ...], ...]}]`, y downwards, nonzero winding, for drawing on a canvas.
- **Errors** carry `key` (the add-ins' `err.*` names), `message` (English, with `%s`), `arg` and `position`. `err.colour` and `err.font` are new to the Word add-in; `err.font` is new to both.

Documents (docx, numbering), dialogs and settings stay in the add-ins.

## Differences from the first versions

Checked on 1,261 formulas. LaTeX, equation objects, Word equations and LibreOffice Math text are the same as before. Changed on purpose:

- One set of features for both: `\color` and `\textcolor`, sizes such as `\large`, `\overbracket`, `\overarc` and so on.
- AsciiMath uses the names in its documentation: `bbb`, `cc`, `fr` (the Word version wrote `bb`, `cal`, `frak`).
- MathML from MathJax keeps `\middle|`, `]a, b[` and sizes; brackets around tables become pmatrix, cases and so on.
- Pictures: `\leftharpoonup` is spaced as a relation. All others are the same to within rounding.

## 0.2.0

Found by the checkers in `harness`: arrows, dots, brackets with one side, `dcases`, sizes and long arrows are drawn as LaTeX does; function names with words under them (lim sup, arg max), accents, primes, notes on braces, `(mod n)` and prescripts survive the way through MathType; MathML and Word equations keep bold, colours, accents and wide spaces.

## Not checked

No output has been opened in real Word or MathType. The fallback was run with the features missing from Internet Explorer removed, not in Internet Explorer itself. The real Cambria Math font was not available. The ARM library was run under emulation only.

## Build and test

Step by step, also for one system only: [BUILDING.md](../BUILDING.md).

`NODE_MODULES=/path/node_modules ./build.sh`, then, with the sources of the two add-ins:

    python3 tests/compare_reference.py dist/libberumus-x86_64.so WORD/test/ref.json
    node tests/make_reference.mjs WORD /path/node_modules/mathjax js.json      # MathJax 3
    python3 tests/make_reference.py LIBREOFFICE/pythonpath js.json py.json
    python3 tests/compare_first_versions.py dist/libberumus-x86_64.so js.json py.json latinmodern-math.otf
    python3 tests/make_requests.py dist/libberumus-x86_64.so js.json latinmodern-math.otf requests.json
    node tests/compare_builds.mjs wasm requests.json latinmodern-math.otf      # also: js, ie
