// Are the formulas objects in the line of text, with their baseline on the baseline of the words?
import fs from 'fs';
import { pane, stop } from './ui.mjs';
import { ZipPackage } from '../src/docx.js';
import { find, child, attr, elems, fragment } from '../src/xml.js';
import { fromOmml } from '../src/core.js';
import { parseOle } from '../src/core.js';
import { toLatex, fromLatex } from '../src/core.js';

const FORMULAS = ['x', 'x^2', 'x_{i}', 'x\\frac{a}{b}', 'x\\sqrt{\\frac{y}{2}}', 'x\\sum_{i=1}^{n}i', 'x\\int_0^1 f',
  'x\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}', 'x{\\Large y}', 'x\\underbrace{abc}_{n}'];
const OUT = 'out/objects/';
let bad = 0;
const say = (ok, ...t) => { if (!ok) bad++; if (!ok || process.argv[2]) console.log(ok ? 'ok  ' : 'BAD ', ...t); };
fs.mkdirSync(OUT, { recursive: true });

// A document with one formula in the middle of each sentence, 11 pt.
const pkg = new ZipPackage(new Uint8Array(fs.readFileSync('test/samples/contoh-mathtype.docx')));
const body = child(pkg.root('word/document.xml'), 'w:body'), last = child(body, 'w:sectPr');
const xml = FORMULAS.map((f, i) => '<w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">Diketahui nilai $' + f.replace(/&/g, '&amp;') +
  '$ pada soal nomor ' + (i + 1) + '.</w:t></w:r></w:p>');
body.kids = xml.map((x) => fragment(x)).concat(last ? [last] : []);
fs.writeFileSync(OUT + 'source.docx', pkg.save());

const page = await pane();
await page.click('#tab-convert');
const job = async (from, id, to) => {
  await page.setInputFiles('#docx', OUT + from);
  const d = page.waitForEvent('download', { timeout: 15000 });
  await page.click('#c-' + id);
  fs.copyFileSync(await (await d).path(), OUT + to);
};
await job('source.docx', 'latex', 'word.docx');
await job('word.docx', 'word', 'mathtype.docx');
await stop();

const open = (f) => new ZipPackage(new Uint8Array(fs.readFileSync(OUT + f)));
const paragraphs = (p) => elems(child(p.root('word/document.xml'), 'w:body')).filter((e) => e.name === 'w:p');
const same = (a, b) => toLatex(a) === toLatex(b);
const line = (p) => elems(p).map((k) => (k.name === 'm:oMath' || find(k, 'w:object').length ? 'F' : find(k, 'w:t').length ? 'T' : '')).join('');

const word = open('word.docx');
paragraphs(word).forEach((p, i) => {
  const m = find(p, 'm:oMath');
  say(m.length === 1 && !find(p, ['m:oMathPara', 'w:drawing', 'w:pict']).length, 'Word', FORMULAS[i], 'equation object, no picture');
  say(line(p) === 'TFT', 'Word', FORMULAS[i], 'between the words', line(p));
  say(!find(p, 'w:position').length, 'Word', FORMULAS[i], 'not moved');
  say(same(fromOmml(m[0], 11), fromLatex(FORMULAS[i])), 'Word', FORMULAS[i], toLatex(fromOmml(m[0])));
});
const mt = open('mathtype.docx'), rels = {};
elems(mt.root('word/_rels/document.xml.rels')).forEach((r) => { rels[attr(r, 'Id')] = 'word/' + attr(r, 'Target'); });
const list = [];
paragraphs(mt).forEach((p, i) => {
  const o = find(p, 'w:object')[0], ole = find(p, 'o:OLEObject')[0], shape = find(p, 'v:shape')[0];
  say(o && attr(ole, 'ProgID') === 'Equation.DSMT4' && attr(ole, 'Type') === 'Embed', 'MathType', FORMULAS[i], 'embedded equation object');
  say(line(p) === 'TFT', 'MathType', FORMULAS[i], 'between the words', line(p));
  say(!/position:absolute|mso-position/.test(attr(shape, 'style')), 'MathType', FORMULAS[i], 'not floating');
  say(same(parseOle(mt.bytes(rels[attr(ole, 'r:id')])), fromLatex(FORMULAS[i])), 'MathType', FORMULAS[i], 'editable content');
  const pos = find(p, 'w:position')[0], name = 'p' + i;
  fs.writeFileSync(OUT + name + '.wmf', mt.bytes(rels[attr(find(p, 'v:imagedata')[0], 'r:id')]));
  list.push({ name, height: parseFloat(/height:([\d.]+)pt/.exec(attr(shape, 'style'))[1]), lower: pos ? -parseInt(attr(pos, 'w:val'), 10) / 2 : 0 });
});
// The x that starts every picture must stand on the line of the words: its foot is `lower` points above the picture's bottom.
list.forEach((l, i) => {
  const b = fs.readFileSync(OUT + l.name + '.wmf'), shapes = [];
  let bottom = 0;
  for (let at = 40; at < b.length;) { // records after the two headers
    const size = b.readUInt32LE(at) * 2, fn = b.readUInt16LE(at + 4), w = (k) => b.readInt16LE(at + 6 + 2 * k);
    if (fn === 0x020C) bottom += w(0);
    if (fn === 0x020B) bottom += w(0);
    if (fn === 0x0538) {
      const n = w(0), xs = [], ys = [];
      for (let k = 1 + n; k + 1 < (size - 6) / 2; k += 2) { xs.push(w(k)); ys.push(w(k + 1)); }
      shapes.push({ left: Math.min(...xs), foot: Math.max(...ys) });
    }
    if (size < 6) break;
    at += size;
  }
  const ext = Math.abs(bottom);
  if (!shapes.length) { say(false, 'no shapes', l.name); return; }
  shapes.sort((a, b) => a.left - b.left);
  const foot = (bottom - shapes[0].foot) * l.height / ext;
  say(Math.abs(foot - l.lower) < 0.25, 'MathType', FORMULAS[i], `foot of x ${foot.toFixed(2)} pt above the bottom, object lowered ${l.lower} pt`);
});
console.log(bad ? bad + ' problems' : 'all formulas are objects in the line, baseline right');
