# Unduhan Berumus

[English](https://github.com/madsyair/berumus#which-file-do-i-install) · [Kode sumber](https://github.com/madsyair/berumus)

## Berkas mana yang perlu dipasang?

Pasang satu berkas saja untuk setiap program yang Anda pakai.

| Program Anda | Unduh dan pasang | Versi |
|---|---|---|
| **Microsoft Word** 2019 atau Microsoft 365 di Windows, Intel/AMD atau ARM | [`Berumus-Word-Setup.exe`](https://github.com/madsyair/berumus/raw/download/Berumus-Word-Setup.exe) | 1.7.0 |
| **Microsoft Word** di Mac (versi uji coba) | Tanpa berkas: satu [perintah di Terminal](#word-di-mac) | 1.7.0 |
| **LibreOffice** di Windows, Intel/AMD atau ARM | [`Berumus-LibreOffice-Setup.exe`](https://github.com/madsyair/berumus/raw/download/Berumus-LibreOffice-Setup.exe) | 0.9.0 |
| **LibreOffice** di Ubuntu atau Debian, Intel/AMD atau ARM | [`berumus-libreoffice_0.9.0_all.deb`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice_0.9.0_all.deb) | 0.9.0 |
| **LibreOffice** di Mac, Apple Silicon atau Intel | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice.oxt) | 0.9.0 |
| LibreOffice dari Snap, Flatpak, atau Microsoft Store | [`berumus-libreoffice.oxt`](https://github.com/madsyair/berumus/raw/download/berumus-libreoffice.oxt) | 0.9.0 |

Jika memakai Word dan LibreOffice, pasang keduanya. Berkas yang sama dipakai untuk kedua jenis prosesor, karena Berumus memilih sendiri bagian yang cocok. Berkas lain di repositori ini tidak perlu diunduh.

## Cara memasang

- **Windows (`.exe`)**: tutup Word atau LibreOffice, lalu jalankan berkasnya. Jika muncul "Windows protected your PC", pilih **More info**, lalu **Run anyway**. Setelah itu tab atau menu **Berumus** muncul di programnya.
- **Ubuntu atau Debian (`.deb`)**: tutup LibreOffice, lalu jalankan di folder unduhan:

      sudo apt install ./berumus-libreoffice_0.9.0_all.deb

- **`.oxt`**: di LibreOffice, buka **Perkakas > Manajer Ekstensi > Tambah**, pilih berkasnya, lalu buka ulang LibreOffice. Di Mac, tutup dulu dengan Command+Q.

Versi baru langsung menggantikan versi yang sudah terpasang, termasuk FormulaInk (nama lama Berumus), jadi tidak perlu dilepas dulu.

### Word di Mac

Versi ini masih baru dan belum dicoba di Word asli untuk Mac, baru dengan tiruannya. Diperlukan Microsoft 365 atau Word 2021 ke atas (versi 16.64 ke atas agar semua fungsi bisa dipakai) dan internet, karena Word memuat panelnya dari `madsyair.github.io`. Dokumen tetap di Mac Anda.

1. Buka Word sekali, lalu tutup dengan Command+Q.
2. Buka **Terminal**, lalu jalankan perintah ini. Jika macOS bertanya apakah Terminal boleh mengakses data aplikasi lain, izinkan.

       curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh | sh

3. Buka Word dan sebuah dokumen, lalu pilih **Home > Add-ins > Berumus**. Setelah itu tab **Berumus** muncul di pita.

Cara manual: simpan [`manifest.xml`](https://madsyair.github.io/berumus/word-mac/manifest.xml) dengan nama `berumus.xml` di folder `~/Library/Containers/com.microsoft.Word/Data/Documents/wef` (di Finder: Shift+Command+G; buat folder `wef` jika belum ada).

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

Versi lama tetap tersimpan di folder [`versi-lama`](https://github.com/madsyair/berumus/tree/download/versi-lama). Untuk kembali ke versi lama, lepas dulu versi yang terpasang, lalu pasang versi lama itu.
