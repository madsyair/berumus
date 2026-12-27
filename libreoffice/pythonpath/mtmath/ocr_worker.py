"""Reads the equation in a picture.  Runs in its own Python environment:

    python ocr_worker.py <model folder> <picture>     -> JSON {"latex": [...]} or {"error": ...} on stdout

The models are those of RapidLaTeXOCR (MIT licence), an ONNX version of LaTeX-OCR
(MIT licence); the picture is prepared the way they were trained.
"""
import json
import os
import re
import sys

import numpy as np
import onnxruntime
from PIL import Image

MAX_WIDTH, MAX_HEIGHT, STEP = 672, 192, 32
START, END, LONGEST = 1, 2, 512
SCALES = (None, 0.85, 0.7, 0.6, 0.5, 0.42)      # of the size the resizer picks
AGREEMENT = 0.02                # bonus for a reading found at several sizes


def cropped(image):
    """Dark writing on white, cut to the writing; None for an empty picture."""
    image = image.convert("RGBA")
    white = Image.new("RGBA", image.size, "white")
    data = np.asarray(Image.alpha_composite(white, image).convert("L")).astype(np.float32)
    low, high = data.min(), data.max()
    if high - low < 16:
        # white writing on a transparent ground
        data = 255 - np.asarray(image)[..., 3].astype(np.float32)
        low, high = data.min(), data.max()
        if high - low < 16:
            return None
    data = (data - low) / (high - low) * 255
    if data.mean() <= 128:
        data = 255 - data
    rows, columns = np.where(data < 128)
    data = data[rows.min():rows.max() + 1, columns.min():columns.max() + 1]
    return Image.fromarray(data.astype(np.uint8))


def padded(image):
    """On a white canvas whose sides are multiples of STEP."""
    if image.width > MAX_WIDTH or image.height > MAX_HEIGHT:
        r = max(image.width / MAX_WIDTH, image.height / MAX_HEIGHT)
        image = image.resize((max(1, int(image.width / r)), max(1, int(image.height / r))),
                             Image.Resampling.BILINEAR)
    canvas = Image.new("L", tuple(-(-side // STEP) * STEP for side in image.size), 255)
    canvas.paste(image, (0, 0))
    return canvas


def numbers(image):
    data = np.asarray(image).astype(np.float32) / 255
    return ((data - 0.7931) / 0.1738)[None, None].astype(np.float32)


class Reader:
    def __init__(self, folder):
        options = onnxruntime.SessionOptions()
        options.log_severity_level = 3
        self.sessions = {
            name: onnxruntime.InferenceSession(os.path.join(folder, name + ".onnx"), options,
                                               providers=["CPUExecutionProvider"])
            for name in ("image_resizer", "encoder", "decoder")}
        with open(os.path.join(folder, "tokenizer.json"), encoding="utf-8") as f:
            stored = json.load(f)
        self.tokens = {i: t for t, i in stored["model"]["vocab"].items()}
        self.special = {t["id"] for t in stored["added_tokens"]}

    def run(self, name, *values):
        session = self.sessions[name]
        return session.run(None, {i.name: v for i, v in zip(session.get_inputs(), values)})[0]

    def fitted(self, image):
        """Scaled to the size of writing the model reads best."""
        source, scale = padded(image), 1.0
        width, height = source.size
        for _ in range(10):
            height = max(1, int(height * scale))
            method = Image.Resampling.BILINEAR if scale > 1 else Image.Resampling.LANCZOS
            result = source.resize((width, height), method)
            result = padded(cropped(result) or result)      # thin lines can fade away
            width = (int(np.argmax(self.run("image_resizer", numbers(result)))) + 1) * STEP
            if width == result.width:
                break
            scale = width / result.width
        return result

    def written(self, image):
        """-> (confidence, LaTeX); the confidence is a mean log probability."""
        context = self.run("encoder", numbers(image))
        found, total = [START], 0.0
        while len(found) < LONGEST and found[-1] != END:
            row = np.array([found], dtype=np.int64)
            scores = self.run("decoder", row, np.ones_like(row, dtype=bool), context)
            scores = scores[0, -1].astype(np.float64)
            best = int(np.argmax(scores))
            total -= np.log(np.exp(scores - scores[best]).sum())
            found.append(best)
        text = "".join(self.tokens.get(i, "") for i in found if i not in self.special)
        return total / len(found), tidy(text.replace("\u0120", " "))

    def read(self, image):
        """LaTeX of the picture, the most credible reading first.

        The model is sensitive to the size of the writing, so it is tried at several."""
        image = cropped(image)
        if image is None:
            return []
        fitted = self.fitted(image)
        scale = min(fitted.width / image.width, 4.0)
        readings, seen = {}, set()
        for candidate in SCALES:
            if candidate is None:
                shown = fitted
            else:
                r = scale * candidate
                size = max(1, round(image.width * r)), max(1, round(image.height * r))
                shown = padded(image.resize(size, Image.Resampling.LANCZOS))
            confidence, latex = self.written(shown)
            if latex:
                readings[latex] = max(confidence, readings.get(latex, -99.0)) + \
                    (AGREEMENT if latex in seen else 0)
                seen.add(latex)
        return sorted(readings, key=readings.get, reverse=True)


def tidy(latex):
    """Remove the spaces between tokens, except after commands and in text."""
    latex = re.sub(r"\\(operatorname|mathrm|text|mathbf|mathit)\s*(\*?)\s*\{([^{}]*)\}",
                   lambda m: "\\%s%s{%s}" % (m.group(1), m.group(2), m.group(3).replace(" ", "")),
                   latex)
    latex = re.sub(r"(?<!\\)\\\s+", "\\\\\0", latex)          # a spaced "\ "
    latex = re.sub(r"(\\[A-Za-z]+)\s+(?=[A-Za-z])", "\\1\0", latex)
    return re.sub(r"\s+", "", latex).replace("\0", " ")


# Kinds of pictures that are accepted.
FORMATS = ("PNG", "JPEG", "BMP", "GIF", "TIFF", "WEBP")
MOST = 20000000                 # pixels; a whole page at 400 dots per inch has 15 million


def small_enough(image):
    return image.width * image.height <= MOST


def main(folder, path):
    with Image.open(path, formats=FORMATS) as image:
        if small_enough(image):
            answer = {"latex": Reader(folder).read(image)}
        else:
            answer = {"error": "the picture is too large"}
    sys.stdout.write(json.dumps(answer))


if __name__ == "__main__":
    main(*sys.argv[1:3])
