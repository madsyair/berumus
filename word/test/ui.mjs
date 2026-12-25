// Drives the built pane in Chrome.  usage: node test/ui.mjs
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import path from 'path';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', css: 'text/css', png: 'image/png' };
export const server = http.createServer((q, r) => {
  const f = path.join(new URL('../web', import.meta.url).pathname, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(process.env.PORT || 8123);
export const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
export async function pane(url = '', mock = null) {
  const page = await browser.newPage({ viewport: { width: 340, height: 760 }, deviceScaleFactor: 2, acceptDownloads: true });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) console.log('CONSOLE', m.text()); });
  await page.route(/onecdn|appsforoffice/, (r) => (mock ? r.fulfill({ contentType: 'text/javascript', body: mock }) : r.abort()));
  await page.goto('http://localhost:' + (process.env.PORT || 8123) + '/index.html' + url);
  await page.waitForSelector('#palette svg');
  return page;
}
export const stop = async () => { await browser.close(); server.close(); };
