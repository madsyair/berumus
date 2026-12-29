# Berumus

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/berumus-logo-dark.svg">
  <img src="logo/berumus-logo.svg" alt="Berumus" height="72">
</picture>

[![Downloads of all versions](https://img.shields.io/github/downloads/madsyair/berumus/total?label=downloads&color=blue)](https://github.com/madsyair/berumus/tree/statistics)

[Bahasa Indonesia](README.id.md)

Equation editor for LibreOffice Writer (Linux, Windows and Mac) and Microsoft Word (Windows, and a trial version for the Mac). It opens, edits and writes equation objects, converts from and to LaTeX, MathML and Word equations, numbers equations, and reads them from pictures on your own computer.

**[Download and install](#which-file-do-i-install)** · Free, MIT licence · In English and Indonesian

<img src="docs/images/latex-en.png" alt="A document before and after: LaTeX in the text has become equations, and the displayed ones are numbered" width="560">

## What you can do with it

- **Open old equations**: edit equation objects made by MathType or Equation Editor 3.0 without having those programs.
- **Use LaTeX in Word and Writer**: turn `$x^2$` into an equation and back, one formula or the whole document, also for `[tex]…[/tex]`.
- **Number equations**: continuous, by chapter or by section, with references. After moving equations, one button updates them all.
- **Convert whole documents** between Word equations, equation objects and LaTeX.
- **Click or type**: buttons for structures and symbols beside a LaTeX field with a preview.
- **Read equations from pictures** on your own computer, without sending them anywhere. Check the result; matrices, cases and accents are still often wrong.

| Word | LibreOffice |
|---|---|
| <img src="docs/images/word-en.png" alt="The Berumus pane for Word: the editor and the Convert tab" width="440"> | <img src="docs/images/libreoffice-en.png" alt="The Berumus equation editor in LibreOffice" width="400"> |

## Which file do I install?

Install one file for each program you use.

| Your program | Download and install | Version |
|---|---|---|
| **Microsoft Word** 2019 or Microsoft 365 on Windows, Intel/AMD or ARM | [`Berumus-Word-Setup.exe`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-Word-Setup.exe) | 1.12.2 |
| **Microsoft Word** on the Mac (trial version) | No file: one [command in Terminal](#word-on-the-mac) | 1.12.2 |
| **LibreOffice** on Windows, Intel/AMD or ARM | [`Berumus-LibreOffice-Setup.exe`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-LibreOffice-Setup.exe) | 0.14.1 |
| **LibreOffice** on Ubuntu or Debian, Intel/AMD or ARM | [`berumus-libreoffice_0.14.1_all.deb`](https://github.com/madsyair/berumus/releases/latest/download/berumus-libreoffice_0.14.1_all.deb) | 0.14.1 |
| **LibreOffice** on the Mac, Apple silicon or Intel | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/releases/latest/download/berumus-libreoffice.oxt) | 0.14.1 |
| LibreOffice from Snap, Flatpak or the Microsoft Store | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/releases/latest/download/berumus-libreoffice.oxt) | 0.14.1 |

If you use both Word and LibreOffice, install both. The same file serves both kinds of processor; Berumus picks the right part itself. You need no other file of this repository.

For Windows there are also MSI packages, for those who prefer them or install on many computers: [`Berumus-Word.msi`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-Word.msi) and [`Berumus-LibreOffice.msi`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-LibreOffice.msi). They contain the same as the `.exe` files; take one or the other, not both. The one for LibreOffice needs 64-bit Windows. All files of a version are on its [release page](https://github.com/madsyair/berumus/releases/latest).

## Install

- **Windows (`.exe`)**: close Word or LibreOffice and run the file. If "Windows protected your PC" appears, choose **More info**, then **Run anyway**. The program then has a **Berumus** tab or menu.
- **Windows (`.msi`)**: the same, with its windows in English only. It replaces a version installed by the `.exe` and keeps your settings. To go back to the `.exe`, uninstall the MSI version first. It installs for the current user, without administrator rights; silently with `msiexec /i Berumus-Word.msi /qn`. Windows may warn about it as well.
- **Ubuntu or Debian (`.deb`)**: close LibreOffice and run this in the download folder:

      sudo apt install ./berumus-libreoffice_0.14.1_all.deb

- **`.oxt`**: in LibreOffice choose **Tools > Extension Manager > Add**, pick the file, and restart LibreOffice. On the Mac, quit it with Command+Q before you open it again.

A new version replaces the installed one, also FormulaInk (the earlier name of Berumus). There is no need to uninstall first.

### If Windows blocks the installation (Smart App Control)

Berumus has no digital signature yet. In Windows 11, **Smart App Control** can block such programs entirely, without a **Run anyway** button. Windows has [no exception for a single program](<https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003>), so Berumus then only works with Smart App Control off:

1. Install the latest Windows updates first. With them Smart App Control can be turned on again later; older versions of Windows 11 need a reinstallation of Windows for that.
2. Open **Windows Security > App & browser control > Smart App Control settings** and choose **Off**.
3. Run the Berumus installer again.

This lowers the protection against all unknown programs, not only for Berumus, so leave the other protections of Windows Security on. If you turn Smart App Control on again, Windows may block Berumus again. Do not turn it off if the message names a virus, or if the file does not come from this repository. On a computer of your office or campus, ask its administrator first.

### Word on the Mac

This version is new and has not been tried in real Word for the Mac yet, only with a stand-in. It needs Microsoft 365 or Word 2021 or later, version 16.64 or later for all functions, and the internet: Word loads the pane from `madsyair.github.io`. Documents stay on your Mac.

1. Open Word once, then quit it (Command+Q).
2. Open **Terminal** and run this. If macOS asks whether Terminal may access data of other apps, allow it.

       curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh | sh

3. Open Word and a document, then choose **Home > Add-ins > Berumus**. After that the **Berumus** tab is on the ribbon.

By hand: save [`manifest.xml`](https://madsyair.github.io/berumus/word-mac/manifest.xml) as `berumus.xml` in the folder `~/Library/Containers/com.microsoft.Word/Data/Documents/wef` (Finder: Shift+Command+G; make `wef` if it is missing).

## If the Berumus tab does not appear in Word

Install the current version first. Up to 1.7.2, Berumus could not start in Word if your folder under `C:\Users` has a space or an accented letter in its name.

1. Open **Berumus** from the Windows Start menu, instead of Word. It switches the add-in on again if Word has switched it off, opens Word, and looks whether Berumus runs.
2. If Berumus cannot start, a message names the reason where it is known, for example a security setting of Word that forbids add-ins. It also offers a report, `%LOCALAPPDATA%\Berumus\check.txt`, that you can add to a [question](https://github.com/madsyair/berumus/issues). Read it before you send it: it contains file paths, which can include your Windows user name, and the names of the other Word add-ins.

Install Berumus with a double click, not with **Run as administrator**, and do not open Word as administrator: Windows hides add-ins that belong to one user from such programs. Berumus does not work in Word on the web.

## Uninstall

| Installed | How to remove it |
|---|---|
| Berumus for Word on Windows | Close Word, open **Settings > Apps > Installed apps** in Windows, choose **Berumus**, then **Uninstall** |
| Berumus for LibreOffice on Windows | Close LibreOffice, open **Settings > Apps > Installed apps**, choose **Berumus for LibreOffice**, then **Uninstall** |
| Berumus for Word on the Mac | `curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh \| sh -s remove`, then quit Word and open it again |
| Ubuntu or Debian package | `sudo apt remove berumus-libreoffice` |
| `.oxt` file | **Tools > Extension Manager**, choose **Berumus**, then **Remove** |

Equations in your documents stay. Removing Berumus from Word also deletes its settings and favourites; the math fonts it installed remain.

## Older versions

Older versions are kept on the [releases page](https://github.com/madsyair/berumus/releases) and, up to Word 1.7.0 and LibreOffice 0.9.0, in the folder [`versi-lama`](https://github.com/madsyair/berumus/tree/download/versi-lama). To go back to one, uninstall the current version first.

## Source code

To build and install Berumus yourself, including the Rust core, follow [BUILDING.md](BUILDING.md).

| Folder | Contents |
|---|---|
| [`core`](core/README.md) | The Rust library both add-ins share: conversion and typesetting. Ready builds are in `core/dist` |
| [`libreoffice`](libreoffice/README.md) | LibreOffice extension. `./build.sh` makes the `.oxt`, `./build_deb.sh` the Ubuntu package, `./build_windows.sh` the Windows installer |
| [`word`](word/README.md) | Word add-in, its Windows installer, and the version for the Mac (`mac`) |
| [`harness`](harness/README.md) | Four checkers run in a loop: LaTeX results, conversions, ease of use and appearance, functions |
| [`packaging`](packaging/README.md) | Installation through npm and winget; prepared, not published yet |

Not in the repository: the models of the Word add-in's picture reader (90 MB); `word/setup/get-models.sh` fetches them. GitHub builds and tests all installers from this source (`.github/workflows/installers.yml`) and publishes them as a [release](https://github.com/madsyair/berumus/releases).

The Word add-in is installed and run on Windows with a stand-in for Word at each change, on Intel/AMD and on ARM. The LibreOffice extension runs in real LibreOffice on Ubuntu and Windows (Intel/AMD and ARM) and on the Mac (Apple silicon and Intel) at each change. The author also uses it in real Word (Microsoft 365 on Windows). Equation objects use the format of MathType, so MathType can open them. MathType is a trademark of Wiris; the name only describes format compatibility.

## Licence

Berumus is under the [MIT licence](LICENSE), copyright (c) 2026 Achmad Syahrul Choir. The parts of others in it (fonts, libraries, picture-reader models) keep their own licences: [Word](word/THIRD-PARTY.txt), [LibreOffice](libreoffice/licences).
