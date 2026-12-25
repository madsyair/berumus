// Builds web/ (plain ES5, for the older browser engine in Word 2019).
import fs from 'fs';
import esbuild from 'esbuild';
import * as babel from '@babel/core';
import * as acorn from 'acorn';

const out = 'web';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + '/lib', { recursive: true });
const { outputFiles } = await esbuild.build({ entryPoints: ['src/app.js'], bundle: true, write: false, format: 'iife', target: 'es2020', charset: 'utf8' });
const { code } = await babel.transformAsync(outputFiles[0].text, {
  configFile: false, babelrc: false, compact: false, sourceType: 'script', comments: false,
  presets: [['@babel/preset-env', { targets: { ie: '11' }, modules: false }]],
});
fs.writeFileSync(out + '/app.js', '/* FormulaInk. MIT licence. Third-party parts: see THIRD-PARTY.txt */\n' + code);
fs.copyFileSync('node_modules/core-js-bundle/minified.js', out + '/lib/polyfill.js');
const MATHJAX = ['startup.js', 'core.js', 'input/tex-full.js', 'output/svg.js', 'output/svg/fonts/tex.js'];
MATHJAX.forEach((f) => fs.cpSync('node_modules/mathjax/es5/' + f, out + '/lib/mathjax/' + f));
['index.html', 'app.css'].forEach((f) => fs.copyFileSync('src/' + f, out + '/' + f));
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
['app.js', 'lib/polyfill.js', 'lib/core/formulaink.js', 'lib/core/formulaink-fallback.js'].concat(MATHJAX.map((f) => 'lib/mathjax/' + f)).forEach((f) => {
  acorn.parse(fs.readFileSync(out + '/' + f, 'utf8'), { ecmaVersion: 5 });
});
console.log('web/ built; all scripts are ES5');
