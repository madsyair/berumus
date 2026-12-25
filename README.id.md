# FormulaInk

[English](README.md)

Editor persamaan untuk LibreOffice Writer (Linux dan Windows) dan Microsoft Word (Windows). FormulaInk membuka, mengubah, dan menulis persamaan MathType, mengonversi dari dan ke LaTeX, MathML, dan persamaan Word, memberi nomor persamaan, serta membaca persamaan dari gambar di komputer Anda sendiri.

| Folder | Isi |
|---|---|
| [`core`](core/README.id.md) | Pustaka Rust yang dipakai bersama: konversi dan penggambaran rumus. Hasil bangunnya ada di `core/dist` |
| [`libreoffice`](libreoffice/README.id.md) | Ekstensi LibreOffice. `./build.sh` membuat `.oxt`, `./build_deb.sh` membuat paket Ubuntu, `./build_windows.sh` membuat installer Windows |
| [`word`](word/README.id.md) | Add-in Word dan installer Windows |
| [`harness`](harness/README.md) | Empat pemeriksa yang dijalankan berulang: hasil LaTeX, konversi, kemudahan dan tampilan, serta fungsi |

Tidak disertakan di repositori: model pembaca gambar add-in Word (90 MB, asalnya dijelaskan di `word/README.id.md`) dan installer yang sudah jadi.

Belum diuji di Word dan MathType yang asli. Nama ini masih sementara. MathType adalah merek dagang Wiris; namanya hanya dipakai untuk menjelaskan kecocokan format.
