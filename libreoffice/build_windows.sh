#!/bin/sh
# Build the Windows installer: ./build_windows.sh [output folder]      Needs NSIS (makensis).
# For trying out; releases are built with a newer NSIS than Ubuntu's, see .github/workflows/installers.yml.
# It hands the extension to an installed LibreOffice, for the current user.
set -e
cd "$(dirname "$0")"
out=$(realpath "${1:-.}")
version=$(sed -n 's/.*<version value="\([^"]*\)".*/\1/p' description.xml)
product=$(sed -n 's/^NAME = "\(.*\)"$/\1/p' pythonpath/mtmath/product.py)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
./build.sh "$work/x.oxt"
makensis -V2 -INPUTCHARSET UTF8 "-DNAME=$product" "-DVERSION=$version" "-DOXT=$work/x.oxt" \
    "-DOUT=$out/$product-LibreOffice-Setup.exe" windows/installer.nsi
