# Berumus

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/berumus-logo-dark.svg">
  <img src="logo/berumus-logo.svg" alt="Berumus" height="72">
</picture>

[English](README.md)

Editor persamaan untuk LibreOffice Writer (Linux dan Windows) dan Microsoft Word (Windows). Berumus membuka, mengubah, dan menulis persamaan MathType, mengonversi dari dan ke LaTeX, MathML, dan persamaan Word, memberi nomor persamaan, serta membaca persamaan dari gambar di komputer Anda sendiri.

## Berkas mana yang perlu dipasang?

Pasang satu berkas saja untuk setiap program yang Anda pakai.

| Program Anda | Unduh dan pasang | Versi |
|---|---|---|
| **Microsoft Word** 2019 atau Microsoft 365 di Windows | [`Berumus-Word-Setup.exe`](https://github.com/madsyair/berumus/raw/download/Berumus-Word-Setup.exe) | 1.6.0 |
| **LibreOffice** di Windows | [`Berumus-LibreOffice-Setup.exe`](https://github.com/madsyair/berumus/raw/download/Berumus-LibreOffice-Setup.exe) | 0.7.0 |
| **LibreOffice** di Ubuntu atau Debian | [`berumus-libreoffice_0.7.0_all.deb`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice_0.7.0_all.deb) | 0.7.0 |
| LibreOffice dari Snap, Flatpak, atau Microsoft Store | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice.oxt) | 0.7.0 |

Jika memakai Word dan LibreOffice, pasang keduanya. Berkas lain di repositori ini tidak perlu diunduh.

## Cara memasang

- **Windows (`.exe`)**: tutup Word atau LibreOffice, lalu jalankan berkasnya. Jika muncul "Windows protected your PC", pilih **More info**, lalu **Run anyway**. Setelah itu tab atau menu **Berumus** muncul di programnya.
- **Ubuntu atau Debian (`.deb`)**: tutup LibreOffice, lalu jalankan di folder unduhan:

      sudo apt install ./berumus-libreoffice_0.7.0_all.deb

- **`.oxt`**: di LibreOffice, buka **Perkakas > Manajer Ekstensi > Tambah**, pilih berkasnya, lalu buka ulang LibreOffice.

Versi baru langsung menggantikan versi yang sudah terpasang, termasuk FormulaInk (nama lama Berumus), jadi tidak perlu dilepas dulu.

## Cara melepas (uninstall)

| Yang terpasang | Cara melepas |
|---|---|
| Berumus untuk Word | Tutup Word, buka **Settings > Apps > Installed apps** di Windows, pilih **Berumus**, lalu **Uninstall** |
| Berumus untuk LibreOffice di Windows | Tutup LibreOffice, buka **Settings > Apps > Installed apps**, pilih **Berumus for LibreOffice**, lalu **Uninstall** |
| Paket Ubuntu atau Debian | `sudo apt remove berumus-libreoffice` |
| Berkas `.oxt` | **Perkakas > Manajer Ekstensi**, pilih **Berumus**, lalu **Hapus** |

Persamaan di dokumen Anda tidak ikut terhapus. Melepas Berumus dari Word juga menghapus pengaturan dan rumus favorit, sedangkan huruf matematika yang ikut dipasang tetap ada.

## Versi lama

Versi lama tetap tersimpan di folder [`versi-lama`](https://github.com/madsyair/berumus/tree/download/versi-lama). Untuk kembali ke versi lama, lepas dulu versi yang terpasang, lalu pasang versi lama itu.

## Kode sumber

| Folder | Isi |
|---|---|
| [`core`](core/README.id.md) | Pustaka Rust yang dipakai bersama: konversi dan penggambaran rumus. Hasil bangunnya ada di `core/dist` |
| [`libreoffice`](libreoffice/README.id.md) | Ekstensi LibreOffice. `./build.sh` membuat `.oxt`, `./build_deb.sh` membuat paket Ubuntu, `./build_windows.sh` membuat installer Windows |
| [`word`](word/README.id.md) | Add-in Word dan installer Windows |
| [`harness`](harness/README.md) | Empat pemeriksa yang dijalankan berulang: hasil LaTeX, konversi, kemudahan dan tampilan, serta fungsi |

Tidak disertakan di repositori: model pembaca gambar add-in Word (90 MB, asalnya dijelaskan di `word/README.id.md`). Installer yang sudah jadi ada di cabang [`download`](https://github.com/madsyair/berumus/tree/download).

Versi 1.4.0 juga sudah berjalan di Word asli (Microsoft 365). MathType adalah merek dagang Wiris; namanya hanya dipakai untuk menjelaskan kecocokan format.

## Lisensi

Berumus berlisensi [MIT](LICENSE), hak cipta (c) 2026 Achmad Syahrul Choir. Bagian buatan pihak lain di dalamnya (huruf, pustaka, model pembaca gambar) tetap memakai lisensinya masing-masing: [Word](word/THIRD-PARTY.txt), [LibreOffice](libreoffice/licences).
