// Builds web/ (plain ES5, for the older browser engine in Word 2019).
import fs from 'fs';
import esbuild from 'esbuild';
import * as babel from '@babel/core';
import * as acorn from 'acorn';

const out = 'web';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + '/lib', { recursive: true });
const { outputFiles } = await esbuild.build({ entryPoints: ['src/app.js'], bundle: true, write: false, define: { BERUMUS_VERSION: JSON.stringify(JSON.parse(fs.readFileSync('package.json', 'utf8')).version) }, format: 'iife', target: 'es2020', charset: 'utf8' });
const { code } = await babel.transformAsync(outputFiles[0].text, {
  configFile: false, babelrc: false, compact: false, sourceType: 'script', comments: false,
  presets: [['@babel/preset-env', { targets: { ie: '11' }, modules: false }]],
});
fs.writeFileSync(out + '/app.js', '/* Berumus. MIT licence. Third-party parts: see THIRD-PARTY.txt */\n' + code);
fs.copyFileSync('node_modules/core-js-bundle/minified.js', out + '/lib/polyfill.js');
const MATHJAX = ['startup.js', 'core.js', 'input/tex-full.js', 'output/svg.js', 'output/svg/fonts/tex.js'];
MATHJAX.forEach((f) => fs.cpSync('node_modules/mathjax/es5/' + f, out + '/lib/mathjax/' + f));
['index.html', 'app.css', 'mathjax-config.js', 'begin.js'].forEach((f) => fs.copyFileSync('src/' + f, out + '/' + f));
// The core that reads, writes and draws equations.
fs.cpSync('core', out + '/lib/core', { recursive: true });
fs.mkdirSync(out + '/lib/core/fonts');
fs.readdirSync('fonts').filter((f) => /\.otf$/.test(f)).forEach((f) => fs.copyFileSync('fonts/' + f, out + '/lib/core/fonts/' + f));
// Editing in place: loaded only by engines that can run it.
fs.mkdirSync(out + '/lib/mathlive');
fs.copyFileSync('node_modules/mathlive/mathlive.min.js', out + '/lib/mathlive/mathlive.min.js');
fs.cpSync('node_modules/mathlive/fonts', out + '/lib/mathlive/fonts', { recursive: true });
// Formula reader: only started where WebAssembly exists, so it need not be ES5.
fs.mkdirSync(out + '/lib/ocr');
await esbuild.build({ entryPoints: ['src/ocr-worker.js'], bundle: true, format: 'iife', target: 'es2020', charset: 'utf8', outfile: out + '/lib/ocr/worker.js' });
['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']
  .forEach((f) => fs.copyFileSync('node_modules/onnxruntime-web/dist/' + f, out + '/lib/ocr/' + f));
fs.readdirSync('models').forEach((f) => fs.copyFileSync('models/' + f, out + '/lib/ocr/' + f));
fs.cpSync('assets', out + '/assets', { recursive: true });
// For Word on the Mac the same pages, opened from the internet with Office.js: a folder of its own, for GitHub Pages.
const mac = 'web-mac';
fs.rmSync(mac, { recursive: true, force: true });
fs.cpSync(out, mac, { recursive: true });
await esbuild.build({ entryPoints: ['src/office.js'], bundle: true, format: 'iife', target: 'es2020', charset: 'utf8', outfile: mac + '/office.js' });
fs.cpSync('mac/icons', mac + '/icons', { recursive: true });
// Its keys, which Word reads from the address in the manifest.
const { LETTERS } = await import('./src/shortcuts.js'), { tr } = await import('./src/i18n.js');
fs.writeFileSync(mac + '/shortcuts.json', JSON.stringify({
  actions: Object.keys(LETTERS).map((id) => ({ id, type: 'ExecuteFunction', name: tr('key.' + id) })),
  shortcuts: Object.keys(LETTERS).map((action) => ({ action, key: { default: 'Ctrl+Alt+Shift+' + LETTERS[action], mac: 'Command+Alt+Shift+' + LETTERS[action] } })),
}, null, 1) + '\n');
['manifest.xml', 'install.sh'].forEach((f) => fs.copyFileSync('mac/' + f, mac + '/' + f));
const OFFICE = 'https://appsforoffice.microsoft.com';
const page = fs.readFileSync(out + '/index.html', 'utf8').replace("script-src 'self'", "script-src 'self' " + OFFICE).replace("connect-src 'self'", "connect-src 'self' " + OFFICE), scripts = [];
// The pane's own scripts wait until Word has answered.
const waiting = page.replace(/<script src="([^"]+)"><\/script>\n?/g, (all, src) => {
  if (src === 'lib/polyfill.js') return '';
  scripts.push(src);
  return '';
});
fs.writeFileSync(mac + '/index.html', waiting.replace('</body>', '<script src="' + OFFICE + '/lib/1/hosted/office.js"></script>\n<script src="office.js"></script>\n<script src="start.js"></script>\n</body>'));
fs.writeFileSync(mac + '/start.js', fs.readFileSync('mac/start.js', 'utf8').replace('SCRIPTS', () => JSON.stringify(scripts)));
['app.js', 'lib/polyfill.js', 'lib/core/berumus.js', 'lib/core/berumus-fallback.js'].concat(MATHJAX.map((f) => 'lib/mathjax/' + f)).forEach((f) => {
  acorn.parse(fs.readFileSync(out + '/' + f, 'utf8'), { ecmaVersion: 5 });
});
console.log('web/ built; all scripts are ES5');
