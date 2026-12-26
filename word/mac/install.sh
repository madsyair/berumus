#!/bin/sh
# Adds Berumus to Word on the Mac, for the user that runs this:
#   curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh | sh
# and takes it away again:
#   curl -fsSL https://madsyair.github.io/berumus/word-mac/install.sh | sh -s remove
# It only puts one file, or deletes it, in the folder where Word looks for add-ins.
set -eu
from=https://madsyair.github.io/berumus/word-mac/manifest.xml
data="$HOME/Library/Containers/com.microsoft.Word/Data"
folder="$data/Documents/wef"
file="$folder/berumus.xml"

stop() { printf '%s\n' "$@" >&2; exit 1; }

[ "$(uname)" = Darwin ] || stop "This is for the Mac." "Ini untuk Mac."
if [ "${1:-}" = remove ]; then
  rm -f "$file"
  echo "Berumus was removed. Quit Word and open it again."
  echo "Berumus sudah dilepas. Tutup Word (Command+Q), lalu buka lagi."
  exit 0
fi
[ -d "$data" ] || stop "Word was not found, or has never been opened. Open Word once, then run this again." \
  "Word tidak ditemukan atau belum pernah dibuka. Buka Word sekali, lalu jalankan lagi perintah ini."
new=$(mktemp)
trap 'rm -f "$new"' EXIT
curl -fsSL "$from" -o "$new" || stop "The download failed. Check the internet connection." "Unduhan gagal. Periksa sambungan internet."
grep -q '<OfficeApp' "$new" || stop "The downloaded file is damaged." "Berkas yang diunduh rusak."
mkdir -p "$folder" && cp "$new" "$file" || stop \
  "macOS did not allow it. Open System Settings > Privacy & Security > App Management or Files and Folders, allow Terminal, then run this again." \
  "macOS tidak mengizinkan. Buka System Settings > Privacy & Security > App Management atau Files and Folders, izinkan Terminal, lalu jalankan lagi."
echo "Berumus was added. Quit Word (Command+Q), open it again, then choose Home > Add-ins > Berumus."
echo "Berumus sudah ditambahkan. Tutup Word (Command+Q), buka lagi, lalu pilih Home > Add-ins > Berumus."
