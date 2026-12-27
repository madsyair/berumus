# Build and install Berumus from source

[Bahasa Indonesia](BUILDING.id.md)

You only need this if you want to change Berumus or prefer to build it yourself. Otherwise take a [ready file](README.md#which-file-do-i-install).

| What you want | Steps |
|---|---|
| Berumus for LibreOffice, from source | 1, 3 |
| Berumus for Word on Windows, from source | 1, 4 |
| The same, with the Rust core built by you as well | 1, 2, then 3 or 4 |

Step 2 can be left out because the repository contains ready builds of the core, made from the same source.

## 1. Get the source

    git clone -c core.autocrlf=false https://github.com/madsyair/berumus.git
    cd berumus

The option `core.autocrlf=false` keeps the scripts usable on Windows. Every step below starts in this folder, `berumus`. On Windows, use PowerShell unless the step says otherwise.

If Git is missing: `winget install Git.Git` on Windows, `sudo apt install git` on Ubuntu, `xcode-select --install` on the Mac.

## 2. Build the Rust core (optional)

The core reads, converts and draws equations. Install Rust first:

- **Windows**: `winget install Rustlang.Rustup`, then open a new PowerShell window. For LibreOffice you also need Microsoft's [C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the workload **Desktop development with C++** (several GB). For Word you do not.
- **Ubuntu**: `sudo apt install build-essential curl`, then the command on [rustup.rs](https://rustup.rs).
- **Mac**: `xcode-select --install`, then the command on [rustup.rs](https://rustup.rs).

### For LibreOffice

    cd core
    cargo test --release --locked
    cargo build --release --locked

Then copy the result over the ready build, still in the folder `core`:

| Your computer | Command |
|---|---|
| Ubuntu, Intel/AMD | `cp target/release/libberumus.so ../libreoffice/pythonpath/mtmath/lib/libberumus-x86_64.so` |
| Ubuntu, ARM | `cp target/release/libberumus.so ../libreoffice/pythonpath/mtmath/lib/libberumus-aarch64.so` |
| Mac, Apple silicon | `cp target/release/libberumus.dylib ../libreoffice/pythonpath/mtmath/lib/libberumus-aarch64.dylib` |
| Mac, Intel | `cp target/release/libberumus.dylib ../libreoffice/pythonpath/mtmath/lib/libberumus-x86_64.dylib` |
| Windows, Intel/AMD | `copy target\release\berumus.dll ..\libreoffice\pythonpath\mtmath\lib\berumus-x86_64.dll` |
| Windows, ARM | `copy target\release\berumus.dll ..\libreoffice\pythonpath\mtmath\lib\berumus-aarch64.dll` |

The library must be for the same processor as LibreOffice itself. If you run the Intel/AMD version of LibreOffice on an ARM computer, leave out this step.

Go back with `cd ..`.

### For Word

Word uses the core as WebAssembly, the same file on every computer:

    rustup target add wasm32-unknown-unknown
    cd core
    cargo build --release --locked --target wasm32-unknown-unknown
    cp target/wasm32-unknown-unknown/release/berumus.wasm ../word/core/berumus.wasm
    cd ..

The file is a little larger than the ready one, which is also run through `wasm-opt`. `word/core/berumus-fallback.js` is only for the Internet Explorer engine and stays as it is.

### All builds at once

`core/build.sh` makes all nine files in `core/dist` on Ubuntu, for all systems. This is only needed to publish Berumus. It takes about five minutes and also needs [Node.js](https://nodejs.org) 22 or later.

    sudo apt install build-essential gcc-mingw-w64-x86-64 gcc-mingw-w64-i686 python3-venv
    rustup target add wasm32-unknown-unknown x86_64-unknown-linux-gnu aarch64-unknown-linux-gnu x86_64-pc-windows-gnu i686-pc-windows-gnu aarch64-pc-windows-gnullvm x86_64-apple-darwin aarch64-apple-darwin
    python3 -m venv ~/berumus-tools
    ~/berumus-tools/bin/pip install ziglang cargo-zigbuild
    npm install --prefix ~/berumus-tools binaryen terser acorn
    PATH=~/berumus-tools/bin:$PATH NODE_MODULES=~/berumus-tools/node_modules core/build.sh
    cp core/dist/*.so core/dist/*.dll core/dist/*.dylib libreoffice/pythonpath/mtmath/lib/
    cp core/dist/berumus.wasm core/dist/berumus-fallback.js word/core/

## 3. Build and install Berumus for LibreOffice

You need LibreOffice 7.4 or later. Close it first.

**Ubuntu or Debian**

    sudo apt install zip unzip
    cd libreoffice
    ./build_deb.sh
    sudo apt install --reinstall ./berumus-libreoffice_*_all.deb

`--reinstall` is needed when the same version is already installed. If the folder holds packages of several versions, write the full file name.

**Mac**

    cd libreoffice
    ./build.sh

**Windows**

    cd libreoffice
    tar -a -c -f berumus-libreoffice.zip --exclude __pycache__ META-INF description.xml Addons.xcu Accelerators.xcu Jobs.xcu mtmath_addon.py licences pythonpath
    move -Force berumus-libreoffice.zip berumus-libreoffice.oxt

On the Mac and Windows, then open LibreOffice, choose **Tools > Extension Manager > Add**, pick `berumus-libreoffice.oxt` in the folder `libreoffice`, and restart LibreOffice. If Berumus was installed on Windows with the `.exe` or `.msi`, uninstall that first.

The **Berumus** menu is then in Writer.

## 4. Build and install Berumus for Word (Windows)

1. Install the tools, then open a new PowerShell window:

       winget install OpenJS.NodeJS.LTS
       winget install Microsoft.DotNet.SDK.10
       winget install NSIS.NSIS

2. Choose whether you want the picture reader, which turns a picture into an equation.

   - **Without it**:

         cd word
         mkdir models, dist -Force
         Set-Content models/none.txt none

   - **With it**: install Python (`winget install Python.Python.3.13`), then open **Git Bash** in the folder `berumus` and run this. It downloads about 180 MB.

         cd word
         mkdir -p dist
         python -m pip install onnx numpy
         PYTHON=python setup/get-models.sh

     Then go to the folder `word` in PowerShell.

3. Build, in the folder `word` in PowerShell:

       npm.cmd ci
       node build.mjs
       dotnet build addin -c Release
       dotnet build register -c Release
       & "C:\Program Files (x86)\NSIS\makensis.exe" setup/installer.nsi

4. Close Word and run `dist\Berumus-Word-Setup.exe`. It replaces an installed Berumus and keeps your settings. If the MSI version is installed, uninstall that first.
5. Open Word and choose the **Berumus** tab.

## Word on the Mac

Word on the Mac loads Berumus from a web address, so your own build needs a place on the web with HTTPS, for example your own GitHub Pages. You need Node.js. Replace `https://example.org/berumus` and `https://example.org` with your address:

    cd word
    sed -i '' -e 's|https://madsyair.github.io/berumus/word-mac|https://example.org/berumus|g' -e 's|https://madsyair.github.io|https://example.org|g' mac/manifest.xml mac/install.sh
    mkdir -p models && echo none > models/none.txt
    npm ci
    node build.mjs

Put the contents of `web-mac` at that address, then run `sh mac/install.sh` and open Word again.

## Does Windows block a program I built myself?

There are two protections, and they differ:

- **SmartScreen** ("Windows protected your PC") [checks files marked as coming from the internet](https://textslashplain.com/2023/08/23/smartscreen-application-reputation-in-pictures). A file you built on the same computer has no such mark, so this warning normally does not appear. It can appear on another computer that downloads your file.
- **Smart App Control** in Windows 11 checks [all programs, not only downloaded ones](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation). When it is on, it can also block what you built, because it has no digital signature, and unsigned tools used for building. [There is no exception for a single program](https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003).

So building Berumus yourself does not get around Smart App Control. See **Windows Security > App & browser control > Smart App Control settings**. If it is **Off**, it blocks nothing. If it is **On**, read [the notes in the README](README.md#if-windows-blocks-the-installation-smart-app-control) before you turn it off.

## If something goes wrong

| Message | What to do |
|---|---|
| `cargo`, `node`, `dotnet` not found | Open a new window after installing the tools |
| `running scripts is disabled` from PowerShell | Write `npm.cmd` instead of `npm` |
| `link.exe` not found | Install the C++ Build Tools (step 2) |
| `Can't open output file` from NSIS | Make the folder `word/dist` |
| `ENOENT ... 'models'` from `node build.mjs` | Do step 4.2 first |
| `$'\r': command not found` | Clone again with `-c core.autocrlf=false` |
| The change does not appear in LibreOffice | Close all its windows and open it again; on Ubuntu, use `--reinstall` |

To remove Berumus, see [Uninstall](README.md#uninstall). To undo your copies of the core: `git checkout core libreoffice word/core`; this also discards your other changes in those folders.

## What has been tried

Tried on Ubuntu 24.04 (Intel/AMD) with Rust 1.100, Node.js 22 and .NET 8: all of step 2, building and installing the LibreOffice package with a self-built core, which then ran in LibreOffice 24.2, and building the Word installer. GitHub [runs](.github/workflows) the core's tests on Windows and the Mac, and builds the Word installer on Windows with the same commands. Not tried: the `winget` commands, a self-built core inside LibreOffice on Windows or the Mac, and a self-hosted pane for Word on the Mac.
