# Berumus

Equation editor add-in for Word 2019 and Microsoft 365 on Windows. English by default; switch to Indonesian with EN/ID at the top right of the pane.

## Install

1. Close Word and run `Berumus-Word-Setup.exe`. No administrator rights needed.
2. If "Windows protected your PC" appears, choose **More info**, then **Run anyway**. The installer has no digital signature.
3. If version 1.3.0 or older was installed, Windows may ask whether to delete its `localhost` certificate. Choose **Yes**; it is no longer used.
4. Open Word and choose the **Berumus** tab, beside **Insert**.

Berumus is a COM add-in, like MathType. It works without internet, and documents and pictures stay on your computer. The editor needs the Microsoft Edge WebView2 Runtime, which Windows 11 and Microsoft 365 bring along; the installer tells you if it is missing.

If the tab is missing, open **Berumus** from the Start menu. It switches the add-in on, opens Word, and says what is wrong if that fails (`register/Activation.cs`). By hand: open **File > Options > Add-ins**, choose **COM Add-ins** under **Manage**, then **Go**, and tick **Berumus**. If it is listed as disabled, choose **Disabled Items** there. Details for a report are in `%LOCALAPPDATA%\Berumus\log.txt`.

Uninstall from **Settings > Apps**. The maths fonts stay installed.

FormulaInk (the earlier name of Berumus) and "Equations for Word" are removed by this installer. Your language and favourites move along, and equations made with them stay editable.

MathType is a trademark of Wiris, Word of Microsoft. Berumus is not made or endorsed by them; the name MathType only describes format compatibility.

## Limits

- Installation, the tab and the pane are tested on Windows with a stand-in for Word (`.github/workflows/word-addin.yml`). In real Word (Microsoft 365) the tab, the pane and inserting work; MathType 7 opens the objects. The rest is not yet tested there.
- The picture reader takes some seconds (about 4 to 15) and is still often wrong on matrices, cases and accents. Compare its result with the picture.
- Double-clicking an equation object opens it in Berumus if MathType is not installed (Windows). If it is, MathType opens it; **Edit equation** always uses Berumus.
- New equations are saved as equation objects unless you choose **Word equation** under **Save as**.
- Cambria Math and other fonts of your own apply to Word equations only. Equation objects use the fonts that come with the add-in; symbols missing there are drawn with STIX Two.
- Not for Word on Android or the web. Word on the Mac has a version of its own, see below.
- On Windows for ARM the same installer is used; it is tested there with the stand-in for Word.

## Equations that became pictures

Word can lose the object behind an equation and keep only its picture, for example after recovering a document. Equation objects made by MathType have this problem too, and Wiris [advises switching off AutoRecover](https://docs.wiris.com/en_US/equations-have-become-non-editable-pictures-in-microsoft-word). Berumus keeps the equation inside the picture as well:

- **Convert > Pictures back to equations** makes equation objects of all such pictures, in a copy of the document. It also reads original MathType pictures and pictures made by Berumus for LibreOffice.
- For a single one, select the picture and choose **Edit selected equation**.
- It does not work for pictures that another program has redrawn, such as screenshots or PNG copies. Word equations have no picture, so this cannot happen to them.

## Equation numbers and references

- **Refer to equation** (Berumus tab): put the cursor in the text, find the equation by number or LaTeX, and click it.
- **Number format**: continuous (1, 2, 3), by chapter (2.1) or by section (2.3.1). It holds at once for all numbers and references in the document.
- Chapters are the paragraphs with the style Heading 1, sections those with Heading 2. Their own numbers are used, such as 2 for "BAB II"; headings without numbers are counted.
- To set a chapter or section number yourself, put the cursor where it begins, type the number and choose **Set here**.
- After moving equations or headings, choose **Update numbers**.

## Keyboard shortcuts

Hold **Ctrl+Alt+Shift** on Windows, or **Command+Option+Shift** on the Mac, and press the letter. The tooltips of the buttons and **Settings** show them too.

| Letter | Command |
|---|---|
| N | New equation |
| E | Edit the selected equation |
| T | LaTeX to equation and back |
| L | All LaTeX to equations |
| F | Refer to an equation |
| M | Number format |
| U | Update numbers |
| B | Previous equation |
| J | Next equation |
| C | Convert document |
| O | Settings |
| H | About Berumus |

On Windows, **Alt**, then **E**, then the letter also works, one key after the other. If Word, MathType or you already use one of these combinations in Word, it keeps its old meaning. Use the left Alt key. On the Mac this needs Word 16.88 or later; whoever added Berumus before version 1.10.0 runs the command in Terminal once more.

## LaTeX back to equations

- One formula: put the cursor in LaTeX such as `$x^2$` and choose **LaTeX / equation**. The same button turns a selected equation into LaTeX.
- The whole text or the selection: **All LaTeX to equations**. It changes the document itself, in one step to undo. It follows the choices below.
- Marks: `$…$`, `$$…$$`, `\(…\)`, `\[…\]` and `[tex]…[/tex]`, each within one paragraph. For LaTeX in footnotes, headers and text boxes select it first, or use **LaTeX to equations** in the Convert tab, which makes a copy.

### Which kind of equation

**Settings > LaTeX and equations** keeps these choices:

- **LaTeX becomes**: Word equations or equation objects. This holds for one formula, the whole text and converted copies.
- **Turn into LaTeX**: all equations, only Word equations or only equation objects. This holds for **Equations to LaTeX** in the Convert tab; an equation you select yourself can always be turned into LaTeX.
- **Write LaTeX as**: `$…$` with `\[…\]`, `$…$` with `$$…$$`, `\(…\)` with `\[…\]`, or `[tex]…[/tex]`.

Usage and `$…$` to `[tex]…[/tex]` conversion are described in `README.id.md`.

## Word on the Mac

Word on the Mac takes no COM add-ins. There the same pane is a web add-in: `src/office.js` answers the pane through Office.js, `mac/manifest.xml` makes the tab, and `node build.mjs` writes everything to `web-mac`, which is published with GitHub Pages (branch `gh-pages`, folder `word-mac`). How to install it is in the [main README](../README.md#word-on-the-mac).

It is tested with a stand-in for Word (`test/office.mjs`, `test/mac.mjs` in Safari's engine), not yet in real Word for the Mac. Differences from Windows:

- The pane needs the internet. The picture reader downloads about 100 MB from the same place at first use.
- Word cannot select an equation for an add-in: **Next equation** puts the cursor in front of its paragraph. To edit an equation within a line, select it first.
- Undo may take several steps.
- The tab follows the language of Word, not that of the pane.

## Licence

Berumus is under the [MIT licence](../LICENSE), copyright (c) 2026 Achmad Syahrul Choir. The parts of others in it (fonts, libraries, picture-reader models) keep their own licences: [THIRD-PARTY.txt](THIRD-PARTY.txt).
