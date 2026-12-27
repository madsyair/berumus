"""Interface language: English by default, Indonesian when the user picks it."""
import os

LANGUAGES = ("en", "id")
_current = "en"

INDONESIAN = {
    # menu
    "Equation editor…": "Editor persamaan…",
    "Insert equation": "Sisipkan persamaan",
    "In the line of text…": "Di dalam baris teks…",
    "On its own line…": "Di baris sendiri…",
    "Number at the right…": "Bernomor di kanan…",
    "Number at the left…": "Bernomor di kiri…",
    "Equation from a picture": "Persamaan dari gambar",
    "Picture on the clipboard…": "Gambar di papan klip…",
    "Picture file…": "Berkas gambar…",
    "The selected picture…": "Gambar yang dipilih…",
    "Remove the recogniser from this computer…": "Hapus pengenal dari komputer ini…",
    "Format equations…": "Format persamaan…",
    "Switch between equation and LaTeX": "Bolak-balik persamaan dan LaTeX",
    "Next equation": "Persamaan berikutnya",
    "Previous equation": "Persamaan sebelumnya",
    "Equation numbers": "Nomor persamaan",
    "Format numbers…": "Format nomor…",
    "Update numbers": "Perbarui nomor",
    "Convert": "Konversi",
    "Equation objects to editable equations": "Objek persamaan ke persamaan yang bisa diedit",
    "LaTeX ($…$) to equations": "LaTeX ($…$) ke persamaan",
    "Equations to LaTeX": "Persamaan ke LaTeX",
    "Settings…": "Setelan…",
    "Berumus Settings": "Setelan Berumus",
    "LaTeX becomes:": "LaTeX menjadi:",
    "Equation object (Berumus)": "Objek persamaan (Berumus)",
    "Turn into LaTeX:": "Diubah ke LaTeX:",
    "All equations": "Semua persamaan",
    "Only equation objects": "Hanya objek persamaan",
    "Only LibreOffice Math formulas": "Hanya rumus LibreOffice Math",
    "Write LaTeX as:": "Ditulis sebagai:",
    "For LaTeX between marks such as $…$ or [tex]…[/tex] in the document.":
        "Untuk LaTeX di antara tanda seperti $…$ atau [tex]…[/tex] di dokumen.",
    "Other equations stay as they are. Switching a selected equation to LaTeX always "
    "works, whatever its kind.":
        "Persamaan jenis lain tidak diubah. Persamaan yang Anda pilih selalu bisa diubah ke "
        "LaTeX, apa pun jenisnya.",
    "Save": "Simpan",
    "DOCX copy with MathType equations…": "Salinan DOCX dengan persamaan MathType…",
    "DOCX copy with Word equations…": "Salinan DOCX dengan persamaan Word…",
    "Equations as picture or LaTeX files…": "Persamaan sebagai berkas gambar atau LaTeX…",
    "Number this equation": "Beri nomor persamaan ini",
    "Number all display equations": "Beri nomor semua persamaan yang berdiri sendiri",
    "Insert equation reference…": "Sisipkan rujukan persamaan…",
    "About Berumus…": "Tentang Berumus…",
    "About Berumus": "Tentang Berumus",
    "Equation editor for Word and LibreOffice. It opens and writes MathType equations, "
    "converts from and to LaTeX, and numbers equations.":
        "Editor persamaan untuk Word dan LibreOffice. Berumus membuka dan menulis persamaan "
        "MathType, mengonversi dari dan ke LaTeX, serta memberi nomor persamaan.",
    "Download and new versions: github.com/madsyair/berumus":
        "Unduhan dan versi baru: github.com/madsyair/berumus",
    "Guide, help and source code": "Petunjuk, bantuan, dan kode sumber",
    "Free software under the MIT licence: you may use, change and share it.":
        "Perangkat lunak bebas berlisensi MIT: boleh dipakai, diubah, dan dibagikan.",
    "MathType is a trademark of Wiris, Word of Microsoft. Berumus is not made or "
    "supported by them. Parts made by others have licences of their own.":
        "MathType adalah merek dagang Wiris, Word merek dagang Microsoft. Berumus bukan buatan "
        "mereka dan tidak didukung oleh mereka. Bagian buatan pihak lain memiliki lisensi sendiri.",
    "Text of the licence": "Teks lisensi",
    "Close": "Tutup",
    "Bahasa Indonesia": "English",       # the entry names the other language
    # messages of the menu commands
    "Open a Writer document first.": "Buka dokumen Writer terlebih dahulu.",
    "An error occurred:": "Terjadi kesalahan:",
    "Differences in appearance:": "Perbedaan tampilan:",
    "%d could not be converted and were left as they are:":
        "%d tidak dapat dikonversi dan dibiarkan:",
    "There are no MathType equations in this document.":
        "Tidak ada persamaan MathType di dokumen ini.",
    "MathType equations converted: %d.": "%d persamaan MathType dikonversi.",
    "document": "dokumen",
    "Choose another name; the open document will not be overwritten.":
        "Pilih nama lain; dokumen yang sedang dibuka tidak ditimpa.",
    "Equations saved as equation objects: %d\n%s":
        "%d persamaan disimpan sebagai objek persamaan di\n%s",
    "There is no LaTeX between $…$, $$…$$, \\(…\\), \\[…\\] or [tex]…[/tex].":
        "Tidak ada LaTeX di antara $…$, $$…$$, \\(…\\), \\[…\\], atau [tex]…[/tex].",
    "As a LibreOffice Math formula…": "Sebagai rumus LibreOffice Math…",
    "Equations to LibreOffice Math": "Persamaan ke LibreOffice Math",
    "LibreOffice Math to Berumus equations": "LibreOffice Math ke persamaan Berumus",
    "LaTeX ($…$) to LibreOffice Math": "LaTeX ($…$) ke LibreOffice Math",
    "Convert equations": "Konversi persamaan",
    "Equations converted: %d.": "%d persamaan dikonversi.",
    "There are no equations to convert.": "Tidak ada persamaan yang perlu dikonversi.",
    "There are no LibreOffice Math formulas to convert.":
        "Tidak ada rumus LibreOffice Math yang perlu dikonversi.",
    "LaTeX formulas converted: %d.": "%d rumus LaTeX dikonversi.",
    "Equations turned into LaTeX text: %d.": "%d persamaan diubah menjadi teks LaTeX.",
    "The interface is now in English. The menu follows when LibreOffice is restarted.":
        "Tampilan sekarang berbahasa Indonesia. Menu ikut berubah setelah LibreOffice "
        "dibuka ulang.",
    # numbering
    "Select an equation, or put the cursor on its line.":
        "Pilih persamaannya, atau letakkan kursor di barisnya.",
    "This equation already has a number.": "Persamaan ini sudah bernomor.",
    "Only an equation on a line of its own can be numbered.":
        "Hanya persamaan yang berdiri sendiri di barisnya yang bisa diberi nomor.",
    "Equations numbered: %d.": "%d persamaan diberi nomor.",
    "There are no numbered equations yet.": "Belum ada persamaan yang bernomor.",
    "Put the cursor in the text first.": "Letakkan kursor di dalam teks dulu.",
    "Equation Reference": "Rujukan Persamaan",
    "Refer to equation:": "Rujuk ke persamaan:",
    # undo list
    "Number equation": "Beri nomor persamaan",
    "Number equations": "Beri nomor persamaan",
    "Equation reference": "Rujukan persamaan",
    "Equation": "Persamaan",
    "Convert MathType": "Konversi MathType",
    "In this file format %d equations become pictures that can no longer be edited. Save a copy as .odt too, in which they stay equations?":
        "Dalam format berkas ini %d persamaan menjadi gambar yang tidak bisa diedit lagi. Simpan juga salinan .odt, yang persamaannya tetap bisa diedit?",
    "In this file format %d equations become pictures that can no longer be edited.":
        "Dalam format berkas ini %d persamaan menjadi gambar yang tidak bisa diedit lagi.",
    "The copy was not saved: %s": "Salinannya tidak tersimpan: %s",
    "LaTeX to formulas": "LaTeX ke rumus",
    "Formulas to LaTeX": "Rumus ke LaTeX",
    # editor
    "Equation Editor": "Editor Persamaan",
    "Palette:": "Palet:",
    "Next empty box □": "Kotak □ berikutnya",
    "Open MathType…": "Buka MathType…",
    "Open a MathType .wmf file or an OLE object (.bin)":
        "Buka berkas .wmf MathType atau objek OLE .bin",
    "Save MathType…": "Simpan MathType…",
    "Save as a .wmf file that MathType can open": "Simpan sebagai .wmf yang bisa dibuka MathType",
    "Update": "Perbarui",
    "Insert": "Sisipkan",
    "Cancel": "Batal",
    "Note: %s": "Perhatian: %s",
    "Fix the formula first: %s": "Perbaiki rumus dulu: %s",
    "MathType picture (*.wmf)": "Gambar MathType (*.wmf)",
    "MathType equation (*.wmf, *.bin)": "Persamaan MathType (*.wmf, *.bin)",
    "equation.wmf": "persamaan.wmf",
    "The file cannot be read: %s": "Berkas tidak dapat dibaca: %s",
    "Cannot save: %s": "Tidak dapat disimpan: %s",
    "Saved: %s": "Tersimpan: %s",
    "The formula is still empty": "Rumus masih kosong",
    # look of equations
    "Format Equations": "Format Persamaan",
    "Format equations": "Format persamaan",
    "Look:": "Tampilan:",
    "LaTeX (Latin Modern)": "LaTeX (Latin Modern)",
    "Times (STIX Two)": "Times (STIX Two)",
    "Word (Cambria Math)": "Word (Cambria Math)",
    "LibreOffice Math formula": "Rumus LibreOffice Math",
    "Size (points):": "Ukuran (poin):",
    "Empty: the size of the text around it": "Kosong: mengikuti ukuran teks di sekitarnya",
    "Colour (RRGGBB):": "Warna (RRGGBB):",
    "The selected equation": "Persamaan yang dipilih",
    "All equations in the document": "Semua persamaan di dokumen",
    "Only equations made from now on": "Hanya persamaan yang dibuat sesudah ini",
    "Also use this look for new equations": "Pakai juga untuk persamaan baru",
    "Apply": "Terapkan",
    "Use a size from 4 to 96 and a colour such as 0000FF.":
        "Pakai ukuran 4 sampai 96 dan warna seperti 0000FF.",
    "Cambria Math (or python3-fonttools) is not installed; STIX Two is used instead.":
        "Cambria Math (atau python3-fonttools) belum terpasang; dipakai STIX Two.",
    "Equations changed: %d.": "%d persamaan diubah.",
    "The text kept with this equation is damaged.":
        "Teks yang disimpan bersama persamaan ini rusak.",
    "the text kept with this equation is damaged":
        "teks yang disimpan bersama persamaan ini rusak",
    "Select an equation, or put the cursor in LaTeX between $…$, $$…$$, \\(…\\) or \\[…\\].":
        "Pilih persamaan, atau letakkan kursor di LaTeX di antara $…$, $$…$$, \\(…\\) atau "
        "\\[…\\].",
    "There are no equations in this document.": "Tidak ada persamaan di dokumen ini.",
    # number format
    "Equation Numbers": "Nomor Persamaan",
    "Brackets:": "Kurung:",
    "Count:": "Urutan nomor:",
    "Continuous: 1, 2, 3": "Berlanjut: 1, 2, 3",
    "By chapter: 2.1, 2.2": "Per bab: 2.1, 2.2",
    "By section: 2.3.1, 2.3.2": "Per subbab: 2.3.1, 2.3.2",
    "Separator:": "Pemisah:",
    "Chapters are the paragraphs with the style Heading 1, sections those with Heading 2. Their "
    "own numbers are used, such as 2 for BAB II; without numbers they are counted.":
        "Bab diambil dari judul bergaya Heading 1, subbab dari Heading 2. Nomor judul itu "
        "dipakai, misalnya 2 untuk BAB II. Judul tanpa nomor dihitung urut.",
    "Chapter and Section Number": "Nomor Bab dan Subbab",
    "Set chapter and section number here…": "Atur nomor bab dan subbab di sini…",
    "Set chapter number": "Atur nomor bab",
    "For the equation numbers from the cursor on. Leave empty what should stay as it is.":
        "Untuk nomor persamaan mulai dari posisi kursor. Kosongkan yang tidak perlu diubah.",
    "Chapter": "Bab",
    "Section": "Subbab",
    "Chapter:": "Bab:",
    "Section:": "Subbab:",
    "Set in this document:": "Sudah diatur di dokumen ini:",
    "Go to": "Lihat",
    "Remove": "Hapus",
    "Set here": "Terapkan",
    "Type a number such as 3, or a letter such as A.":
        "Isi angka seperti 3, atau huruf seperti A.",
    "Put the cursor in the main text first.": "Letakkan kursor di teks utama dahulu.",
    "This document has no chapters yet. Give the chapter titles the style Heading 1, set a "
    "chapter number with \"Set chapter and section number here…\", or choose continuous numbers.":
        "Dokumen ini belum punya bab. Beri judul bab gaya Heading 1, isi nomor bab lewat "
        "\"Atur nomor bab dan subbab di sini…\", atau pilih urutan berlanjut.",
    "This document has no sections yet. Give their titles the style Heading 2, set a section "
    "number with \"Set chapter and section number here…\", or number by chapter.":
        "Dokumen ini belum punya subbab. Beri judul subbab gaya Heading 2, isi nomor subbab "
        "lewat \"Atur nomor bab dan subbab di sini…\", atau pilih urutan per bab.",
    "Find by number or LaTeX:": "Cari nomor atau LaTeX:",
    "Format equation numbers": "Format nomor persamaan",
    # export
    "Equations saved as Word equations: %d\n%s": "%d persamaan disimpan sebagai persamaan Word di\n%s",
    "Equations saved in %s: %d.": "Persamaan yang disimpan di %s: %d.",
    "Save Equations as Files": "Simpan Persamaan sebagai Berkas",
    "Folder:": "Folder:",
    "Choose…": "Pilih…",
    "Names:": "Nama:",
    "equation": "persamaan",
    "## becomes the number": "## diganti nomor",
    "WMF (opens in MathType)": "WMF (bisa dibuka MathType)",
    "This folder does not exist.": "Folder ini tidak ada.",
    "Write a file name without /.": "Tulis nama berkas tanpa /.",
    "Choose at least one kind of file.": "Pilih sedikitnya satu jenis berkas.",
    # equations from pictures
    "There is no picture on the clipboard. Take a screenshot of the equation and copy it first.":
        "Tidak ada gambar di papan klip. Ambil tangkapan layar persamaannya dan salin dulu.",
    "Pictures": "Gambar",
    "Select a picture in the document first.": "Pilih gambar di dokumen dulu.",
    "This is already an equation; double-click it to edit it.":
        "Ini sudah berupa persamaan; klik dua kali untuk mengeditnya.",
    "Reading equations from pictures needs a recogniser that runs on this computer; your "
    "pictures are not sent anywhere. It is downloaded once (about 250 MB, from %s).\n\n"
    "Download it now?":
        "Membaca persamaan dari gambar memerlukan pengenal yang berjalan di komputer ini; gambar "
        "Anda tidak dikirim ke mana pun. Pengenal diunduh sekali saja (sekitar 250 MB, dari "
        "%s).\n\nUnduh sekarang?",
    "Setting up the recogniser": "Menyiapkan pengenal",
    "Reading the equation…": "Membaca persamaan…",
    "The recogniser is not on this computer.": "Pengenal tidak ada di komputer ini.",
    "Remove the recogniser in %s?": "Hapus pengenal di %s?",
    "Preparing Python…": "Menyiapkan Python…",
    "Downloading the program parts…": "Mengunduh bagian program…",
    "Downloading the recogniser: %d MB": "Mengunduh pengenal: %d MB",
    "Trying it out…": "Mencoba…",
    "Ready.": "Siap.",
    "Cancelled.": "Dibatalkan.",
    "The download failed: %s": "Pengunduhan gagal: %s",
    "The downloaded file is damaged: %s": "Berkas yang diunduh rusak: %s",
    "No equation was found in this picture.": "Tidak ada persamaan yang ditemukan di gambar ini.",
    "One moment…": "Sebentar…",
    # editor
    "My equations": "Persamaan saya",
    "Search results": "Hasil pencarian",
    "Search for a symbol by name": "Cari simbol menurut nama LaTeX-nya",
    "Find": "Cari",
    "No symbol has this name.": "Tidak ada simbol dengan nama ini.",
    "Nothing here yet.": "Belum ada isinya.",
    "Matrix": "Matriks",
    "Rows × columns of a new matrix": "Baris × kolom matriks baru",
    "Write the size of the matrix like this: 3×4": "Tulis ukuran matriks seperti ini: 3×4",
    "Colour…": "Warna…",
    "Colour the selected part of the source": "Warnai bagian teks yang dipilih",
    "Select a complete part of the equation first.": "Pilih dulu bagian persamaan yang utuh.",
    "red": "merah",
    "blue": "biru",
    "green": "hijau",
    "orange": "jingga",
    "purple": "ungu",
    "brown": "cokelat",
    "teal": "hijau kebiruan",
    "magenta": "magenta",
    "gray": "abu-abu",
    "Add to my equations": "Tambah ke milik saya",
    "Remove from my equations": "Hapus dari milik saya",
    "Click the equation to remove.": "Klik persamaan yang akan dihapus.",
    "This page is full; remove an equation first.": "Halaman ini penuh; hapus satu persamaan dulu.",
    "Paste": "Tempel",
    "Replace the equation with LaTeX or MathML from the clipboard":
        "Ganti persamaan dengan LaTeX atau MathML dari papan klip",
    "There is no text on the clipboard.": "Tidak ada teks di papan klip.",
    "Copy": "Salin",
    "Copied to the clipboard": "Disalin ke papan klip",
    "Insert:": "Sisipkan:",
    "In the line of text": "Di dalam baris teks",
    "On its own line": "Di baris sendiri",
    "On its own line, number at the right": "Di baris sendiri, nomor di kanan",
    "On its own line, number at the left": "Di baris sendiri, nomor di kiri",
    # palette pages
    "Structures": "Struktur",
    "Sums & integrals": "Jumlah & integral",
    "Matrices": "Matriks",
    "Operators": "Operator",
    "Relations": "Relasi",
    "Arrows": "Panah",
    "Greek": "Yunani",
    "Accents & letters": "Aksen & huruf",
    # LaTeX errors
    "%s (position %d)": "%s (posisi %d)",
    "'%s' expected": "diharapkan '%s'",
    "the picture is too large": "gambar terlalu besar",
    "formula nested too deeply": "rumus terlalu dalam",
    "this part of the document is protected": "bagian dokumen ini dilindungi",
    "This document is open for reading only, so nothing in it can be changed.":
        "Dokumen ini dibuka hanya untuk dibaca, jadi isinya tidak dapat diubah.",
    "The picture reader is damaged. Read the picture again to set it up anew.":
        "Pembaca gambar rusak. Baca lagi gambarnya untuk menyiapkannya kembali.",
    "there is more than text in it, so it was left as it is":
        "di dalamnya ada selain teks, jadi dibiarkan apa adanya",
    "formula is incomplete": "rumus belum lengkap",
    "unmatched }": "kurung } tidak berpasangan",
    "'%s' is out of place": "'%s' tidak pada tempatnya",
    "double subscript": "subskrip ganda",
    "double superscript": "superskrip ganda",
    "missing argument": "argumen tidak ada",
    "missing }": "kurung } kurang",
    "unknown bracket: %s": "tanda kurung tidak dikenal: %s",
    "unknown command: %s": "perintah tidak dikenal: %s",
    "unknown environment: %s": "lingkungan tidak dikenal: %s",
    "\\end does not match \\begin{%s}": "\\end tidak cocok dengan \\begin{%s}",
    "unknown colour: %s": "warna tidak dikenal: %s",
    # differences in appearance
    "the direction of a contour integral is not shown":
        "arah putaran integral lingkar tidak ditampilkan",
    "a horizontal square bracket became a curly brace":
        "kurung siku mendatar diganti kurung kurawal",
    "a slanted strike became a horizontal strike": "coretan miring diganti coretan mendatar",
    "the box around the formula was left out": "kotak di sekeliling rumus dihilangkan",
    "the lines of a table were left out": "garis tabel dihilangkan",
    # file errors
    "%d of %d equations could not be placed": "%d dari %d persamaan tidak dapat ditempatkan",
    "not an OLE compound file": "bukan berkas objek OLE",
    "no MathType equation in this file": "tidak ada persamaan MathType di berkas ini",
    "damaged MathType data": "data MathType rusak",
    "the equation data is damaged": "data persamaan rusak",
    "the equation cannot be handled": "persamaan ini tidak dapat diolah",
    "the equation is too large": "persamaan terlalu besar",
    "no equation data in this object": "tidak ada data persamaan di objek ini",
    "MathType template %s is not supported": "bentuk MathType nomor %s tidak didukung",
    "MathType format version %s is not supported": "format MathType versi %s tidak didukung",
    "the MathML text is not well formed": "teks MathML tidak tersusun dengan benar",
    "the font %s is not loaded": "huruf %s tidak termuat",
    "LibreOffice cannot read this equation": "LibreOffice tidak dapat membaca persamaan ini",
}


def tr(text, *args):
    """The text in the chosen language; args fill its % places."""
    if _current == "id":
        text = INDONESIAN.get(text, text)
    return text % args if args else text


def language():
    return _current


def set_language(code):
    global _current
    _current = code if code in LANGUAGES else "en"


def _settings_file(ctx):
    import uno
    paths = ctx.ServiceManager.createInstanceWithContext(
        "com.sun.star.util.PathSubstitution", ctx)
    return os.path.join(uno.fileUrlToSystemPath(
        paths.substituteVariables("$(user)", True)), "mtmath-language.txt")


def load(ctx):
    """Use the language saved in the LibreOffice profile."""
    try:
        with open(_settings_file(ctx), encoding="ascii") as f:
            set_language(f.read().strip())
    except (OSError, ValueError):
        set_language("en")


def save(ctx, code):
    set_language(code)
    with open(_settings_file(ctx), "w", encoding="ascii") as f:
        f.write(_current)


class Refused(Exception):
    """Something the user can put right; the message says how."""
