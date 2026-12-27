# Berumus harness

Six checkers and a loop. A finding is repaired in the program (or, when another program is at fault, explained in `known.json`), and the loop runs again with new random formulas until rounds are clean.

    python3 run.py 5          # five rounds, each with the next seed; stops at the first round with findings
    python3 checkers/latex.py -v    # one checker; EQ_SEED=7 picks the random formulas

| Checker | Judges |
|---|---|
| `latex` | Drawings against pdfLaTeX and LuaLaTeX; which commands are accepted; LaTeX read and written again |
| `conversion` | LaTeX, MathType, Word, MathML, LibreOffice Math and pictures there and back, and as read by pandoc, LibreOffice and the Ruby gem mathtype_to_mathml |
| `appearance` | Word pane at three widths and the LibreOffice dialogs, in English and Indonesian: cut off, overlapping or untranslated texts, contrast, sizes, names for screen readers, keyboard, steps |
| `functional` | Every command of the LibreOffice extension in documents (Rust core and Python fallback), every button of the Word pane, whole documents through Convert, the three builds of the core against each other, damaged files |
| `security` | Equations and files nobody would write by hand (every sign and structure in every format, nested and uneven ones, files with changed bytes) through the Rust library, the Python fallback, WebAssembly and its JavaScript copy: answers in time and in proportion, well-formed XML, words of a document never read as commands |
| `documents` | Documents made by the script (numbers in marked sentences, LaTeX around notes and in fields, protected parts, equations too deep, too long or damaged) in running LibreOffice: no command loses anything, takes long or ends LibreOffice, and Undo brings everything back |

About 49,000 checks and 75 seconds a round on four processors. Results are in `out/`: `rounds.jsonl` and a folder for each round.

Needs Ubuntu 24.04 with LibreOffice 24.2 and python3-uno, texlive (latex-extra, fonts-extra, luatex), pandoc, Ruby with the gem mathtype_to_mathml, Node.js with playwright in `/opt/node-tools` and Google Chrome, Python with numpy and Pillow. Build the core and the Word pane first. `EQ_CORE`, `EQ_LO`, `EQ_WORD`, `EQ_LIB` and `EQ_OUT` name other places.

`system_check.py` is a short check of the installed extension in real LibreOffice on any system. GitHub runs it on Ubuntu, Windows and the Mac, on Intel/AMD and ARM (`.github/workflows/libreoffice.yml`).

**Not covered:** real Word, real MathType, Windows, Internet Explorer's engine, Cambria Math, reading equations from pictures. Word is played by a small stand-in.
