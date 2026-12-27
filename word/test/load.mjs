// Loads the core for tests under node:  node --import ./test/load.mjs test/<name>.mjs
import fs from 'fs';
import { fileURLToPath } from 'url';
import { use, loadFont, FONTS } from '../src/core.js';
const root = fileURLToPath(new URL('..', import.meta.url)), module = { exports: {} };
new Function('module', 'exports', fs.readFileSync(root + 'core/berumus.js', 'utf8'))(module, module.exports);
use(process.env.CORE === 'js'
  ? module.exports.fromFallback(new Function(fs.readFileSync(root + 'core/berumus-fallback.js', 'utf8') + ';return typeof BerumusFallback !== "undefined" ? BerumusFallback : self.BerumusFallback;')())
  : module.exports.fromWasm(fs.readFileSync(root + 'core/berumus.wasm')));
Object.keys(FONTS).forEach((name) => loadFont(name, fs.readFileSync(root + 'fonts/' + FONTS[name])));
