// The pane in an engine without WebAssembly and custom elements, and colours, fonts and pictures in both.
import fs from 'fs';
import { unzipSync } from 'fflate';
import { browser, stop } from './ui.mjs';
const all = async (old) => {
  const p = await browser.newPage({ viewport: { width: 340, height: 760 }, acceptDownloads: true });
  p.on('pageerror', (e) => console.log('ERR', old, e.message));
  await p.route(/onecdn|appsforoffice/, (r) => r.abort());
  if (old) await p.addInitScript(() => { Element.prototype.attachShadow = undefined; ['WebAssembly', 'TextEncoder', 'TextDecoder'].forEach((n) => { delete window[n]; }); });
  await p.goto('http://localhost:' + process.env.PORT + '/index.html'); await p.waitForSelector('#palette svg');
  if (!old) await p.waitForSelector('math-field');
  const kind = await p.evaluate(() => typeof window.WebAssembly);
  await p.fill('#latex', '\\textcolor{red}{x}+\\color[HTML]{1F6FB2}\\sqrt{\\frac{a}{b}}+\\iint_D f'); await p.waitForTimeout(300);
  await p.screenshot({ path: `out/old-${old}.png` });
  await p.fill('#latex', 'x+y'); await p.focus('#latex'); await p.keyboard.press('Control+a'); await p.click('#st-b'); await p.waitForTimeout(100);
  console.log(old, kind, 'bold:', await p.inputValue('#latex'));
  const out = {};
  for (const font of ['', 'TeX Gyre Termes Math']) {
    await p.click('#tab-settings'); await p.selectOption('#s-font', font); await p.selectOption('#s-size', '16'); await p.click('#tab-edit');
    await p.fill('#latex', '\\int_0^1\\frac{x^2+\\sqrt{\\alpha}}{\\sum_{i=1}^{n}i}\\,dx=\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}+\\hat{\\mathbb{R}}');
    for (const t of ['png', 'wmf', 'svg']) { const d = p.waitForEvent('download'); await p.click('#save-' + t); const f = `out/old-${old}-${font.replace(/ /g, '')}.${t}`; fs.copyFileSync(await (await d).path(), f); out[font + t] = fs.readFileSync(f).toString('base64'); }
  }
  await p.close(); return out;
};
const [a, b] = await Promise.all([all(false), all(true)]);
Object.keys(a).forEach((k) => console.log(k || '(usual)', a[k] === b[k] ? 'same' : 'DIFFERENT', a[k].length));
await stop();
