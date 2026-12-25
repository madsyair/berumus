import fs from 'fs';
import { pane, stop } from './ui.mjs';
fs.mkdirSync('out/png', { recursive: true });
const list = fs.readFileSync('test/corpus.txt', 'utf8').split('\n').filter(Boolean).slice(0, 60);
let page;
for (let i = 0; i < list.length; i++) {
  if (i % 8 === 0) { if (page) await page.close(); page = await pane(); }
  await page.fill('#latex', list[i]);
  const d = page.waitForEvent('download', { timeout: 5000 }).catch(() => null); await page.click('#save-png');
  const f = await d; if (f) fs.copyFileSync(await f.path(), `out/png/${i}.png`); else console.log('no picture', i, list[i], await page.innerText('#status'));
}
await stop();
