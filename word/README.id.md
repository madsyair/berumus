# FormulaInk

Add-in editor persamaan untuk Word 2019 dan Microsoft 365 di Windows. Tampilannya berbahasa Inggris dan bisa diganti ke bahasa Indonesia lewat pilihan EN/ID di kanan atas panel.

## Memasang

1. Tutup Word, lalu jalankan `FormulaInk-Word-Setup.exe`. Hak administrator tidak diperlukan.
2. Jika muncul "Windows protected your PC", pilih **More info**, lalu **Run anyway**. Pesan ini muncul karena installer belum ditandatangani secara digital.
3. Windows menanyakan pemasangan sertifikat untuk `localhost`. Pilih **Yes**. Word hanya memuat add-in lewat sambungan aman, dan sertifikat ini hanya berlaku di komputer Anda.
4. Buka Word, lalu cari grup **FormulaInk** di tab **Insert**. Jika belum ada, pilih **Home > Add-ins > More Add-ins > Developer Add-ins**.

Word memerlukan internet saat membuka panel karena pustaka Office diambil dari Microsoft. Isi dokumen dan gambar tidak dikirim.

Untuk menghapusnya, buka **Settings > Apps > FormulaInk**. Huruf matematika yang ikut dipasang tidak ikut terhapus.

Jika versi lama bernama "Equations for Word" sudah terpasang, installer ini menggantikannya.

MathType adalah merek dagang Wiris, Word merek dagang Microsoft. FormulaInk bukan produk mereka dan tidak didukung oleh mereka. Nama MathType di sini hanya menjelaskan kecocokan format.

## Yang bisa dilakukan

- **Editor**: rumus diketik dan diubah langsung di tampilannya, dan kode LaTeX di bawahnya selalu ikut berubah. Ketik `/` untuk pecahan, `^` untuk pangkat, `_` untuk indeks, dan `Tab` untuk pindah kotak. Semuanya juga bisa dengan klik: 14 tombol kelompok (pecahan dan akar, kurung, jumlah dan integral, matriks, aksen, Yunani, dan lain-lain) membuka simbol dan bentuknya, seperti di MathType. Hasilnya bisa berupa persamaan Word atau objek MathType.
- **B, I, A, Huruf, Ukuran**: pilih bagian rumus, lalu jadikan tebal, miring, tegak, ℝ, skrip, atau fraktur, atau ubah ukurannya (normal, pangkat/indeks, kecil, besar).
- **Edit selected equation**: membuka persamaan MathType, Equation Editor 3.0, atau Word yang dipilih.
- **From picture**: membaca rumus cetak dari berkas gambar, tangkapan layar (Ctrl+V), atau gambar di dokumen.
- **Copy**: LaTeX, `$…$`, `\[…\]`, `[tex]…[/tex]`, MathML, dan AsciiMath.
- **Numbers**: daftar persamaan, rujukan, dan pembaruan nomor.
- **Convert**: seluruh dokumen MathType, Word, atau LaTeX. Hasilnya selalu salinan baru.
- **Settings**: huruf (Cambria Math, Latin Modern, STIX Two, Termes, Pagella, Schola, Bonum, atau nama lain), ukuran, warna, gaya huruf, ukuran pangkat dan indeks, serta letak dan format nomor.

## Posisi rumus di kalimat

Rumus selalu berupa objek yang bisa dibuka lagi: persamaan Word, atau objek MathType (`Equation.DSMT4`). Garis dasarnya sama dengan garis dasar kata di sebelahnya, dan ukurannya mengikuti teks. Jika bagian atas rumus terpotong, ubah jarak baris paragraf dari **Exactly** ke **Single** atau **Multiple**.

## Mengubah `$…$` menjadi `[tex]…[/tex]` untuk soal ujian

Buka tab **Convert**, bagian **Change LaTeX marks**.

- Untuk satu dokumen, pilih `[tex]…[/tex]`, lalu **In the document**.
- Untuk potongan teks, tempel di kotaknya, lalu **Change and copy**.
- Jika dokumennya masih berisi persamaan Word atau MathType, pilih `[tex]…[/tex]` di **Write LaTeX as**, lalu **Equations to LaTeX**.

## Batasan

- Belum diuji di Word dan MathType yang asli.
- Pembaca gambar memerlukan beberapa detik (sekitar 4 sampai 15) dan masih sering salah pada matriks, bentuk per kasus, dan aksen. Bandingkan hasilnya dengan gambar.
- Jika mesin panel di Word 2019 terlalu lama, editor memakai kotak LaTeX dengan pratinjau. Pemasangan WebView2 Runtime dari Microsoft mengaktifkan editor langsung.
- Huruf Cambria Math dan huruf lain milik Anda hanya berlaku untuk persamaan Word. Objek MathType memakai huruf yang ikut dipasang; simbol yang tidak ada di huruf itu digambar dengan STIX Two.
- Tidak bisa dipakai di Word untuk Android, Mac, dan web.

## Membangun ulang

Di folder `word`: `npm install`, `node build.mjs`, `dotnet build server -c Release`, lalu `makensis setup/installer.nsi`. Inti persamaan di `core` dibangun dari kode Rust di folder `core` di sebelahnya. Sebelumnya isi folder `models` dengan berkas dari rilis `v0.0.0` RapidLaTeXOCR; `setup/shrink-models.py` memperkecil ukurannya.
