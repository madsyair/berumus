# Inti FormulaInk

Satu pustaka Rust yang membaca, menulis, mengonversi, dan menyusun tampilan rumus. Pustaka ini dipakai bersama oleh add-in Word dan ekstensi LibreOffice. (Nama FormulaInk masih sementara.)

Folder ini bukan program yang dipasang langsung. Isinya dipasang ke dalam add-in Word dan ekstensi LibreOffice.

| Berkas di `dist/` | Untuk |
|---|---|
| `formulaink.wasm` | Word: Microsoft 365 dan Word 2019 dengan mesin Edge |
| `formulaink-fallback.js` | Word 2019 dengan mesin Internet Explorer, yang tidak mengenal WebAssembly |
| `libformulaink-x86_64.so`, `libformulaink-aarch64.so` | LibreOffice di Linux |

Daftar perintah, perbedaan dari versi pertama, dan cara membangun ulang ada di [README.md](README.md) (bahasa Inggris).

Yang belum diuji: Word dan MathType asli, mesin Internet Explorer asli, dan huruf Cambria Math asli. Pustaka ARM baru dijalankan lewat emulasi.
