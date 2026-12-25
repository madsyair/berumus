// The equation as it looks, edited in place (MathLive).  Needs a current browser engine;
// without one the pane shows the LaTeX box with a picture under it.
import { SLOT } from './palette.js';

let field = null;

/** LaTeX -> what MathLive reads. */
export const toField = (latex) => latex.replace(/\\(textcolor|color)\[HTML\]\{([0-9A-Fa-f]{6})\}/g, '\\$1{#$2}')
  .replace(/□|\\square(?![A-Za-z])/g, '\\placeholder{}')
  .replace(/\\left\\llbracket/g, '\\left⟦').replace(/\\right\\rrbracket/g, '\\right⟧');
/** and back; the rest is normalised by the LaTeX reader. */
export const fromField = (latex) => latex.replace(/\\placeholder(\[[^\]]*\])?\{\}/g, SLOT)
  .replace(/(^|[^A-Za-z}])\{(\{[^{}]*\})\}(?=[\^_])/g, '$1$2').replace(/⟦/g, '\\llbracket ').replace(/⟧/g, '\\rrbracket ');

const MACROS = {
  overbracket: { def: '\\overline{#1}', args: 1 }, underbracket: { def: '\\underline{#1}', args: 1 },
  sout: { def: '\\cancel{#1}', args: 1 }, ointclockwise: '\\oint', ointctrclockwise: '\\oint',
  lambdabar: '\\bar{\\lambda}', diagdown: '\\backslash', overarc: { def: '\\overparen{#1}', args: 1 },
  wideparen: { def: '\\overparen{#1}', args: 1 },
};
const SHORTCUTS = { '<=': '\\leq', '>=': '\\geq', '!=': '\\neq', '->': '\\to', '=>': '\\Rightarrow', '<->': '\\leftrightarrow',
  '+-': '\\pm', '...': '\\ldots', '>>': '\\gg', '<<': '\\ll', '~=': '\\approx' };
['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh', 'arcsin', 'arccos', 'arctan', 'log', 'ln', 'exp', 'lim', 'max',
  'min', 'sup', 'inf', 'det', 'gcd', 'dim', 'ker'].forEach((f) => { SHORTCUTS[f] = '\\' + f; });

export const supported = () => typeof window.customElements === 'object' && !!window.customElements.define &&
  typeof window.ResizeObserver === 'function' && typeof Element.prototype.attachShadow === 'function';

/** Put the field into box.  changed() runs after every edit, done() at Ctrl+Enter; -> promise, false when it cannot be used. */
export function start(box, changed, done) {
  if (!supported()) return Promise.resolve(false);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'lib/mathlive/mathlive.min.js';
    s.onerror = () => resolve(false);
    s.onload = () => {
      const { MathfieldElement } = window;
      MathfieldElement.fontsDirectory = 'fonts';
      MathfieldElement.soundsDirectory = null;
      field = new MathfieldElement();
      box.appendChild(field);
      field.mathVirtualKeyboardPolicy = 'manual';
      field.smartFence = false; // typed brackets stay as typed; growing ones are in the palette
      field.smartMode = false;
      field.inlineShortcuts = SHORTCUTS;
      field.menuItems = [];
      field.macros = Object.assign({}, field.macros, MACROS);
      field.addEventListener('input', () => changed(fromField(field.getValue('latex'))));
      field.addEventListener('keydown', (e) => {
        if (!e.ctrlKey || e.keyCode !== 13) return;
        e.preventDefault();
        e.stopPropagation();
        changed(value()); // MathLive reports the last letters a moment later
        done();
      }, true);
      resolve(true);
    };
    document.head.appendChild(s);
  });
}

export const active = () => !!field;
export const focus = () => field.focus();
export const setLabel = (text) => field && field.setAttribute('aria-label', text);
export function set(latex) {
  if (!field) return;
  if (field.mode === 'latex') field.executeCommand(['complete', 'reject']); // a half typed \command
  field.setValue(toField(latex), { silenceNotifications: true });
}

/** Put a piece in at the cursor.  Its first slot takes the selection; a leading slot is what a script or accent stands on. */
export function insert(latex) {
  const lead = /^□[\^_']/.test(latex);
  const piece = lead ? toField(latex.slice(1)) : toField(latex.replace(SLOT, '\uE000')).replace('\uE000', '\\placeholder{}');
  const chosen = !field.selectionIsCollapsed && !lead ? fromField(field.getValue(field.selection, 'latex')) : '';
  const text = chosen && chosen !== SLOT && latex.indexOf(SLOT) >= 0 ? toField(latex.replace(SLOT, () => chosen)) : piece;
  if (lead) {
    if (!field.selectionIsCollapsed) { // the whole selection becomes the base
      const base = fromField(field.getValue(field.selection, 'latex'));
      field.insert(toField('{' + base + '}' + latex.slice(1)), { insertionMode: 'replaceSelection', selectionMode: 'placeholder', focus: true });
      return;
    }
    if (field.position === 0) {
      field.insert(toField(latex), { selectionMode: 'placeholder', focus: true });
      return;
    }
  }
  field.insert(text, { insertionMode: 'replaceSelection', selectionMode: /placeholder/.test(text) ? 'placeholder' : 'after', focus: true });
}

export const value = () => fromField(field.getValue('latex'));

/** Selected part as LaTeX, '' for none. */
export const selection = () => (field.selectionIsCollapsed ? '' : fromField(field.getValue(field.selection, 'latex')));
export function replaceSelection(latex) {
  field.insert(toField(latex), { insertionMode: 'replaceSelection', selectionMode: 'item', focus: true });
}
export function nextSlot() {
  field.focus();
  field.executeCommand('moveToNextPlaceholder');
}
