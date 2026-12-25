// FormulaInk's shared core (Rust; see core/): reading, writing, converting and drawing equations.
// It is loaded once, by start(), as WebAssembly or, in old engines, as plain JavaScript.
import { EqError, Row, asRow, is, simplify } from './ast.js';
import { toBase64, fromBase64 } from './base64.js';
import { serialize, fragment } from './xml.js';

let core = null;
export const use = (loaded) => { core = loaded; };

function call(op, request) {
  try {
    return core.call(op, request);
  } catch (e) {
    if (!e.isEq) throw e;
    const own = e.arg === null || e.arg === undefined ? new EqError(e.key) : new EqError(e.key, e.arg);
    own.position = e.position;
    throw own;
  }
}

export const fromLatex = (latex) => call('fromLatex', { latex });
export const toLatex = (tree) => call('toLatex', { tree });
export const fromMathml = (xml) => call('fromMathml', { xml });
export const looksLikeMathml = (s) => /^\s*(<\?xml[^>]*>\s*)?<(\w+:)?math[\s>]/.test(s);
export const toMathml = (tree) => call('toMathml', { tree, display: true });
export const toAsciiMath = (tree) => call('toAsciimath', { tree });

/** Bytes of a MathType object (.bin) or picture (.wmf) -> tree. */
export const readEquationFile = (data) => call('readFile', { data: toBase64(data) });
export const parseOle = readEquationFile;
export const writeOle = (tree, inline, size) => fromBase64(call('toOle', { tree, inline: !!inline, size: size || 12 }));

/** look: { font, size (points), color (RRGGBB) }; what is missing follows the paragraph. */
const omml = (look) => ({ font: (look && look.font) || undefined, size: (look && look.size) || undefined, colour: (look && look.color) || undefined });
export const toOmml = (tree, look) => call('toOmml', Object.assign({ tree }, omml(look)));
/** math: <m:oMath> element.  text: size in points of the words around it, when known; tells which parts are normal. */
export const fromOmml = (math, text) => call('fromOmml', { xml: serialize(math), around: text || undefined });
/** Give an existing <m:oMath> another font, size or colour; what is not chosen stays. */
export function restyleOmml(math, look) {
  math.kids = fragment(call('restyleOmml', Object.assign({ xml: serialize(math) }, omml(look)))).kids;
}

export const setStyle = (tree, style) => call('setStyle', { tree, style });
export const hasStyle = (tree, style) => call('hasStyle', { tree, style });
/** The settings for all equations: { letters: style of letters without one, sup, sub: size of scripts }. */
export function dress(tree, look) {
  const { letters, sup, sub } = look || {};
  return letters || sup || sub ? call('dress', { tree, letters, sup, sub }) : tree;
}

/** The whole equation in the chosen colour, for MathType objects.  over: also when it has a colour already. */
export function coloured(tree, look, over) {
  const colour = look && look.color, n = simplify(tree);
  if (!colour || (is(n, 'Color') && !over)) return tree;
  return Row([{ t: 'Color', body: is(n, 'Color') ? n.body : asRow(tree), colour }]);
}

let names = null;
/** Names of all LaTeX commands, without the backslash. */
export function commands() {
  if (!names) names = call('commands', {});
  return names;
}

// ------------------------------------------------------------- pictures

/** Fonts that pictures can be drawn with: name in Word -> file. */
export const FONTS = {
  'Latin Modern Math': 'latinmodern-math.otf',
  'STIX Two Math': 'STIX2Math.otf',
  'TeX Gyre Termes Math': 'texgyretermes-math.otf',
  'TeX Gyre Pagella Math': 'texgyrepagella-math.otf',
  'TeX Gyre Schola Math': 'texgyreschola-math.otf',
  'TeX Gyre Bonum Math': 'texgyrebonum-math.otf',
};
export const PICTURE_FONT = 'Latin Modern Math';
export const COMPLETE_FONT = 'STIX Two Math'; // has the rare symbols that the others lack
const ready = {};
export function loadFont(name, bytes) { ready[name] = core.loadFont(name, bytes); return ready[name]; }
export const hasFont = (name) => !!ready[name];

/** wanted: { svg, wmf, polygons, equation, halfPoint }; look: { font, color }.  Sizes in points. */
export function typeset(tree, size, display, look, wanted) {
  const font = look && hasFont(look.font) ? look.font : PICTURE_FONT;
  const drawn = (name) => call('picture', Object.assign({ tree, font: name, size, display: !!display, colour: (look && look.color) || undefined }, wanted));
  const p = drawn(font);
  return p.missing && hasFont(COMPLETE_FONT) ? drawn(COMPLETE_FONT) : p;
}
