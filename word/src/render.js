// Drawing equations: in the pane with MathJax (loaded by index.html), for files with the core.
import { typeset, fromLatex } from './core.js';
import { fromBase64 } from './base64.js';

/** Commands that MathJax lacks; read by the configuration in index.html. */
export const MACROS = {
  oiint: '\\mathop{\\vcenter{\\Large\\bigcirc}\\kern-1.55em\\iint}\\nolimits',
  oiiint: '\\mathop{\\vcenter{\\Large\\bigcirc}\\kern-1.75em\\iiint}\\nolimits',
  ointclockwise: '\\oint',
  ointctrclockwise: '\\oint',
  coloneqq: '\\mathrel{:=}',
  lambdabar: '\\bar{\\lambda}',
  llbracket: '[\\![',
  rrbracket: ']\\!]',
  overarc: ['\\overparen{#1}', 1],
  wideparen: ['\\overparen{#1}', 1],
  sout: ['\\enclose{horizontalstrike}{#1}', 1],
  pounds: '\\text{£}',
  degree: '^{\\circ}',
};

const drawable = (latex) => latex.replace(/\\left\\llbracket/g, '\\left[\\!\\left[')
  .replace(/\\right\\rrbracket/g, '\\right]\\!\\right]');

/** LaTeX -> element with an SVG picture. */
export function draw(latex, display, size) {
  if (/\\(text)?color(?![A-Za-z])/.test(latex)) { // MathJax would have to load a part for this
    const box = document.createElement('span');
    box.innerHTML = typeset(fromLatex(latex), 12, display, null, { svg: true }).svg;
    return box;
  }
  const node = window.MathJax.tex2svg(drawable(latex), { display });
  if (size) node.style.fontSize = size;
  return node;
}

/** Tree -> MathType preview picture { wmf, width, height, descent }, as tall below the line as Word can lower it. */
export function picture(tree, size, inline, look) {
  const p = typeset(tree, size, !inline, look, { wmf: true, equation: true, halfPoint: true });
  return { wmf: fromBase64(p.wmf), width: p.width, height: p.height, descent: p.descent };
}

/** Tree -> standalone SVG file. */
export const svgFile = (tree, size, look) => '<?xml version="1.0" encoding="UTF-8"?>\n' + typeset(tree, size, true, look, { svg: true }).svg;

/** Tree -> PNG bytes, 300 dots per inch at the given size. */
export function pngFile(tree, size, look) {
  const p = typeset(tree, size, true, look, { polygons: true }), k = 300 / 72;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(p.width * k);
  canvas.height = Math.ceil(p.height * k);
  const c = canvas.getContext('2d');
  p.polygons.forEach(({ colour, contours }) => {
    c.fillStyle = '#' + colour;
    c.beginPath();
    contours.forEach((points) => {
      for (let i = 0; i < points.length; i += 2) c[i ? 'lineTo' : 'moveTo'](points[i] * k, points[i + 1] * k);
      c.closePath();
    });
    c.fill('nonzero');
  });
  return fromBase64(canvas.toDataURL('image/png').split(',')[1]);
}
