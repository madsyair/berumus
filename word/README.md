# FormulaInk

Equation editor add-in for Word 2019 and Microsoft 365 on Windows. English by default; switch to Indonesian with EN/ID at the top right of the pane.

## Install

1. Close Word and run `FormulaInk-Word-Setup.exe`. No administrator rights needed.
2. If "Windows protected your PC" appears, choose **More info**, then **Run anyway**. The installer has no digital signature.
3. Windows asks whether to install a certificate for `localhost`. Choose **Yes**: Word only loads add-ins over a secure connection, and the certificate is valid on your computer only.
4. In Word, look for the **FormulaInk** group on the **Insert** tab. If it is missing, choose **Home > Add-ins > More Add-ins > Developer Add-ins**.

Word needs internet access when the pane opens, because the Office library comes from Microsoft. Documents and pictures are not sent anywhere.

Uninstall from **Settings > Apps**. The maths fonts stay installed.

An installed older version, named "Equations for Word", is replaced.

MathType is a trademark of Wiris, Word of Microsoft. FormulaInk is not made or endorsed by them; the name MathType only describes format compatibility.

## Limits

- Not yet tested in real Word or MathType.
- The picture reader takes some seconds (about 4 to 15) and is still often wrong on matrices, cases and accents. Compare its result with the picture.
- With a very old pane engine in Word 2019 the editor is a LaTeX box with a preview. Installing the Microsoft WebView2 Runtime turns on editing in place.
- Cambria Math and other fonts of your own apply to Word equations only. MathType objects use the fonts that come with the add-in; symbols missing there are drawn with STIX Two.
- Not for Word on Android, Mac or the web.

Usage and `$…$` to `[tex]…[/tex]` conversion are described in `README.id.md`.
