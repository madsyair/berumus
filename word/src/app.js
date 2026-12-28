// The task pane.
import { zipSync, strToU8 } from 'fflate';
import * as core from './core.js';
import { fromLatex, toLatex, fromMathml, looksLikeMathml, toMathml, toAsciiMath, readEquationFile, setStyle, hasStyle, dress, commands } from './core.js';
import { wrap, remark } from './marks.js';
import { cleanLatex, ZipPackage, restorePictures, mathtypeToWord, wordToMathtype, latexToWord, equationsToLatex, numberAll,
  formatAll, allEquations, changeMarks } from './docx.js';
import { GROUPS, PALETTE, SLOT } from './palette.js';
import { tr, explain, setLanguage, language, LANGUAGES } from './i18n.js';
import { draw, picture, svgFile, pngFile, MACROS } from './render.js';
import * as field from './field.js';
import { readPicture } from './ocr.js';
import * as host from './host.js';
import { ask, listen } from './bridge.js';
import { LETTERS, pressed, shown } from './shortcuts.js';
import { EqError, Size, SIZES, simplify, asRow, is } from './ast.js';

const $ = (id) => document.getElementById(id);
const WMF_TYPE = 'image/x-wmf';
const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const state = { editing: null, kind: null, file: null, numbers: null, points: [], result: null };

const stored = {
  get(k) { try { return window.localStorage.getItem('equations.' + k); } catch (e) { return null; } },
  set(k, v) { try { window.localStorage.setItem('equations.' + k, v); } catch (e) { /* private mode */ } },
};

function make(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.appendChild(document.createTextNode(text));
  return e;
}
const clear = (e) => { while (e.firstChild) e.removeChild(e.firstChild); };

function status(text, kind) {
  const s = $('status');
  clear(s);
  s.className = kind || '';
  if (text) s.appendChild(document.createTextNode(text));
}
const showError = (e) => {
  if (window.console && !(e && e.isEq)) window.console.error(e);
  status(explain(e), 'error');
};

/** Run something that may fail, with the button locked meanwhile. */
let fonts = Promise.resolve(); // done when the fonts for pictures are loaded
function act(button, job) {
  button.disabled = true;
  fonts.then(job).catch(showError).then(() => { button.disabled = false; });
}

// ------------------------------------------------------------- settings

const SETTINGS = ['fontName', 'letters', 'sup', 'sub', 'font', 'size', 'colour', 'side', 'brackets', 'by', 'separator', 'marks', 'make', 'from', 'change'];
const setting = (n) => $('s-' + n).value;
function look() {
  const o = {};
  const font = setting('font') === 'other' ? setting('fontName').trim() : setting('font');
  if (font) o.font = font;
  if (setting('letters')) o.letters = setting('letters');
  if (setting('sup')) o.sup = +setting('sup');
  if (setting('sub')) o.sub = +setting('sub');
  if (setting('size')) o.size = +setting('size');
  if (setting('colour')) o.color = setting('colour');
  return o;
}
const numberFormat = () => ({ left: setting('side') === 'left', by: +setting('by'), separator: setting('separator'),
  brackets: setting('brackets') === 'none' ? '' : setting('brackets') });
const marks = () => setting('marks') || 'dollar';
/** What LaTeX in the document becomes: 'word' or 'mathtype'. */
const made = () => setting('make') || 'word';
const options = () => ({ format: choice('format'), look: look(), number: numberFormat(), marks: marks(), draw: picture });

// ------------------------------------------------------------- texts and tabs

function translate() {
  document.documentElement.lang = language();
  Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), (e) => {
    clear(e);
    e.appendChild(document.createTextNode(tr(e.getAttribute('data-t'))));
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-title]'), (e) => {
    e.title = tr(e.getAttribute('data-title'));
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-hint]'), (e) => {
    e.placeholder = tr(e.getAttribute('data-hint'));
    e.setAttribute('aria-label', e.placeholder);
  });
  document.title = tr('title');
  $('version').textContent = tr('about.version', BERUMUS_VERSION); // from package.json: build.mjs
  Array.prototype.forEach.call($('groups').children, (b) => { b.title = tr('p.' + b.value); b.setAttribute('aria-label', b.title); });
  $('insert').firstChild.data = tr(state.editing === null ? 'insert' : 'update');
  $('latex').setAttribute('aria-label', tr('latex'));
  showChoices();
  showKeys();
  if (state.numbers) showNumbers();
  field.setLabel(tr('field'));
  if (window.MathJax.tex2svg) showPalette();
  status('');
}

const TABS = ['edit', 'number', 'convert', 'settings'];
function openTab(name) {
  TABS.forEach((n) => {
    $('tab-' + n).setAttribute('aria-selected', n === name ? 'true' : 'false');
    $('view-' + n).hidden = n !== name;
  });
  oneStop.tabs();
  status('');
  if (name === 'number' && host.inWord()) loadNumbers();
}

// ------------------------------------------------------------- editor

const icons = {};
function icon(latex, remove) {
  const b = make('button', 'icon');
  b.type = 'button';
  b.title = latex;
  b.setAttribute('aria-label', latex);
  try {
    b.appendChild(draw(toLatex(fromLatex(latex)), false));
  } catch (e) { b.appendChild(document.createTextNode(latex)); }
  b.onclick = () => insertPiece(latex);
  if (remove) {
    b.className += ' wide';
    b.title += '\n' + tr('removeHint');
    b.oncontextmenu = (e) => { e.preventDefault(); remove(); };
    b.onkeydown = (e) => { if (e.keyCode === 46) { e.preventDefault(); remove(); } };
  }
  return b;
}

/** A set of buttons is one stop for Tab; the arrow keys, Home and End move inside it. */
function arrows(box, act) {
  const buttons = () => Array.prototype.filter.call(box.querySelectorAll('button'), (b) => b.offsetParent);
  const only = (b) => { Array.prototype.forEach.call(box.querySelectorAll('button'), (x) => { x.tabIndex = x === b ? 0 : -1; }); };
  box.addEventListener('focusin', (e) => { if (e.target.tagName === 'BUTTON') only(e.target); });
  box.addEventListener('keydown', (e) => {
    const list = buttons(), at = list.indexOf(document.activeElement), k = e.keyCode;
    if (at < 0 || k < 35 || k > 40) return;
    // up and down: the nearest button of another row
    const here = list[at].getBoundingClientRect(), vertical = (way) => {
      let best = at, least = 1e9;
      list.forEach((b, i) => {
        const r = b.getBoundingClientRect(), dy = (r.top - here.top) * way;
        const far = dy * 1000 + Math.abs(r.left - here.left);
        if (dy > 4 && far < least) { least = far; best = i; }
      });
      return best;
    };
    const next = { 35: () => list.length - 1, 36: () => 0, 37: () => (at + list.length - 1) % list.length, 39: () => (at + 1) % list.length, 38: () => vertical(-1), 40: () => vertical(1) }[k]();
    e.preventDefault();
    list[next].focus();
    if (act) act(list[next]);
  });
  return () => { const list = buttons(); only(list.filter((b) => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true')[0] || list[0]); };
}
const oneStop = {};

const favourites = () => {
  try {
    const list = JSON.parse(stored.get('favourites'));
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch (e) { return []; }
};

/** The row of buttons that open the groups of symbols. */
function showGroups() {
  GROUPS.forEach(([key, latex]) => {
    const b = make('button');
    b.type = 'button';
    b.value = key;
    b.appendChild(draw(latex, false));
    b.onclick = () => {
      $('page').value = key;
      $('search').value = '';
      showPalette();
    };
    $('groups').appendChild(b);
  });
  translate();
}

function showPalette() {
  fillPalette();
  $('palette').scrollTop = 0;
  oneStop.groups();
  oneStop.palette();
}
function fillPalette() {
  const key = $('page').value, box = $('palette'), wanted = $('search').value.trim().replace(/^\\/, '');
  Array.prototype.forEach.call($('groups').children, (b) => { b.setAttribute('aria-pressed', String(b.value === key && !wanted)); });
  clear(box);
  $('matrix').hidden = key !== 'matrices' || !!wanted;
  if (wanted) {
    const low = wanted.toLowerCase();
    let hits = commands().filter((c) => c.toLowerCase().indexOf(low) >= 0)
      .sort((a, b) => a.toLowerCase().indexOf(low) - b.toLowerCase().indexOf(low) || a.length - b.length).map((c) => '\\' + c);
    PALETTE.forEach((p) => p[1].forEach((l) => {
      if (l.toLowerCase().indexOf(low) >= 0 && hits.indexOf(l) < 0) hits.push(l);
    }));
    hits = hits.slice(0, 40);
    hits.forEach((l) => box.appendChild(icon(l)));
    if (!hits.length) box.appendChild(make('p', 'hint', tr('noMatch')));
    return;
  }
  if (key === 'favourites') {
    const list = favourites();
    list.forEach((l) => box.appendChild(icon(l, () => {
      stored.set('favourites', JSON.stringify(favourites().filter((x) => x !== l)));
      showPalette();
    })));
    if (!list.length) box.appendChild(make('p', 'hint', tr('noFavourites')));
    return;
  }
  if (!icons[key]) {
    icons[key] = make('div');
    PALETTE.filter((p) => p[0] === key)[0][1].forEach((l) => icons[key].appendChild(icon(l)));
  }
  box.appendChild(icons[key]);
}

function addMatrix() {
  const n = (id) => Math.min(20, Math.max(1, parseInt($(id).value, 10) || 1)), kind = $('m-kind').value;
  const line = new Array(n('m-cols')).fill(SLOT).join(' & ');
  insertPiece('\\begin{' + kind + '}' + new Array(n('m-rows')).fill(line).join(' \\\\ ') + '\\end{' + kind + '}');
}

function insertPiece(latex) {
  if (field.active() && !state.inLatex) {
    field.insert(latex);
    return;
  }
  const t = $('latex'), a = t.selectionStart, b = t.selectionEnd, chosen = t.value.slice(a, b);
  const before = t.value.slice(0, a), after = t.value.slice(b);
  let piece = latex;
  if (chosen && chosen !== SLOT) piece = piece.replace(SLOT, () => chosen);
  if (/\\[A-Za-z]+$/.test(before) && /^[A-Za-z]/.test(piece)) piece = ' ' + piece;
  if (/[A-Za-z]$/.test(piece)) piece += ' ';
  t.value = before + piece + after;
  t.focus();
  const i = piece.indexOf(SLOT), at = a + (i < 0 ? piece.length : i);
  t.setSelectionRange(at, i < 0 ? at : at + 1);
  refresh();
}

function nextSlot() {
  if (field.active() && !state.inLatex) {
    field.nextSlot();
    return;
  }
  const t = $('latex');
  let i = t.value.indexOf(SLOT, t.selectionEnd);
  if (i < 0) i = t.value.indexOf(SLOT);
  t.focus();
  if (i >= 0) t.setSelectionRange(i, i + 1);
  else t.setSelectionRange(t.value.length, t.value.length);
}

const source = () => cleanLatex($('latex').value);
function current() {
  if (!source().trim()) throw new EqError('err.empty');
  if (looksLikeMathml($('latex').value)) return fromMathml($('latex').value);
  return fromLatex(source());
}

/** The LaTeX box changed: show it. */
function refresh() {
  if (field.active()) {
    if (!source().trim()) {
      field.set('');
      status('');
      return;
    }
    try {
      field.set(toLatex(withSlots(current())));
      status('');
    } catch (e) { showError(e); }
    return;
  }
  const box = $('preview');
  if (!source().trim()) {
    clear(box);
    status('');
    return;
  }
  try {
    const node = draw(toLatex(current()), true);
    clear(box);
    box.appendChild(node);
    box.className = '';
    status('');
  } catch (e) { // keep the last good picture, dimmed
    box.className = 'old';
    showError(e);
  }
}

/** The picture was edited: show its LaTeX. */
function typed(latex) {
  state.inLatex = false;
  try {
    $('latex').value = latex.trim() ? toLatex(fromLatex(latex)) : '';
    status('');
  } catch (e) { // half typed
    $('latex').value = latex;
  }
}

/** Change the selected part of the equation: tree -> tree. */
function changeSelection(change, empty) {
  const visual = field.active() && !state.inLatex, t = $('latex');
  const part = visual ? field.selection() : t.value.slice(t.selectionStart, t.selectionEnd);
  if (!part) {
    insertPiece(empty);
    return;
  }
  const latex = toLatex(change(fromLatex(cleanLatex(part))));
  if (visual) {
    field.replaceSelection(latex);
    typed(field.value());
    return;
  }
  const a = t.selectionStart;
  t.value = t.value.slice(0, a) + latex + t.value.slice(t.selectionEnd);
  t.focus();
  t.setSelectionRange(a, a + latex.length);
  refresh();
}
const LETTER_COMMAND = { b: 'mathbf', bi: 'boldsymbol', it: 'mathit', up: 'mathrm', bb: 'mathbb', cal: 'mathcal', frak: 'mathfrak', text: 'text', normal: 'mathnormal' };
function letters(style) {
  changeSelection((tree) => {
    if (style === 'text') return { t: 'Text', s: toLatex(setStyle(tree, '')).replace(/[\\{}]/g, ''), kind: 'text', bold: false };
    return setStyle(tree, style === 'normal' || hasStyle(tree, style) ? '' : style);
  }, '\\' + LETTER_COMMAND[style] + '{□}');
}
function resize(name) {
  changeSelection((tree) => {
    const n = simplify(tree), body = is(n, 'Size') ? asRow(n.body) : tree;
    return SIZES[name] ? Size(body, SIZES[name]) : body;
  }, SIZES[name] ? '{\\' + name + ' □}' : '□');
}

const choice = (name) => document.querySelector('input[name=' + name + ']:checked').value;

function edit(tree, kind) {
  $('latex').value = toLatex(tree);
  state.editing = kind ? $('latex').value : null;
  state.kind = kind || null;
  if (kind) $('f-' + kind).checked = true;
  $('place').hidden = !!kind;
  $('insert').firstChild.data = tr(kind ? 'update' : 'insert');
  refresh();
}

function reset() {
  $('latex').value = '';
  state.editing = null;
  state.inLatex = false;
  $('place').hidden = false;
  $('insert').firstChild.data = tr('insert');
  refresh();
  if (field.active()) field.focus();
  else $('latex').focus();
}

/** Fractions and roots that were left empty get a box, so that they can be seen. */
function withSlots(n) {
  if (Array.isArray(n)) return n.map(withSlots);
  if (!n || typeof n !== 'object') return n;
  const o = {};
  Object.keys(n).forEach((k) => {
    const slot = (n.t === 'Frac' && (k === 'num' || k === 'den')) || (n.t === 'Root' && k === 'body');
    o[k] = slot && !asRow(n[k]).items.length ? asRow({ t: 'Ch', c: SLOT, style: '' }) : withSlots(n[k]);
  });
  return o;
}

function insert() {
  const tree = dress(withSlots(current()), look());
  const said = (text) => (toLatex(tree).indexOf('\\square') < 0 ? status(tr(text), 'good') : status(tr(text) + ' ' + tr('slots')));
  if (state.editing !== null) {
    return host.updateEquation(tree, state.editing, options()).then(() => {
      reset();
      said('updated');
    });
  }
  return host.insertEquation(tree, choice('where'), options()).then(() => said('inserted'));
}

function fromPicture(blob) {
  return readPicture(blob, (step) => status(tr('step.' + step))).then((readings) => {
    reset();
    const whole = (l) => { try { return !!fromLatex(cleanLatex(l)); } catch (e) { return false; } };
    const latex = readings.filter(whole)[0] || readings[0];
    try {
      edit(fromLatex(cleanLatex(latex)));
    } catch (e) { // show what was read, for the person to repair
      $('latex').value = latex;
      refresh();
      return;
    }
    status(tr('pictureDone'), 'good');
  });
}

function load() {
  return host.loadSelection().then((s) => {
    if (s.tree) {
      edit(s.tree, s.kind);
      status(tr('loaded'), 'good');
    } else if (s.picture) {
      return fromPicture(new Blob([s.picture]));
    } else if (s.text.trim()) {
      $('latex').value = s.text.trim();
      refresh();
    } else throw new EqError('err.select');
    return null;
  });
}

function copy(text, from) {
  const t = from || $('latex');
  const old = t.value;
  t.value = text;
  t.focus();
  t.setSelectionRange(0, text.length);
  document.execCommand('copy');
  t.value = old;
}

// ------------------------------------------------------------- files

function readFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(file);
  });
}

function download(bytes, name, type) {
  const blob = new Blob([bytes], { type });
  if (window.navigator.msSaveOrOpenBlob) {
    window.navigator.msSaveOrOpenBlob(blob, name);
    return;
  }
  const a = make('a'), url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ------------------------------------------------------------- numbers

/** What the settings above the list say, for when they are folded away. */
function showFormat() {
  const f = numberFormat(), n = ['1', '2' + f.separator + '1', '2' + f.separator + '3' + f.separator + '1'][f.by];
  $('how').innerText = (f.brackets[0] || '') + n + (f.brackets[1] || '');
  $('by-chapter').hidden = !f.by;
  $('p-sections').hidden = f.by < 2;
}

function showNumbers() {
  showFormat();
  const points = $('points');
  clear(points);
  state.points.forEach((p) => {
    const line = make('div', 'entry'), values = [];
    if (p.chapter !== null) values.push(tr('chapter') + ' ' + p.chapter);
    if (p.section !== null) values.push(tr('section') + ' ' + p.section);
    const m = make('span', 'm', tr('pointAt', values.join(', ')) + (p.text ? ' \u2013 ' + p.text.slice(0, 40) : ''));
    line.appendChild(m);
    [['goto', () => host.goToPoint(p.name)], ['remove', () => host.removePoint(p.name).then(loadNumbers)]].forEach(([name, job]) => {
      const b = make('button', 'link', tr(name));
      b.type = 'button';
      b.onclick = () => act(b, job);
      line.appendChild(b);
    });
    points.appendChild(line);
  });
  const list = $('numbers'), wanted = $('which').value.replace(/[\s()[\]]/g, '').toLowerCase();
  clear(list);
  const shown = state.numbers.filter((n) => !wanted || n.number.toLowerCase().indexOf(wanted) === 0 || n.latex.replace(/\s/g, '').toLowerCase().indexOf(wanted) >= 0);
  if (!shown.length) {
    list.appendChild(make('p', 'hint', tr(state.numbers.length ? 'noEquation' : 'noNumbers')));
    return;
  }
  shown.forEach((n) => {
    const b = make('button', 'number');
    b.type = 'button';
    b.appendChild(make('span', 'n', n.number ? '(' + n.number + ')' : ''));
    const m = make('span', 'm');
    try {
      m.appendChild(n.latex ? draw(toLatex(fromLatex(n.latex)), false) : document.createTextNode('…'));
    } catch (e) { m.appendChild(document.createTextNode(n.latex)); }
    b.appendChild(m);
    if (n.number && !n.bookmark) m.appendChild(make('span', 'hint', tr('noBookmark')));
    b.disabled = !n.bookmark;
    b.onclick = () => act(b, () => host.insertReference(n, numberFormat()).then(() => status(tr('refDone', n.number), 'good')));
    const line = make('div', 'entry'), go = make('button', 'link', tr('goto'));
    go.type = 'button';
    go.onclick = () => act(go, () => host.goTo(n));
    line.appendChild(b);
    line.appendChild(go);
    list.appendChild(line);
  });
}
const loadNumbers = () => act($('reload'), async () => {
  state.numbers = await host.readEquations();
  state.points = await host.readPoints();
  const f = await host.documentFormat();
  if (f) { // the document knows best how its numbers look
    $('s-by').value = f.by;
    if (f.by) $('s-separator').value = f.separator;
    $('s-brackets').value = f.brackets === '()' || f.brackets === '[]' ? f.brackets : 'none';
  }
  showNumbers();
});

/** One of the number settings was changed: it holds for the whole document at once. */
function reformat(select) {
  showFormat();
  if (!host.inWord()) return;
  act(select, () => host.applyFormat(numberFormat()).then((n) => {
    status(n ? tr('formatDone', n) : tr('formatNew'), 'good');
    return loadNumbers();
  }, (e) => {
    if (!e.isEq || !/^err\.no(chapters|sections)$/.test(e.key)) throw e;
    showError(e); // the setting stays, so that the numbers can be set here
  }));
}

function setPoint() {
  const read = (id) => {
    const v = $(id).offsetParent ? $(id).value.trim().toUpperCase() : '';
    if (v && !/^(\d{1,3}|[A-Z])$/.test(v)) throw new EqError('err.point');
    return v ? (/\d/.test(v) ? +v : v) : null;
  };
  const chapter = read('p-chapter'), section = read('p-section');
  if (chapter === null && section === null) throw new EqError('err.point');
  return host.setPoint(chapter, section, numberFormat()).then(() => {
    status(tr('pointDone'), 'good');
    return loadNumbers();
  }, (e) => host.readPoints().then((points) => { // set, but there is more to set
    state.points = points;
    showNumbers();
    throw e;
  }));
}

// ------------------------------------------------------------- whole documents

const JOBS = {
  mathtype: (p) => mathtypeToWord(p, look()),
  word: (p) => wordToMathtype(p, picture, {}),
  pictures: (p) => restorePictures(p, picture),
  latex: (p) => latexToWord(p, look(), made() === 'mathtype' ? picture : null),
  tolatex: (p) => equationsToLatex(p, marks(), setting('from')),
  marks: (p) => changeMarks(p, setting('change')),
  number: (p) => numberAll(p, numberFormat()),
  format: (p) => {
    if (!Object.keys(look()).length) throw new EqError('err.nofont');
    return formatAll(p, look(), picture);
  },
  export: null,
};

/** Say what became of the LaTeX in the open document. */
function restored(result) {
  const n = result.failed.length;
  if (!n) {
    status(result.done ? tr('restored', result.done) : tr('noLatex'), result.done ? 'good' : undefined);
    return;
  }
  report(result);
  status((result.done ? tr('restored', result.done) + ' ' : '') + tr('notRestored', n, named(result.failed[0].what.slice(0, 60)), explain(result.failed[0].error)), 'error');
}

/** Give the browser time to show a message before long work. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 30));

function convert(job) {
  const useFile = choice('source') === 'file';
  $('report').hidden = true;
  if (useFile && !state.file) {
    $('docx').click();
    return Promise.resolve();
  }
  status(tr('working'));
  return (useFile ? readFile(state.file) : host.readDocument()).then((data) => pause().then(() => {
    const pkg = new ZipPackage(data);
    if (job === 'export') return exportPictures(pkg);
    const result = JOBS[job](pkg);
    report(result);
    if (!result.done && job !== 'number') {
      status(tr('nothing'));
      return null;
    }
    const bytes = pkg.save();
    const name = (useFile ? state.file.name.replace(/\.docx$/i, '') : 'document') + '-' + job + '.docx';
    state.result = () => download(bytes, name, DOCX_TYPE);
    $('download').hidden = false;
    const done = result.done ? tr('converted', result.done) : tr('renewed');
    if (useFile) {
      state.result();
      status(done + ' ' + tr('saved', name), 'good');
      return null;
    }
    return host.openDocument(bytes).then(() => status(done + ' ' + tr('opened'), 'good'));
  }));
}

function exportPictures(pkg) {
  const files = {}, l = look(), size = l.size || 12, all = allEquations(pkg);
  if (!all.length) {
    status(tr('nothing'));
    return null;
  }
  all.forEach((tree, i) => {
    const name = 'equation-' + ('00' + (i + 1)).slice(-3);
    files[name + '.svg'] = strToU8(svgFile(tree, size, l));
    files[name + '.png'] = pngFile(tree, size, l);
    files[name + '.wmf'] = picture(tree, size, false, l).wmf;
  });
  files['equations.tex'] = strToU8(all.map((t) => '\\[' + toLatex(t) + '\\]').join('\n\n') + '\n');
  state.result = () => download(zipSync(files), 'equations.zip', 'application/zip');
  $('report').hidden = false;
  $('download').hidden = false;
  clear($('failures'));
  state.result();
  status(tr('converted', all.length), 'good');
  return null;
}

/** What could not be converted: an equation object, or a formula that is shown itself. */
const named = (what) => (what === 'MathType' ? tr('format.mathtype') : what);

function report(result) {
  const box = $('failures');
  clear(box);
  $('download').hidden = true;
  $('report').hidden = !result.done && !result.failed.length;
  if (!result.failed.length) return;
  box.appendChild(make('p', '', tr('failed', result.failed.length)));
  const ul = make('ul');
  result.failed.slice(0, 20).forEach((f) => ul.appendChild(make('li', '', named(f.what) + ' : ' + explain(f.error))));
  box.appendChild(ul);
}

// ------------------------------------------------------------- start

/** What the settings say about LaTeX, beside the buttons that use them. */
function showChoices() {
  const shown = (n) => $('s-' + n).options[$('s-' + n).selectedIndex].text;
  $('made').textContent = tr('made', shown('make'));
  $('taken').textContent = tr('taken', shown('from'), shown('marks'));
}

/** The list of keys in the settings. */
function showKeys() {
  const list = $('keys');
  clear(list);
  Object.keys(LETTERS).forEach((c) => {
    const row = make('div', 'key');
    row.appendChild(make('span', '', tr('key.' + c)));
    row.appendChild(make('kbd', '', shown(c)));
    list.appendChild(row);
  });
}

function showLook() {
  const colour = setting('colour') ? '#' + setting('colour') : '';
  $('swatch').style.backgroundColor = colour || 'transparent';
  $('field').style.color = colour;
  $('preview').style.color = colour;
  $('font-row').hidden = setting('font') !== 'other';
}

// ------------------------------------------------------------- start

function fetchBytes(url) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('GET', url);
    x.responseType = 'arraybuffer';
    x.onload = () => (x.status === 200 ? resolve(new Uint8Array(x.response)) : reject(new Error(url + ': ' + x.status)));
    x.onerror = () => reject(new Error(url));
    x.send();
  });
}
/** Have the chosen font ready for pictures; a font that only Word knows leaves them in the usual one. */
function prepareFont(name) {
  if (!core.FONTS[name]) return;
  fonts = fonts.then(() => core.hasFont(name) || fetchBytes('lib/core/fonts/' + core.FONTS[name]).then((d) => core.loadFont(name, d)));
}

/** Load the core, then the rest. */
function begin() {
  window.Berumus.start('lib/core/', (error, loaded) => {
    if (error) {
      setLanguage(stored.get('language') || 'en');
      status(tr('err.core'), 'bad');
      return;
    }
    core.use(loaded);
    ready();
  });
}

function ready() {
  setLanguage(stored.get('language') || 'en');
  LANGUAGES.forEach(([code, name]) => {
    const o = make('option', '', name);
    o.value = code;
    $('language').appendChild(o);
  });
  $('language').value = language();
  oneStop.tabs = arrows($('tabs'), (b) => b.onclick());
  oneStop.groups = arrows($('groups'));
  oneStop.palette = arrows($('palette'));
  PALETTE.map((p) => p[0]).concat(['favourites']).forEach((key) => {
    const o = make('option', '', key);
    o.value = key;
    $('page').appendChild(o);
  });
  SETTINGS.forEach((n) => {
    const v = stored.get(n);
    if (v !== null) $('s-' + n).value = v;
    if ($('s-' + n).options && $('s-' + n).selectedIndex < 0) $('s-' + n).selectedIndex = 0;
    $('s-' + n).onchange = () => { stored.set(n, setting(n)); showLook(); showChoices(); prepareFont(look().font); if (['by', 'separator', 'brackets'].indexOf(n) >= 0) reformat($('s-' + n)); };
  });
  showLook();
  prepareFont(core.PICTURE_FONT);
  prepareFont(core.COMPLETE_FONT);
  prepareFont(look().font);
  translate();

  $('language').onchange = () => {
    setLanguage($('language').value);
    tellLanguage();
    stored.set('language', language());
    translate();
  };
  TABS.forEach((n) => { $('tab-' + n).onclick = () => openTab(n); });
  oneStop.tabs();
  $('page').onchange = () => { $('search').value = ''; showPalette(); };
  $('latex').oninput = refresh;
  $('latex').onfocus = () => { state.inLatex = true; };
  $('field').addEventListener('focusin', () => { state.inLatex = false; });
  const keep = (e) => e.preventDefault(); // buttons leave the selection alone
  ['groups', 'palette', 'style', 'matrix'].forEach((id) => { $(id).onmousedown = (e) => { if (e.target.tagName !== 'SELECT' && e.target.tagName !== 'INPUT') keep(e); }; });
  ['b', 'it', 'up'].forEach((n) => { $('st-' + n).onclick = () => act($('st-' + n), () => letters(n)); });
  $('st-sup').onclick = () => insertPiece('□^{□}');
  $('st-sub').onclick = () => insertPiece('□_{□}');
  $('st-letters').onchange = () => { const v = $('st-letters').value; $('st-letters').value = ''; if (v) act($('st-letters'), () => letters(v)); };
  $('st-size').onchange = () => { const v = $('st-size').value; $('st-size').value = ''; if (v) act($('st-size'), () => resize(v)); };
  $('latex').onkeydown = (e) => {
    if (e.ctrlKey && (e.key === ' ' || e.keyCode === 32)) { e.preventDefault(); nextSlot(); }
    if (e.ctrlKey && e.keyCode === 13) { e.preventDefault(); $('insert').click(); }
  };
  const click = (id, job) => { $(id).onclick = () => act($(id), job); };
  click('next', nextSlot);
  click('insert', insert);
  click('load', load);
  click('new', reset);
  const copying = (id, name, text) => click('copy-' + id, () => { copy(text(current())); status(tr('copied', name), 'good'); });
  copying('latex', 'LaTeX', toLatex);
  copying('inline', 'LaTeX', (t) => '$' + toLatex(t) + '$');
  copying('display', 'LaTeX', (t) => '\\[' + toLatex(t) + '\\]');
  copying('tex', 'LaTeX', (t) => wrap(toLatex(t), 'tex'));
  copying('mathml', 'MathML', toMathml);
  copying('ascii', 'AsciiMath', toAsciiMath);
  $('picture').onclick = () => $('image').click();
  $('image').onchange = () => {
    const f = $('image').files[0];
    if (f) act($('picture'), () => fromPicture(f));
    $('image').value = '';
  };
  document.addEventListener('paste', (e) => {
    const items = (e.clipboardData && e.clipboardData.items) || [];
    const text = Array.prototype.some.call(items, (i) => i.type === 'text/plain');
    const image = Array.prototype.filter.call(items, (i) => /^image\//.test(i.type))[0];
    if (!image || text || $('view-edit').hidden) return;
    e.preventDefault();
    const f = image.getAsFile();
    act($('picture'), () => fromPicture(f));
  });
  click('favourite', () => {
    const l = toLatex(current());
    stored.set('favourites', JSON.stringify(favourites().filter((x) => x !== l).concat([l])));
    if ($('page').value === 'favourites') showPalette();
    status(tr('favouriteDone'), 'good');
  });
  click('toggle', () => host.toggleTex(Object.assign(options(), { format: made() })).then((what) => (what.failed ? restored(what) : status(tr('toggled.' + what), 'good'))));
  click('previous', () => host.goTo(-1));
  click('following', () => host.goTo(1));
  click('m-add', addMatrix);
  $('search').oninput = showPalette;
  $('open').onclick = () => $('wmf').click();
  $('wmf').onchange = () => {
    const f = $('wmf').files[0];
    if (f) act($('open'), () => readFile(f).then((d) => edit(readEquationFile(d))));
    $('wmf').value = '';
  };
  const save = (ext, type, bytes) => click('save-' + ext, () => {
    const l = look();
    download(bytes(dress(current(), l), l.size || 12, l), 'equation.' + ext, type);
    status(tr('saved', 'equation.' + ext), 'good');
  });
  save('svg', 'image/svg+xml', svgFile);
  save('png', 'image/png', pngFile);
  save('wmf', WMF_TYPE, (tree, size, l) => picture(tree, size, true, l).wmf);
  click('remark', () => {
    const r = remark($('text').value, setting('change'));
    if (!r.done) {
      status(tr('noFormulas'));
      return;
    }
    copy(r.text, $('text'));
    $('text').value = r.text;
    status(tr('remarked', r.done), 'good');
  });
  $('reload').onclick = loadNumbers;
  $('which').oninput = showNumbers;
  click('p-set', setPoint);
  showFormat();
  click('renew', () => host.updateNumbers().then(() => {
    status(tr('numbersDone'), 'good');
    loadNumbers();
  }));
  click('fromlatex', () => {
    status(tr('working'));
    return pause().then(() => host.restoreLatex(Object.assign(options(), { format: made() }), 'all')).then(restored);
  });
  ['made', 'taken'].forEach((n) => { $(n + '-change').onclick = () => {
    openTab('settings');
    $('latex-choices').scrollIntoView();
    $(n === 'made' ? 's-make' : 's-from').focus();
  }; });
  Object.keys(JOBS).forEach((j) => click('c-' + j, () => convert(j)));
  $('choose').onclick = () => $('docx').click();
  $('docx').onchange = () => {
    const [f] = $('docx').files;
    if (!f) return;
    state.file = f;
    $('s-file').checked = true;
    $('filename').innerText = f.name;
  };
  $('download').onclick = () => state.result && state.result();

  if (!host.inWord()) $('s-file').checked = true;
  document.body.className = host.inWord() ? 'word' : 'alone';
  openTab('edit');
  field.start($('field'), typed, () => $('insert').click()).then((ok) => {
    $('field').hidden = !ok;
    $('preview').hidden = ok;
    field.setLabel(tr('field'));
    if (ok) field.focus();
    refresh();
  });
  window.MathJax.startup.promise.then(() => {
    showGroups();
    refresh();
    listen((command) => {
      if (command === state.key && Date.now() - state.keyTime < 500) return; // Word has seen the same key too
      fromRibbon(command);
    });
    document.addEventListener('keydown', (e) => {
      const command = pressed(e);
      if (!command) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      state.key = command;
      state.keyTime = Date.now();
      fromRibbon(command);
    }, true);
    tellLanguage();
  });
}

/** The tab in Word follows the language of the pane. */
const tellLanguage = () => host.inWord() && ask('language', { value: language() });

/** A button of Berumus's tab in Word: it opens a view here, or presses the button with the same name. */
function fromRibbon(command) {
  if (command === 'numbering') {
    openTab('number');
    $('numbering').open = true;
  } else if (command === 'fromlatex') {
    openTab('convert');
    $(command).click();
  } else if (command === 'about') {
    openTab('settings');
    $('about').scrollIntoView();
  } else if (TABS.indexOf(command) > 0) openTab(command);
  else {
    openTab(command === 'renew' ? 'number' : 'edit');
    $(command).click();
  }
}

window.Equations = { MACROS, begin, toField: field.toField };
