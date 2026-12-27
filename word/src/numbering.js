// Equation numbers: (1), by chapter (2.1) or by section (2.3.1).
// Works on what stands in the text, in order: headings { heading: 1 | 2, text, list, letters }, points where the user set the
// numbers { set: true, chapter, section }, and equation numbers { number: true, start } (start: a number the user chose for it with \r).  The same rules are in numbering.py of the
// LibreOffice extension; harness/samples/numbering.json holds examples for both.

import { EqError } from './ast.js';

const roman = (s) => {
  const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }, d = s.toUpperCase().split('').map((c) => v[c]);
  return d.reduce((sum, x, i) => sum + (x < d[i + 1] ? -x : x), 0);
};
const letter = (n) => String.fromCharCode(64 + n);

/** The number a heading shows, from Word's list or typed by hand: 2, 'A' (an appendix) or null. */
export function headingValue(h) {
  if (h.list) return h.letters && h.heading === 1 ? letter(h.list) : h.list;
  const text = h.text || '';
  if (h.heading === 1) {
    let m = /^\s*(?:bab|chapter|bagian|part)\s+(?:(\d{1,3})|([IVXLC]+))(?![A-Za-z0-9])/i.exec(text) || /^\s*(\d{1,2})(?=[.\s:)])/.exec(text);
    if (m) return m[1] ? +m[1] : roman(m[2]);
    m = /^\s*(?:lampiran|appendix)\s+([A-Z])(?![A-Za-z0-9])/i.exec(text);
    return m ? m[1].toUpperCase() : null;
  }
  const m = /^\s*(?:(?:\d{1,3}|[IVXLC]+)\.)?(\d{1,2})(?=[.\s:)])/.exec(text) || /^\s*([A-Z])[.)]/.exec(text);
  return m ? (/\d/.test(m[1]) ? +m[1] : m[1].charCodeAt(0) - 64) : null;
}

/** by: 0 through the whole text, 1 by chapter, 2 by section.
 *  -> for every equation number { prefix: '2.3.', restart, n }, and what the text offers: { chapters, sections }. */
export function countNumbers(events, by, separator) {
  const values = events.map((e) => (e.heading ? headingValue(e) : null));
  // Where some headings have a number, those without one (a preface) do not count.
  const numbered = [0, 1, 2].map((l) => events.some((e, i) => e.heading === l && values[i] !== null));
  const level = () => ({ shown: 0, raw: 0, shift: 0, set: null, seen: false });
  let chapter = level(), section = level(), key = null, n = 0;
  const enter = (at, value) => {
    at.raw = value === null ? at.raw + 1 : value;
    if (at.set !== null) at.shift = typeof at.raw === 'number' && typeof at.set === 'number' ? at.set - at.raw : 0;
    at.shown = at.set !== null ? at.set : typeof at.raw === 'number' ? at.raw + at.shift : at.raw;
    at.set = null;
    at.seen = true;
  };
  // A number set above a heading, with no equation number between them, is meant for that heading; so is one before the first.
  const put = (at, value) => {
    at.shift = typeof at.raw === 'number' && typeof value === 'number' ? value - at.raw : 0;
    at.shown = at.set = value;
  };
  const numbers = [];
  events.forEach((e, i) => {
    if (e.heading) {
      if (values[i] === null && numbered[e.heading]) return;
      if (e.heading === 1) {
        const keep = section.set;
        enter(chapter, values[i]);
        section = level();
        if (keep !== null) put(section, keep);
      } else enter(section, values[i]);
    } else if (e.set) {
      if (e.chapter !== null) put(chapter, e.chapter);
      if (e.section !== null) put(section, e.section);
    } else {
      if (chapter.seen) chapter.set = null;
      if (section.seen) section.set = null;
      const prefix = (by ? chapter.shown + separator : '') + (by > 1 ? section.shown + separator : '');
      const restart = key !== null && prefix !== key;
      const start = e.start > 1 ? e.start : 0;
      n = start || (restart ? 1 : n + 1);
      key = prefix;
      numbers.push({ prefix, restart, n, start });
    }
  });
  return { numbers,
    chapters: events.some((e) => e.heading === 1 || (e.set && e.chapter !== null)),
    sections: events.some((e) => e.heading === 2 || (e.set && e.section !== null)) };
}

/** Numbers by chapter or section need chapters or sections. */
export function demand(events, format) {
  const { chapters, sections } = countNumbers(events, format.by, format.separator);
  if (format.by && !chapters) throw new EqError('err.nochapters');
  if (format.by > 1 && !sections) throw new EqError('err.nosections');
}

/** Name of the invisible bookmark that sets the numbers from its place on, and back. */
export const pointName = (chapter, section) => 'EqSet_' + (chapter === null ? 'x' : chapter) + '_' + (section === null ? 'x' : section) +
  '_' + Math.floor(Math.random() * 0x7FFFFFFF).toString(36);
export function readPoint(name) {
  const m = /^EqSet_(x|\d{1,6}|[A-Za-z])_(x|\d{1,6}|[A-Za-z])_/.exec(name || ''), value = (s) => (s === 'x' ? null : /^\d+$/.test(s) ? +s : s);
  return m && { set: true, chapter: value(m[1]), section: value(m[2]) };
}

/** The setting that made a number with this in front: '' -> through the text, '2.' -> by chapter, '2.3.' -> by section. */
export function readPrefix(prefix) {
  const m = /^(?:\d+|[A-Z])([.\-])(?:(?:\d+|[A-Z])[.\-])?$/.exec(prefix || '');
  return m ? { by: prefix.split(m[1]).length - 1, separator: m[1] } : { by: 0, separator: '.' };
}
