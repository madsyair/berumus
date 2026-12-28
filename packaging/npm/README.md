# Berumus

Equation editor for Microsoft Word (Windows, and a trial version for the Mac) and LibreOffice Writer (Windows, Linux and Mac). It opens, edits and writes equation objects, and converts from and to LaTeX, MathML and Word equations.

This package is a small command that downloads the installer from the [GitHub releases](https://github.com/madsyair/berumus/releases), checks its SHA-256 and runs it. It needs Node.js 18 or later. Close Word or LibreOffice first.

    npx berumus install word
    npx berumus install libreoffice

To remove it: `npx berumus uninstall word` or `npx berumus uninstall libreoffice`. To get a newer version later: `npx berumus@latest install word`.

Without Node.js, download the [installer](https://github.com/madsyair/berumus#which-file-do-i-install) instead; it is the same program. The Windows files have no digital signature yet, so [Smart App Control](https://github.com/madsyair/berumus#if-windows-blocks-the-installation-smart-app-control) can block them, also through npm.

## Bahasa Indonesia

Editor persamaan untuk Microsoft Word dan LibreOffice Writer. Paket ini mengunduh pemasang dari rilis GitHub, memeriksa SHA-256-nya, lalu menjalankannya. Diperlukan Node.js 18 atau yang lebih baru. Tutup Word atau LibreOffice lebih dahulu, lalu jalankan salah satu perintah di atas. Untuk menghapus, ganti `install` dengan `uninstall`.

[Petunjuk lengkap](https://github.com/madsyair/berumus/blob/main/README.id.md)

MIT licence. Equation objects use the format of MathType, so MathType can open them. MathType is a trademark of Wiris; the name only describes format compatibility.
