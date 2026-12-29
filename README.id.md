# Berumus

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/berumus-logo-dark.svg">
  <img src="logo/berumus-logo.svg" alt="Berumus" height="72">
</picture>

[![Unduhan semua versi](https://img.shields.io/github/downloads/madsyair/berumus/total?label=unduhan&color=blue)](https://github.com/madsyair/berumus/tree/statistics)

[English](README.md)

Editor persamaan untuk LibreOffice Writer (Linux, Windows, dan Mac) dan Microsoft Word (Windows, serta versi uji coba untuk Mac). Berumus membuka, mengubah, dan menulis objek persamaan, mengonversi dari dan ke LaTeX, MathML, dan persamaan Word, memberi nomor persamaan, serta membaca persamaan dari gambar di komputer Anda sendiri.

**[Unduh dan pasang](#berkas-mana-yang-perlu-dipasang)** · Gratis, lisensi MIT · Berbahasa Indonesia dan Inggris

<img src="docs/images/latex-id.png" alt="Dokumen sebelum dan sesudah: LaTeX di dalam teks menjadi persamaan, dan persamaan di baris sendiri diberi nomor" width="560">

## Yang bisa dilakukan

- **Membuka persamaan lama**: objek persamaan buatan MathType atau Equation Editor 3.0 bisa diedit tanpa memiliki kedua program itu.
- **Memakai LaTeX di Word dan Writer**: ubah `$x^2$` menjadi persamaan dan sebaliknya, satu rumus atau seluruh dokumen, termasuk `[tex]…[/tex]`.
- **Memberi nomor persamaan**: berlanjut, per bab, atau per subbab, lengkap dengan rujukannya. Setelah persamaan dipindah, satu tombol memperbarui semuanya.
- **Mengonversi seluruh dokumen** antara persamaan Word, objek persamaan, dan LaTeX.
- **Mengeklik atau mengetik**: tombol struktur dan simbol tersedia di samping kolom LaTeX dengan pratinjau.
- **Membaca persamaan dari gambar** di komputer Anda sendiri, tanpa mengirimnya ke mana pun. Periksa hasilnya, karena matriks, cases, dan aksen masih sering keliru.

| Word | LibreOffice |
|---|---|
| <img src="docs/images/word-id.png" alt="Panel Berumus untuk Word: editor dan tab Konversi" width="440"> | <img src="docs/images/libreoffice-id.png" alt="Editor persamaan Berumus di LibreOffice" width="400"> |

## Berkas mana yang perlu dipasang?

Pasang satu berkas saja untuk setiap program yang Anda pakai.

| Program Anda | Unduh dan pasang | Versi |
|---|---|---|
| **Microsoft Word** 2019 atau Microsoft 365 di Windows, Intel/AMD atau ARM | [`Berumus-Word-Setup.exe`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-Word-Setup.exe) | 1.12.2 |
| **Microsoft Word** di Mac (versi uji coba) | Tanpa berkas: satu [perintah di Terminal](#word-di-mac) | 1.12.2 |
| **LibreOffice** di Windows, Intel/AMD atau ARM | [`Berumus-LibreOffice-Setup.exe`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-LibreOffice-Setup.exe) | 0.14.1 |
| **LibreOffice** di Ubuntu atau Debian, Intel/AMD atau ARM | [`berumus-libreoffice_0.14.1_all.deb`](https://github.com/madsyair/berumus/releases/latest/download/berumus-libreoffice_0.14.1_all.deb) | 0.14.1 |
| **LibreOffice** di Mac, Apple Silicon atau Intel | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/releases/latest/download/berumus-libreoffice.oxt) | 0.14.1 |
| LibreOffice dari Snap, Flatpak, atau Microsoft Store | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/releases/latest/download/berumus-libreoffice.oxt) | 0.14.1 |

Jika memakai Word dan LibreOffice, pasang keduanya. Berkas yang sama dipakai untuk kedua jenis prosesor, karena Berumus memilih sendiri bagian yang cocok. Berkas lain di repositori ini tidak perlu diunduh.

Untuk Windows ada juga paket MSI, bagi yang lebih suka MSI atau memasang di banyak komputer: [`Berumus-Word.msi`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-Word.msi) dan [`Berumus-LibreOffice.msi`](https://github.com/madsyair/berumus/releases/latest/download/Berumus-LibreOffice.msi). Isinya sama dengan berkas `.exe`; pilih salah satu, jangan keduanya. Yang untuk LibreOffice memerlukan Windows 64-bit. Semua berkas sebuah versi ada di [halaman rilisnya](https://github.com/madsyair/berumus/releases/latest).

## Cara memasang

- **Windows (`.exe`)**: tutup Word atau LibreOffice, lalu jalankan berkasnya. Jika muncul "Windows protected your PC", pilih **More info**, lalu **Run anyway**. Setelah itu tab atau menu **Berumus** muncul di programnya.
- **Windows (`.msi`)**: caranya sama, tetapi jendelanya hanya berbahasa Inggris. MSI menggantikan versi yang dipasang dengan `.exe` dan mempertahankan pengaturan Anda. Untuk kembali ke `.exe`, lepas dulu versi MSI. MSI memasang untuk pengguna yang sedang masuk, tanpa hak administrator; tanpa jendela dengan `msiexec /i Berumus-Word.msi /qn`. Windows bisa memberi peringatan juga.
- **Ubuntu atau Debian (`.deb`)**: tutup LibreOffice, lalu jalankan di folder unduhan:

      sudo apt install ./berumus-libreoffice_0.14.1_all.deb

- **`.oxt`**: di LibreOffice, buka **Perkakas > Manajer Ekstensi > Tambah**, pilih berkasnya, lalu buka ulang LibreOffice. Di Mac, tutup dulu dengan Command+Q.

Versi baru langsung menggantikan versi yang sudah terpasang, termasuk FormulaInk (nama lama Berumus), jadi tidak perlu dilepas dulu.

### Jika pemasangan diblokir Windows (Smart App Control)

Berumus belum bertanda tangan digital. Di Windows 11, **Smart App Control** bisa memblokir program seperti ini sepenuhnya, tanpa tombol **Run anyway**. Windows [tidak menyediakan pengecualian untuk satu program saja](<https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003>), jadi Berumus baru bisa dipakai jika Smart App Control dinonaktifkan:

1. Pasang dulu pembaruan Windows terbaru. Dengan pembaruan itu, Smart App Control bisa diaktifkan lagi nanti; di Windows 11 versi lama, mengaktifkannya lagi mengharuskan Windows dipasang ulang.
2. Buka **Windows Security > App & browser control > Smart App Control settings**, lalu pilih **Off**.
3. Jalankan lagi installer Berumus.

Langkah ini mengurangi perlindungan terhadap semua program yang belum dikenal, bukan hanya untuk Berumus, jadi biarkan perlindungan lain di Windows Security tetap aktif. Jika Smart App Control diaktifkan lagi, Windows bisa memblokir Berumus lagi. Jangan nonaktifkan jika pesannya menyebut nama virus, atau jika berkasnya bukan dari repositori ini. Di komputer kantor atau kampus, tanyakan dulu kepada pengelolanya.

### Word di Mac

Versi ini masih baru dan belum dicoba di Word asli untuk Mac, baru dengan tiruannya. Diperlukan Microsoft 365 atau Word 2021 ke atas (versi 16.64 ke atas agar semua fungsi bisa dipakai) dan internet, karena Word memuat panelnya dari `madsyair.github.io`. Dokumen tetap di Mac Anda.

1. Buka Word sekali, lalu tutup dengan Command+Q.
2. Buka **Terminal**, lalu jalankan perintah ini. Jika macOS bertanya apakah Terminal boleh mengakses data aplikasi lain, izinkan.

       curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh | sh

3. Buka Word dan sebuah dokumen, lalu pilih **Home > Add-ins > Berumus**. Setelah itu tab **Berumus** muncul di pita.

Cara manual: simpan [`manifest.xml`](https://madsyair.github.io/berumus/word-mac/manifest.xml) dengan nama `berumus.xml` di folder `~/Library/Containers/com.microsoft.Word/Data/Documents/wef` (di Finder: Shift+Command+G; buat folder `wef` jika belum ada).

## Jika tab Berumus tidak muncul di Word

Pasang dulu versi terbaru. Sampai versi 1.7.2, Berumus tidak bisa berjalan di Word jika nama folder Anda di `C:\Users` memakai spasi atau huruf beraksen.

1. Buka **Berumus** dari menu Start Windows, bukan Word. Berumus mengaktifkan lagi add-in yang dimatikan Word, membuka Word, lalu memeriksa apakah Berumus berjalan.
2. Jika Berumus tidak bisa berjalan, muncul pesan berisi penyebabnya bila diketahui, misalnya pengaturan keamanan Word yang melarang add-in. Pesan itu juga menawarkan laporan `%LOCALAPPDATA%\Berumus\check.txt` yang bisa disertakan saat [bertanya](https://github.com/madsyair/berumus/issues). Baca dulu sebelum dikirim, karena isinya memuat lokasi berkas yang bisa mengandung nama pengguna Windows Anda, serta nama add-in Word yang lain.

Pasang Berumus dengan klik dua kali, bukan dengan **Run as administrator**, dan jangan membuka Word sebagai administrator. Windows menyembunyikan add-in milik satu pengguna dari program seperti itu. Berumus tidak bekerja di Word versi web.

## Cara melepas (uninstall)

| Yang terpasang | Cara melepas |
|---|---|
| Berumus untuk Word di Windows | Tutup Word, buka **Settings > Apps > Installed apps** di Windows, pilih **Berumus**, lalu **Uninstall** |
| Berumus untuk LibreOffice di Windows | Tutup LibreOffice, buka **Settings > Apps > Installed apps**, pilih **Berumus for LibreOffice**, lalu **Uninstall** |
| Berumus untuk Word di Mac | `curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh \| sh -s remove`, lalu tutup Word dan buka lagi |
| Paket Ubuntu atau Debian | `sudo apt remove berumus-libreoffice` |
| Berkas `.oxt` | **Perkakas > Manajer Ekstensi**, pilih **Berumus**, lalu **Hapus** |

Persamaan di dokumen Anda tidak ikut terhapus. Melepas Berumus dari Word juga menghapus pengaturan dan rumus favorit, sedangkan huruf matematika yang ikut dipasang tetap ada.

## Versi lama

Versi lama tetap tersimpan di [halaman rilis](https://github.com/madsyair/berumus/releases) dan, sampai Word 1.7.0 dan LibreOffice 0.9.0, di folder [`versi-lama`](https://github.com/madsyair/berumus/tree/download/versi-lama). Untuk kembali ke versi lama, lepas dulu versi yang terpasang, lalu pasang versi lama itu.

## Kode sumber

Untuk mengompilasi dan memasang Berumus sendiri, termasuk inti Rust, ikuti [BUILDING.id.md](BUILDING.id.md).

| Folder | Isi |
|---|---|
| [`core`](core/README.id.md) | Pustaka Rust yang dipakai bersama: konversi dan penggambaran rumus. Hasil bangunnya ada di `core/dist` |
| [`libreoffice`](libreoffice/README.id.md) | Ekstensi LibreOffice. `./build.sh` membuat `.oxt`, `./build_deb.sh` membuat paket Ubuntu, `./build_windows.sh` membuat installer Windows |
| [`word`](word/README.id.md) | Add-in Word, installer Windows, dan versi untuk Mac (`mac`) |
| [`harness`](harness/README.md) | Empat pemeriksa yang dijalankan berulang: hasil LaTeX, konversi, kemudahan dan tampilan, serta fungsi |
| [`packaging`](packaging/README.md) | Pemasangan lewat npm dan winget; sudah disiapkan, belum diterbitkan |

Tidak disertakan di repositori: model pembaca gambar add-in Word (90 MB); `word/setup/get-models.sh` mengambilnya. GitHub membangun dan menguji semua installer dari kode sumber ini (`.github/workflows/installers.yml`), lalu menerbitkannya sebagai [rilis](https://github.com/madsyair/berumus/releases).

Setiap ada perubahan, add-in Word dipasang dan dijalankan di Windows (Intel/AMD dan ARM) dengan tiruan Word, sedangkan ekstensi LibreOffice dijalankan di LibreOffice asli di Ubuntu dan Windows (Intel/AMD dan ARM) serta Mac (Apple Silicon dan Intel). Pembuatnya juga memakainya di Word asli (Microsoft 365 di Windows). Objek persamaan memakai format MathType, jadi bisa dibuka di MathType. MathType adalah merek dagang Wiris; namanya hanya dipakai untuk menjelaskan kecocokan format.

## Lisensi

Berumus berlisensi [MIT](LICENSE), hak cipta (c) 2026 Achmad Syahrul Choir. Bagian buatan pihak lain di dalamnya (huruf, pustaka, model pembaca gambar) tetap memakai lisensinya masing-masing: [Word](word/THIRD-PARTY.txt), [LibreOffice](libreoffice/licences).
