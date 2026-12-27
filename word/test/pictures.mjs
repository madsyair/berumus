// Equations of which only the picture is left are still equations.  node --import ./test/load.mjs test/pictures.mjs
import assert from 'assert';
import { zipSync, strToU8, strFromU8 } from 'fflate';
import * as D from '../src/docx.js';
import { fromLatex, toLatex, toOmml, typeset } from '../src/core.js';
import { fromBase64 } from '../src/base64.js';

const FORMULAS = ['\\frac{a}{b}', 'x_{i}^{2}', '\\int_{0}^{1}x\\,dx', 'a<b\\text{ dan }c', '\\begin{pmatrix}1 & 2 \\\\ 3 & 4\\end{pmatrix}', '\\sum_{i=1}^{n}\\alpha_{i}',
  // an equation too long for one comment in the picture
  Array(3000).fill('x+\\frac{1}{y}').join('+')];
const plain = (l) => toLatex(fromLatex(l)), wanted = FORMULAS.map(plain);
const picture = (tree, size, inline, look) => {
  const p = typeset(tree, size, !inline, look, { wmf: true, equation: true, halfPoint: true });
  return { wmf: fromBase64(p.wmf), width: p.width, height: p.height, descent: p.descent };
};
const ROOT = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>';
const TYPES = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>';
const again = (pkg) => new D.ZipPackage(pkg.save());
const body = (pkg) => strFromU8(new D.ZipPackage(pkg.save()).files['word/document.xml']).replace(/^[^]*<w:body>/, '');
const read = (pkg) => D.allEquations(pkg).map(toLatex);

function objects() {
  const xml = FORMULAS.map((f) => '<w:p><w:r><w:t>Nilai </w:t></w:r>' + toOmml(fromLatex(f)) + '</w:p>').join('');
  const pkg = new D.ZipPackage(zipSync({ '[Content_Types].xml': strToU8(TYPES), 'word/document.xml': strToU8(ROOT + xml + '</w:body></w:document>') }));
  assert.equal(D.wordToMathtype(pkg, picture, {}).done, FORMULAS.length);
  return again(pkg);
}

/** The same file with its text changed, and without the objects. */
function without(pkg, change, files = /^word\/embeddings\//) {
  const parts = Object.fromEntries(Object.entries(pkg.files).filter(([n]) => !files.test(n)));
  parts['word/document.xml'] = strToU8(change(strFromU8(parts['word/document.xml'])));
  return new D.ZipPackage(zipSync(parts));
}
const noObject = (x) => x.replace(/<o:OLEObject[^>]*\/>/g, '').replace(/ o:ole=""/g, '');
const drawing = (id, words = '') => '<w:drawing><wp:inline xmlns:wp="urn:wp"><wp:docPr id="1" name="Picture 1"' + words + '/><a:graphic xmlns:a="urn:a"><a:blip r:embed="' + id + '"/></a:graphic></wp:inline></w:drawing>';
const DAMAGE = {
  'the file of the object is gone': (x) => x,
  'the object is gone': noObject,
  'a picture as in old files': (x) => noObject(x).replace(/<w:object[^>]*>/g, '<w:pict>').replace(/<\/w:object>/g, '</w:pict>'),
  'a picture as pasted': (x) => x.replace(/<w:object[^]*?<\/w:object>/g, (o) => drawing(/<v:imagedata r:id="([^"]*)"/.exec(o)[1])),
};

assert.deepEqual(read(objects()), wanted);
for (const [name, change] of Object.entries(DAMAGE)) {
  const broken = () => without(objects(), change);
  assert.deepEqual(read(broken()), wanted, name);
  const { tree, kind } = D.firstEquation(broken()); // as when it is selected
  assert.deepEqual([toLatex(tree), kind], [wanted[0], 'mathtype'], name);

  let pkg = broken();
  assert.deepEqual([D.restorePictures(pkg, picture).done, D.restorePictures(again(pkg), picture).done], [FORMULAS.length, 0], name);
  pkg = again(pkg);
  assert.equal(body(pkg).split('ProgID="Equation.DSMT4"').length - 1, FORMULAS.length, name);
  assert.equal(pkg.names().filter((n) => /embeddings\//.test(n)).length, FORMULAS.length, name);
  assert.equal(pkg.names().filter((n) => /media\//.test(n)).length, FORMULAS.length, name + ': old pictures stay behind');
  assert.deepEqual(D.listEquations(pkg).map((e) => e.latex), wanted, name);
  assert.deepEqual(read(without(pkg, noObject)), wanted, name + ', twice');

  pkg = broken();
  assert.equal(D.mathtypeToWord(pkg, {}).done, FORMULAS.length, name);
  assert.ok(!/w:object|w:pict|w:drawing/.test(body(pkg)), name);
  assert.deepEqual(read(again(pkg)), wanted, name);

  pkg = broken();
  assert.equal(D.equationsToLatex(pkg, 'dollar').done, FORMULAS.length, name);
}

// Pictures that Berumus for LibreOffice wrote into a Word file: the LaTeX is in the alternative text.
const words = (latex, colour = '000000') => ' descr="mtmath:latex 12 ' + colour + ' inline&#10;' + latex.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '"';
const libre = (list) => without(objects(), () => ROOT.replace('>', ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">') +
  list.map((d) => '<w:p><w:r>' + drawing('none', d) + '</w:r></w:p>').join('') + '</w:body></w:document>');
let pkg = libre(FORMULAS.map((f) => words(f)));
assert.deepEqual(read(pkg), wanted);
assert.equal(D.restorePictures(pkg, picture).done, FORMULAS.length);
assert.deepEqual(read(again(pkg)), wanted);
assert.ok(/color/.test(read(libre([words('x', 'FF0000')]))[0]));

// Other pictures are left alone, and damaged ones too, with a message.
pkg = libre(['', ' descr="A photo of $x$"', ' descr="mtmath:"', words('\\frac{a}{')]);
const before = body(pkg), result = D.restorePictures(pkg, picture);
assert.deepEqual([result.done, result.failed.length, body(pkg)], [0, 1, before]);

// A text box or a group in old markup keeps its words and photos; only the equation in it changes.
const run = (s) => '<w:r><w:t>' + s + '</w:t></w:r>', object = /<w:r>(?:(?!<w:r>)[^])*?<w:object[^]*?<\/w:object><\/w:r>/;
const boxed = () => without(objects(), (x) => ROOT.replace('<w:body>', ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><w:body>').replace('main"> xmlns', 'main" xmlns').replace('math"> xmlns', 'math" xmlns') +
  '<w:p><w:r><w:pict><v:shape><v:textbox><w:txbxContent><w:p>' + run('sebelum') + object.exec(x)[0] + run('sesudah') + '</w:p></w:txbxContent></v:textbox></v:shape></w:pict></w:r></w:p></w:body></w:document>', /^none/);
for (const work of [(p) => D.mathtypeToWord(p, {}), (p) => D.equationsToLatex(p, 'dollar'), (p) => D.formatAll(p, { size: 14 }, picture)]) {
  pkg = boxed();
  assert.equal(work(pkg).done, 1);
  assert.ok(/txbxContent[^]*sebelum[^]*sesudah/.test(body(pkg)), 'a text box lost its words');
}
const two = '<w:p><w:r>' + drawing('none', words('x')).replace('</a:graphic>', '<a:blip r:embed="photo"/></a:graphic>') + '</w:r></w:p>';
pkg = without(objects(), () => ROOT.replace('>', ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">') + two + '</w:body></w:document>');
assert.equal(D.mathtypeToWord(pkg, {}).done, 0, 'a picture beside another is part of a drawing');

// Long words of a picture, and one large picture in many places, take no longer than others.
// Only the reading is timed, against the same picture in one place: a slow computer is slow for both.
const timed = (p) => { const begun = Date.now(); assert.deepEqual(read(p), []); return Date.now() - begun; };
const places = (n) => {
  const p = without(objects(), (x) => ROOT.replace('>', ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">') +
    ('<w:p><w:r>' + drawing(/<v:imagedata r:id="([^"]*)"/.exec(x)[1]) + '</w:r></w:p>').repeat(n) + '</w:body></w:document>');
  Object.keys(p.files).filter((f) => /\.wmf$/.test(f)).forEach((f) => { p.files[f] = new Uint8Array(7 << 20).fill(65); });
  return p;
};
const worded = (n) => libre([' descr="mtmath:' + 'a'.repeat(n) + '"']);
timed(places(1));
for (const [what, small, large] of [['one picture in many places', places(1), places(60)], ['long words', worded(30), worded(30000)]]) {
  const one = timed(small), many = timed(large);
  if (process.env.TIMES) console.log(what, one, many);
  assert.ok(many < 5 * one + 500, 'too slow: ' + what + ' ' + many + ' ms, one ' + one + ' ms');
}
console.log('Pictures of equations all right');
