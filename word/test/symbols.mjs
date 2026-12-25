// Every symbol and template of the palette, and every known command, must be drawable.
import fs from 'fs';
import { pane, stop } from './ui.mjs';
import { commands, fromLatex, toLatex } from '../src/core.js';
import { PALETTE } from '../src/palette.js';
import { toOmml, fromOmml } from '../src/core.js'; import { writeOle, parseOle } from '../src/core.js'; import { fragment } from '../src/xml.js';
const all = []; const bad = [];
PALETTE.forEach(([k, l]) => l.forEach((x) => { try { all.push([x, toLatex(fromLatex(x))]); } catch (e) { bad.push([k, x, e.message]); } }));
commands().forEach((c) => all.push(['\\' + c, toLatex(fromLatex('\\' + c))]));
all.forEach(([x, l]) => { const t = fromLatex(x); let w, m; try { w = toLatex(fromOmml(fragment(toOmml(t).replace('<m:oMath>', '<m:oMath xmlns:m="m" xmlns:w="w">')))); } catch (e) { w = e.message; } try { m = toLatex(parseOle(writeOle(t, true, 12))); } catch (e) { m = e.message; } if (w !== l) bad.push(['word', x, l, w]); if (m !== l) bad.push(['mathtype', x, l, m]); });
console.log(all.length, 'entries; problems in files:\n' + bad.map((b) => b.join('   ')).join('\n'));
const page = await pane();
if (!(await page.$('math-field'))) await page.addScriptTag({ content: fs.readFileSync('node_modules/mathlive/mathlive.min.js', 'utf8') });
const r = await page.evaluate((list) => { const mj = list.filter((l) => /merror|data-mjx-error|<text|fill="red"/.test(window.MathJax.tex2svg(l).innerHTML));
  const f = document.querySelector('math-field') || document.body.appendChild(new window.MathfieldElement()); const ml = [];
  list.forEach((l) => { f.setValue(window.Equations && window.Equations.toField ? window.Equations.toField(l) : l); if (f.errors.length) ml.push(l + ' ' + f.errors[0].code + ' ' + f.errors[0].arg); }); return { mj, ml }; }, [...new Set(all.map((a) => a[1]))]);
console.log('MathJax cannot:', r.mj, '\nMathLive cannot:', r.ml); await stop();
