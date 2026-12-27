// Word files that are too large or have unusual names in them.  node --import ./test/load.mjs test/package.mjs
import assert from 'assert';
import { zipSync, strToU8 } from 'fflate';
import * as D from '../src/docx.js';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const file = (body, more) => zipSync({
  '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'),
  'word/document.xml': strToU8('<w:document ' + W + '><w:body>' + body + '</w:body></w:document>'), ...more });
const key = (f) => { try { f(); } catch (e) { return e.key; } return null; };

assert.equal(key(() => new D.ZipPackage(file('<w:p/>'))), null);
assert.equal(key(() => new D.ZipPackage(new Uint8Array(40))), 'err.notdocx');
const large = file('<w:p/>', { 'word/media/a.bin': new Uint8Array(3e6), 'word/media/b.bin': new Uint8Array(3e6) });
assert.ok(large.length < 1e5);
assert.equal(key(() => new D.ZipPackage(large)), null);
assert.equal(key(() => new D.ZipPackage(large, 5e6)), 'err.bigdocx');

const numbered = (name) => '<w:p><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath><w:bookmarkStart w:id="1" w:name="' + name + '"/>' +
  '<w:fldSimple w:instr=" SEQ Equation \\* ARABIC "><w:r><w:t>1</w:t></w:r></w:fldSimple><w:bookmarkEnd w:id="1"/></w:p>';
const bookmark = (name) => D.listEquations(new D.ZipPackage(file(numbered(name))))[0].bookmark;
for (const good of ['Eq_abc', '_Ref123', 'Persamaan_1', 'Gleichung_\u00e4', '\u516c\u5f0f1']) assert.equal(bookmark(good), good);
for (const odd of ['a b', 'a \\h x', 'a&lt;b', 'a&quot;b', 'a{b']) assert.equal(bookmark(odd), null);
assert.ok(D.referenceMarkup('1', 'a<b&c').includes('REF a&lt;b&amp;c'));
const packed = zipSync({ '[Content_Types].xml': strToU8('<Types/>'), 'word/document.xml': strToU8('<w:document/>'), 'word/media/a.bin': [new Uint8Array(3e6), { level: 0 }] });
assert.equal(key(() => new D.ZipPackage(packed)), null);
/** The file with another unpacked size in its list for one part. */
const resized = (data, name, size) => {
  const b = Buffer.from(data), at = b.lastIndexOf(name) - 46;
  assert.equal(b.readUInt32LE(at), 0x02014b50);
  b.writeUInt32LE(size, at + 24);
  return new Uint8Array(b);
};
assert.equal(key(() => new D.ZipPackage(resized(packed, 'word/media/a.bin', 10), 2e6)), 'err.bigdocx');
for (const [data, size] of [[large, 4e6], [packed, 4e6], [packed, 10]]) {
  assert.equal(key(() => new D.ZipPackage(resized(data, 'word/media/a.bin', size))), 'err.notdocx');
}

// A bookmark around more than a number is not ours; what is in it stays.
const field = '<w:fldSimple w:instr=" SEQ Equation \\* ARABIC "><w:r><w:t>1</w:t></w:r></w:fldSimple>', words = (s) => '<w:r><w:t xml:space="preserve">' + s + '</w:t></w:r>';
const marked = (id, name, inner) => '<w:bookmarkStart w:id="' + id + '" w:name="' + name + '"/>' + inner + '<w:bookmarkEnd w:id="' + id + '"/>';
const equation = '<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>';
const paragraphs = [marked(1, 'Eq_energi', words('KEEP1 kalimat (') + field) + words(')'), marked(2, 'Eq_b', equation + words(' KEEP2 (') + field + words(')')),
  words('KEEP3 (') + marked(3, 'Eq_c', words('2.') + field) + words(')'), marked(4, 'Eq_e', words('KEEP4 (') + marked(5, 'Eq_d', field)) + words(')')].map((p) => '<w:p>' + p + '</w:p>').join('');
for (const prefix of ['', '3.']) {
  const pkg = new D.ZipPackage(file(paragraphs)), whole = () => pkg.root('word/document.xml');
  assert.deepEqual(D.textEvents(pkg).map((e) => e.prefix), ['', '', '2.', '']);
  const changed = D.renumberText(pkg, [1, 2, 3, 4].map(() => ({ prefix, code: 'SEQ Equation \\* ARABIC' })), '[]').map((p) => p.xml).join('');
  for (const w of ['KEEP1 kalimat', 'KEEP2', 'KEEP3', 'KEEP4', 'm:oMath']) assert.ok(changed.includes(w), prefix + w);
  for (const name of ['energi', 'b', 'c', 'd', 'e']) assert.equal(changed.split('w:name="Eq_' + name + '"').length, 2, name);
  assert.ok(whole());
  assert.deepEqual(D.textEvents(pkg).map((e) => e.prefix + e.brackets), Array(4).fill(prefix + '[]'));
}
assert.ok(!D.listEquations(new D.ZipPackage(file('<w:p>' + equation + marked(1, 'Eq_s', words('KEEP (') + marked(2, 'Eq_n', field)) + words(')') + '</w:p>')))[0].number.includes('KEEP'));
console.log('Word files all right');
