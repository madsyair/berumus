// The pane against a small stand-in for Word: which markup is sent, and what the texts say.
import fs from 'fs';
import { zipSync, strToU8 } from 'fflate';
import { pane, stop } from './ui.mjs';
import { flatDocument, ZipPackage, FlatPackage, listEquations, objectRun } from '../src/docx.js'; import { fromBase64 } from '../src/base64.js';
import { parse, elems, child, attr, serialize, textOf } from '../src/xml.js';
import { fromLatex } from '../src/core.js';
import { toOmml } from '../src/core.js';
const mock = fs.readFileSync('test/word-mock.js', 'utf8');
fs.mkdirSync('out/word', { recursive: true });
/** Flat XML -> docx, so that it can be validated and opened. */
function toDocx(flat, name) {
  const files = {}; let types = '';
  elems(parse(flat).root).forEach((p) => {
    const n = attr(p, 'pkg:name').slice(1), x = child(p, 'pkg:xmlData');
    files[n] = x ? strToU8(elems(x).map(serialize).join('')) : fromBase64(textOf(child(p, 'pkg:binaryData')));
    types += `<Override PartName="/${n}" ContentType="${attr(p, 'pkg:contentType')}"/>`;
  });
  files['[Content_Types].xml'] = strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + types.replace(/<Override PartName="[^"]*\.rels"[^>]*>/g, '') + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/></Types>');
  fs.writeFileSync('out/word/' + name + '.docx', zipSync(files));
}
const p = (s) => flatDocument('<w:p>' + s + '</w:p>'), t = (s) => p('<w:r><w:t>' + s + '</w:t></w:r>');
const eq = (l) => toOmml(fromLatex(l));
async function open(doc) {
  const page = await pane('', mock);
  await page.waitForSelector('body.word');
  const set = (d) => page.evaluate((v) => Object.assign(window.DOC, v), d);
  await set({ body: t('teks'), selection: t(''), around: t('teks'), text: '', ...doc });
  return { page, set, sent: () => page.evaluate(() => window.DOC.sent.splice(0)), status: async () => { await page.waitForFunction(() => document.getElementById('status').innerText && !document.querySelector('button:disabled:not(.number)')); return page.innerText('#status'); } };
}
const jobs = {
  async insert() {
    const w = await open();
    for (const fmt of ['word', 'mathtype']) for (const where of ['inline', 'display', 'numbered']) {
      await w.page.fill('#latex', '\\frac{a}{b}+\\sqrt{x}');
      await w.page.check('#f-' + fmt); await w.page.check(`input[name=where][value=${where}]`);
      await w.page.click('#insert'); const s = await w.status(); const sent = await w.sent();
      console.log('insert', fmt, where, '|', s, '|', sent.length, listEquations(new FlatPackage(sent[0]))); toDocx(sent[0], `${fmt}-${where}`);
    }
  },
  async edit() {
    const w = await open({ selection: p('<m:oMathPara>' + eq('x^2') + '</m:oMathPara>'), around: p('<m:oMathPara>' + eq('x^2') + '</m:oMathPara>') });
    await w.page.click('#load'); console.log('load', await w.status(), await w.page.inputValue('#latex'), await w.page.innerText('#insert'));
    await w.page.fill('#latex', 'x^3+1'); await w.page.click('#insert'); console.log('update', await w.status());
    const s = (await w.sent())[0]; console.log(/oMathPara/.test(s), listEquations(new FlatPackage(s))); toDocx(s, 'update');
    await w.page.click('#load'); await w.status(); await w.set({ selection: p(eq('y')), around: p(eq('y')) }); await w.page.click('#insert'); console.log('changed:', await w.status());
    await w.set({ selection: t('$a_1$'), text: '$a_1$' }); await w.page.click('#toggle'); console.log(await w.status(), /m:sSub/.test((await w.sent())[0]));
    await w.set({ selection: p(eq('a_1')), text: '' }); await w.page.click('#tab-settings'); await w.page.selectOption('#s-marks', 'tex'); await w.page.click('#tab-edit'); await w.page.click('#toggle');
    console.log(await w.status(), (await w.sent())[0].match(/<w:t [^>]*>([^<]*)/)[1]);
  },
  async numbers() {
    const src = new ZipPackage(new Uint8Array(fs.readFileSync('out/contoh-nomor-mathtype-word.docx')));
    const body = flatDocument(elems(child(src.root('word/document.xml'), 'w:body')).map(serialize).join(''));
    const w = await open({ body });
    await w.page.click('#tab-number'); await w.page.waitForSelector('.entry', { timeout: 5000 }).catch(async (e) => { console.log(await w.page.innerText('#status')); throw e; }); console.log((await w.page.innerText('#numbers')).replace(/\n+/g, ' / '));
    await w.page.click('.entry .number'); console.log(await w.status()); const s = (await w.sent())[0]; console.log(s.match(/<w:instrText[^>]*>[^<]*/g)); toDocx(s, 'reference');
    await w.page.click('.entry .link'); await w.page.waitForTimeout(100); console.log('went to', await w.page.evaluate(() => window.DOC.went));
    await w.page.click('#renew'); console.log(await w.status());
    await w.page.screenshot({ path: 'out/numbers.png' });
    await w.page.click('#tab-convert'); await w.page.selectOption('#language', 'id'); await w.page.screenshot({ path: 'out/convert-id.png', fullPage: true });
    await w.page.fill('#text', 'Nilai $x^2$ dan $\\frac12$'); await w.page.click('#remark'); console.log(await w.status(), await w.page.inputValue('#text'));
    await w.page.evaluate((d) => { window.DOC.file = d; }, Array.from(fs.readFileSync('test/samples/contoh-mathtype.docx')));
    await w.page.click('#c-mathtype'); await w.page.waitForFunction(() => window.DOC.opened); console.log(await w.status());
    await w.page.click('#tab-settings'); await w.page.screenshot({ path: 'out/settings-id.png', fullPage: true });
  },
};
await Promise.all(Object.values(jobs).map((j) => j().catch((e) => console.log('FAILED', e.stack))));
await stop();
