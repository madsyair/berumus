// Looks at the Word pane in Chrome as a user meets it: languages, widths, sizes, contrast, names, keyboard.
// usage: node pane.mjs WORD_SOURCE OUT_FOLDER      -> one JSON line per check: {ok, kind, item, detail}
import fs from 'fs';
process.chdir(process.argv[2]);
const out = process.argv[3], { pane, stop } = await import(process.argv[2] + '/test/ui.mjs');
const { ERRORS } = await import(process.argv[2] + '/src/i18n.js').catch(() => ({}));
const { flatDocument } = await import(process.argv[2] + '/src/docx.js');
const TEXT = JSON.stringify(flatDocument('<w:p><w:r><w:t>teks</w:t></w:r></w:p>'));
const mock = fs.readFileSync('test/word-mock.js', 'utf8') + `;Object.assign(window.DOC, { body: ${TEXT}, selection: ${TEXT}, around: ${TEXT}, text: '' });`;
const say = (ok, kind, item, detail = '') => console.log(JSON.stringify({ ok: !!ok, kind, item, detail: String(detail) }));

/** Runs in the page: everything that can be seen on the open tab. */
function inspect() {
  const found = [], seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  const label = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.title ? '[' + e.title.slice(0, 30) + ']' : '') + ' "' + (e.innerText || e.value || '').slice(0, 24).replace(/\s+/g, ' ') + '"');
  const add = (ok, kind, e, detail) => found.push({ ok: !!ok, kind, item: typeof e === 'string' ? e : label(e), detail: detail || '' });
  const main = document.querySelector('main'), doc = document.documentElement;
  add(doc.scrollWidth <= doc.clientWidth && main.scrollWidth <= main.clientWidth, 'overflow', 'pane', 'contents ' + Math.max(doc.scrollWidth, main.scrollWidth) + ', pane ' + main.clientWidth);
  const controls = [...document.querySelectorAll('button, select, input, textarea, math-field, [tabindex]')].filter((e) => seen(e) && !e.closest('math-field *') && e.type !== 'file');
  for (const e of controls) {
    // a name for screen readers and in the tooltip
    const name = (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(' ').map((i) => (document.getElementById(i) || {}).innerText || '').join(' ') || (e.labels && [...e.labels].map((l) => l.innerText).join(' ')) || e.title || (e.tagName === 'BUTTON' ? e.innerText : '') || e.placeholder || '').trim();
    add(name, 'no name', e);
    // sizes: at least 24 x 24 (WCAG 2.2), counting the label of a radio button
    const box = e.type === 'radio' && e.labels[0] ? e.labels[0] : e, r = box.getBoundingClientRect(), css = getComputedStyle(e);
    const inline = e.classList.contains('link');
    if (!e.disabled) add(r.height >= (e.type === 'radio' ? 17 : inline ? 20 : 24) && r.width >= 24, 'too small', e, Math.round(r.width) + ' x ' + Math.round(r.height));
    // text cut off
    if (e.tagName === 'BUTTON' && !e.querySelector('svg')) add(e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 2, 'cut off', e, e.scrollWidth + ' > ' + e.clientWidth + ', ' + e.scrollHeight + ' > ' + e.clientHeight);
    if (e.tagName === 'SELECT' && e.id !== 'language') {
      const c = document.createElement('canvas').getContext('2d'); c.font = css.font;
      const text = (e.selectedOptions[0] || {}).text || '', w = c.measureText(text).width, room = e.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 18;
      add(w <= room + 1, 'cut off', e, '"' + text + '" needs ' + Math.round(w) + ', has ' + Math.round(room));
    }
    // reachable by the mouse, not covered
    e.scrollIntoView({ block: 'center' });
    const q = e.getBoundingClientRect(), top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
    if (!e.disabled) add(top && (e === top || e.contains(top) || top.contains(e) && top.tagName === 'LABEL'), 'covered', e, top && label(top));
  }
  main.scrollTop = 0;
  // contrast of every text
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const keys = [];
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement, t = n.nodeValue.trim();
    if (!t || !seen(e) || e.closest('script, style, option, svg, mjx-container, math-field') || e.closest(':disabled')) continue;
    let b = e, back = [255, 255, 255];
    while (b) { const c = rgb(getComputedStyle(b).backgroundColor); if (c.length === 3 || c[3] > 0) { back = c; break; } b = b.parentElement; }
    const x = lum(rgb(getComputedStyle(e).color)), y = lum(back), ratio = (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    if (ratio < 4.5) add(false, 'contrast', e, ratio.toFixed(1) + ' for "' + t.slice(0, 30) + '"');
    if (/^[a-z]+(\.[A-Za-z]*)?$/.test(t) && document.querySelector('[data-t="' + t + '"]')) keys.push(t);
    if (parseFloat(getComputedStyle(e).fontSize) < 9 && !e.closest('sup, sub')) add(false, 'tiny text', e, getComputedStyle(e).fontSize);
  }
  add(!keys.length, 'untranslated', 'keys', keys.join(' '));
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id), twice = ids.filter((v, i) => ids.indexOf(v) !== i && !/^MJX/.test(v));
  add(!twice.length, 'same id twice', 'ids', twice.slice(0, 5).join(' '));
  return found;
}
const texts = () => [...document.querySelectorAll('[data-t], [data-title], [data-hint], option')].map((e) => [e.getAttribute('data-t') || e.getAttribute('data-title') || e.getAttribute('data-hint') || e.value, (e.innerText || e.textContent).trim(), e.title || e.placeholder || '']).filter((x) => x[1] !== x[0]);
const SAME = /^(LaTeX|MathType|Word|SVG|PNG|WMF.*|MathML|AsciiMath|Format|Normal|[^A-Za-z]*|.*(STIX|Cambria|Latin Modern|Termes|Pagella|Times).*|Berumus|Editor|EN\s*ID|.*Fraktur.*|\[tex\].*|TeX Gyre.*|[0-9A-F]{6})$/;

await Promise.all([300, 340, 480].map(async (width) => {
  const page = await pane('', mock); await page.waitForSelector('body.word');
  await page.setViewportSize({ width, height: 760 });
  const read = {};
  for (const language of ['en', 'id']) {
    await page.selectOption('#language', language);
    say(await page.evaluate(() => document.documentElement.lang) === language, 'page language', language);
    for (const tab of ['edit', 'number', 'convert', 'settings']) {
      await page.click('#tab-' + tab);
      if (tab === 'edit') { await page.fill('#latex', '\\frac{a}{b}'); await page.waitForTimeout(150); }
      if (tab === 'number') {        // with everything unfolded
        await page.evaluate(() => { document.getElementById('numbering').open = true; });
        await page.selectOption('#s-by', '1');
        await page.fill('#p-chapter', '3'); await page.click('#p-set');
        await page.waitForFunction(() => document.querySelectorAll('#points .entry').length === 1);
        await page.selectOption('#s-by', '2'); await page.waitForTimeout(100);
      }
      say(await page.getAttribute('#tab-' + tab, 'aria-selected') === 'true', 'tab state', tab);
      for (const f of await page.evaluate(inspect)) say(f.ok, f.kind, `${language} ${width} ${tab} ${f.item}`, f.detail);
      await page.screenshot({ path: `${out}/pane-${language}-${width}-${tab}.png` });
      if (tab === 'number') { await page.evaluate(() => { window.DOC.events = []; }); await page.selectOption('#s-by', '0'); }
      if (tab === 'edit' && width === 340) {
        const values = await page.$$eval('#groups button', (b) => b.map((x) => x.value));
        for (const v of values) {     // every group of symbols
          await page.click(`#groups button[value="${v}"]`); await page.waitForTimeout(30);
          for (const f of await page.evaluate(inspect)) if (!f.ok) say(false, f.kind, `${language} ${width} group ${v} ${f.item}`, f.detail);
          say(await page.$$eval('#palette button', (b) => b.length) || v === 'favourites' && await page.innerText('#palette .hint'), 'empty group', v);
        }
        await page.click(`#groups button[value="${values[0]}"]`);
      }
    }
    read[language] = await page.evaluate(texts);
  }
  if (width === 340) read.en.forEach((a, i) => { const b = read.id[i]; a.slice(1).forEach((s, j) => s && say(s !== b[j + 1] || SAME.test(s) || s.length < 3, 'not translated', a[0] + ': ' + s)); });
  await page.close();
}));

// Everything can be reached with Tab, in the order of the screen, and the place of the focus can be seen.
{
  const page = await pane('', mock); await page.waitForSelector('body.word'); await page.waitForSelector('math-field');
  await page.click('#tab-edit'); await page.evaluate(() => { const b = document.createElement('a'); b.href = '#'; document.body.insertBefore(b, document.body.firstChild); b.focus(); });
  const reached = [];
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Tab');
    const now = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); return { id: e.id || (e.tagName === 'MATH-FIELD' && 'field') || (e.name ? e.name : e.className + e.title), group: (e.closest('#palette, #groups') || {}).id || '', ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1 || e.tagName === 'MATH-FIELD' }; });
    if (!now) break;
    if (reached.length && now.id === reached[0].id) break;
    reached.push(now);
  }
  for (const id of ['tab-edit', 'language', 'load', 'toggle', 'search', 'st-b', 'latex', 'field', 'insert', 'copy-latex', 'save-svg', 'where']) say(reached.some((r) => r.id === id), 'keyboard', id, 'not reached with Tab');
  say(reached.length, 'keyboard', 'any'); say(reached.every((r) => r.ring), 'focus not visible', reached.filter((r) => !r.ring).map((r) => r.id).slice(0, 4).join(' '));
  const inside = reached.filter((r) => r.group).length;
  say(inside <= 12, 'keyboard', 'palette', inside + ' presses of Tab to get through the symbols');
  say(await page.evaluate(() => { document.getElementById('tab-edit').focus(); return true; }), 'keyboard', 'tab focus');
  await page.keyboard.press('ArrowRight');
  say(await page.getAttribute('#tab-number', 'aria-selected') === 'true', 'keyboard', 'arrow keys between tabs');
  await page.click('#tab-edit');

  const until = (f) => page.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);
  // Few steps: open, type, Ctrl+Enter
  await page.click('#new'); await page.fill('#latex', 'x^2'); await page.focus('#latex'); await page.keyboard.press('Control+Enter');
  say(await until(() => window.DOC.sent.length === 1), 'steps', 'Ctrl+Enter inserts');
  await page.click('#new'); await until(() => !document.querySelector('#new:disabled, #insert:disabled')); await page.click('math-field');
  say(await until(() => document.activeElement.tagName === 'MATH-FIELD'), 'steps', 'a click brings the cursor into the field'); await page.keyboard.type('x+1'); await page.keyboard.press('Control+Enter');
  say(await until(() => window.DOC.sent.length === 2), 'steps', 'Ctrl+Enter inserts from the field', await page.evaluate(() => [window.DOC.sent.length, document.querySelector('math-field').value, document.getElementById('latex').value, document.activeElement.tagName, document.getElementById('status').innerText].join(' | ')));
  // The keys of the buttons, also while typing a formula
  await page.click('math-field'); const typed = await page.evaluate(() => document.querySelector('math-field').value);
  for (const [key, tab] of [['KeyC', 'convert'], ['KeyO', 'settings'], ['KeyM', 'number'], ['KeyN', 'edit']]) {
    await page.keyboard.press('Control+Alt+Shift+' + key); say(await page.getAttribute('#tab-' + tab, 'aria-selected') === 'true', 'keyboard', 'Ctrl+Alt+Shift+' + key + ' opens ' + tab);
    if (key === 'KeyC') say(await page.evaluate(() => document.querySelector('math-field').value) === typed, 'keyboard', 'a key of a button writes nothing');
  }
  // Arrow keys in the symbols
  await page.focus('#groups button[tabindex="0"]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.waitForTimeout(50);
  say(await page.getAttribute('#groups button:nth-child(2)', 'aria-pressed') === 'true', 'keyboard', 'arrow keys between groups');
  // The preview follows quickly
  const t = Date.now(); await page.fill('#latex', '\\int_0^1 x^2\\,dx + \\sum_{i=1}^n \\frac{a_i}{b_i}');
  await page.waitForFunction(() => { const f = document.querySelector('math-field'); return f && /sum/.test(f.value); }, null, { timeout: 3000 }).catch(() => {});
  say(Date.now() - t < 700, 'slow', 'preview', (Date.now() - t) + ' ms');
  await page.close();
}

// Mistakes are explained in the user's language, near the place, and nothing is inserted.
{
  const page = await pane('', mock); await page.waitForSelector('body.word');
  const wrong = ['\\frac{a}{', '\\unknown', 'a}', '\\left( a', '\\begin{matrix} a', '\\sqrt[3', '{a', 'x^', '\\right)', '\\begin{foo}a\\end{foo}'];
  const said = {};
  for (const language of ['en', 'id']) {
    await page.selectOption('#language', language);
    for (const w of wrong) {
      await page.fill('#latex', ''); await page.fill('#latex', w); await page.waitForTimeout(250); await page.evaluate(() => window.DOC.sent.splice(0));
      const off = await page.isDisabled('#insert'); if (!off) { await page.click('#insert'); await page.waitForTimeout(150); }
      const s = (await page.innerText('#status')).trim(), sent = await page.evaluate(() => window.DOC.sent.length);
      if (w !== 'x^') { say(s, 'no message', language + ' ' + w); say(!sent, 'inserted a mistake', language + ' ' + w); }
      say(!/undefined|NaN|\[object|%s|err\./.test(s), 'unclear message', language + ' ' + w, s);
      if (language === 'en') said[w] = s; else if (s) say(s !== said[w], 'not translated', w + ': ' + s);
    }
  }
  await page.fill('#latex', '');  await page.waitForTimeout(100); await page.click('#insert').catch(() => {}); await page.waitForTimeout(150);
  say(!(await page.evaluate(() => window.DOC.sent.length)), 'inserted nothing', 'empty equation');
  await page.close();
}
await stop();
