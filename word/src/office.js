// The line to Word where there is no add-in of our own inside it: on the Mac.  It answers the same questions as
// addin/Pane.cs and addin/WordDocument.cs do on Windows, through Office.js.  Loaded before the pane, see mac.html.
import { FlatPackage, listEquations, textEvents, renumberText, swapParagraph, singleEquation } from './docx.js';
import { toBase64 } from './base64.js';

const { Office } = window;
const MARKS = /\$|\\[([]|\[\/(la)?tex\]/i;

class Refused extends Error {
  constructor(key) { super(key); this.key = key; }
}
const has = (version) => Office.context.requirements.isSetSupported('WordApi', version);

// ------------------------------------------------------------- places

// Word keeps the places that were given out in step with the text, until they are given back.
let places = [];
const keep = (context, range) => {
  context.trackedObjects.add(range);
  places.push(range);
  return places.length - 1;
};
const forget = (context) => {
  places.forEach((r) => context.trackedObjects.remove(r));
  places = [];
};
let known = null; // all questions go through the context of this object, so that places stay valid from one to the next
const word = (job) => (known ? window.Word.run(known, job) : window.Word.run((context) => {
  known = context.document;
  return job(context);
}));

// ------------------------------------------------------------- reading

async function selection(context) {
  forget(context);
  let range = context.document.getSelection();
  const para = range.paragraphs.getFirst(), all = range.paragraphs, inner = para.getRange('Content');
  all.load('items');
  await context.sync();
  // A selected paragraph goes without its mark.
  if (all.items.length === 1) {
    const cut = range.intersectWithOrNullObject(inner);
    cut.load('isNullObject');
    await context.sync();
    if (!cut.isNullObject) range = cut;
  }
  range.load('text,isEmpty,font/size');
  const paraXml = para.getOoxml();
  await context.sync();
  const xml = range.isEmpty ? null : range.getOoxml(), { size } = range.font; // null where sizes are mixed
  if (xml) await context.sync();
  const at = keep(context, range), own = keep(context, inner);
  return { start: at, end: at, text: range.isEmpty ? '' : range.text, xml: xml ? xml.value : '', size: size > 0 ? size : 0,
    paraStart: own, paraEnd: own, paraXml: paraXml.value };
}

async function above(context) {
  const last = context.document.getSelection().paragraphs.getLast(), inner = last.getRange('Content'), { body } = context.document;
  inner.load('isEmpty');
  await context.sync();
  // An empty paragraph is used as it is; otherwise the equation comes below this one.
  const xml = body.getRange('Start').expandTo(last.getRange(inner.isEmpty ? 'Start' : 'Whole')).getOoxml();
  await context.sync();
  return xml.value;
}

async function bodyXml(context) {
  const xml = context.document.body.getOoxml();
  await context.sync();
  return xml.value;
}

/** The open document as .docx, base64. */
const file = () => new Promise((resolve, reject) => {
  const failed = (r) => reject(new Error(r.error.message));
  Office.context.document.getFileAsync('compressed', { sliceSize: 1048576 }, (r) => {
    if (r.status !== 'succeeded') { failed(r); return; }
    const parts = [], whole = r.value;
    const next = (i) => {
      if (i === whole.sliceCount) {
        whole.closeAsync();
        const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
        parts.reduce((n, p) => { out.set(p, n); return n + p.length; }, 0);
        resolve(toBase64(out));
        return;
      }
      whole.getSliceAsync(i, (s) => {
        if (s.status !== 'succeeded') { whole.closeAsync(); failed(s); return; }
        parts.push(new Uint8Array(s.value.data));
        next(i + 1);
      });
    };
    next(0);
  });
});

// ------------------------------------------------------------- writing

/** Put markup of one paragraph at a range.  Word ends inserted markup with a paragraph mark;
 *  when that splits the line, the mark is taken out again. */
async function insert(context, range, xml) {
  const story = range.parentBody, removed = range.paragraphs, before = story.paragraphs;
  before.load('items');
  removed.load('items');
  await context.sync();
  const wanted = before.items.length - (removed.items.length - 1);
  const put = range.insertOoxml(xml, 'Replace'), after = story.paragraphs;
  after.load('items');
  await context.sync();
  if (after.items.length > wanted) {
    const first = put.paragraphs.getFirst(), next = first.getNextOrNullObject();
    next.load('isNullObject');
    await context.sync();
    if (!next.isNullObject) first.getRange('Content').getRange('End').expandTo(next.getRange('Start')).delete();
  }
  return put;
}

async function replace(context, { start, xml }) {
  const put = await insert(context, places[start], xml);
  put.getRange('End').select('End');
  await context.sync();
  return true;
}

async function block(context, { xml, centred }) {
  let para = context.document.getSelection().paragraphs.getLast();
  const inner = para.getRange('Content');
  inner.load('isEmpty');
  await context.sync();
  if (!inner.isEmpty) para = para.insertParagraph('', 'After');
  if (centred) para.alignment = 'Centered';
  if (/<w:tbl>/.test(xml)) para.getRange('Content').insertOoxml(xml, 'Replace'); // brings the paragraph behind it along
  else (await insert(context, para.getRange('Content'), xml)).getRange('End').select('End');
  await context.sync();
  return true;
}

// ------------------------------------------------------------- LaTeX in the text

/** The paragraphs with LaTeX in the selection, around the cursor or, for all without a selection, in the whole text. */
async function texts(context, { all }) {
  forget(context);
  const chosen = context.document.getSelection();
  chosen.load('isEmpty');
  await context.sync();
  const whole = all && chosen.isEmpty, paragraphs = (whole ? context.document.body : chosen).paragraphs;
  paragraphs.load('items');
  await context.sync();
  const found = paragraphs.items.map((p) => {
    const inner = p.getRange('Content'), r = chosen.isEmpty ? inner : inner.intersectWithOrNullObject(chosen);
    r.load('isNullObject,text,font/size');
    return r;
  });
  const start = whole || !chosen.isEmpty ? null : paragraphs.items[0].getRange('Start').expandTo(chosen);
  if (start) start.load('text');
  await context.sync();
  const items = found.filter((r) => !r.isNullObject && MARKS.test(r.text)).map((r) => {
    const at = keep(context, r);
    return { start: at, end: at, text: r.text, size: r.font.size > 0 ? r.font.size : 0 };
  });
  await context.sync();
  return { items, cursor: start ? start.text.length : 0 };
}

const count = (s, c) => s.split(c).length - 1;

/** Put markup in the place of pieces of text.  Word is asked for the first and last character of each only:
 *  its search gives characters like ^ a meaning of their own. */
async function swap(context, { items }) {
  const texts_ = {};
  items.forEach(({ start }) => { if (!texts_[start]) { texts_[start] = places[start]; places[start].load('text'); } });
  const hits = items.map((i) => {
    const range = places[i.start], ends = [i.text[0], i.text.slice(-1)].map((c) => range.search(c, { matchCase: true }));
    ends.forEach((e) => e.load('items'));
    return ends;
  });
  await context.sync();
  const spots = items.map((i, n) => {
    const { text } = places[i.start], [open, close] = hits[n];
    const from = open.items[count(text.slice(0, i.from), i.text[0])], to = close.items[count(text.slice(0, i.to - 1), i.text.slice(-1))];
    if (!from || !to) throw new Refused('err.changed');
    const spot = from.expandTo(to);
    spot.load('text');
    return spot;
  });
  await context.sync();
  if (spots.some((s, n) => s.text !== items[n].text)) throw new Refused('err.changed');
  for (let n = items.length - 1; n >= 0; n--) await insert(context, spots[n], items[n].xml);
  await context.sync();
  return true;
}

// ------------------------------------------------------------- numbers

async function numbers(context) {
  return textEvents(new FlatPackage(await bodyXml(context)));
}

async function renumber(context, { numbers: wanted, brackets }) {
  const changed = renumberText(new FlatPackage(await bodyXml(context)), wanted, brackets);
  if (!changed) throw new Refused('err.changed');
  if (!changed.length) return true;
  const { paragraphs } = context.document.body;
  paragraphs.load('items');
  await context.sync();
  const jobs = changed.map((c) => {
    const p = paragraphs.items[c.nth];
    if (!p) throw new Refused('err.changed');
    return { p, xml: c.xml, old: p.getOoxml() };
  });
  await context.sync();
  for (let i = jobs.length - 1; i >= 0; i--) await insert(context, jobs[i].p.getRange('Content'), swapParagraph(jobs[i].old.value, jobs[i].xml));
  await context.sync();
  return true;
}

function needBookmarks() { if (!has('1.4')) throw new Refused('err.api'); }

async function point(context, { name }) {
  needBookmarks();
  const range = context.document.getSelection(), story = range.parentBody, old = range.paragraphs.getFirst().getRange('Whole').getBookmarks(true, false);
  story.load('type');
  await context.sync();
  if (story.type !== 'MainDoc' && story.type !== 'TableCell') throw new Refused('err.maintext'); // a footnote, a header ...
  old.value.filter((b) => /^EqSet_/.test(b)).forEach((b) => context.document.deleteBookmark(b)); // one in a paragraph
  range.getRange('Start').insertBookmark(name);
  await context.sync();
  return true;
}

async function unpoint(context, { name }) {
  needBookmarks();
  context.document.deleteBookmark(name);
  await context.sync();
  return true;
}

async function gopoint(context, { name }) {
  needBookmarks();
  context.document.getBookmarkRange(name).select();
  await context.sync();
  return true;
}

// ------------------------------------------------------------- going from equation to equation

/** Word on the Mac cannot be told to select an equation: the cursor goes in front of its paragraph. */
async function show(context, xml, e) {
  const { paragraphs } = context.document.body;
  paragraphs.load('items');
  await context.sync();
  const p = e && paragraphs.items[e.paragraph];
  if (!p) throw new Refused('err.nomore');
  p.getRange('Content').select('Start');
  await context.sync();
  return singleEquation(xml, e.kind, e.nth);
}

async function goto(context, { kind, nth }) {
  const xml = await bodyXml(context);
  return show(context, xml, listEquations(new FlatPackage(xml)).filter((e) => e.kind === kind && e.nth === nth)[0]);
}

async function step(context, { by }) {
  const xml = await bodyXml(context), upTo = context.document.body.getRange('Start')
    .expandTo(context.document.getSelection().paragraphs.getFirst().getRange('Whole')).paragraphs;
  upTo.load('items');
  await context.sync();
  const here = upTo.items.length - 1, ahead = listEquations(new FlatPackage(xml)).filter((e) => (by > 0 ? e.paragraph > here : e.paragraph < here));
  return show(context, xml, by > 0 ? ahead[0] : ahead[ahead.length - 1]);
}

async function open(context, { data }) {
  context.application.createDocument(data).open(); // the open one stays as it is
  await context.sync();
  return true;
}

const JOBS = { selection, above, body: bodyXml, replace, block, texts, swap, numbers, renumber, point, unpoint, gopoint, goto, step, open };

// ------------------------------------------------------------- the line, as the browser control on Windows has it

const told = [], waiting = [];
let ready = false;
const tell = (data) => told.forEach((f) => f({ data }));
const pass = () => { while (ready && waiting.length) tell({ command: waiting.shift() }); };

async function answer({ id, op, ...q }) {
  try {
    let result = null;
    if (op === 'ready') ready = true;
    else if (op === 'document') result = await file();
    else if (op !== 'language') { // the ribbon follows the language of Word
      if (!has('1.3')) throw new Refused('err.api');
      result = await word((context) => JOBS[op](context, q));
    }
    tell({ id, result });
    if (op === 'ready') pass();
  } catch (e) {
    if (e.key) tell({ id, key: e.key });
    else {
      window.console.error(op, e, e.debugInfo);
      tell({ id, error: e.message || String(e) });
    }
  }
}

/** One after the other: Word mixes up what overlaps. */
let line = Promise.resolve();
export const port = {
  addEventListener: (name, f) => told.push(f),
  postMessage: (text) => { const q = JSON.parse(text); line = line.then(() => answer(q)); },
};

const COMMANDS = ['new', 'load', 'toggle', 'fromlatex', 'number', 'numbering', 'renew', 'previous', 'following', 'convert', 'settings', 'about'];

/** -> whether this page is open in Word */
export function start() {
  return Office.onReady().then((info) => {
    if (!info || info.host !== 'Word') return false;
    window.BerumusPort = port;
    // Links go to the browser, not into the pane.
    if (Office.context.requirements.isSetSupported('OpenBrowserWindowApi', '1.1')) document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[target=_blank]');
      if (a) { e.preventDefault(); Office.context.ui.openBrowserWindow(a.href); }
    });
    if (Office.actions) {
      COMMANDS.forEach((c) => Office.actions.associate(c, (event) => {
        waiting.push(c);
        Promise.resolve(Office.addin && Office.addin.showAsTaskpane()).then(pass, pass).then(() => event.completed());
      }));
    }
    return true;
  });
}
window.BerumusOffice = { start };
