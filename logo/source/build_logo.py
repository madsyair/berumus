"""Builds every Berumus logo file. Usage: python3 build_logo.py OUT_DIR FONT.woff2
Needs: pip install shapely fonttools brotli cairosvg pillow"""
import io, os, sys
import cairosvg
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image
from shapely.geometry import Point, box

PLUM, CREAM, GOLD = '#3B1D4A', '#FFF3DF', '#FFB22E'
GOLD_ON_WHITE = '#E08A00'
OUT, FONT = sys.argv[1], sys.argv[2]

def rounded(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, quad_segs=24)

def mark(hole, stroke=30):
    """The letter b with a formula box where its exponent goes."""
    x, y, r = 113, 160, 58
    bowl = Point(x, y).buffer(r, quad_segs=48).union(rounded(x - r, y, x + 8, y + r, 8)).union(box(x - r, y - 8, x, y + 20))
    stem = rounded(x - r, 37, x - r + stroke, y + 30, stroke/2)
    letter = stem.union(bowl).difference(Point(x, y).buffer(r - stroke, quad_segs=48))
    slot = rounded(145, 42, 203, 100, 10)
    return letter, slot.difference(rounded(163, 60, 185, 82, 3)) if hole else slot

def full(): return mark(True)
def small(): return mark(False, 34)

def path(shape):
    rings = [r for p in getattr(shape, 'geoms', [shape]) for r in (p.exterior, *p.interiors)]
    return ''.join('M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in r.simplify(.03).coords[:-1]) + 'Z' for r in rings)

def two(shapes, c1, c2):
    return f'<path fill="{c1}" d="{path(shapes[0])}"/><path fill="{c2}" d="{path(shapes[1])}"/>'

def svg(body, w=256, h=256, box=None):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box or f"0 0 {w} {h}"}" width="{w}" height="{h}" '
            f'role="img" aria-label="Berumus"><title>Berumus</title>{body}</svg>')

def tile(shapes): return svg(f'<rect width="256" height="256" rx="56" fill="{PLUM}"/>' + two(shapes, CREAM, GOLD))

def word(text, size, x, y, colour):
    font = TTFont(FONT); glyphs, cmap, k = font.getGlyphSet(), font.getBestCmap(), size/font['head'].unitsPerEm
    pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.2f}')
    for ch in text:
        g = glyphs[cmap[ord(ch)]]
        g.draw(TransformPen(pen, (k, 0, 0, -k, x, y))); x += g.width*k - size*.012
    return f'<path fill="{colour}" d="{pen.getCommands()}"/>', x

def save(name, text, *sizes):
    with open(f'{OUT}/{name}.svg', 'w') as f: f.write(text)
    for w in sizes: cairosvg.svg2png(text.encode(), write_to=f'{OUT}/{name}.png', output_width=w)

def png(text, size): return Image.open(io.BytesIO(cairosvg.svg2png(text.encode(), output_width=size, output_height=size)))

os.makedirs(f'{OUT}/assets', exist_ok=True); os.makedirs(f'{OUT}/setup', exist_ok=True)
big, tiny = tile(full()), tile(small())
save('berumus-icon', big, 1024)
save('berumus-icon-small', tiny)
save('berumus-mark', svg(two(full(), PLUM, GOLD_ON_WHITE)))
save('berumus-mark-mono', svg(two(full(), '#000', '#000')))
pick = lambda s: tiny if s < 24 else big
for s in (16, 32, 64, 80, 128, 256): png(pick(s), s).save(f'{OUT}/assets/icon-{s}.png')
sizes = (16, 20, 24, 32, 40, 48, 64, 128, 256)
images = [png(pick(s), s) for s in sizes]
images[-1].save(f'{OUT}/setup/icon.ico', sizes=[(s, s) for s in sizes], append_images=images[:-1],
                bitmap_format='bmp')
for name, ink, gold in (('berumus-logo', PLUM, GOLD_ON_WHITE), ('berumus-logo-dark', CREAM, GOLD)):
    a, x = word('Be', 150, 288, 180, ink); b, x = word('rumus', 150, x, 180, gold)
    w = round(x + 12)
    save(name, svg(f'<rect width="256" height="256" rx="56" fill="{PLUM}"/>' + two(full(), CREAM, GOLD) + a + b, w, 256), w)
