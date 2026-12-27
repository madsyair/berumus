// src/office.js, the line to Word on the Mac, against a small Word (office-mock.js).  usage: node test/office.mjs
import fs from 'fs';
import './load.mjs';
import { fakeWord } from './office-mock.js';

globalThis.window = globalThis;
globalThis.window.console = console;
let failed = 0;
const check = (what, ok, seen) => { if (!ok) failed++; console.log((ok ? 'ok      ' : 'FAILED  ') + what + (ok ? '' : '  -> ' + JSON.stringify(seen))); };
const M = (x = 'x') => `<m:oMath><m:r><m:t>${x}</m:t></m:r></m:oMath>`;
const P = (...inner) => '<w:p>' + inner.join('') + '</w:p>', t = (s) => `<w:r><w:t xml:space="preserve">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r>`;
const { flatDocument, FlatPackage, numberedTable, numberMarkup, referenceMarkup, listEquations } = await import('../src/docx.js');
const { countNumbers } = await import('../src/numbering.js');
const { numberCode } = await import('../src/docx.js');

let n = 0;
/** A fresh office.js for each document. */
async function open(body, options) {
  const w = fakeWord(body, options);
  Object.assign(globalThis, { Word: w.Word, Office: w.Office });
  const office = await import('../src/office.js?' + ++n);
  const answers = {}, commands = [];
  let id = 0;
  office.port.addEventListener('message', ({ data }) => { if (data.command) commands.push(data.command); else if (answers[data.id]) answers[data.id](data); });
  const ask = (op, q) => new Promise((resolve, reject) => {
    answers[++id] = (a) => (a.key || a.error ? reject(new Error(a.key || a.error)) : resolve(a.result));
    office.port.postMessage(JSON.stringify({ id, op, ...q }));
  });
  return { w, ask, commands, office };
}
const refused = async (p) => { try { await p; return 'nothing'; } catch (e) { return e.message; } };
const inline = flatDocument(P(M()));

for (const neat of [false, true]) {
  const word = neat ? ' (Word leaves the mark out)' : '';
  for (const [name, body, from, to, expected, cursor] of [
    ['in the middle', P(t('ab')), 1, 1, 'a∎b¶', 2],
    ['at the start', P(t('ab')) + P(t('cd')), 3, 3, 'ab¶∎cd¶', 4],
    ['at the end', P(t('ab')) + P(t('cd')), 2, 2, 'ab∎¶cd¶', 3],
    ['at the end of the document', P(t('ab')), 2, 2, 'ab∎¶', 3],
    ['in an empty document', P(), 0, 0, '∎¶', 1],
    ['instead of words', P(t('a $x$ b')), 2, 5, 'a ∎ b¶', 3],
  ]) {
    const { w, ask } = await open(body, { neat });
    w.select(from, to);
    const s = await ask('selection');
    await ask('replace', { start: s.start, end: s.end, xml: inline });
    check('inline: ' + name + word, w.shownText() === expected && w.cursor() === cursor, [w.shownText(), w.cursor()]);
  }
  const table = flatDocument(numberedTable(M(), t('(1)'), false) + '<w:p/>'), own = flatDocument(P('<m:oMathPara>' + M() + '</m:oMathPara>'));
  for (const [name, body, at, xml, expected] of [
    ['below the words', P(t('ab')) + P(t('cd')), 1, own, 'ab¶∎¶cd¶'],
    ['in an empty paragraph', P(t('ab')) + P() + P(t('cd')), 3, own, 'ab¶∎¶cd¶'],
    ['below an equation', P(M()) + P(t('cd')), 0, own, '∎¶∎¶cd¶'],
  ]) {
    const { w, ask } = await open(body, { neat });
    w.select(at);
    await ask('block', { xml, centred: true });
    check('own line: ' + name + word, w.shownText() === expected && w.alignment === 'Centered', w.shownText());
  }
  const { w, ask } = await open(P(t('ab')) + P(t('cd')), { neat });
  w.select(1);
  await ask('block', { xml: table, centred: false });
  check('numbered' + word, /^ab¶▦¶∎¶\(1\)¶▪¶{1,2}cd¶$/.test(w.shownText()), w.shownText());
}

{
  const { w, ask } = await open(P(t('teks '), M('y'), t(' z')) + P(t('dua')));
  w.select(0, 9);
  let s = await ask('selection');
  check('a selected paragraph goes without its mark', w.shownText().slice(0, 9) === 'teks ∎ z¶' && s.text === 'teks  z' && s.size === 11, s.text);
  w.select(5, 6);
  s = await ask('selection');
  check('selected equation', listEquations(new FlatPackage(s.xml)).length === 1 && s.paraXml.includes('teks'), s.xml.slice(-300));
  w.select(2);
  s = await ask('selection');
  check('only the cursor', s.xml === '' && s.text === '', s);
  check('what stands above', (await ask('above')).includes('oMath') );
  check('as a file', await ask('document') === 'AQIDBA==' && w.closed);
  await ask('open', { data: 'AAAA' });
  check('opened as a new document', w.opened === 'AAAA');
}
{
  const { w, ask } = await open(P(t('a')) + P(M('a')) + P(t('b '), M('b'), t(' '), M('c')));
  w.select(0);
  const latex = (xml) => /<m:t>(\w)/.exec(xml)[1];
  check('next equation', latex(await ask('step', { by: 1 })) === 'a' && w.cursor() === 2, w.cursor());
  check('and the next', latex(await ask('step', { by: 1 })) === 'b' && w.cursor() === 4, w.cursor());
  check('no more', await refused(ask('step', { by: 1 })) === 'err.nomore');
  check('back', latex(await ask('step', { by: -1 })) === 'a');
  check('go to the third', latex(await ask('goto', { kind: 'word', nth: 2 })) === 'c' && w.cursor() === 4);
}
{
  const swap = async (body, all, select, options) => {
    const { w, ask } = await open(body, options);
    w.select(...select);
    const { items, cursor } = await ask('texts', { all }), jobs = [];
    items.forEach((p) => { for (const m of p.text.matchAll(/\$[^$]+\$|\\\([^)]*\\\)|\[tex\].*?\[\/tex\]/g)) { if (all || select.length > 1 || (cursor >= m.index && cursor <= m.index + m[0].length)) jobs.push({ start: p.start, end: p.end, from: m.index, to: m.index + m[0].length, text: m[0], xml: inline }); } });
    await ask('swap', { items: jobs });
    return w.shownText();
  };
  const two = P(t('a $x^2$ b $y$ c')) + P(t('tanpa')) + P(t('$z^{^p}$')) + P(t('akhir \\(w\\) dan [tex]a[1]^&[/tex].'));
  check('LaTeX: all in the text', await swap(two, true, [1]) === 'a ∎ b ∎ c¶tanpa¶∎¶akhir ∎ dan ∎.¶', await swap(two, true, [1]));
  check('LaTeX: only in the selection', await swap(two, true, [9, 14]) === 'a $x^2$ b ∎ c¶tanpa¶$z^{^p}$¶akhir \\(w\\) dan [tex]a[1]^&[/tex].¶', await swap(two, true, [9, 14]));
  check('LaTeX: at the cursor', (await swap(two, false, [11])).startsWith('a $x^2$ b ∎ c¶'), await swap(two, false, [11]));
}
{
  const H = (l, s) => `<w:p><w:pPr><w:pStyle w:val="Heading${l}"/></w:pPr>${t(s)}</w:p>`, plain = { brackets: '()', by: 0, separator: '.' };
  const body = H(1, 'Satu') + numberedTable(M('a'), numberMarkup({ prefix: '', n: 1 }, 'Eq_a', 1, plain)) + P(t('teks')) + H(2, 'Sub') +
    numberedTable(M('b'), numberMarkup({ prefix: '', n: 2 }, 'Eq_b', 2, plain)) + H(1, 'Dua') + numberedTable(M('c'), numberMarkup({ prefix: '', n: 3 }, 'Eq_c', 3, plain)) +
    P(t('lihat '), referenceMarkup('2', 'Eq_b', plain), t(' dan '), referenceMarkup('3', 'Eq_c', { brackets: '' }));
  const { w, ask } = await open(body);
  const events = async () => (await ask('numbers')).map((e) => (e.heading ? 'h' + e.heading + e.text : e.name || 'n' + e.prefix + e.brackets)).join(' ');
  check('what counts, in order', await events() === 'h1Satu n() h2Sub n() h1Dua n()', await events());
  const renumber = async (by, separator, brackets) => {
    const all = countNumbers((await ask('numbers')).map((e) => (e.name ? { set: true, chapter: 4, section: null } : e)), by, separator).numbers;
    w.log.length = 0;
    await ask('renumber', { brackets, numbers: all.map((a) => ({ prefix: a.prefix, code: numberCode(a), bookmark: 'Eq_new' })) });
  };
  const lines = () => w.shownText().replace(/[▦▪]/g, '').replace(/¶+/g, '¶');
  const see = (name, text) => check('numbers ' + name, lines() === text, lines());
  await renumber(1, '.', '()');
  see('by chapter', 'Satu¶∎¶(1.1)¶teks¶Sub¶∎¶(1.2)¶Dua¶∎¶(2.1)¶lihat (1.2) dan 2.1¶');
  check('  read again', await events() === 'h1Satu n1.() h2Sub n1.() h1Dua n2.()', await events());
  await renumber(2, '-', '[]');
  see('by section, other brackets', 'Satu¶∎¶[1-0-1]¶teks¶Sub¶∎¶[1-1-1]¶Dua¶∎¶[2-0-1]¶lihat [1-1-1] dan 2-0-1¶');
  await renumber(2, '-', '[]');
  check('  nothing is touched when nothing changes', w.log.length === 0, w.log);
  await renumber(1, '.', '');
  see('without brackets', 'Satu¶∎¶1.1¶teks¶Sub¶∎¶1.2¶Dua¶∎¶2.1¶lihat 1.2 dan 2.1¶');
  await renumber(0, '.', '()');
  see('through the text', 'Satu¶∎¶(1)¶teks¶Sub¶∎¶(2)¶Dua¶∎¶(3)¶lihat (2) dan (3)¶');
  check('  bookmarks once each', ['Eq_a', 'Eq_b', 'Eq_c'].every((b) => w.xml().split(`w:name="${b}"`).length === 2));
  check('a changed text is noticed', await refused(ask('renumber', { brackets: '()', numbers: [] })) === 'err.changed');
  w.select(w.shownText().indexOf('Dua'));
  await ask('point', { name: 'EqSet_4_x_a' });
  await ask('point', { name: 'EqSet_4_x_b' });
  check('one point in a paragraph', await events() === 'h1Satu n() h2Sub n() h1Dua EqSet_4_x_b n()', await events());
  await renumber(1, '.', '()');
  check('  it sets the chapter', w.shownText().includes('(4.1)'), w.shownText());
  await ask('gopoint', { name: 'EqSet_4_x_b' });
  await ask('unpoint', { name: 'EqSet_4_x_b' });
  check('  and is taken away', !(await events()).includes('EqSet'));
}
{
  const { w, ask } = await open(P(t('x (2.3.'), '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> SEQ Equation </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>', t('1'), '<w:r><w:fldChar w:fldCharType="end"/></w:r>', t(') akhir')));
  const [e] = await ask('numbers');
  check('numbers without a bookmark', e.prefix === '2.3.' && e.brackets === '()', e);
  await ask('renumber', { brackets: '()', numbers: [{ prefix: '', code: 'SEQ Equation \\* ARABIC' }] });
  check('  become continuous', w.shownText() === 'x (1) akhir¶' && /w:name="Eq_/.test(w.xml()), w.shownText());
}
check('old Word', await refused((await open(P(), { api: 2 })).ask('selection')) === 'err.api');
check('footnote', await refused((await open(P(), { story: 'Footnote' })).ask('point', { name: 'EqSet_1_x_a' })) === 'err.maintext');
{
  const { w, ask, commands, office } = await open(P());
  check('in Word', await office.start() && window.BerumusPort === office.port);
  let done = 0;
  await w.Office.actions.made.number({ completed: () => { done++; } });
  await new Promise((r) => setTimeout(r, 5));
  check('a button waits for the pane', w.shown && done === 1 && !commands.length);
  await ask('ready');
  await new Promise((r) => setTimeout(r, 5));
  check('  and then opens its page', commands.join() === 'number', commands);
  const labels = fs.readFileSync('mac/manifest.xml', 'utf8').match(/<FunctionName>\w+/g).map((s) => s.slice(14));
  const { LETTERS } = await import('../src/shortcuts.js'), keys = JSON.parse(fs.readFileSync('web-mac/shortcuts.json', 'utf8'));
  check('  and has its key', keys.actions.map((a) => a.id).join() === labels.join() && keys.shortcuts.every((s) => LETTERS[s.action] === s.key.mac.slice(-1) && !/[SVRQ]/.test(LETTERS[s.action])), keys);
  check('  the same on Windows', labels.every((l) => fs.readFileSync('addin/Ribbon.xml', 'utf8').includes(`<button id="${l}" keytip="${LETTERS[l]}"`)) && new Set(Object.values(LETTERS)).size === 12);
  w.Office.actions.made.settings();
  await new Promise((r) => setTimeout(r, 5));
  check('  which comes without an event', commands[commands.length - 1] === 'settings', commands);
  check('every button of the tab is answered', labels.length === 12 && labels.every((l) => w.Office.actions.made[l]), labels);
}
// The pane's own commands.  Its line to Word is made once, so it leads to the document that was opened last.
let line = null, listener = null;
window.BerumusPort = { postMessage: (m) => line.postMessage(m), addEventListener: (what, f) => { listener = f; } };
const host = await import('../src/host.js');
const fromPane = (office) => { line = office.port; line.addEventListener('message', listener); };
{
  const said = async (work) => { try { await work(); return 'nothing'; } catch (e) { return e.key || e.message; } };
  const opts = { format: 'word', look: {}, marks: 'dollar' }, { fromLatex } = await import('../src/core.js');
  const sentence = P(t('Jika '), M(), t(' positif'));
  for (const work of [(h) => h.updateEquation(fromLatex('z'), 'x', opts), (h) => h.toggleTex(opts)]) {
    const { w, office } = await open(sentence), before = w.xml();
    fromPane(office);
    w.select(0, 9);
    check('an equation is not replaced together with words', await said(() => work(host)) === 'err.mixed' && w.xml() === before, w.shownText());
  }
  const { w, office } = await open(P('<w:bookmarkStart w:id="1" w:name="rumus"/>', M(), '<w:bookmarkEnd w:id="1"/>'));
  fromPane(office);
  await host.updateEquation(fromLatex('z'), 'x', opts);
  check('a bookmark around an equation stays', /w:name="rumus".*<m:t>z<.*w:bookmarkEnd/.test(w.xml()), w.xml());
}
for (const turn of [2, 3, 4]) {
  // The user types while the numbers are counted: nothing is written over the new text.
  const { w, office } = await open(P(t('Satu')) + P(t('Isi A')) + P(t('('), '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> SEQ Equation </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>', t('7'), '<w:r><w:fldChar w:fldCharType="end"/></w:r>', t(')')) + P(t('Isi B')));
  const run = w.Word.run;
  let turns = 0;
  w.Word.run = (a, b) => run((c) => (b || a)(Object.assign(Object.create(null), c, { sync: async () => { await c.sync(); if (++turns === turn) w.tokens.splice(0, 0, { k: 'p', ppr: '' }); } })));
  fromPane(office);
  try { await host.updateNumbers(); } catch (e) { if (e.key !== 'err.changed' && e.message !== 'err.changed') throw e; }
  check('text typed meanwhile stays, ' + turn, /^\u00b6Satu\u00b6Isi A\u00b6\(\d\)\u00b6Isi B\u00b6$/.test(w.shownText()), w.shownText());
}
console.log(failed ? failed + ' failed' : 'all right');
process.exit(failed ? 1 : 0);
