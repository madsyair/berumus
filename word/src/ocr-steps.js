// The parts of formula reading that need no model: preparing the picture, joining the words.
export const INPUT = { maxWidth: 672, maxHeight: 192, min: 32, step: 32, begin: 1, end: 2, longest: 512, mean: 0.7931, deviation: 0.1738 };

const gray = (width, height, fill) => ({ width, height, data: new Float32Array(width * height).fill(fill === undefined ? 255 : fill) });

/** RGBA picture -> grey values 0..255, on white. */
export function toGray({ width, height, data }) {
  const g = gray(width, height);
  let low = 255, high = 0;
  for (let i = 0; i < g.data.length; i++) {
    const a = data[i * 4 + 3] / 255;
    const v = Math.round((data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) * a + 255 * (1 - a));
    g.data[i] = v;
    low = Math.min(low, v);
    high = Math.max(high, v);
  }
  if (high - low < 8) for (let i = 0; i < g.data.length; i++) g.data[i] = 255 - data[i * 4 + 3]; // white on transparent
  return g;
}

/** Stretch the contrast, make it dark on light and cut the margin. */
export function crop(g) {
  let low = 255, high = 0, sum = 0;
  g.data.forEach((v) => { low = Math.min(low, v); high = Math.max(high, v); });
  if (high - low < 1) return null; // nothing drawn
  const d = g.data.map((v) => ((v - low) / (high - low)) * 255);
  d.forEach((v) => { sum += v; });
  const light = sum / d.length > 128;
  let x0 = g.width, y0 = g.height, x1 = -1, y1 = -1;
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      const i = y * g.width + x;
      if (light ? d[i] < 128 : d[i] > 128) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = gray(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = d[(y + y0) * g.width + x + x0];
      out.data[y * out.width + x] = Math.floor(light ? v : 255 - v);
    }
  }
  return out;
}

/** On a white sheet whose sides are whole steps. */
export function sheet(g) {
  const up = (n) => Math.ceil(n / INPUT.step) * INPUT.step, out = gray(up(g.width), up(g.height));
  for (let y = 0; y < g.height; y++) out.data.set(g.data.subarray(y * g.width, (y + 1) * g.width), y * out.width);
  return out;
}
export function pad(g) {
  const c = crop(g);
  return c && sheet(c);
}

const sinc = (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
const FILTERS = {
  bilinear: [1, (x) => Math.max(0, 1 - Math.abs(x))],
  lanczos: [3, (x) => (Math.abs(x) < 3 ? sinc(x) * sinc(x / 3) : 0)],
};

/** Resample along rows, turned a quarter; twice gives the whole picture. */
function pass(g, size, [reach, weight]) {
  const out = gray(g.height, size), scale = g.width / size, wide = Math.max(1, scale);
  for (let i = 0; i < size; i++) {
    const mid = (i + 0.5) * scale;
    const a = Math.max(0, Math.round(mid - reach * wide)), b = Math.min(g.width, Math.round(mid + reach * wide));
    const w = [];
    let total = 0;
    for (let k = a; k < b; k++) { w.push(weight((k + 0.5 - mid) / wide)); total += w[w.length - 1]; }
    for (let y = 0; y < g.height; y++) {
      let v = 0;
      for (let k = a; k < b; k++) v += g.data[y * g.width + k] * w[k - a];
      out.data[i * g.height + y] = Math.min(255, Math.max(0, Math.round(v / total)));
    }
  }
  return out;
}
export const resize = (g, width, height, filter) =>
  (g.width === width && g.height === height ? g : pass(pass(g, width, FILTERS[filter]), height, FILTERS[filter]));

export function fit(g) {
  const over = Math.max(g.width / INPUT.maxWidth, g.height / INPUT.maxHeight);
  let r = g;
  if (over > 1) r = resize(g, Math.max(1, Math.floor(g.width / over)), Math.max(1, Math.floor(g.height / over)), 'bilinear');
  if (r.width >= INPUT.min && r.height >= INPUT.min) return r;
  const out = gray(Math.max(r.width, INPUT.min), Math.max(r.height, INPUT.min));
  for (let y = 0; y < r.height; y++) out.data.set(r.data.subarray(y * r.width, (y + 1) * r.width), y * out.width);
  return out;
}

const numbers = (g) => ({ width: g.width, height: g.height, data: g.data.map((v) => (v / 255 - INPUT.mean) / INPUT.deviation) });

/** Cropped picture in other sizes: factor of the width that prepare() chose. */
export function scaled(cropped, chosen, factor) {
  const r = Math.min(chosen / cropped.width, 4) * factor, side = (n) => Math.max(1, Math.round(n * r));
  return numbers(sheet(fit(resize(cropped, side(cropped.width), side(cropped.height), 'lanczos'))));
}

/** Cropped picture -> model input.  widthClass asks the resizer which width it prefers. */
export async function prepare(cropped, widthClass) {
  const start = fit(sheet(cropped));
  let ratio = 1, w = start.width, h = start.height, input;
  for (let i = 0; i < 10; i++) {
    h = Math.max(1, Math.trunc(h * ratio));
    const padded = pad(fit(resize(start, w, h, ratio > 1 ? 'bilinear' : 'lanczos')));
    if (!padded) throw new Error('blank');
    const g = fit(padded);
    input = numbers(g);
    w = (await widthClass(input) + 1) * INPUT.step;
    if (w === g.width) break;
    ratio = w / g.width;
  }
  return input;
}

/** Vocabulary words -> LaTeX. */
export function tokens(list) {
  const s = list.join('').replace(/\u0120/g, ' ').replace(/\[(EOS|BOS|PAD)\]/g, '').trim();
  // letters of a name come one by one
  const t = s.replace(/(\\(?:operatorname|mathrm|text|mathbf)\s?\*?\s*)\{([^{}]*)\}/g,
    (_, c, t) => c.replace(/\s/g, '') + '{' + (/^\S( \S)+$/.test(t.trim()) ? t.replace(/ (?!~)/g, '') : t.trim()) + '}');
  const tidy = t.replace(/\\(large|Large|small|scriptsize|footnotesize|normalsize|tiny|boldmath|nonumber)(?![A-Za-z])/g, '')
    .replace(/\\\^/g, '').replace(/\\mathsf\s*\{\s*T\s*\}/g, '\\top ').replace(/(\\[,!;:]|\\q?quad|~|\{\s*\}|\s)+$/, '');
  const open = (tidy.match(/\\left(?![A-Za-z])/g) || []).length - (tidy.match(/\\right(?![A-Za-z])/g) || []).length;
  return tidy + (open > 0 ? new Array(open + 1).join(' \\right.') : '');
}

/** Length without a tail that only repeats itself; the reader sometimes gets stuck. */
export function useful(seq) {
  for (let step = 1; step <= 6; step++) {
    let same = 0;
    while (same < step * 8 && seq.length - 1 - same - step >= 0 && seq[seq.length - 1 - same] === seq[seq.length - 1 - same - step]) same++;
    if (same >= step * 8) return seq.length - same;
  }
  return seq.length;
}
