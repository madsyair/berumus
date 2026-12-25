// Whole-document jobs through the pane, on files.
import fs from 'fs';
import { pane, stop } from './ui.mjs';
import { ZipPackage, equationsToLatex } from '../src/docx.js';
const P = 'test/samples/';
fs.mkdirSync('out/jobs', { recursive: true });
async function run(file, job, name, settings = {}) {
  const page = await pane();
  await page.click('#tab-settings');
  for (const k of Object.keys(settings)) if (k !== 'marks' && k !== 'change') await page.selectOption('#s-' + k, settings[k]);
  await page.click('#tab-convert');
  if (settings.marks) await page.selectOption('#s-marks', settings.marks);
  if (settings.change) await page.selectOption('#s-change', settings.change);
  await page.setInputFiles('#docx', file);
  const d = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await page.click('#c-' + job);
  const f = await d;
  console.log(job, name, '|', (await page.innerText('#status')), '|', (await page.innerText('#failures')).slice(0, 300));
  if (f) fs.copyFileSync(await f.path(), 'out/jobs/' + name);
  await page.close();
}
const src = P + 'contoh-mathtype.docx';
if (!process.argv[2]) await run(src, "mathtype", "word.docx");
await Promise.all([
  run('out/jobs/word.docx', 'word', 'mathtype.docx'),
  run(src, 'tolatex', 'tex.docx', { marks: 'tex' }),
  run(src, 'number', 'number.docx', { side: 'left', brackets: '[]' }),
  run(src, 'format', 'format.docx', { size: '16', colour: 'C00000', font: 'Latin Modern Math' }),
  run('out/jobs/word.docx', 'format', 'format-word.docx', { size: '16', colour: 'C00000', font: 'Latin Modern Math' }),
  run(src, 'export', 'export.zip'),
]);
await run('out/jobs/tex.docx', 'marks', 'dollar.docx', { change: 'dollar' });
await run('out/jobs/dollar.docx', 'marks', 'tex2.docx');
await run('out/jobs/tex.docx', 'latex', 'fromtex.docx');
const text = (f) => { const p = new ZipPackage(new Uint8Array(fs.readFileSync('out/jobs/' + f))); equationsToLatex(p); return p.root('word/document.xml'); };
const flat = (e) => (typeof e === 'string' ? e : e.kids.map(flat).join('') + (e.name === 'w:p' ? '\n' : ''));
for (const f of ['tex.docx', 'dollar.docx', 'mathtype.docx', 'fromtex.docx']) console.log('--- ' + f + '\n' + flat(text(f)).slice(0, 900));
await stop();
