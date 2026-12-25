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
      await w.set({ selection: p(t('$' + f + '$')), text: '$' + f + '$' }); await w.press('#toggle');
      let s = await w.sent(); say(s.length === 1 && same(listed(s[0]), [f]), 'toggle', 'to equation ' + f, s.length);
      await w.set({ selection: p(eq(f)), text: '' }); await w.press('#toggle'); s = await w.sent();
      const text = s.length ? elems(child(new FlatPackage(s[0]).root('word/document.xml'), 'w:body')).map(serialize).join('').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '';
      say(/^\s*\$.*\$\s*$/.test(text) && same([text.trim().slice(1, -1)], [f]), 'toggle', 'to LaTeX ' + f, text);
      await w.page.close();
    }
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
      const page = await pane(); await page.click('#tab-settings');
      for (const k of ['font', 'size', 'colour', 'side', 'brackets', 'chapter']) if (settings[k]) await page.selectOption('#s-' + k, settings[k]);
      await page.click('#tab-convert'); for (const k of ['marks', 'change']) if (settings[k]) await page.selectOption('#s-' + k, settings[k]);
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
    check(mathtype, 'Word to MathType'); check(numbered, 'numbering'); check(styled, 'format');
    say(listEquations(pack(numbered)).map((e) => e.number).filter(Boolean).join() === '1,2,3', 'number', 'numbers', listEquations(pack(numbered)).map((e) => e.number));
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
