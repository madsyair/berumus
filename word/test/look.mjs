import { pane, stop } from './ui.mjs';
import fs from 'fs';
const ref = JSON.parse(fs.readFileSync('./test/ref.json'));
const p = await pane();
await p.fill('#latex', '\\hat{\\beta} = \\frac{\\sum_{i=1}^{n}(x_i-\\bar{x})(y_i-\\bar{y})}{\\sum_{i=1}^{n}(x_i-\\bar{x})^2}');
await p.waitForTimeout(300);
await p.screenshot({ path: './out/pane.png' });
// everything the palette and symbol list can write must be drawable
const bad = await p.evaluate((list) => list.filter((s) => { const h = window.MathJax.tex2svg(s).innerHTML; return /merror|data-mjx-error|<text/.test(h); }), [...new Set(ref.filter((r) => r[1] !== null).map((r) => r[1]))]);
console.log('not drawable or using text:', bad);
await stop();
