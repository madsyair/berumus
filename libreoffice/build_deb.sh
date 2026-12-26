#!/bin/sh
# Build the Ubuntu/Debian installer: ./build_deb.sh [output folder]
# It installs the extension for all users, next to LibreOffice's own extensions.
set -e
cd "$(dirname "$0")"
out=$(realpath "${1:-.}")
version=$(sed -n 's/.*<version value="\([^"]*\)".*/\1/p' description.xml)
product=$(sed -n 's/^NAME = "\(.*\)"$/\1/p' pythonpath/mtmath/product.py)
name=$(echo "$product" | tr 'A-Z ' 'a-z-')-libreoffice
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
chmod 755 "$work"
ext=$work/usr/lib/libreoffice/share/extensions/$name
doc=$work/usr/share/doc/$name
mkdir -p "$ext" "$doc" "$work/DEBIAN"
./build.sh "$work/x.oxt"
unzip -q "$work/x.oxt" -d "$ext"
rm "$work/x.oxt" "$ext"/pythonpath/mtmath/lib/*.dll "$ext"/pythonpath/mtmath/lib/*.dylib
cp README.md README.id.md "$doc"
{
    printf '%s for LibreOffice contains:\n\n' "$product"
    for f in licences/*; do printf -- '---- %s\n\n' "$(basename "$f" .txt)"; cat "$f"; echo; done
} > "$doc/copyright"
cat > "$work/DEBIAN/control" <<EOF
Package: $name
Version: $version
Architecture: all
Section: editors
Priority: optional
Maintainer: $product for LibreOffice <mtmath@localhost>
Installed-Size: $(du -sk "$work/usr" | cut -f1)
Depends: libreoffice-writer (>= 1:7.4), libreoffice-math (>= 1:7.4), python3-uno (>= 1:7.4), python3
Recommends: python3-venv
Conflicts: mathtype-libreoffice, rumuspad-libreoffice, formulaink-libreoffice
Replaces: mathtype-libreoffice, rumuspad-libreoffice, formulaink-libreoffice
Description: equation editor for LibreOffice Writer
 Opens and edits MathType equations, inserts equations with the look of LaTeX,
 Times or Word, numbers them and refers to them, converts from and to LaTeX,
 MathML and Word, and reads equations from pictures on this computer.
EOF
cat > "$work/DEBIAN/prerm" <<EOF
#!/bin/sh
set -e
# Python writes these at first use; dpkg does not know them.
find /usr/lib/libreoffice/share/extensions/$name -name __pycache__ -type d -prune \\
    -exec rm -rf {} + 2>/dev/null || true
EOF
chmod 755 "$work/DEBIAN/prerm"
find "$work/usr" -type d -exec chmod 755 {} +
find "$work/usr" -type f -exec chmod 644 {} +
dpkg-deb --build --root-owner-group -Zxz "$work" "$out/${name}_${version}_all.deb"
