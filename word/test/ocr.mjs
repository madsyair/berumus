// Draws formulas, reads the pictures back in the pane, compares.
import fs from 'fs';
import { pane, stop } from './ui.mjs';
import { fromLatex, toLatex } from '../src/core.js';
import { fromMathml } from '../src/core.js';
const page = await pane();
page.setDefaultTimeout(300000);
const all = fs.readFileSync('test/corpus.txt', 'utf8').split('\n').filter(Boolean);
const norm = (l) => toLatex(fromLatex(l)).replace(/\\left|\\right|\\,|\\mathrm|\\operatorname|\\text|\\top/g, '').replace(/[\s{}]/g, '');
let ok = 0, n = 0;
// node ... test/ocr.mjs <part> <parts>: only every parts-th picture
const [part, parts] = process.argv.slice(2).map(Number);
const list = fs.readdirSync('out/png').map((f) => parseInt(f, 10)).sort((a, b) => a - b).filter((_, k) => !parts || k % parts === part);
for (const i of list) {
  const t = Date.now(), l = all[i];
  await page.setInputFiles('#image', 'out/png/' + i + '.png');
  await page.waitForFunction(() => document.getElementById('picture').disabled === false);
  const got = await page.inputValue('#latex'), s = await page.innerText('#status');
  let same = false;
  try { same = norm(got) === norm(l); } catch (e) { /* unreadable */ }
  n++; ok += same;
  console.log(same ? 'OK ' : 'DIF', Date.now() - t, 'ms', l, same ? '' : '\n        -> ' + got + '   ' + s);
}
console.log(ok + '/' + n);
await stop();
