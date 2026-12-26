// The Word add-in at work: each button of the pane against a stand-in for Word, and whole documents through the
// Convert tab.  usage: node word_work.mjs WORD_SOURCE SAMPLES SEED OUT      -> a JSON line per check
import fs from 'fs';
process.chdir(process.argv[2]);
const [, , source, samples, seedText, out] = process.argv, at = (f) => import(source + '/' + f);
const { pane, stop } = await at('test/ui.mjs');
const { flatDocument, FlatPackage, ZipPackage, listEquations } = await at('src/docx.js');
const { parse, elems, child, serialize } = await at('src/xml.js');
const { fromLatex, toLatex, toOmml, readEquationFile } = await at('src/core.js');
const { zipSync, unzipSync, strToU8, strFromU8 } = await at('node_modules/fflate/esm/index.mjs');
const mock = fs.readFileSync('test/word-mock.js', 'utf8');
fs.mkdirSync(out, { recursive: true });

let seed = +seedText;
const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
const FORMULAS = ['\\frac{a}{b}+\\sqrt{x}', '\\int_{0}^{1}x^{2}\\,dx', '\\sum_{i=1}^{n}a_{i}', '\\begin{pmatrix}1 & 2 \\\\ 3 & 4\\end{pmatrix}',
  '\\left(\\frac{1}{x}\\right)^{2}', '\\lim_{x\\to 0}\\frac{\\sin x}{x}=1', '\\hat{\\theta}\\pm z_{\\alpha/2}\\sigma', '\\text{luas}=\\pi r^{2}',
  'f(x)=\\begin{cases}x & x>0 \\\\ 0 & x\\leq 0\\end{cases}', '\\mathbf{A}\\vec{v}=\\lambda\\vec{v}', 'x\\in\\mathbb{R}', '\\sqrt[3]{x+1}',
  '\\overline{AB}\\parallel\\overline{CD}', 'P(A\\mid B)=\\frac{P(A\\cap B)}{P(B)}', '\\binom{n}{k}', '\\oint_{C}F\\cdot dr', '\\left|x-1\\right|<\\varepsilon', 'x_{1}^{2}+y\'\'=0'];
const pick = (n) => { const all = FORMULAS.slice(), got = []; while (got.length < n) got.push(all.splice(random(all.length), 1)[0]); return got; };
const plain = (l) => { try { return toLatex(fromLatex(l)).replace(/\\[,:;](?![A-Za-z])| /g, ''); } catch (e) { return 'ERROR ' + l; } };
const same = (a, b) => a.length === b.length && a.every((x, i) => plain(x) === plain(b[i]));
const say = (ok, kind, item, detail = '') => { console.log(JSON.stringify({ ok: !!ok, kind, item, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) })); return ok; };
const p = (s) => flatDocument('<w:p>' + s + '</w:p>'), t = (s) => '<w:r><w:t xml:space="preserve">' + s.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</w:t></w:r>';
const eq = (l) => toOmml(fromLatex(l));
const listed = (flat) => listEquations(new FlatPackage(flat)).map((e) => e.latex);

async function open(doc) {
  const page = await pane('', mock);
  await page.waitForSelector('body.word');
  const set = (d) => page.evaluate((v) => Object.assign(window.DOC, v), d);
  await set({ body: p(t('teks')), selection: p(t('')), around: p(t('teks')), text: '', ...doc });
  const w = { page, set, sent: () => page.evaluate(() => window.DOC.sent.splice(0)),
    async press(id) { await page.evaluate(() => { document.getElementById('status').innerText = ''; }); await page.click(id); await page.waitForFunction(() => document.getElementById('status').innerText && !document.querySelector('button:disabled:not(.number)'), null, { timeout: 15000 }); return page.innerText('#status'); } };
  return w;
}

const work = {
  async insert() {
    const w = await open();
    for (const kind of ['word', 'mathtype']) for (const place of ['inline', 'display', 'numbered']) for (const f of pick(3)) {
      await w.page.fill('#latex', f); await w.page.check('#f-' + kind); await w.page.check(`input[name=where][value=${place}]`);
      const said = await w.press('#insert'), sent = await w.sent(), name = `${kind} ${place} ${f}`;
      if (!say(sent.length === 1, 'insert', name, said)) continue;
      const root = parse(sent[0]).root, xml = serialize(root), list = listEquations(new FlatPackage(sent[0]));
      say(same(list.map((e) => e.latex), [f]), 'insert', name, list);
      say(place !== 'numbered' || list[0].number, 'insert', name + ' number', list);
      say(/<m:oMath[ >]/.test(xml) === (kind === 'word') && /Equation\.DSMT4/.test(xml) === (kind === 'mathtype'), 'insert', name + ' is an object', xml.length);
      say(kind !== 'word' || /<m:oMathPara/.test(xml) === (place !== 'inline'), 'insert', name + ' size', '');
    }
  },
  async change() {
    for (const f of pick(4)) {
      const w = await open({ selection: p(eq(f)), around: p(eq(f)) }), [g] = pick(1);
      await w.press('#load');
      say(same([await w.page.inputValue('#latex')], [f]), 'load', f, await w.page.inputValue('#latex'));
      await w.page.fill('#latex', g + '+7'); const said = await w.press('#insert'), sent = await w.sent();
      say(sent.length === 1 && same(listed(sent[0]), [g + '+7']), 'update', f + ' to ' + g, said);
      // the switch between LaTeX and equation
      await w.set({ selection: p(t(f)), text: f }); await w.press('#toggle');
      let s = await w.sent(); say(s.length === 1 && same(listed(s[0]), [f]), 'toggle', 'to equation ' + f, s.length);
      await w.set({ selection: p(eq(f)), text: '' }); await w.press('#toggle'); s = await w.sent();
      const text = s.length ? elems(child(new FlatPackage(s[0]).root('word/document.xml'), 'w:body')).map(serialize).join('').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '';
      say(/^\s*\$.*\$\s*$/.test(text) && same([text.trim().slice(1, -1)], [f]), 'toggle', 'to LaTeX ' + f, text);
      await w.page.close();
    }
  },
  async numbering() {                                 // what the settings ask of Word; the counting itself is in samples/numbering.json
    const n = (prefix = '', brackets = '()') => ({ number: true, prefix, brackets, start: 0 }), h = (heading, text) => ({ heading, text, list: 0, letters: false });
    const chapters = [h(1, 'BAB I'), n(), h(2, 'A. Satu'), n(), h(1, 'BAB II'), n()], w = await open({ events: chapters });
    const asked = async () => { const q = await w.page.evaluate(() => { const r = window.DOC.renumbered; window.DOC.renumbered = null; return r; }); return q && q.brackets + ' ' + q.numbers.map((x) => x.prefix + (/\\r 1/.test(x.code) ? '!' : '')).join(' '); };
    const wait = async () => { await w.page.waitForFunction(() => window.DOC.renumbered, null, { timeout: 5000 }).catch(() => {}); await w.page.waitForTimeout(60); return asked(); };
    await w.page.click('#tab-number'); await w.page.click('#numbering summary');
    const choose = async (name, value) => { await w.page.selectOption('#s-' + name, value); return wait(); };
    let got = await choose('by', '1'); say(got === '() 1. 1. 2.!', 'numbering', 'by chapter', got);
    await w.set({ events: [chapters[0], n('1.'), chapters[2], n('1.'), chapters[4], n('2.')] });
    got = await choose('by', '2'); say(got === '() 1.0. 1.1.! 2.0.!', 'numbering', 'by section', got);
    await w.set({ events: [chapters[0], n('1.0.'), chapters[2], n('1.1.'), chapters[4], n('2.0.')] });
    got = await choose('brackets', '[]'); say(got === '[] 1.0. 1.1.! 2.0.!', 'numbering', 'brackets', got);
    await w.set({ events: [n(), n()] });
    await w.page.selectOption('#s-by', '1'); await w.page.waitForFunction(() => /Heading 1/.test(document.getElementById('status').innerText), null, { timeout: 5000 }).catch(() => {});
    say(/Heading 1/.test(await w.page.innerText('#status')) && !(await asked()), 'numbering', 'no chapters', await w.page.innerText('#status'));
    await w.page.fill('#p-chapter', '4'); await w.page.click('#p-set'); await w.page.waitForFunction(() => document.querySelector('#points .entry'), null, { timeout: 5000 }).catch(() => {});
    say((await w.page.innerText('#points')).includes('4'), 'numbering', 'a chapter set by hand', await w.page.innerText('#points') + await w.page.innerText('#status'));
    await w.page.fill('#p-chapter', 'dua'); say(/\d/.test(await w.press('#p-set')), 'numbering', 'not a number', '');
    // the search
    const body = (l, i) => '<w:p><m:oMathPara>' + eq(l) + '</m:oMathPara>' + t(' (') + '<w:bookmarkStart w:id="' + i + '" w:name="Eq_' + i + '"/>' + t('2.') + '<w:fldSimple w:instr="SEQ Equation"><w:r><w:t>' + i + '</w:t></w:r></w:fldSimple><w:bookmarkEnd w:id="' + i + '"/>' + t(')') + '</w:p>';
    await w.set({ body: flatDocument(['x^2', '\\frac{a}{b}', '\\sqrt{y}'].map((l, i) => body(l, i + 1)).join('')), events: [h(1, 'BAB 2'), n('2.'), n('2.'), n('2.')] });
    await w.press('#reload').catch(() => {}); await w.page.waitForFunction(() => document.querySelectorAll('#numbers .entry').length === 3, null, { timeout: 5000 }).catch(() => {});
    const rows = () => w.page.$$eval('#numbers .entry', (e) => e.length);
    say(await rows() === 3, 'refer', 'list', await rows());
    for (const [q, count] of [['(2.2)', 1], ['2', 3], ['sqrt', 1], ['\\frac{a}', 1], ['zzz', 0]]) { await w.page.fill('#which', q); say(await rows() === count, 'refer', 'search ' + q, await rows()); }
    await w.page.fill('#which', '2.3'); await w.sent(); await w.page.click('#numbers .number'); await w.page.waitForTimeout(300);
    const sent = (await w.sent())[0] || ''; say(/REF Eq_3/.test(sent) && /\(<[^]*>2\.3<[^]*\)/.test(sent), 'refer', 'inserted', sent.slice(-900));
    await w.page.close();
  },
  async restore() {                                   // LaTeX in the open document back to equations
    const w = await open(), [a, b, c, e] = pick(4);
    const texts = [`Soal $${a}$ dan \\(${b}\\) seharga $5.`, `$$${c}$$`, `lihat [tex]${e}[/tex] ya`].map((text, i) => ({ start: i * 100, end: i * 100 + text.length + 1, text, size: 11 }));
    const asked = () => w.page.evaluate(() => { const s = window.DOC.swapped; window.DOC.swapped = null; return s || []; });
    const check = async (name, wanted, object) => {
      const got = await asked();
      say(got.length === wanted.length && got.every((g, i) => { const t = texts.filter((x) => x.start === g.start)[0].text; return t.slice(g.from, g.to) === g.text; }), 'LaTeX back', name + ' places', JSON.stringify(got.map((g) => [g.from, g.to, g.text])));
      say(same(got.map((g) => listed(g.xml)[0]), wanted), 'LaTeX back', name, got.map((g) => listed(g.xml)));
      say(got.every((g) => /<m:oMath[ >]/.test(g.xml) !== !!object), 'LaTeX back', name + ' kind');
      return got;
    };
    await w.set({ texts }); await w.page.click('#tab-convert');
    let said = await w.press('#fromlatex'); say(/^4 /.test(said), 'LaTeX back', 'count', said);
    const got = await check('all', [a, b, c, e]); say(got.map((g) => /<m:oMathPara/.test(g.xml)).join() === 'false,false,true,false', 'LaTeX back', 'on a line of its own', '');
    const become = async (kind) => { await w.page.click('#tab-convert'); await w.page.click('#made-change'); await w.page.selectOption('#s-make', kind); await w.page.click('#tab-convert'); };
    const line = await w.page.innerText('#made'); await become('mathtype'); say(await w.page.innerText('#made') !== line, 'settings', 'the Convert tab says what LaTeX becomes', line);
    await w.press('#fromlatex'); await check('as objects', [a, b, c, e], true);
    await w.set({ texts: [{ start: 0, end: 30, text: `$\\frac{a$ dan $${a}$`, size: 0 }] }); said = await w.press('#fromlatex');
    say(/frac\{a/.test(said) && /^1 /.test(said) && (await asked()).length === 1, 'LaTeX back', 'a damaged one is named', said);
    await w.set({ texts: [] }); said = await w.press('#fromlatex'); say(said.length > 10 && !(await asked()).length, 'LaTeX back', 'none', said);
    // the switch: at the cursor, and in a selection with words around it
    await w.page.click('#tab-edit'); await w.page.check('#f-word');
    await w.set({ texts: texts.slice(0, 1), cursor: 7, selection: p(t('')), text: '' }); await w.press('#toggle'); await check('at the cursor, as an object', [a], true);
    await become(''); await w.page.click('#tab-edit'); await w.page.check('#f-mathtype');
    await w.set({ texts: texts.slice(0, 1), cursor: 7, selection: p(t('')), text: '' }); await w.press('#toggle'); await check('at the cursor', [a]);
    await w.set({ cursor: 1 }); said = await w.press('#toggle'); say(!(await asked()).length && said.length > 10, 'LaTeX back', 'cursor beside it', said);
    await w.set({ texts, selection: p(t('Soal $x$ dan')), text: 'Soal $x$ dan' }); await w.press('#toggle'); await check('in the selection', [a, b, c, e]);
    await w.page.close();
  },
  async wrong() {                                     // what a person can do wrong gets an answer in words
    const w = await open();
    for (const [id, latex] of [['#insert', ''], ['#insert', '\\frac{a}{'], ['#insert', '\\tidakada'], ['#load', 'x'], ['#toggle', 'x']]) {
      await w.page.fill('#latex', latex); const said = await w.press(id);
      say(said.length > 8 && !/undefined|\[object|Error:/.test(said), 'wrong use', id + ' ' + latex, said); say(!(await w.sent()).length, 'wrong use', id + ' ' + latex + ' changes nothing');
    }
  },
  async text() {
    const w = await open(); await w.page.click('#tab-convert');
    const [a, b] = pick(2); await w.page.fill('#text', `Nilai $${a}$ dan \\(${b}\\) seharga $5.`);
    await w.press('#remark'); const got = await w.page.inputValue('#text');
    say(got.split('[tex]').length === 3 && got.split('[/tex]').length === 3 && /\$5\.$/.test(got), 'marks', 'in a text', got);
  },
  async documents() {
    const formulas = pick(8), files = unzipSync(new Uint8Array(fs.readFileSync(samples + '/mathtype.docx')));
    const head = strFromU8(files['word/document.xml']).match(/^[^]*?<w:body>/)[0];
    files['word/document.xml'] = strToU8(head + formulas.map((f, i) => '<w:p>' + (i % 3 ? t('Soal ' + i + ' ') + t(`$${f}$`) + t(' ya') : t(`$$${f}$$`)) + '</w:p>').join('') + '</w:body></w:document>');
    const start = `${out}/start-${seedText}.docx`; fs.writeFileSync(start, zipSync(files));
    const run = async (file, job, name, settings = {}) => {
      const page = await pane(); await page.click('#tab-number'); await page.evaluate(() => { document.getElementById('numbering').open = true; });
      for (const k of ['by', 'separator', 'side', 'brackets']) if (settings[k]) await page.selectOption('#s-' + k, settings[k]);
      await page.click('#tab-settings');
      for (const k of ['font', 'size', 'colour', 'make', 'from', 'marks']) if (settings[k]) await page.selectOption('#s-' + k, settings[k]);
      await page.click('#tab-convert'); if (settings.change) await page.selectOption('#s-change', settings.change);
      await page.setInputFiles('#docx', file);
      const wait = page.waitForEvent('download', { timeout: 25000 }).catch(() => null); await page.click('#c-' + job); const f = await wait;
      const said = await page.innerText('#status'), failed = await page.innerText('#failures');
      say(f && !failed, 'convert', job + ' ' + name, said + ' ' + failed.slice(0, 200));
      const path = `${out}/${seedText}-${name}`; if (f) fs.copyFileSync(await f.path(), path); await page.close();
      return path;
    };
    const pack = (f) => new ZipPackage(new Uint8Array(fs.readFileSync(f))), text = (f) => strFromU8(unzipSync(new Uint8Array(fs.readFileSync(f)))['word/document.xml']).replace(/<w:instrText[^]*?<\/w:instrText>/g, '').replace(/<\/w:p>/g, '\n').replace(/<[^>]*>/g, '');
    const check = (f, name) => { const l = listEquations(pack(f)).map((e) => e.latex); say(same(l, formulas), 'convert', name + ' keeps the formulas', l); };
    const word = await run(start, 'latex', 'word.docx'); check(word, 'LaTeX to Word');
    const [mathtype, numbered, styled, tex, zip] = await Promise.all([run(word, 'word', 'mathtype.docx'), run(word, 'number', 'number.docx', { side: 'left', brackets: '[]' }),
      run(word, 'format', 'format.docx', { size: '16', colour: 'C00000', font: 'Latin Modern Math' }), run(word, 'tolatex', 'tex.docx', { marks: 'tex' }), run(word, 'export', 'files.zip')]);
    // LaTeX straight to objects, and only one kind of equation to LaTeX
    const objects = await run(start, 'latex', 'objects.docx', { make: 'mathtype' }), kinds = (f) => listEquations(pack(f)).map((e) => e.kind).join(), raw = (f) => strFromU8(unzipSync(new Uint8Array(fs.readFileSync(f)))['word/document.xml']);
    check(objects, 'LaTeX to objects'); say(raw(objects).split('<o:OLEObject').length === 9 && !/<m:oMath/.test(raw(objects)), 'convert', 'LaTeX to objects: kind', kinds(objects));
    const half = unzipSync(new Uint8Array(fs.readFileSync(objects))), last = raw(word).lastIndexOf('<w:p>');
    half['word/document.xml'] = strToU8(raw(objects).replace('</w:body>', raw(word).slice(last, raw(word).indexOf('</w:p>', last) + 6) + '</w:body>'));
    const mixed = `${out}/mixed-${seedText}.docx`; fs.writeFileSync(mixed, zipSync(half)); say(listEquations(pack(mixed)).length === 9, 'convert', 'a document with both kinds', kinds(mixed));
    const [noWord, noObjects] = await Promise.all([run(mixed, 'tolatex', 'only-word.docx', { from: 'word', marks: 'dollars' }), run(mixed, 'tolatex', 'only-objects.docx', { from: 'mathtype' })]);
    say(raw(noWord).split('<o:OLEObject').length === 9 && !/<m:oMath/.test(raw(noWord)) && text(noWord).split('$').length > 2, 'convert', 'only Word equations to LaTeX', text(noWord).slice(0, 200));
    say(!/<o:OLEObject/.test(raw(noObjects)) && listEquations(pack(noObjects)).length === 1, 'convert', 'only objects to LaTeX', text(noObjects).slice(0, 200));
    check(mathtype, 'Word to MathType'); check(numbered, 'numbering'); check(styled, 'format');
    say(listEquations(pack(numbered)).map((e) => e.number).filter(Boolean).join() === '1,2,3', 'number', 'numbers', listEquations(pack(numbered)).map((e) => e.number));
    // by chapter, with one set by hand, and back again
    const inner = unzipSync(new Uint8Array(fs.readFileSync(numbered))), doc = strFromU8(inner['word/document.xml']), at = [...doc.matchAll(/<w:bookmarkStart [^>]*w:name="Eq_/g)].map((m) => doc.lastIndexOf('<w:tbl>', m.index));
    if (at.every((x) => x >= 0)) {
      inner['word/document.xml'] = strToU8(doc.slice(0, at[1]) + '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' + t('Bab lama') + '</w:p><w:p><w:bookmarkStart w:id="9001" w:name="EqSet_3_x_a"/><w:bookmarkEnd w:id="9001"/></w:p>' + doc.slice(at[1], at[2]) + '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' + t('Bab baru') + '</w:p>' + doc.slice(at[2]));
      const file = `${out}/chapters-${seedText}.docx`; fs.writeFileSync(file, zipSync(inner));
      const by = await run(file, 'number', 'by.docx', { by: '1', separator: '-' }), labels = (f) => listEquations(pack(f)).map((e) => e.number).filter(Boolean).join();
      say(labels(by) === '0-1,3-1,4-1', 'number', 'by chapter', labels(by)); check(by, 'numbering by chapter');
      const on = await run(by, 'number', 'on.docx', { by: '0' }); say(labels(on) === '1,2,3', 'number', 'back to continuous', labels(on));
    } else say(false, 'number', 'tables', at);
    const theirs = await run(`${samples}/chapters-libreoffice.docx`, 'number', 'theirs.docx', { by: '1' }), seen = listEquations(pack(theirs)).map((e) => e.number).join();
    say(seen === '3.1,4.1,5.1', 'number', 'chapters from LibreOffice', seen);
    say(/\[1\][^]*\[2\][^]*\[3\]/.test(text(numbered)), 'number', 'brackets', text(numbered).slice(0, 300));
    say(text(tex).split('[tex]').length === 9 && !listEquations(pack(tex)).length, 'convert', 'to [tex]', text(tex).slice(0, 300));
    const names = Object.entries(unzipSync(new Uint8Array(fs.readFileSync(zip)))), wmf = names.filter(([n]) => /\.wmf$/.test(n)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    say(names.length >= 8 && names.every(([, d]) => d.length), 'export', 'files', names.map(([n]) => n));
    const read = wmf.map(([, d]) => plain(toLatex(readEquationFile(d))));
    say(formulas.every((f) => read.indexOf(plain(f)) >= 0), 'export', 'wmf files', [wmf.map(([n]) => n), read]);
    const [back, dollar, again] = await Promise.all([run(mathtype, 'mathtype', 'back.docx'), run(tex, 'marks', 'dollar.docx', { change: 'dollar' }), run(tex, 'latex', 'fromtex.docx')]);
    check(back, 'MathType to Word'); check(again, '[tex] to Word');
    say(text(dollar).indexOf('[tex]') < 0 && text(dollar).split('$').length >= 17, 'marks', '[tex] to $', text(dollar).slice(0, 300));
    for (const f of [word, mathtype, numbered, styled, tex, back]) { // well formed, every target of a relation there, words kept
      const z = unzipSync(new Uint8Array(fs.readFileSync(f))), name = f.split('/').pop();
      for (const n of Object.keys(z)) if (/\.(xml|rels)$/.test(n)) { try { parse(strFromU8(z[n])); } catch (e) { say(false, 'file', name + ' ' + n, e.message); } }
      const missing = [...strFromU8(z['word/_rels/document.xml.rels']).matchAll(/<Relationship [^>]*>/g)].filter((r) => !/TargetMode="External"/.test(r[0])).map((r) => r[0].match(/Target="([^"]*)"/)[1]).filter((n) => !z['word/' + n] && !z[n.replace(/^\//, '')]);
      say(!missing.length, 'file', name + ' relations', missing); say((text(f).match(/Soal \d/g) || []).length === 5, 'file', name + ' words', text(f).slice(0, 200));
    }
  },
};
await Promise.all(Object.keys(work).map(async (k) => { try { await work[k](); } catch (e) { say(false, 'error', k, e.stack.slice(0, 400)); } }));
await stop();
