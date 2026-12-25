// Equation tree shared by every reader and writer (MTEF, LaTeX, OMML).
// Row(items) Ch(c, style) Text(s, kind, bold) Space(width in 1/18 em)
// style: '' automatic, 'up' upright, 'b' bold upright, 'bi' bold italic, 'it' italic
// Text.kind: 'text', 'func' (sin, lim ...) or 'num'

export const Row = (items) => ({ t: 'Row', items: items || [] });
export const Ch = (c, style) => ({ t: 'Ch', c, style: style || '' });
export const Text = (s, kind, bold) => ({ t: 'Text', s, kind: kind || 'text', bold: !!bold });
export const Space = (width) => ({ t: 'Space', width });
// pre: the scripts stand left of the base
export const Script = (base, sub, sup, pre) =>
  ({ t: 'Script', base, sub: sub || null, sup: sup || null, pre: !!pre });
// kind: '' normal, 'small', 'slash', 'binom' (no bar)
export const Frac = (num, den, kind) => ({ t: 'Frac', num, den, kind: kind || '' });
export const Root = (body, index) => ({ t: 'Root', body, index: index || null });
export const Fence = (left, right, body) => ({ t: 'Fence', left, right, body });
export const Mid = () => ({ t: 'Mid' });
// limits: true puts them above and below the operator
export const BigOp = (op, sub, sup, body, limits) =>
  ({ t: 'BigOp', op, sub: sub || null, sup: sup || null, body: body || null, limits: !!limits });
export const UnderOver = (base, under, over) =>
  ({ t: 'UnderOver', base, under: under || null, over: over || null });
export const Accent = (base, kind, under) => ({ t: 'Accent', base, kind, under: !!under });
export const Brace = (body, note, top, square) =>
  ({ t: 'Brace', body, note: note || null, top: !!top, square: !!square });
// align: l c r, or '=' (aligned at the relations)
export const Stack = (rows, align) => ({ t: 'Stack', rows, align });
export const Matrix = (rows, align) => ({ t: 'Matrix', rows, align });
export const Strike = (body, kind) => ({ t: 'Strike', body, kind }); // h up down x
export const Box = (body) => ({ t: 'Box', body });
export const LongDiv = (body, quotient) => ({ t: 'LongDiv', body, quotient: quotient || null });

// factor: size of the letters compared with what they would have here
export const Size = (body, factor) => ({ t: 'Size', body, factor });
export const SIZES = { tiny: 0.5, scriptsize: 0.7, small: 0.85, large: 1.2, Large: 1.44, LARGE: 1.73, huge: 2.07, Huge: 2.49 };
/** The nearest of those sizes, or null for (nearly) normal. */
export function nearestSize(ratio) {
  let best = 1;
  Object.keys(SIZES).forEach((k) => { if (Math.abs(Math.log(SIZES[k] / ratio)) < Math.abs(Math.log(best / ratio))) best = SIZES[k]; });
  return best === 1 ? null : best;
}

export const is = (n, ...types) => !!n && types.indexOf(n.t) >= 0;

/** Unwrap a Row that holds exactly one item. */
export function simplify(n) {
  while (is(n, 'Row') && n.items.length === 1) n = n.items[0];
  return n;
}
export const asRow = (n) => (!n ? Row() : is(n, 'Row') ? n : Row([n]));
export const isEmpty = (n) => asRow(n).items.length === 0;

/** Error with a translatable message: key into i18n, plus values. */
export class EqError extends Error {
  constructor(key, ...args) {
    super(key + (args.length ? ': ' + args.join(', ') : ''));
    this.name = 'EqError';
    this.key = key;
    this.args = args;
    this.isEq = true;
  }
}
