import fs from 'fs';
import { pane, stop } from './ui.mjs';
import { fromLatex, toLatex } from '../src/core.js';
import { fromMathml } from '../src/core.js';
import { toAsciiMath } from '../src/core.js';
const page = await pane();
let n = 0, bad = [];
const trees = fs.readFileSync('test/corpus.txt', 'utf8').split('\n').filter(Boolean).map((l) => { try { return toLatex(fromLatex(l)); } catch (e) { return null; } }).filter(Boolean);
const mml = await page.evaluate((list) => list.map((l) => { try { return window.MathJax.tex2mml(l, { display: true }); } catch (e) { return ''; } }), trees);
trees.forEach((l, i) => { n++; let g; try { g = toLatex(fromMathml(mml[i])); } catch (e) { g = 'ERR ' + e.message; }
  const k = (s) => s.replace(/[\s{}]|\\,|\\left|\\right|\\limits/g, ''); if (k(g) !== k(l)) bad.push(l + '\n     ' + g); });
console.log(n, 'formulas,', bad.length, 'differ\n' + bad.slice(0, 45).join('\n'));
console.log('AsciiMath'); trees.slice(0, 26).forEach((l) => console.log(l, '  =>  ', toAsciiMath(fromLatex(l))));
await stop();
