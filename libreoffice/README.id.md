# Berumus untuk LibreOffice

[English](README.md)

Ekstensi LibreOffice Writer untuk membuat, membuka, dan mengedit persamaan yang cocok dengan MathType. Tampilan persamaannya mengikuti aturan susun LaTeX. Dibuat dari spesifikasi format MTEF yang terbuka, tanpa membongkar program MathType.

## Memasang di Ubuntu

1. Tutup semua jendela LibreOffice.
2. Jika pernah memasang versi lama yang nama berkasnya memuat "mathtype" atau "rumuspad", lepas dulu. Kalau tidak, versi lama bisa tetap dipakai:

       unopkg remove org.mtmath.libreoffice

   Pesan bahwa ekstensinya tidak terpasang boleh diabaikan. Versi lama yang dipasang dari `.deb`, termasuk yang bernama FormulaInk, diganti otomatis.

3. Klik dua kali `berumus-libreoffice_0.14.1_all.deb` lalu pilih Pasang, atau jalankan di folder unduhan:

       sudo apt install ./berumus-libreoffice_0.14.1_all.deb

4. Buka Writer. Menu **Berumus** muncul di bilah menu.

Untuk melepas: `sudo apt remove berumus-libreoffice`.

LibreOffice dari Snap, Flatpak, atau libreoffice.org tidak membaca paket ini. Pakai `berumus-libreoffice.oxt` lewat Perkakas > Manajer Ekstensi > Tambah.

Tampilan bawaannya bahasa Inggris. Untuk berganti, pilih **Berumus > Bahasa Indonesia**. Dialog langsung berubah, sedangkan menu berubah setelah LibreOffice dibuka ulang.

## Memasang di Windows

1. Pasang LibreOffice 7.4 atau yang lebih baru jika belum ada, lalu tutup.
2. Jalankan `Berumus-LibreOffice-Setup.exe`. Hak administrator tidak diperlukan. Windows bisa memperingatkan bahwa penerbitnya tidak dikenal, karena installer ini tidak bertanda tangan digital. Pilih More info, lalu Run anyway.
3. Buka Writer. Menu **Berumus** muncul di bilah menu.

Untuk melepas: Settings > Apps > Berumus for LibreOffice. Jika installer tidak menemukan LibreOffice, misalnya yang berasal dari Microsoft Store, tambahkan `berumus-libreoffice.oxt` lewat Perkakas > Ekstensi > Tambah.

Installer dan ekstensinya cocok untuk Intel/AMD dan ARM (LibreOffice versi ARM maupun versi Intel/AMD).

Ini bukan add-in Word, yang punya installer sendiri. Keduanya bisa dipasang bersamaan.

## Memasang di Mac

1. Buka LibreOffice (7.4 ke atas, versi Apple Silicon atau Intel), lalu pilih **Perkakas > Manajer Ekstensi > Tambah**.
2. Pilih `berumus-libreoffice.oxt`, tutup LibreOffice dengan Command+Q, lalu buka lagi. Menu **Berumus** muncul di Writer.

Untuk melepas: jendela yang sama, pilih **Berumus**, lalu **Hapus**.

Di Mac, Alt pada pintasan dengan Q adalah Option, dan Ctrl+Alt+Q menjadi Control+Option+Q. Jangan memakai Command bersama Q: Command+Q menutup LibreOffice, dan jika ditambah Shift Anda keluar dari akun Mac.

## Isi menu Berumus

| Menu | Kegunaan |
|---|---|
| Editor persamaan | Membuat persamaan, atau mengedit persamaan yang dipilih. Klik dua kali pada persamaan juga membukanya. |
| Sisipkan persamaan | Di dalam baris (Ctrl+Alt+Q), di baris sendiri (Alt+Q), bernomor di kanan (Alt+Shift+Q), atau bernomor di kiri (Ctrl+Alt+Shift+Q), atau sebagai rumus LibreOffice Math. |
| Persamaan dari gambar | Membaca persamaan dari papan klip, berkas, atau gambar yang dipilih, lalu membukanya di editor untuk diperiksa. |
| Format persamaan | Mengganti gaya, ukuran, dan warna satu persamaan atau semuanya. |
| Bolak-balik persamaan dan LaTeX | Alt+Shift+T pada persamaan atau pada teks LaTeX. |
| Persamaan berikutnya / sebelumnya | Melompat antarpersamaan. |
| Nomor persamaan | Memberi nomor berlanjut (1), per bab (2.1), atau per subbab (2.3.1); menentukan sendiri nomor bab dan subbab mulai dari posisi kursor; merujuk ke persamaan yang dicari dengan nomor atau LaTeX. |
| Konversi | Objek persamaan ke persamaan yang bisa diedit, LaTeX (`$…$`, `$$…$$`, `\(…\)`, `\[…\]`, `[tex]…[/tex]`) ke persamaan, dan persamaan ke LaTeX. Juga persamaan atau LaTeX ke rumus LibreOffice Math, dan rumus LibreOffice Math ke persamaan Berumus: hanya yang dipilih, atau semuanya jika tidak ada yang dipilih. |
| Simpan | Salinan DOCX dengan objek persamaan atau persamaan Word, dan berkas SVG, PNG, WMF, LaTeX, atau MathML. |
| Setelan | LaTeX menjadi apa (objek persamaan Berumus atau rumus LibreOffice Math), persamaan mana yang diubah oleh **Persamaan ke LaTeX** (semua, atau satu jenis saja), dan tanda LaTeX-nya: `$…$`, `$$…$$`, `\(…\)`, atau `[tex]…[/tex]`. |

### Pintasan keyboard

Tahan **Ctrl+Alt+Shift** di Windows dan Linux, atau **Command+Option+Shift** di Mac, lalu tekan hurufnya. Hurufnya sama dengan di Word.

| Huruf | Perintah |
|---|---|
| N | Persamaan baru di dalam baris |
| E | Editor persamaan |
| T | Bolak-balik persamaan dan LaTeX |
| J / B | Persamaan berikutnya / sebelumnya |
| K | Format persamaan |
| Z | Persamaan dari gambar di papan klip |
| G / A | Beri nomor persamaan ini / semua |
| F | Sisipkan rujukan persamaan |
| M | Format nomor |
| Y | Atur nomor bab dan subbab |
| U | Perbarui nomor |
| I | Objek persamaan ke persamaan yang bisa diedit |
| L | LaTeX ke persamaan |
| X | Persamaan ke LaTeX |
| D / W | Salinan DOCX dengan objek persamaan / persamaan Word |
| P | Persamaan sebagai berkas |
| O | Setelan |
| H | Tentang Berumus |

Pintasan dengan Q dan Alt+Shift+T di tabel menu di atas tetap berlaku. Pintasan bisa diganti lewat **Perkakas > Sesuaikan > Papan Tik**.

## Gaya tampilan

- **LaTeX**: huruf Latin Modern. Ini gaya bawaan.
- **Times**: huruf STIX Two.
- **Word**: huruf Cambria Math, jika huruf itu terpasang. Kalau tidak, dipakai STIX Two.
- **Rumus LibreOffice Math**: objek rumus biasa milik LibreOffice.

Tiga gaya pertama disimpan sebagai gambar vektor yang membawa kode LaTeX-nya, jadi tetap tajam di PDF dan tetap bisa diedit.

## Editor

Palet simbol, pencarian simbol, matriks ukuran bebas, warna, dan halaman "Persamaan saya" untuk rumus yang sering dipakai. Hasilnya bisa disalin sebagai LaTeX, MathML, atau AsciiMath. Tombol Tempel menerima LaTeX dan MathML. Tombol Buka dan Simpan MathType membaca dan menulis berkas `.wmf` atau `.bin`.

## Persamaan dari gambar

Pengenalnya berjalan di komputer sendiri; gambar tidak dikirim ke mana pun. Saat pertama dipakai, ekstensi meminta izin mengunduh sekitar 250 MB dari github.com dan pypi.org. Salinan Python sendiri ikut diunduh: di Ubuntu dan Mac dari github.com, di Windows dari nuget.org. Windows harus 64-bit, dan Mac Apple Silicon memerlukan macOS 14 ke atas.

Pada 144 gambar uji yang jernih (18 rumus, dua huruf, empat resolusi), 126 terbaca persis. Matriks dan rumus bercabang sering salah baca. Tulisan tangan belum diuji. Selalu cocokkan hasilnya dengan gambarnya sebelum menyisipkan.

## Batasan

- Setiap ada perubahan, ekstensi diuji (`.github/workflows/libreoffice.yml`) di LibreOffice 24.2 pada Ubuntu 24.04 dan LibreOffice 26.8 pada Windows, masing-masing Intel/AMD dan ARM, serta LibreOffice 26.8 pada macOS 15, Apple Silicon dan Intel. Yang diuji: pemasangan, konversi LaTeX di dokumen, objek persamaan, DOCX, PDF, dan pembaca gambar. Tampilan jendela ekstensi di Windows dan Mac belum diperiksa. Belum diuji di MathType atau Word yang asli.
- Persamaan diketik di kotak kode dengan pratinjau langsung, tidak langsung di atas gambarnya.
- Hanya bekerja di Writer.
- Dengan tampilan "Rumus LibreOffice Math", LibreOffice 24.2 sendiri bisa berhenti pada rumus panjang tertentu yang jarang ditemui (kesalahan memori di modul Math-nya; sekitar satu dari ribuan rumus acak yang panjang). Tampilan lain tidak memakai modul itu.
- Simpan sebagai `.odt` atau `.docx`. Di berkas `.doc` dan `.rtf`, LibreOffice hanya menyimpan persamaan sebagai gambar. Setelah Anda menyimpannya, Berumus memberi tahu dan menawarkan salinan `.odt`.
- Jika persamaan dari Word atau MathType tinggal gambarnya, **Konversi > Objek persamaan ke persamaan yang bisa diedit** mengubahnya kembali menjadi persamaan, asalkan gambarnya masih gambar asli.
- Objek persamaan yang belum dikonversi tampak agak buram di LibreOffice dan di PDF. Konversi dulu sebelum mengekspor ke PDF.
- Bab adalah judul tingkat 1 dan subbab tingkat 2 (gaya Heading 1 dan 2). Setelah memindahkan persamaan atau judul, pilih **Perbarui nomor**. Pada dokumen bernomor per bab dari versi 0.6 atau yang lebih lama, nomor tidak lagi berubah sendiri setelah diperbarui dengan versi ini.
- Untuk mengirim ke pengguna Word, pakai menu **Simpan**. Perintah Simpan biasa ke DOCX menulis persamaan sebagai gambar.

## Nama

Berumus adalah proyek mandiri, tidak dibuat atau didukung oleh pemilik MathType, Mathpix, Microsoft Word, atau LibreOffice. Nama-nama itu milik pemiliknya masing-masing dan disebut hanya untuk menjelaskan berkas dan program yang didukung.

## Membangun ulang

Langkah lengkapnya, termasuk inti Rust: [BUILDING.id.md](../BUILDING.id.md).

    ./build.sh berumus-libreoffice.oxt
    ./build_deb.sh
    ./build_windows.sh      # perlu NSIS
    python3 -m unittest discover -s tests

Pembacaan, penulisan, dan penggambaran persamaan dikerjakan oleh pustaka Rust yang sama dengan add-in Word (`pythonpath/mtmath/lib`, untuk Linux, Windows, dan Mac, masing-masing Intel/AMD dan ARM). Di sistem lain, modul Python di folder yang sama menggantikannya. Modul itu tidak mengenal perintah ukuran seperti `\large` dan kurang teliti membaca objek persamaan MathType 3, dan Cambria Math juga memerlukan `python3-fonttools`. Untuk mencobanya: `BERUMUS_CORE=python soffice`.

Berumus berlisensi MIT, hak cipta (c) 2026 Achmad Syahrul Choir. Teksnya serta lisensi huruf, pustaka, dan model ada di folder `licences`.
