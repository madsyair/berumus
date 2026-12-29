# Berumus

Add-in editor persamaan untuk Word 2019 dan Microsoft 365 di Windows. Tampilannya berbahasa Inggris dan bisa diganti ke bahasa Indonesia lewat pilihan EN/ID di kanan atas panel.

## Memasang

1. Tutup Word, lalu jalankan `Berumus-Word-Setup.exe`. Hak administrator tidak diperlukan.
2. Jika muncul "Windows protected your PC", pilih **More info**, lalu **Run anyway**. Pesan ini muncul karena installer belum ditandatangani secara digital.
3. Jika versi 1.3.0 atau yang lebih lama pernah terpasang, Windows mungkin bertanya apakah sertifikat `localhost` boleh dihapus. Pilih **Yes**, karena sudah tidak dipakai.
4. Buka Word, lalu pilih tab **Berumus** di sebelah **Insert**.

Berumus adalah add-in COM, sama seperti MathType. Add-in ini bekerja tanpa internet, dan isi dokumen serta gambar tetap di komputer Anda. Editornya membutuhkan Microsoft Edge WebView2 Runtime yang sudah ada di Windows 11 dan Microsoft 365. Installer memberi tahu jika belum ada.

Jika tab tidak muncul, buka **Berumus** dari menu Start. Program itu mengaktifkan add-in, membuka Word, dan menyebutkan penyebabnya jika tidak berhasil (`register/Activation.cs`). Cara manual: buka **File > Options > Add-ins**, pilih **COM Add-ins** di **Manage**, lalu **Go**, dan centang **Berumus**. Jika tercatat sebagai dinonaktifkan, pilih **Disabled Items** di tempat yang sama. Rincian untuk laporan ada di `%LOCALAPPDATA%\Berumus\log.txt`.

Untuk menghapusnya, buka **Settings > Apps > Berumus**. Huruf matematika yang ikut dipasang tidak ikut terhapus.

Jika FormulaInk (nama lama Berumus) atau "Equations for Word" terpasang, installer ini melepasnya. Bahasa dan rumus favorit Anda ikut pindah, dan persamaan yang dibuat dengannya tetap bisa diedit.

MathType adalah merek dagang Wiris, Word merek dagang Microsoft. Berumus bukan produk mereka dan tidak didukung oleh mereka. Nama MathType di sini hanya menjelaskan kecocokan format.

## Yang bisa dilakukan

- **Editor**: rumus diketik dan diubah langsung di tampilannya, dan kode LaTeX di bawahnya selalu ikut berubah. Ketik `/` untuk pecahan, `^` untuk pangkat, `_` untuk indeks, dan `Tab` untuk pindah kotak. Semuanya juga bisa dengan klik: 14 tombol kelompok (pecahan dan akar, kurung, jumlah dan integral, matriks, aksen, Yunani, dan lain-lain) membuka simbol dan bentuknya, seperti di MathType. Hasilnya bisa berupa persamaan Word atau objek persamaan (Equation object).
- **B, I, A, Huruf, Ukuran**: pilih bagian rumus, lalu jadikan tebal, miring, tegak, ℝ, skrip, atau fraktur, atau ubah ukurannya (normal, pangkat/indeks, kecil, besar).
- **Edit selected equation**: membuka objek persamaan, objek Equation Editor 3.0, atau persamaan Word yang dipilih.
- **Klik ganda pada objek persamaan** membukanya di Berumus jika MathType tidak terpasang (Windows). Jika terpasang, MathType yang terbuka; tombol **Edit equation** selalu memakai Berumus.
- **From picture**: membaca rumus cetak dari berkas gambar, tangkapan layar (Ctrl+V), atau gambar di dokumen.
- **Copy**: LaTeX, `$…$`, `\[…\]`, `[tex]…[/tex]`, MathML, dan AsciiMath.
- **Numbers**: mengatur nomor persamaan dan merujuk ke persamaan tertentu (lihat di bawah).
- **Convert**: seluruh dokumen berisi objek persamaan, persamaan Word, atau LaTeX. Hasilnya selalu salinan baru.
- **Settings**: huruf (Cambria Math, Latin Modern, STIX Two, Termes, Pagella, Schola, Bonum, atau nama lain), ukuran, warna, gaya huruf, serta ukuran pangkat dan indeks.

## Nomor persamaan dan rujukannya

- **Memberi nomor**: di tab **Editor**, pilih tempat bernomor sebelum menyisipkan. Untuk seluruh dokumen, pakai tab **Convert**.
- **Merujuk ke persamaan tertentu**: letakkan kursor di teks, klik **Refer to equation** di tab Berumus, cari dengan nomor atau LaTeX, lalu klik persamaannya.
- **Mengatur urutan**: klik **Number format**. Pilihannya berlanjut (1, 2, 3), per bab (2.1), atau per subbab (2.3.1). Pilihan itu langsung berlaku untuk semua nomor dan rujukan di dokumen.
- **Sumber nomor bab**: judul bergaya Heading 1 untuk bab dan Heading 2 untuk subbab. Nomor judul dipakai, misalnya 2 untuk "BAB II". Judul tanpa nomor dihitung urut.
- **Menentukan sendiri**: letakkan kursor di awal bagian, isi nomor bab atau subbab, lalu klik **Set here**. Titik itu bisa dilihat atau dihapus di daftarnya.
- Setelah memindahkan persamaan atau judul, klik **Update numbers**.

## Pintasan keyboard

Tahan **Ctrl+Alt+Shift** di Windows, atau **Command+Option+Shift** di Mac, lalu tekan hurufnya. Pintasan juga tampil di keterangan tombol dan di **Settings** (Setelan).

| Huruf | Perintah |
|---|---|
| N | Persamaan baru |
| E | Ubah persamaan yang dipilih |
| T | LaTeX ke persamaan dan sebaliknya |
| L | Semua LaTeX ke persamaan |
| F | Rujuk persamaan |
| M | Atur penomoran |
| U | Perbarui nomor |
| B | Persamaan sebelumnya |
| J | Persamaan berikutnya |
| C | Konversi dokumen |
| O | Setelan |
| H | Tentang Berumus |

Di Windows bisa juga dengan menekan bergantian **Alt**, **E**, lalu hurufnya. Jika Word, MathType, atau Anda sendiri sudah memakai salah satu kombinasi ini di Word, artinya tetap yang lama. Pakai tombol Alt kiri. Di Mac diperlukan Word 16.88 ke atas; jika Berumus dipasang sebelum versi 1.10.0, jalankan sekali lagi perintah di Terminal.

## Mengembalikan LaTeX menjadi persamaan

- **Satu rumus**: letakkan kursor di dalam LaTeX seperti `$x^2$`, lalu klik **LaTeX / equation**. Tombol yang sama mengubah persamaan yang dipilih menjadi LaTeX.
- **Seluruh dokumen atau bagian yang dipilih**: klik **All LaTeX to equations**. Teksnya diubah langsung di dokumen, dan Undo membatalkannya sekaligus.
- Tanda yang dikenali: `$…$`, `$$…$$`, `\(…\)`, `\[…\]`, dan `[tex]…[/tex]`, masing-masing dalam satu paragraf.
- LaTeX di catatan kaki, header, dan kotak teks tidak ikut dengan tombol ini. Pilih bagian itu dulu, atau pakai **Convert** > **LaTeX to equations**, yang membuat salinan dokumen.

### Memilih jenis persamaan

Pilihan ini ada di **Settings > LaTeX and equations** (Setelan > LaTeX dan persamaan) dan tetap tersimpan:

- **LaTeX becomes** (LaTeX menjadi): persamaan Word atau objek persamaan. Berlaku untuk satu rumus, seluruh dokumen, dan salinan hasil konversi.
- **Turn into LaTeX** (Diubah ke LaTeX): semua persamaan, hanya persamaan Word, atau hanya objek persamaan. Berlaku untuk **Equations to LaTeX** di tab Convert. Persamaan yang Anda pilih sendiri selalu bisa diubah ke LaTeX.
- **Write LaTeX as** (Ditulis sebagai): `$…$` dengan `\[…\]`, `$…$` dengan `$$…$$`, `\(…\)` dengan `\[…\]`, atau `[tex]…[/tex]`.

## Posisi rumus di kalimat

Rumus selalu berupa objek yang bisa dibuka lagi: persamaan Word, atau objek persamaan (`Equation.DSMT4`, bisa dibuka di MathType). Garis dasarnya sama dengan garis dasar kata di sebelahnya, dan ukurannya mengikuti teks. Jika bagian atas rumus terpotong, ubah jarak baris paragraf dari **Exactly** ke **Single** atau **Multiple**.

## Persamaan yang berubah menjadi gambar

Word bisa kehilangan objek di balik sebuah persamaan sehingga yang tersisa hanya gambarnya, misalnya setelah dokumen dipulihkan. Objek persamaan buatan MathType juga mengalaminya, dan Wiris [menyarankan agar AutoRecover dimatikan](https://docs.wiris.com/en_US/equations-have-become-non-editable-pictures-in-microsoft-word). Berumus menyimpan persamaannya di dalam gambar juga:

- **Convert > Pictures back to equations** mengubah semua gambar seperti itu menjadi objek persamaan, di salinan dokumen. Gambar asli MathType dan gambar buatan Berumus untuk LibreOffice juga terbaca.
- Untuk satu persamaan, pilih gambarnya lalu klik **Edit selected equation**.
- Gambar yang sudah digambar ulang oleh program lain, seperti tangkapan layar atau salinan PNG, tidak bisa dipulihkan. Persamaan Word tidak memakai gambar, jadi tidak mengalami masalah ini.

## Mengubah `$…$` menjadi `[tex]…[/tex]` untuk soal ujian

Buka tab **Convert**, bagian **Change LaTeX marks**.

- Untuk satu dokumen, pilih `[tex]…[/tex]`, lalu **In the document**.
- Untuk potongan teks, tempel di kotaknya, lalu **Change and copy**.
- Jika dokumennya masih berisi persamaan Word atau objek persamaan, pilih `[tex]…[/tex]` di **Settings > Write LaTeX as**, lalu **Convert > Equations to LaTeX**.

## Batasan

- Pemasangan, tab, dan panel sudah diuji di Windows dengan tiruan Word. Di Word asli (Microsoft 365), tab, panel, dan penyisipan sudah berjalan, dan MathType 7 membuka objeknya. Bagian lain belum diuji di sana.
- Pembaca gambar memerlukan beberapa detik (sekitar 4 sampai 15) dan masih sering salah pada matriks, bentuk per kasus, dan aksen. Bandingkan hasilnya dengan gambar.
- Persamaan baru disimpan sebagai objek persamaan, kecuali Anda memilih **Persamaan Word** pada **Simpan sebagai**.
- Huruf Cambria Math dan huruf lain milik Anda hanya berlaku untuk persamaan Word. Objek persamaan memakai huruf yang ikut dipasang; simbol yang tidak ada di huruf itu digambar dengan STIX Two.
- Tidak bisa dipakai di Word untuk Android dan web. Untuk Mac ada versi tersendiri, lihat di bawah.
- Di Windows ARM dipakai installer yang sama; sudah diuji di sana dengan tiruan Word.

## Word di Mac

Word di Mac tidak menerima add-in COM, jadi panel yang sama dipasang sebagai add-in web. Cara memasangnya ada di [README utama](../README.id.md#word-di-mac). Versi ini baru diuji dengan tiruan Word, belum di Word asli untuk Mac. Bedanya dengan Windows:

- Panelnya membutuhkan internet. Pembaca gambar mengunduh sekitar 100 MB saat pertama dipakai.
- **Persamaan berikutnya** menaruh kursor di depan paragrafnya, tidak memilih persamaannya. Untuk mengubah persamaan di dalam kalimat, pilih dulu persamaannya.
- Undo mungkin perlu beberapa kali.
- Bahasa tab mengikuti bahasa Word, bukan bahasa panel.

## Membangun ulang

Langkah lengkapnya, termasuk inti Rust: [BUILDING.id.md](../BUILDING.id.md).

Di folder `word`: `npm install`, `node build.mjs`, `dotnet build addin -c Release`, `dotnet build register -c Release`, lalu `makensis setup/installer.nsi`. Inti persamaan di `core` dibangun dari kode Rust di folder `core` di sebelahnya. Sebelumnya jalankan `setup/get-models.sh`, yang mengambil model dari rilis `v0.0.0` RapidLaTeXOCR dan memperkecilnya. Paket MSI dibuat dari `setup/word.wxs` dengan WiX 5; semua langkahnya ada di `.github/workflows/installers.yml`.

## Lisensi

Berumus berlisensi [MIT](../LICENSE), hak cipta (c) 2026 Achmad Syahrul Choir. Bagian buatan pihak lain di dalamnya (huruf, pustaka, model pembaca gambar) tetap memakai lisensinya masing-masing: [THIRD-PARTY.txt](THIRD-PARTY.txt).
