// How LaTeX formulas are marked in text: $...$, \(...\), [tex]...[/tex] and so on.
const WRAPS = [['[tex]', '[/tex]'], ['[latex]', '[/latex]'], ['$$', '$$'], ['\\[', '\\]'], ['\\(', '\\)'], ['$', '$']];

/** Ways to mark formulas in text: [in a line, on a line of its own]. */
export const MARKS = {
  dollar: [['$', '$'], ['\\[', '\\]']],
  dollars: [['$', '$'], ['$$', '$$']],
  paren: [['\\(', '\\)'], ['\\[', '\\]']],
  tex: [['[tex]', '[/tex]'], ['[tex]', '[/tex]']],
};
export function wrap(latex, marks, display) {
  const [a, b] = MARKS[marks || 'dollar'][display ? 1 : 0];
  return a + latex + b;
}

/** Marked formulas in a text. */
/** Marks of a formula that stands on a line of its own, when nothing else is there. */
export const OWN_LINE = /^(\$\$|\\\[|\[tex|\[latex)/i;
export const MARKED = /\[(tex|latex)\][\s\S]+?\[\/\1\]|\$\$[^$]+\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:[^\s$\\]|\\\S)(?:(?:[^$\\]|\\[\s\S])*(?:[^\s$\\]|\\\S))?\$(?![0-9])/gi;

/** Text with every marked formula marked another way; the formulas stay as typed.  -> { text, done } */
export function remark(text, marks) {
  let done = 0;
  const out = text.replace(MARKED, (m) => {
    const s = wrap(unwrap(m).trim(), marks, /^(\$\$|\\\[)/.test(m));
    if (s !== m) done++;
    return s;
  });
  return { text: out, done };
}

/** Formula without surrounding $ or \[ \]. */
export function unwrap(src) {
  const s = src.trim();
  for (const [a, b] of WRAPS) {
    if (s.length >= a.length + b.length && s.slice(0, a.length).toLowerCase() === a && s.slice(-b.length).toLowerCase() === b) {
      return s.slice(a.length, -b.length);
    }
  }
  return s;
}
