#!/bin/sh
# Build the extension: ./build.sh [output.oxt]
cd "$(dirname "$0")" || exit 1
out=${1:-formulaink-libreoffice.oxt}
rm -f "$out"
zip -q -X -r "$out" META-INF description.xml Addons.xcu Accelerators.xcu Jobs.xcu mtmath_addon.py licences pythonpath -x '*__pycache__*'
