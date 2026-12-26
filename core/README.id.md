# Inti Berumus

Satu pustaka Rust yang membaca, menulis, mengonversi, dan menyusun tampilan rumus. Pustaka ini dipakai bersama oleh add-in Word dan ekstensi LibreOffice.

Folder ini bukan program yang dipasang langsung. Isinya dipasang ke dalam add-in Word dan ekstensi LibreOffice.

| Berkas di `dist/` | Untuk |
|---|---|
| `berumus.wasm` | Word: Microsoft 365 dan Word 2019 dengan mesin Edge |
| `berumus-fallback.js` | Word 2019 dengan mesin Internet Explorer, yang tidak mengenal WebAssembly |
| `libberumus-x86_64.so`, `libberumus-aarch64.so` | LibreOffice di Linux |
| `berumus-x86_64.dll`, `berumus-i686.dll`, `berumus-aarch64.dll` | LibreOffice di Windows 64-bit, 32-bit, dan ARM |
| `libberumus-aarch64.dylib`, `libberumus-x86_64.dylib` | LibreOffice di Mac, Apple Silicon dan Intel |

Daftar perintah, perbedaan dari versi pertama, dan cara membangun ulang ada di [README.md](README.md) (bahasa Inggris).

Yang belum diuji: Word dan MathType asli, mesin Internet Explorer asli, dan huruf Cambria Math asli.
