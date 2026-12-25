# Berumus

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/berumus-logo-dark.svg">
  <img src="logo/berumus-logo.svg" alt="Berumus" height="72">
</picture>

[Bahasa Indonesia](README.id.md)

Equation editor for LibreOffice Writer (Linux and Windows) and Microsoft Word (Windows). It opens, edits and writes MathType equations, converts from and to LaTeX, MathML and Word equations, numbers equations, and reads them from pictures on your own computer.

| Folder | Contents |
|---|---|
| [`core`](core/README.md) | The Rust library both add-ins share: conversion and typesetting. Ready builds are in `core/dist` |
| [`libreoffice`](libreoffice/README.md) | LibreOffice extension. `./build.sh` makes the `.oxt`, `./build_deb.sh` the Ubuntu package, `./build_windows.sh` the Windows installer |
| [`word`](word/README.md) | Word add-in and its Windows installer |
| [`harness`](harness/README.md) | Four checkers run in a loop: LaTeX results, conversions, ease of use and appearance, functions |

Not in the repository: the models of the Word add-in's picture reader (90 MB; `word/README.id.md` tells where they come from) and the built installers.

The Word add-in is installed and run on Windows with a stand-in for Word at each change. Version 1.4.0 also ran in real Word (Microsoft 365). MathType is a trademark of Wiris; the name only describes format compatibility.

## Licence

Berumus is under the [MIT licence](LICENSE), copyright (c) 2026 Achmad Syahrul Choir. The parts of others in it (fonts, libraries, picture-reader models) keep their own licences: [Word](word/THIRD-PARTY.txt), [LibreOffice](libreoffice/licences).
