"""Builds every Berumus logo file. Usage: python3 build_logo.py OUT_DIR FONT.woff2
Needs: pip install shapely fonttools brotli cairosvg pillow"""
import io, os, sys
import cairosvg
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image
from shapely.geometry import LineString, box

NAVY, WHITE, SKY = '#0B2A6F', '#FFFFFF', '#4CC3FF'
BLUE = '#1677E6'  # stands in for SKY on white
OUT, FONT = sys.argv[1], sys.argv[2]

def rounded(x0, y0, x1, y1, r):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, quad_segs=24)

def curve(points, n=60):
    """A smooth line through cubic Bezier pieces that share their end points."""
    line = []
    for i in range(0, len(points) - 1, 3):
        a, b, c, d = points[i:i + 4]
        line += [tuple((1-t)**3*a[k] + 3*(1-t)**2*t*b[k] + 3*(1-t)*t*t*c[k] + t**3*d[k] for k in (0, 1))
                 for t in (j/n for j in range(n + 1))]
    return LineString(line)

def mark(hole, stroke):
    """The Greek letter beta with a formula box where its exponent goes."""
    letter = curve([(56, 222), (56, 180), (56, 130), (56, 94), (56, 56), (78, 42), (102, 42), (130, 42), (146, 60), (146, 82),
                    (146, 106), (128, 120), (96, 120), (140, 118), (166, 138), (166, 162), (166, 190), (144, 206), (116, 206),
                    (88, 206), (60, 196), (56, 166)]).buffer(stroke/2, quad_segs=24)
    slot = rounded(172, 34, 224, 86, 10)
    return letter, slot.difference(rounded(188, 50, 208, 70, 3)) if hole else slot

def full(): return mark(True, 29)
def small(): return mark(False, 32)

def path(shape):
    rings = [r for p in getattr(shape, 'geoms', [shape]) for r in (p.exterior, *p.interiors)]
    return ''.join('M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in r.simplify(.03).coords[:-1]) + 'Z' for r in rings)

def two(shapes, c1, c2):
    return f'<path fill="{c1}" d="{path(shapes[0])}"/><path fill="{c2}" d="{path(shapes[1])}"/>'

def svg(body, w=256, h=256, box=None):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box or f"0 0 {w} {h}"}" width="{w}" height="{h}" '
            f'role="img" aria-label="Berumus"><title>Berumus</title>{body}</svg>')

def tile(shapes): return svg(f'<rect width="256" height="256" rx="56" fill="{NAVY}"/>' + two(shapes, WHITE, SKY))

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
save('berumus-mark', svg(two(full(), NAVY, BLUE)))
save('berumus-mark-mono', svg(two(full(), '#000', '#000')))
pick = lambda s: tiny if s < 24 else big
for s in (16, 32, 64, 80, 128, 256): png(pick(s), s).save(f'{OUT}/assets/icon-{s}.png')
sizes = (16, 20, 24, 32, 40, 48, 64, 128, 256)
images = [png(pick(s), s) for s in sizes]
images[-1].save(f'{OUT}/setup/icon.ico', sizes=[(s, s) for s in sizes], append_images=images[:-1],
                bitmap_format='bmp')
for name, ink, accent in (('berumus-logo', NAVY, BLUE), ('berumus-logo-dark', WHITE, SKY)):
    a, x = word('Be', 150, 288, 180, ink); b, x = word('rumus', 150, x, 180, accent)
    w = round(x + 12)
    save(name, svg(f'<rect width="256" height="256" rx="56" fill="{NAVY}"/>' + two(full(), WHITE, SKY) + a + b, w, 256), w)
