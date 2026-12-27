#!/bin/sh
# Fetch the picture reader's models from RapidLaTeXOCR and make them smaller: get-models.sh   (into models/; needs Python with onnx; PYTHON names another one)
set -e
cd "$(dirname "$0")/.."
from=https://github.com/RapidAI/RapidLaTeXOCR/releases/download/v0.0.0
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p models "$work/half"
sums='1dc27b18d6a518d0d5ff3f4bb7bd98521fe80ad39e5b2a246d4109f1bb9d5019  tokenizer.json
e0b075c39700f64d50400f39c8fc186bbb3b5d84d31864008313f376603aca9d  image_resizer.onnx
01bf5dc25539ca0cd5b1bd29296ea495977a6ba5f629dc4178277809d26e5e7d  encoder.onnx
bd695497bf1b22279b7626f5916c79226e1e244c84355f8da7edfd2d921d0072  decoder.onnx'
script=$PWD/setup/shrink-models.py models=$PWD/models
cd "$work"
echo "$sums" | while read -r sum file; do curl -sSfL --retry 3 -o "$file" "$from/$file"; done
echo "$sums" | sha256sum -c -
"${PYTHON:-python3}" "$script"
cp tokenizer.json half/*.onnx "$models"
