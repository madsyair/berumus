#!/bin/sh
# Give the product another name, everywhere: rename.sh OldName NewName   (then rebuild core and both add-ins)
# "FormulaInk" stays where installers and add-in take over what that version left behind.
set -e
l() { echo "$1" | tr A-Z a-z; }; u() { echo "$1" | tr a-z A-Z; }
s="s/$1/$2/g;s/$(l "$1")/$(l "$2")/g;s/$(u "$1")/$(u "$2")/g"
git ls-files | grep -i "$1" | while read -r f; do n=$(echo "$f" | sed "$s"); mkdir -p "$(dirname "$n")"; git mv "$f" "$n"; done
git grep -Ili "$1" | xargs sed -i "$s"
python3 libreoffice/tools/make_menu.py
