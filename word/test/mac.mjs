// The pane for the Mac (web-mac) in a browser, with office-mock.js for Word.  Pictures go to out/.  usage: node test/mac.mjs
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createRequire } from 'module';
import { build } from 'esbuild';

const { chromium, webkit } = createRequire(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/')('playwright');
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', css: 'text/css', png: 'image/png' };
const root = new URL('../web-mac', import.meta.url).pathname;
const server = http.createServer((q, r) => {
  const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
}).listen(0);
const { outputFiles } = await build({ stdin: { contents: "import { fakeWord } from './office-mock.js'; window.W = fakeWord('<w:p><w:r><w:t>Teks $x^2$ ini</w:t></w:r></w:p><w:p/>'); window.Word = W.Word; window.Office = W.Office; W.select(0);",
  resolveDir: 'test' }, bundle: true, write: false, format: 'iife' });
const safari = process.env.BROWSER === 'webkit';
const browser = await (safari ? webkit.launch() : chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }));
let failed = 0;
const check = (what, ok, seen) => { if (!ok) failed++; console.log((ok ? 'ok      ' : 'FAILED  ') + what + (ok ? '' : '  -> ' + JSON.stringify(seen))); };
const open = async (word) => {
  const page = await browser.newPage({ viewport: { width: 350, height: 760 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => check('no error in the page', false, e.message));
  await page.route('https://appsforoffice.microsoft.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: word ? outputFiles[0].text : '' }));
  await page.goto('http://localhost:' + server.address().port + '/');
  await page.waitForSelector('#palette svg', { timeout: 30000 });
  return page;
};
fs.mkdirSync('out', { recursive: true });
const page = await open(true), shown = () => page.evaluate(() => window.W.shownText());
const until = (text) => page.waitForFunction((t) => window.W.shownText() === t, text, { timeout: 8000 }).then(() => true, () => false);
const quiet = () => page.waitForFunction(() => document.getElementById('status').innerText && !document.querySelector('button:disabled:not(.number)'));
check('it knows that it is in Word', await page.evaluate(() => document.body.className) === 'word');
await page.fill('#latex', '\\frac{a}{b}+\\sqrt{x}');
await page.check('#f-word');
await page.check('input[name=where][value=display]');
await page.click('#insert');
check('insert a Word equation on its own line', await until('Teks $x^2$ ini¶∎¶¶'), await shown());
await quiet();
await page.check('#f-mathtype');
await page.check('input[name=where][value=numbered]');
await page.fill('#latex', '\\int_0^1 x\\,dx');
await page.click('#insert');
check('insert a numbered equation object', await page.waitForFunction(() => /∎¶\(1\)/.test(window.W.shownText()), null, { timeout: 8000 }).then(() => true, () => false), await shown());
await quiet();
await page.screenshot({ path: 'out/mac-edit.png' });
await page.evaluate(() => window.W.Office.actions.made.fromlatex({ completed() {} }));
check('the button for all LaTeX', await page.waitForFunction(() => window.W.shownText().startsWith('Teks ∎ ini¶'), null, { timeout: 8000 }).then(() => true, () => false), await shown());
await quiet();
await page.evaluate(() => { window.W.select(0); return window.W.Office.actions.made.number({ completed() {} }); });
await page.waitForSelector('.entry', { timeout: 8000 });
await page.screenshot({ path: 'out/mac-number.png' });
await page.click('.entry .number:not(:disabled)');
check('refer to it', await page.waitForFunction(() => window.W.shownText().startsWith('(1)Teks'), null, { timeout: 8000 }).then(() => true, () => false), await shown());
await page.evaluate(() => window.W.Office.actions.made.about({ completed() {} }));
await page.waitForSelector('#about', { state: 'visible', timeout: 8000 });
await page.screenshot({ path: 'out/mac-about.png' });
await page.click('#about a');
check('about: the link opens in the browser', await page.evaluate(() => window.W.browser) === 'https://github.com/madsyair/berumus/releases/latest', await page.evaluate(() => window.W.browser));
const alone = await open(false);
check('outside Word it converts files', await alone.evaluate(() => document.body.className) === 'alone');
await browser.close();
server.close();
console.log(failed ? failed + ' failed' : 'all right');
process.exit(failed ? 1 : 0);
