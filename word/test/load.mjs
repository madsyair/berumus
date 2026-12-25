// Loads the core for tests under node:  node --import ./test/load.mjs test/<name>.mjs
import fs from 'fs';
import { use, loadFont, FONTS } from '../src/core.js';
const root = new URL('..', import.meta.url).pathname, module = { exports: {} };
new Function('module', 'exports', fs.readFileSync(root + 'core/formulaink.js', 'utf8'))(module, module.exports);
use(process.env.CORE === 'js'
  ? module.exports.fromFallback(new Function(fs.readFileSync(root + 'core/formulaink-fallback.js', 'utf8') + ';return typeof FormulaInkFallback !== "undefined" ? FormulaInkFallback : self.FormulaInkFallback;')())
  : module.exports.fromWasm(fs.readFileSync(root + 'core/formulaink.wasm')));
Object.keys(FONTS).forEach((name) => loadFont(name, fs.readFileSync(root + 'fonts/' + FONTS[name])));
