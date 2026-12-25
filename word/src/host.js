// Everything that talks to Word (Office.js).  Uses WordApi 1.3 (Word 2019) and, where
// present, newer calls.
import { EqError } from './ast.js';
import { FlatPackage, firstPicture, flatDocument, firstEquation, listEquations, nextNumber, objectRun, numberedTable, numberMarkup,
  referenceMarkup, newBookmark, cleanLatex } from './docx.js';
import { toBase64 } from './base64.js';
import { fromLatex, toLatex, toOmml, writeOle, dress, coloured } from './core.js';
import { unwrap, wrap } from './marks.js';
import { encode } from './xml.js';

let ready = false;
export const inWord = () => ready;

export function start(done) {
  if (!window.Office || !window.Office.onReady) {
    done();
    return;
  }
  // Outside Office onReady may never answer.
  let told = false;
  const tell = () => { if (!told) { told = true; done(); } };
  setTimeout(tell, 4000);
  window.Office.onReady((info) => {
    ready = !!info && info.host === 'Word';
    if (told && ready) done();
    tell();
  });
}

function word(job) {
  if (!ready) return Promise.reject(new EqError('err.word'));
  if (!window.Office.context.requirements.isSetSupported('WordApi', '1.3')) return Promise.reject(new EqError('err.api'));
  return window.Word.run(job);
}

/** The equation or LaTeX that is selected -> { tree, kind, whole } or { text }. */
async function selected(context) {
  const range = context.document.getSelection();
  range.load('text');
  const xml = range.getOoxml(), para = range.paragraphs.getFirst(), around = para.getOoxml();
  para.load('text');
  await context.sync();
  const pkg = new FlatPackage(around.value);
  const own = (e, r) => Object.assign(e, { range: r, display: e.display || (e.kind === 'mathtype' && isAlone(pkg)) });
  const found = firstEquation(new FlatPackage(xml.value));
  if (found) return own(found, range);
  if (range.text.trim()) return { text: range.text, range };
  const picture = firstPicture(new FlatPackage(xml.value));
  if (picture) return { picture };
  // Just the cursor: take the paragraph's equation when nothing else stands there.
  const alone = firstEquation(new FlatPackage(around.value));
  if (alone && isAlone(pkg)) return own(alone, para.getRange('Content'));
  return {};
}

function isAlone(pkg) {
  let equations = 0, text = '';
  const look = (e, inside) => {
    if (typeof e === 'string') return;
    if (e.name === 'm:oMath' || e.name === 'w:object') { equations++; return; }
    if (e.name === 'w:t') text += e.kids.join('');
    e.kids.forEach((k) => look(k, inside));
  };
  look(pkg.root('word/document.xml'));
  return equations === 1 && !text.trim();
}

export const loadSelection = () => word(async (context) => {
  const s = await selected(context);
  return s.tree ? { tree: s.tree, kind: s.kind } : { text: s.text || '', picture: s.picture };
});

/** Markup of an equation -> { body, objects } for flatDocument. */
function equation(tree, opts, display) {
  const { format, look, draw } = opts, size = (look && look.size) || 12;
  if (format !== 'mathtype') return { body: display ? '<m:oMathPara>' + toOmml(tree, look) + '</m:oMathPara>' : toOmml(tree, look), objects: [] };
  tree = coloured(tree, look);
  const pic = draw(tree, size, !display, look);
  return { body: objectRun(pic, 'rIdOle1', 'rIdImg1', 1 + Math.floor(Math.random() * 90000)),
    objects: [{ ole: writeOle(tree, !display, size), wmf: pic.wmf }] };
}

/** opts with the size of the text at the range, so that the equation is as large as the words beside it. */
async function fitted(context, range, opts) {
  if (opts.look && opts.look.size) return opts;
  range.load('font/size');
  await context.sync();
  const { size } = range.font; // null where sizes are mixed
  return size > 0 ? Object.assign({}, opts, { look: Object.assign({}, opts.look, { size }) }) : opts;
}

/** Put a piece of a line at a range.  Word ends inserted markup with a paragraph mark;
 *  when that splits the line, the mark is taken out again. */
async function insertInLine(context, range, body, objects) {
  const story = range.parentBody;
  story.paragraphs.load('items');
  await context.sync();
  const before = story.paragraphs.items.length;
  const removed = range.paragraphs;
  removed.load('items');
  await context.sync();
  const put = range.insertOoxml(flatDocument('<w:p>' + body + '</w:p>', objects), 'Replace');
  const after = story.paragraphs;
  after.load('items');
  await context.sync();
  if (after.items.length > before - (removed.items.length - 1)) {
    const first = put.paragraphs.getFirst(), next = first.getNextOrNullObject();
    next.load('isNullObject');
    await context.sync();
    if (!next.isNullObject) {
      first.getRange('Content').getRange('End').expandTo(next.getRange('Start')).delete();
      await context.sync();
    }
  }
}

/** place: 'inline' | 'display' | 'numbered'; opts: { format: 'word' | 'mathtype', look, number, draw }. */
export const insertEquation = (tree, place, opts) => word(async (context) => {
  const range = context.document.getSelection();
  opts = await fitted(context, range, opts);
  if (place === 'inline') {
    const e = equation(tree, opts, false);
    await insertInLine(context, range, e.body, e.objects);
    return;
  }
  const e = equation(tree, opts, true);
  let para = range.paragraphs.getLast();
  para.load('text');
  const xml = para.getOoxml();
  await context.sync();
  // Use an empty paragraph as it is, otherwise start one below.
  if (para.text.trim() || firstEquation(new FlatPackage(xml.value))) para = para.insertParagraph('', 'After');
  if (place === 'display') {
    if (opts.format === 'mathtype') para.alignment = 'Centered';
    await insertInLine(context, para.getRange('Content'), e.body, e.objects);
    return;
  }
  const above = context.document.body.getRange('Start').expandTo(para.getRange('Start')).getOoxml();
  await context.sync();
  const at = nextNumber(new FlatPackage(above.value), opts.number);
  const id = 1 + Math.floor(Math.random() * 1e9);
  para.getRange('Content').insertOoxml(
    flatDocument(numberedTable(e.body, numberMarkup(at, newBookmark(), id, opts.number), opts.number.left) + '<w:p/>', e.objects), 'Replace');
  await context.sync();
  await renew(context); // numbers further down move up by one
});

/** Replace the selected equation, provided it is still the one that was loaded. */
export const updateEquation = (tree, original, opts) => word(async (context) => {
  const s = await selected(context);
  if (!s.tree || toLatex(s.tree) !== original) throw new EqError('err.changed');
  const e = equation(tree, await fitted(context, s.range, opts), s.display);
  await insertInLine(context, s.range, e.body, e.objects);
});

/** Update number and reference fields where this Word can. -> false when it cannot */
async function renew(context) {
  if (!supportsFields()) return false;
  const { fields } = context.document.body;
  fields.load('items/code');
  await context.sync();
  const pick = (re) => fields.items.filter((f) => re.test(f.code));
  pick(/^\s*(SEQ\s+"?Equation|STYLEREF\s)/i).forEach((f) => f.updateResult());
  await context.sync();
  pick(/^\s*REF\s/i).forEach((f) => f.updateResult());
  await context.sync();
  return true;
}
const supportsFields = () => window.Office.context.requirements.isSetSupported('WordApi', '1.5');
export const updateNumbers = () => word(renew);

/** Swap the selection between LaTeX text and an equation.  -> 'equation' | 'latex' */
export const toggleTex = (opts) => word(async (context) => {
  const s = await selected(context);
  if (s.tree) {
    await insertInLine(context, s.range, '<w:r><w:t xml:space="preserve">' + encode(wrap(toLatex(s.tree), opts.marks)) + '</w:t></w:r>', []);
    return 'latex';
  }
  if (!s.text || !s.text.trim()) throw new EqError('err.select');
  const tree = dress(fromLatex(cleanLatex(unwrap(s.text))), opts.look);
  const e = equation(tree, await fitted(context, s.range, opts), false);
  await insertInLine(context, s.range, e.body, e.objects);
  return 'equation';
});

/** Go to an equation: { paragraph } from the list, or a step (1, -1) from the cursor.  -> its LaTeX */
export const goTo = (target) => word(async (context) => {
  const { body } = context.document;
  const xml = typeof target === 'number' ? body.getOoxml() : null;
  body.paragraphs.load('items');
  await context.sync();
  let to = target;
  if (xml) {
    const upTo = body.getRange('Start').expandTo(context.document.getSelection().getRange('Start')).paragraphs;
    upTo.load('items');
    await context.sync();
    const here = upTo.items.length - 1;
    const all = listEquations(new FlatPackage(xml.value)), ahead = all.filter((e) => (target > 0 ? e.paragraph > here : e.paragraph < here));
    to = target > 0 ? ahead[0] : ahead[ahead.length - 1];
    if (!to) throw new EqError('err.nomore');
  }
  const p = body.paragraphs.items[to.paragraph];
  if (!p) throw new EqError('err.nomore');
  p.select('Start');
  await context.sync();
  return to.latex;
});

export const readEquations = () => word(async (context) => {
  const xml = context.document.body.getOoxml();
  await context.sync();
  return listEquations(new FlatPackage(xml.value));
});

export const insertReference = (item, format) => word((context) =>
  insertInLine(context, context.document.getSelection(), referenceMarkup(item.number, item.bookmark, format)));

/** The open document as .docx bytes. */
export function readDocument() {
  if (!ready) return Promise.reject(new EqError('err.word'));
  return new Promise((resolve, reject) => {
    const failed = (r) => reject(r.error);
    window.Office.context.document.getFileAsync('compressed', { sliceSize: 1048576 }, (r) => {
      if (r.status !== 'succeeded') { failed(r); return; }
      const file = r.value, parts = [];
      let size = 0;
      const next = (i) => {
        if (i === file.sliceCount) {
          file.closeAsync();
          const out = new Uint8Array(size);
          size = 0;
          parts.forEach((p) => { out.set(p, size); size += p.length; });
          resolve(out);
          return;
        }
        file.getSliceAsync(i, (s) => {
          if (s.status !== 'succeeded') { file.closeAsync(); failed(s); return; }
          const data = new Uint8Array(s.value.data);
          parts.push(data);
          size += data.length;
          next(i + 1);
        });
      };
      next(0);
    });
  });
}

export const openDocument = (bytes) => word(async (context) => {
  context.application.createDocument(toBase64(bytes)).open();
  await context.sync();
});
