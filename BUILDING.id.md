# Mengompilasi dan memasang Berumus dari kode sumber

[English](BUILDING.md)

Panduan ini hanya diperlukan jika Anda ingin mengubah Berumus atau lebih suka membangunnya sendiri. Jika tidak, pakai [berkas yang sudah jadi](README.id.md#berkas-mana-yang-perlu-dipasang).

| Yang Anda inginkan | Langkah |
|---|---|
| Berumus untuk LibreOffice, dari kode sumber | 1, 3 |
| Berumus untuk Word di Windows, dari kode sumber | 1, 4 |
| Sama seperti di atas, tetapi inti Rust juga dikompilasi sendiri | 1, 2, lalu 3 atau 4 |

Langkah 2 boleh dilewati karena repositori sudah berisi hasil kompilasi inti, yang dibuat dari kode yang sama.

## 1. Mengambil kode sumber

    git clone -c core.autocrlf=false https://github.com/madsyair/berumus.git
    cd berumus

Pilihan `core.autocrlf=false` menjaga agar skripnya tetap bisa dijalankan di Windows. Setiap langkah di bawah dimulai dari folder `berumus` ini. Di Windows, pakai PowerShell kecuali jika disebutkan lain.

Jika Git belum ada: `winget install Git.Git` di Windows, `sudo apt install git` di Ubuntu, `xcode-select --install` di Mac.

## 2. Mengompilasi inti Rust (opsional)

Inti ini membaca, mengonversi, dan menggambar persamaan. Pasang Rust lebih dulu:

- **Windows**: `winget install Rustlang.Rustup`, lalu buka jendela PowerShell baru. Untuk LibreOffice diperlukan juga [C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) dari Microsoft dengan pilihan **Desktop development with C++** (beberapa GB). Untuk Word tidak perlu.
- **Ubuntu**: `sudo apt install build-essential curl`, lalu jalankan perintah di [rustup.rs](https://rustup.rs).
- **Mac**: `xcode-select --install`, lalu jalankan perintah di [rustup.rs](https://rustup.rs).

### Untuk LibreOffice

    cd core
    cargo test --release --locked
    cargo build --release --locked

Kemudian timpa berkas jadi dengan hasilnya, masih dari folder `core`:

| Komputer Anda | Perintah |
|---|---|
| Ubuntu, Intel/AMD | `cp target/release/libberumus.so ../libreoffice/pythonpath/mtmath/lib/libberumus-x86_64.so` |
| Ubuntu, ARM | `cp target/release/libberumus.so ../libreoffice/pythonpath/mtmath/lib/libberumus-aarch64.so` |
| Mac, Apple Silicon | `cp target/release/libberumus.dylib ../libreoffice/pythonpath/mtmath/lib/libberumus-aarch64.dylib` |
| Mac, Intel | `cp target/release/libberumus.dylib ../libreoffice/pythonpath/mtmath/lib/libberumus-x86_64.dylib` |
| Windows, Intel/AMD | `copy target\release\berumus.dll ..\libreoffice\pythonpath\mtmath\lib\berumus-x86_64.dll` |
| Windows, ARM | `copy target\release\berumus.dll ..\libreoffice\pythonpath\mtmath\lib\berumus-aarch64.dll` |

Pustaka ini harus sejenis dengan prosesor yang dituju LibreOffice Anda. Jika Anda memakai LibreOffice versi Intel/AMD di komputer ARM, lewati langkah ini.

Kembali dengan `cd ..`.

### Untuk Word

Word memakai inti dalam bentuk WebAssembly, dengan berkas yang sama di semua komputer:

    rustup target add wasm32-unknown-unknown
    cd core
    cargo build --release --locked --target wasm32-unknown-unknown
    cp target/wasm32-unknown-unknown/release/berumus.wasm ../word/core/berumus.wasm
    cd ..

Ukurannya sedikit lebih besar daripada berkas jadi, yang juga diperkecil dengan `wasm-opt`. `word/core/berumus-fallback.js` hanya untuk mesin Internet Explorer dan tidak perlu diubah.

### Semua hasil kompilasi sekaligus

`core/build.sh` membuat kesembilan berkas di `core/dist` untuk semua sistem, dan dijalankan di Ubuntu. Ini hanya diperlukan untuk menerbitkan Berumus. Lamanya sekitar lima menit, dan [Node.js](https://nodejs.org) 22 atau yang lebih baru juga diperlukan.

    sudo apt install build-essential gcc-mingw-w64-x86-64 gcc-mingw-w64-i686 python3-venv
    rustup target add wasm32-unknown-unknown x86_64-unknown-linux-gnu aarch64-unknown-linux-gnu x86_64-pc-windows-gnu i686-pc-windows-gnu aarch64-pc-windows-gnullvm x86_64-apple-darwin aarch64-apple-darwin
    python3 -m venv ~/berumus-tools
    ~/berumus-tools/bin/pip install ziglang cargo-zigbuild
    npm install --prefix ~/berumus-tools binaryen terser acorn
    PATH=~/berumus-tools/bin:$PATH NODE_MODULES=~/berumus-tools/node_modules core/build.sh
    cp core/dist/*.so core/dist/*.dll core/dist/*.dylib libreoffice/pythonpath/mtmath/lib/
    cp core/dist/berumus.wasm core/dist/berumus-fallback.js word/core/

## 3. Membangun dan memasang Berumus untuk LibreOffice

Diperlukan LibreOffice 7.4 atau yang lebih baru. Tutup dulu LibreOffice.

**Ubuntu atau Debian**

    sudo apt install zip unzip
    cd libreoffice
    ./build_deb.sh
    sudo apt install --reinstall ./berumus-libreoffice_*_all.deb

`--reinstall` diperlukan jika versi yang sama sudah terpasang. Jika di folder itu ada paket dari beberapa versi, tulis nama berkasnya secara lengkap.

**Mac**

    cd libreoffice
    ./build.sh

**Windows**

    cd libreoffice
    tar -a -c -f berumus-libreoffice.zip --exclude __pycache__ META-INF description.xml Addons.xcu Accelerators.xcu Jobs.xcu mtmath_addon.py licences pythonpath
    move -Force berumus-libreoffice.zip berumus-libreoffice.oxt

Di Mac dan Windows, buka LibreOffice, pilih **Perkakas > Manajer Ekstensi > Tambah**, pilih `berumus-libreoffice.oxt` di folder `libreoffice`, lalu buka ulang LibreOffice. Jika Berumus di Windows dulu dipasang dengan `.exe` atau `.msi`, lepas dulu yang itu.

Menu **Berumus** kemudian ada di Writer.

## 4. Membangun dan memasang Berumus untuk Word (Windows)

1. Pasang alatnya, lalu buka jendela PowerShell baru:

       winget install OpenJS.NodeJS.LTS
       winget install Microsoft.DotNet.SDK.10
       winget install NSIS.NSIS

2. Tentukan apakah Anda memerlukan pembaca gambar, yang mengubah gambar rumus menjadi persamaan.

   - **Tanpa pembaca gambar**:

         cd word
         mkdir models, dist -Force
         Set-Content models/none.txt none

   - **Dengan pembaca gambar**: pasang Python (`winget install Python.Python.3.13`), buka **Git Bash** di folder `berumus`, lalu jalankan perintah ini. Unduhannya sekitar 180 MB.

         cd word
         mkdir -p dist
         python -m pip install onnx numpy
         PYTHON=python setup/get-models.sh

     Setelah itu, masuk ke folder `word` di PowerShell.

3. Bangun dari folder `word` di PowerShell:

       npm.cmd ci
       node build.mjs
       dotnet build addin -c Release
       dotnet build register -c Release
       & "C:\Program Files (x86)\NSIS\makensis.exe" setup/installer.nsi

4. Tutup Word, lalu jalankan `dist\Berumus-Word-Setup.exe`. Installer ini menggantikan Berumus yang sudah terpasang, dan setelan Anda tetap ada. Jika yang terpasang adalah versi MSI, lepas dulu versi itu.
5. Buka Word dan pilih tab **Berumus**.

## Word di Mac

Word di Mac memuat Berumus dari alamat web. Karena itu, hasil bangun Anda perlu ditaruh di web dengan HTTPS, misalnya di GitHub Pages milik Anda. Node.js diperlukan. Ganti `https://example.org/berumus` dan `https://example.org` dengan alamat Anda:

    cd word
    sed -i '' -e 's|https://madsyair.github.io/berumus/word-mac|https://example.org/berumus|g' -e 's|https://madsyair.github.io|https://example.org|g' mac/manifest.xml mac/install.sh
    mkdir -p models && echo none > models/none.txt
    npm ci
    node build.mjs

Taruh isi `web-mac` di alamat itu, jalankan `sh mac/install.sh`, lalu buka ulang Word.

## Apakah Windows memblokir program yang saya bangun sendiri?

Ada dua perlindungan yang cara kerjanya berbeda:

- **SmartScreen** ("Windows protected your PC") [memeriksa berkas yang bertanda berasal dari internet](https://textslashplain.com/2023/08/23/smartscreen-application-reputation-in-pictures). Berkas yang Anda bangun di komputer yang sama tidak bertanda seperti itu, jadi peringatan ini umumnya tidak muncul. Di komputer lain yang mengunduh berkas Anda, peringatan itu bisa muncul.
- **Smart App Control** di Windows 11 memeriksa [semua program, bukan hanya yang diunduh](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation). Jika aktif, fitur ini juga bisa memblokir hasil bangun Anda karena tidak bertanda tangan digital, begitu pula alat kompilasi yang tidak bertanda tangan. [Pengecualian untuk satu program saja tidak tersedia](https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003).

Jadi, membangun Berumus sendiri tidak membuatnya lolos dari Smart App Control. Periksa di **Windows Security > App & browser control > Smart App Control settings**. Jika **Off**, fitur itu tidak memblokir apa pun. Jika **On**, baca dulu [catatan di README](README.id.md#jika-pemasangan-diblokir-windows-smart-app-control) sebelum mematikannya.

## Jika ada masalah

| Pesan | Yang perlu dilakukan |
|---|---|
| `cargo`, `node`, atau `dotnet` tidak ditemukan | Buka jendela baru setelah memasang alatnya |
| `running scripts is disabled` dari PowerShell | Tulis `npm.cmd`, bukan `npm` |
| `link.exe` not found | Pasang C++ Build Tools (langkah 2) |
| `Can't open output file` dari NSIS | Buat folder `word/dist` |
| `ENOENT ... 'models'` dari `node build.mjs` | Kerjakan dulu langkah 4 nomor 2 |
| `$'\r': command not found` | Ambil ulang kodenya dengan `-c core.autocrlf=false` |
| Perubahan tidak tampak di LibreOffice | Tutup semua jendelanya, lalu buka lagi. Di Ubuntu, pakai `--reinstall` |

Cara melepas Berumus ada di [README](README.id.md#cara-melepas-uninstall). Untuk mengembalikan berkas inti yang Anda timpa: `git checkout core libreoffice word/core`. Perintah ini juga membuang perubahan Anda yang lain di folder-folder itu.

## Yang sudah dicoba

Sudah dicoba di Ubuntu 24.04 (Intel/AMD) dengan Rust 1.100, Node.js 22, dan .NET 8: seluruh langkah 2, pembangunan dan pemasangan paket LibreOffice dengan inti hasil kompilasi sendiri yang kemudian berjalan di LibreOffice 24.2, serta pembangunan installer Word. GitHub [menjalankan](.github/workflows) uji inti di Windows dan Mac, dan membangun installer Word di Windows dengan perintah yang sama. Belum dicoba: perintah `winget`, inti hasil kompilasi sendiri di dalam LibreOffice untuk Windows atau Mac, dan panel Word di Mac dari alamat sendiri.
