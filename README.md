# Berumus

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/berumus-logo-dark.svg">
  <img src="logo/berumus-logo.svg" alt="Berumus" height="72">
</picture>

[Bahasa Indonesia](README.id.md)

Equation editor for LibreOffice Writer (Linux and Windows) and Microsoft Word (Windows). It opens, edits and writes MathType equations, converts from and to LaTeX, MathML and Word equations, numbers equations, and reads them from pictures on your own computer.

## Which file do I install?

Install one file for each program you use.

| Your program | Download and install | Version |
|---|---|---|
| **Microsoft Word** 2019 or Microsoft 365 on Windows | [`Berumus-Word-Setup.exe`](https://github.com/madsyair/berumus/raw/download/Berumus-Word-Setup.exe) | 1.6.0 |
| **LibreOffice** on Windows | [`Berumus-LibreOffice-Setup.exe`](https://github.com/madsyair/berumus/raw/download/Berumus-LibreOffice-Setup.exe) | 0.7.0 |
| **LibreOffice** on Ubuntu or Debian | [`berumus-libreoffice_0.7.0_all.deb`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice_0.7.0_all.deb) | 0.7.0 |
| LibreOffice from Snap, Flatpak or the Microsoft Store | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice.oxt) | 0.7.0 |

If you use both Word and LibreOffice, install both. You need no other file of this repository.

## Install

- **Windows (`.exe`)**: close Word or LibreOffice and run the file. If "Windows protected your PC" appears, choose **More info**, then **Run anyway**. The program then has a **Berumus** tab or menu.
- **Ubuntu or Debian (`.deb`)**: close LibreOffice and run this in the download folder:

      sudo apt install ./berumus-libreoffice_0.7.0_all.deb

- **`.oxt`**: in LibreOffice choose **Tools > Extension Manager > Add**, pick the file, and restart LibreOffice.

A new version replaces the installed one, also FormulaInk (the earlier name of Berumus). There is no need to uninstall first.

## Uninstall

| Installed | How to remove it |
|---|---|
| Berumus for Word | Close Word, open **Settings > Apps > Installed apps** in Windows, choose **Berumus**, then **Uninstall** |
| Berumus for LibreOffice on Windows | Close LibreOffice, open **Settings > Apps > Installed apps**, choose **Berumus for LibreOffice**, then **Uninstall** |
| Ubuntu or Debian package | `sudo apt remove berumus-libreoffice` |
| `.oxt` file | **Tools > Extension Manager**, choose **Berumus**, then **Remove** |

Equations in your documents stay. Removing Berumus from Word also deletes its settings and favourites; the math fonts it installed remain.

## Older versions

Older versions are kept in the folder [`versi-lama`](https://github.com/madsyair/berumus/tree/download/versi-lama). To go back to one, uninstall the current version first.

## Source code

| Folder | Contents |
|---|---|
| [`core`](core/README.md) | The Rust library both add-ins share: conversion and typesetting. Ready builds are in `core/dist` |
| [`libreoffice`](libreoffice/README.md) | LibreOffice extension. `./build.sh` makes the `.oxt`, `./build_deb.sh` the Ubuntu package, `./build_windows.sh` the Windows installer |
| [`word`](word/README.md) | Word add-in and its Windows installer |
| [`harness`](harness/README.md) | Four checkers run in a loop: LaTeX results, conversions, ease of use and appearance, functions |

Not in the repository: the models of the Word add-in's picture reader (90 MB; `word/README.id.md` tells where they come from). The built installers are on the branch [`download`](https://github.com/madsyair/berumus/tree/download).

The Word add-in is installed and run on Windows with a stand-in for Word at each change. Version 1.4.0 also ran in real Word (Microsoft 365). MathType is a trademark of Wiris; the name only describes format compatibility.

## Licence

Berumus is under the [MIT licence](LICENSE), copyright (c) 2026 Achmad Syahrul Choir. The parts of others in it (fonts, libraries, picture-reader models) keep their own licences: [Word](word/THIRD-PARTY.txt), [LibreOffice](libreoffice/licences).
