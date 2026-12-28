# Berumus for LibreOffice

[Bahasa Indonesia](README.id.md)

A LibreOffice Writer extension that makes, opens and edits equations compatible with MathType. Equations are typeset by the rules of LaTeX. Built from the published MTEF format specification, without taking the MathType program apart.

## Install on Ubuntu

1. Close all LibreOffice windows.
2. If you installed an earlier version with "mathtype" or "rumuspad" in its file name, remove it first; otherwise the old version may stay in use:

       unopkg remove org.mtmath.libreoffice

   A message that it is not installed does no harm. An earlier `.deb`, also one named FormulaInk, is replaced by itself.

3. Double-click `berumus-libreoffice_0.14.0_all.deb` and choose Install, or run this in the download folder:

       sudo apt install ./berumus-libreoffice_0.14.0_all.deb

4. Open Writer. The menu bar has a **Berumus** menu.

To remove it: `sudo apt remove berumus-libreoffice`.

LibreOffice from Snap, Flatpak or libreoffice.org does not read this package. Use `berumus-libreoffice.oxt` with Tools > Extension Manager > Add.

## Install on Windows

1. Install LibreOffice 7.4 or later if you do not have it, and close it.
2. Run `Berumus-LibreOffice-Setup.exe`. It needs no administrator rights. Windows may warn about an unknown publisher, because the installer is not signed; choose More info, then Run anyway.
3. Open Writer. The menu bar has a **Berumus** menu.

To remove it: Settings > Apps > Berumus for LibreOffice. If the installer cannot find LibreOffice, for example the one from the Microsoft Store, add `berumus-libreoffice.oxt` with Tools > Extensions > Add.

The installer and the extension are for Intel/AMD and for ARM (LibreOffice for ARM as well as the one for Intel/AMD).

This is not the Word add-in, which has its own installer. Both can be installed together.

## Install on the Mac

1. Open LibreOffice (7.4 or later, for Apple silicon or Intel) and choose **Tools > Extension Manager > Add**.
2. Pick `berumus-libreoffice.oxt`, then quit LibreOffice with Command+Q and open it again. Writer has a **Berumus** menu.

To remove it: the same window, **Berumus**, **Remove**.

On the Mac, Alt in the shortcuts with Q is Option, and Ctrl+Alt+Q is Control+Option+Q. Do not use Command with Q: Command+Q ends LibreOffice, and with Shift it logs you out.

## Language

The interface is in English. For Indonesian choose **Berumus > Bahasa Indonesia**. Dialogs change at once, the menu when LibreOffice is restarted.

## The Berumus menu

| Menu | Use |
|---|---|
| Equation editor | Make an equation, or edit the selected one. Double-clicking an equation opens it too. |
| Insert equation | In the line (Ctrl+Alt+Q), on its own line (Alt+Q), numbered at the right (Alt+Shift+Q) or at the left (Ctrl+Alt+Shift+Q), or as a LibreOffice Math formula. |
| Equation from a picture | Reads an equation from the clipboard, a file or the selected picture and opens it in the editor for checking. |
| Format equations | Changes the look, size and colour of one equation or all. |
| Switch between equation and LaTeX | Alt+Shift+T on an equation or on LaTeX text. |
| Next / Previous equation | Jumps between equations. |
| Equation numbers | Numbers equations; continuous (1), by chapter (2.1) or by section (2.3.1); chapter and section numbers of your own from the cursor on; references to an equation found by number or LaTeX. |
| Convert | Equation objects to editable equations, LaTeX (`$…$`, `$$…$$`, `\(…\)`, `\[…\]`, `[tex]…[/tex]`) to equations, and equations to LaTeX. Also equations or LaTeX to LibreOffice Math formulas, and LibreOffice Math to Berumus equations: the selected one, or all when none is selected. |
| Save | DOCX copy with equation objects or Word equations; SVG, PNG, WMF, LaTeX or MathML files. |
| Settings | What LaTeX becomes (equation objects of Berumus or LibreOffice Math formulas), which equations **Equations to LaTeX** changes (all, or only one kind), and how LaTeX is marked: `$…$`, `$$…$$`, `\(…\)` or `[tex]…[/tex]`. |

### Keyboard shortcuts

Hold **Ctrl+Alt+Shift** on Windows and Linux, or **Command+Option+Shift** on the Mac, and press the letter. The letters are the same as in Word.

| Letter | Command |
|---|---|
| N | New equation in the line |
| E | Equation editor |
| T | Switch between equation and LaTeX |
| J / B | Next / previous equation |
| K | Format equations |
| Z | Equation from the picture on the clipboard |
| G / A | Number this equation / all |
| F | Insert equation reference |
| M | Format numbers |
| Y | Set chapter and section number |
| U | Update numbers |
| I | Equation objects to editable equations |
| L | LaTeX to equations |
| X | Equations to LaTeX |
| D / W | DOCX copy with equation objects / Word equations |
| P | Equations as files |
| O | Settings |
| H | About Berumus |

The shortcuts with Q and Alt+Shift+T in the menu table above stay. Shortcuts can be changed in **Tools > Customize > Keyboard**.

## Looks

- **LaTeX**: Latin Modern. This is the default.
- **Times**: STIX Two.
- **Word**: Cambria Math, if that font is installed; otherwise STIX Two.
- **LibreOffice Math formula**: LibreOffice's own formula objects.

The first three are vector pictures that carry their LaTeX, so they stay sharp in PDF and can be edited again.

## Editor

Symbol palette, symbol search, matrices of any size, colour, and a page "My equations" for the ones you use often. Copies as LaTeX, MathML or AsciiMath; Paste takes LaTeX and MathML. Open and Save MathType read and write `.wmf` or `.bin` files.

## Equations from pictures

The recogniser runs on your own computer; pictures are not sent anywhere. At first use the extension asks to download about 250 MB from github.com and pypi.org. It brings its own copy of Python: on Ubuntu and the Mac from github.com, on Windows from nuget.org. Windows must be 64-bit, and an Apple silicon Mac needs macOS 14 or later.

Of 144 clean test pictures (18 equations, two fonts, four resolutions) 126 were read exactly. Matrices and case distinctions are often misread. Handwriting has not been tested. Always compare the result with the picture before inserting it.

## Limits

- Tested at each change (`.github/workflows/libreoffice.yml`) with LibreOffice 24.2 on Ubuntu 24.04 and LibreOffice 26.8 on Windows, both on Intel/AMD and ARM, and LibreOffice 26.8 on macOS 15, Apple silicon and Intel: installing, converting LaTeX in a document, equation objects, DOCX, PDF and the picture reader. The windows of the extension were not looked at on Windows and the Mac. Not tested in the real MathType or Word.
- Equations are typed in the source box with a live preview, not directly on the picture.
- Works in Writer only.
- With the look "LibreOffice Math formula", LibreOffice 24.2 itself can stop on a rare long formula (a memory fault in its Math module; about one random long formula in thousands). The other looks do not use that module.
- Save as `.odt` or `.docx`. In `.doc` and `.rtf` files LibreOffice keeps equations as pictures only; after saving one, Berumus says so and offers an `.odt` copy.
- When Word or MathType left only the picture of an equation, **Convert > Equation objects to editable equations** makes it an equation again, as long as the picture is the original one.
- Equation objects that are not converted look slightly blurred in LibreOffice and in PDF. Convert them before exporting to PDF.
- Chapters are headings of level 1 and sections of level 2 (styles Heading 1 and 2). After moving equations or headings, choose **Update numbers**. In documents numbered by chapter with version 0.6 or older, the numbers no longer follow by themselves once they have been updated with this version.
- To send a document to Word users, use the **Save** menu. The ordinary Save to DOCX writes equations as pictures.

## Names

Berumus is an independent project, not made or endorsed by the owners of MathType, Mathpix, Microsoft Word or LibreOffice. Those names belong to their owners and appear here only to say which files and programs Berumus works with.

## Build

Step by step, with the Rust library: [BUILDING.md](../BUILDING.md).

    ./build.sh berumus-libreoffice.oxt
    ./build_deb.sh
    ./build_windows.sh      # needs NSIS
    python3 -m unittest discover -s tests

Reading, writing and drawing equations is done by a Rust library shared with the Word add-in (`pythonpath/mtmath/lib`, for Linux, Windows and the Mac, on Intel/AMD and ARM). On other systems the Python modules in the same folder do the work; they do not know size commands such as `\large` and read equation objects of MathType 3 less exactly, and Cambria Math then also needs `python3-fonttools`. To try them: `BERUMUS_CORE=python soffice`.

Berumus is under the MIT licence, copyright (c) 2026 Achmad Syahrul Choir. Its text and the licences of the fonts, the library and the recogniser are in the folder `licences`.
