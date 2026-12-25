# Berumus

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/berumus-logo-dark.svg">
  <img src="logo/berumus-logo.svg" alt="Berumus" height="72">
</picture>

[English](README.md)

Editor persamaan untuk LibreOffice Writer (Linux dan Windows) dan Microsoft Word (Windows). Berumus membuka, mengubah, dan menulis persamaan MathType, mengonversi dari dan ke LaTeX, MathML, dan persamaan Word, memberi nomor persamaan, serta membaca persamaan dari gambar di komputer Anda sendiri.

| Folder | Isi |
|---|---|
| [`core`](core/README.id.md) | Pustaka Rust yang dipakai bersama: konversi dan penggambaran rumus. Hasil bangunnya ada di `core/dist` |
| [`libreoffice`](libreoffice/README.id.md) | Ekstensi LibreOffice. `./build.sh` membuat `.oxt`, `./build_deb.sh` membuat paket Ubuntu, `./build_windows.sh` membuat installer Windows |
| [`word`](word/README.id.md) | Add-in Word dan installer Windows |
| [`harness`](harness/README.md) | Empat pemeriksa yang dijalankan berulang: hasil LaTeX, konversi, kemudahan dan tampilan, serta fungsi |

Tidak disertakan di repositori: model pembaca gambar add-in Word (90 MB, asalnya dijelaskan di `word/README.id.md`) dan installer yang sudah jadi.

Versi 1.4.0 juga sudah berjalan di Word asli (Microsoft 365). MathType adalah merek dagang Wiris; namanya hanya dipakai untuk menjelaskan kecocokan format.

## Lisensi

Berumus berlisensi [MIT](LICENSE), hak cipta (c) 2026 Achmad Syahrul Choir. Bagian buatan pihak lain di dalamnya (huruf, pustaka, model pembaca gambar) tetap memakai lisensinya masing-masing: [Word](word/THIRD-PARTY.txt), [LibreOffice](libreoffice/licences).
