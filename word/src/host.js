// Everything that is done in the open Word document.  The markup is made here; the add-in puts it in place.
import { EqError } from './ast.js';
import { ask, connected } from './bridge.js';
import { FlatPackage, hasMarks, firstPicture, flatDocument, firstEquation, listEquations, nextNumber, objectRun, numberedTable, numberMarkup,
  referenceMarkup, newBookmark, numberCode, cleanLatex } from './docx.js';
import { countNumbers, demand, pointName, readPoint, readPrefix } from './numbering.js';
import { toBase64, fromBase64 } from './base64.js';
import { fromLatex, toLatex, toOmml, writeOle, dress, coloured } from './core.js';
import { unwrap, wrap, MARKED, OWN_LINE } from './marks.js';
import { attr, encode, serialize, textOf } from './xml.js';

export const inWord = connected;

/** The equation or LaTeX that is selected -> { tree, kind, start, end, display, size } or { text, ... }.
 *  mixed: there is more in that place, which would go with it; before, after: the bookmarks around it. */
async function selected() {
  const s = await ask('selection');
  const { text, size } = s, para = new FlatPackage(s.paraXml);
  const own = (e, start, end) => Object.assign(e, { start, end, size, display: e.display || (e.kind === 'mathtype' && isAlone(para)) });
  if (s.xml) {
    const pkg = new FlatPackage(s.xml), found = firstEquation(pkg);
    if (found) return own(Object.assign(found, { text }, around(pkg)), s.start, s.end);
    if (text.trim()) return { text, size, start: s.start, end: s.end, mixed: around(pkg).other };
    const picture = firstPicture(pkg);
    if (picture) return { picture };
  }
  // Just the cursor: take the paragraph's equation when nothing else stands there.
  const alone = firstEquation(para);
  if (alone && isAlone(para)) return own(Object.assign(alone, around(para)), s.paraStart, s.paraEnd);
  return { size };
}

function isAlone(pkg) {
  let equations = 0, text = '';
  const look = (e) => {
    if (typeof e === 'string') return;
    if (/^(m:oMath|w:object|w:pict|w:drawing)$/.test(e.name)) { equations++; return; }
    if (e.name === 'w:t') text += e.kids.join('');
    e.kids.forEach(look);
  };
  look(pkg.root('word/document.xml'));
  return equations === 1 && !text.trim();
}

const HOLDS = ['w:document', 'w:body', 'w:p', 'w:r', 'w:tbl', 'w:tr', 'w:tc', 'w:ins', 'w:smartTag', 'm:oMathPara'];
const SAYS_NOTHING = ['w:proofErr', 'w:lastRenderedPageBreak', 'w:tblGrid'];

/** What stands beside the equation: { mixed: more than bookmarks, other: more than text, before, after: markup of the bookmarks }. */
function around(pkg) {
  const marks = {}, out = { before: '', after: '' };
  let equations = 0, more = false, other = false;
  const look = (e) => {
    if (typeof e === 'string') return;
    if (e.name === 'm:oMath' || e.name === 'w:object') {
      equations++;
      other = true;
      if (hasMarks(e)) more = true;
    } else if (e.name === 'w:t') {
      if (textOf(e).trim()) more = true;
    } else if (e.name === 'w:bookmarkStart' || e.name === 'w:bookmarkEnd') {
      (marks[attr(e, 'w:id')] = marks[attr(e, 'w:id')] || []).push([e, equations]);
    } else if (HOLDS.indexOf(e.name) >= 0) e.kids.forEach(look);
    else if (!/Pr$|PrEx$/.test(e.name) && SAYS_NOTHING.indexOf(e.name) < 0) {
      more = true;
      if (e.name !== 'w:tab' && e.name !== 'w:br') other = true;
    }
  };
  look(pkg.root('word/document.xml'));
  // One that begins or ends elsewhere stays there.
  Object.keys(marks).map((k) => marks[k]).filter((m) => m.length === 2 && attr(m[0][0], 'w:name') !== '_GoBack')
    .forEach((m) => m.forEach(([e, behind]) => { out[behind ? 'after' : 'before'] += serialize(e); }));
  return Object.assign(out, { mixed: more || equations !== 1, other });
}

export async function loadSelection() {
  const s = await selected();
  return s.tree ? { tree: s.tree, kind: s.kind } : { text: s.text || '', picture: s.picture };
}

/** Markup of an equation -> { body, objects } for flatDocument. */
function equation(tree, opts, display) {
  const { format, look, draw } = opts, size = (look && look.size) || 12;
  if (format !== 'mathtype') return { body: display ? '<m:oMathPara>' + toOmml(tree, look) + '</m:oMathPara>' : toOmml(tree, look), objects: [] };
  tree = coloured(tree, look);
  const pic = draw(tree, size, !display, look);
  return { body: objectRun(pic, 'rIdOle1', 'rIdImg1', 1 + Math.floor(Math.random() * 90000)),
    objects: [{ ole: writeOle(tree, !display, size), wmf: pic.wmf }] };
}

/** opts with the size of the text at that place, so that the equation is as large as the words beside it. */
const fitted = (opts, size) => (size && !(opts.look && opts.look.size) ? Object.assign({}, opts, { look: Object.assign({}, opts.look, { size }) }) : opts);

const replace = (at, e) => {
  if (at.mixed) throw new EqError('err.mixed');
  return ask('replace', { start: at.start, end: at.end, xml: flatDocument('<w:p>' + (at.before || '') + e.body + (at.after || '') + '</w:p>', e.objects) });
};

/** place: 'inline' | 'display' | 'numbered'; opts: { format: 'word' | 'mathtype', look, number, draw }. */
export async function insertEquation(tree, place, opts) {
  const s = await ask('selection');
  opts = fitted(opts, s.size);
  const e = equation(tree, opts, place !== 'inline');
  if (place === 'inline') return replace(s, e);
  // On a line of its own, below the paragraph with the cursor unless that one is empty.
  if (place === 'display') return ask('block', { xml: flatDocument('<w:p>' + e.body + '</w:p>', e.objects), centred: opts.format === 'mathtype' });
  const events = await readNumbers(), format = Object.assign({}, opts.number, formatOf(events)), above = await ask('above');
  if (!formatOf(events)) demand(events, format);
  const at = nextNumber(new FlatPackage(above || flatDocument('<w:p/>')), format);
  const id = 1 + Math.floor(Math.random() * 1e9);
  await ask('block', { centred: false,
    xml: flatDocument(numberedTable(e.body, numberMarkup(at, newBookmark(), id, format), format.left) + '<w:p/>', e.objects) });
  return renumber(format); // numbers further down move up by one
}

/** Replace the selected equation, provided it is still the one that was loaded. */
export async function updateEquation(tree, original, opts) {
  const s = await selected();
  if (!s.tree || toLatex(s.tree) !== original) throw new EqError('err.changed');
  return replace(s, equation(tree, fitted(opts, s.size), s.display));
}

// ------------------------------------------------------------- numbers

/** What counts, in order: headings, points { name, set, chapter, section }, numbers { number, prefix, brackets, bookmark }. */
const readNumbers = async () => (await ask('numbers')).map((e) => (e.name ? Object.assign(e, readPoint(e.name)) : e));
const formatOf = (events) => {
  const [first] = events.filter((e) => e.number);
  return first ? Object.assign(readPrefix(first.prefix), { brackets: first.brackets }) : null;
};
/** How the numbers of the open document look: { by, separator, brackets }, or null when it has none. */
export const documentFormat = async () => formatOf(await readNumbers());

/** The points where the numbers were set: [{ name, chapter, section, text }] */
export const readPoints = async () => (await readNumbers()).filter((e) => e.set);

async function renumber(format, strict) {
  const events = await readNumbers(), found = countNumbers(events, format.by, format.separator);
  if (strict) demand(events, format);
  await ask('renumber', { brackets: format.brackets,
    numbers: found.numbers.map((n) => ({ prefix: n.prefix, code: numberCode(n), bookmark: newBookmark() })) });
  return found.numbers.length;
}

/** Give all numbers and references of the open document this format.  -> how many numbers */
export const applyFormat = (format) => renumber(format, true);

/** Count again and update what refers to the numbers. */
export async function updateNumbers() {
  const format = await documentFormat();
  return format ? renumber(format) : 0;
}

/** Set the chapter and section from the cursor on; null leaves one as it is. */
export async function setPoint(chapter, section, format) {
  await ask('point', { name: pointName(chapter, section) });
  return renumber(format, true);
}
export async function removePoint(name) {
  await ask('unpoint', { name });
  return updateNumbers();
}
export const goToPoint = (name) => ask('gopoint', { name });

/** Turn marked LaTeX in the open document back into equations, in place and as one step to undo.
 *  where: 'cursor' the formula around the cursor, 'selection', or 'all' (the selection when there is one).
 *  -> { done, failed: [{ what, error }] } */
export async function restoreLatex(opts, where) {
  const { items, cursor } = await ask('texts', { all: where === 'all' }), result = { done: 0, failed: [] }, spots = [];
  items.forEach((p) => {
    const marked = new RegExp(MARKED.source, MARKED.flags);
    let m;
    while ((m = marked.exec(p.text))) {
      const what = m[0], from = m.index, to = from + what.length;
      if (/[\x01\x02\x07]/.test(what)) continue; // a picture or a note in between: no formula
      if (where === 'cursor' && (cursor < from || cursor > to)) continue;
      try {
        const look = fitted(opts, p.size), tree = dress(fromLatex(cleanLatex(unwrap(what.replace(/\x0b/g, ' ')))), opts.look);
        const e = equation(tree, look, p.text.trim() === what && OWN_LINE.test(what));
        spots.push({ start: p.start, end: p.end, from, to, text: what, xml: flatDocument('<w:p>' + e.body + '</w:p>', e.objects) });
      } catch (error) {
        if (!error.isEq) throw error;
        result.failed.push({ what, error });
      }
    }
  });
  if (spots.length) await ask('swap', { items: spots });
  result.done = spots.length;
  return result;
}

/** Swap between LaTeX text and an equation, at the cursor or in the selection.
 *  -> 'latex', 'equation' or, for marked LaTeX, as restoreLatex */
export async function toggleTex(opts) {
  const s = await selected(), marks = new RegExp(MARKED.source, 'i');
  if (s.text ? marks.test(s.text) : !s.tree) {
    const result = await restoreLatex(opts, s.text ? 'selection' : 'cursor');
    if (!result.done && !result.failed.length) throw new EqError('err.toggle');
    return result;
  }
  if (s.tree) {
    await replace(s, { body: '<w:r><w:t xml:space="preserve">' + encode(wrap(toLatex(s.tree), opts.marks)) + '</w:t></w:r>' });
    return 'latex';
  }
  await replace(s, equation(dress(fromLatex(cleanLatex(unwrap(s.text))), opts.look), fitted(opts, s.size), false));
  return 'equation';
}

/** Go to an equation: one from the list, or a step (1, -1) from the cursor.  -> its LaTeX */
export async function goTo(target) {
  const xml = await (typeof target === 'number' ? ask('step', { by: target }) : ask('goto', { kind: target.kind, nth: target.nth }));
  const found = firstEquation(new FlatPackage(xml));
  return found ? toLatex(found.tree) : '';
}

export const readEquations = async () => listEquations(new FlatPackage(await ask('body')));

export const insertReference = async (item, format) => replace(await ask('selection'), { body: referenceMarkup(item.number, item.bookmark, format) });

/** The open document as .docx bytes. */
export const readDocument = async () => fromBase64(await ask('document'));
/** Show bytes as a new document; the open one stays as it is. */
export const openDocument = (bytes) => ask('open', { data: toBase64(bytes) });
