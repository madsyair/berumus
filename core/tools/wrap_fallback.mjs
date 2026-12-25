// wasm2js output -> one ES5 script that defines FormulaInkFallback().   wrap_fallback.mjs <node_modules> <in> <out>
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const [modules, from, to] = process.argv.slice(2), need = createRequire(path.resolve(modules) + '/');
let s = fs.readFileSync(from, 'utf8');
const cut = s.indexOf('var retasmFunc');
if (cut < 0 || /^import /m.test(s)) throw new Error('unexpected wasm2js output');
// What the Internet Explorer engine lacks.
const math = `var M = Math;
if (!M.imul || !M.clz32 || !M.fround || !M.trunc) {
  M = {}; ['abs', 'ceil', 'floor', 'max', 'min', 'sqrt'].forEach(function (k) { M[k] = Math[k]; });
  M.imul = Math.imul || function (a, b) { return ((a & 65535) * b + (((a >>> 16) * b & 65535) << 16)) | 0; };
  M.clz32 = Math.clz32 || function (x) { x >>>= 0; var n = 32; while (x) { n--; x >>>= 1; } return n; };
  M.trunc = Math.trunc || function (x) { return x < 0 ? Math.ceil(x) : Math.floor(x); };
  var f = new Float32Array(1); M.fround = Math.fround || function (x) { f[0] = x; return f[0]; };
}`;
s = `(function (root) {\nroot.FormulaInkFallback = function () {\n${math}\nreturn (function (Math) {\n${s.slice(0, cut)}\nreturn asmFunc({});\n})(M);\n};\n})(typeof self !== 'undefined' ? self : this);\n`;
const { minify } = need('terser');
const out = await minify(s, { ecma: 5, compress: false, mangle: true, format: { ascii_only: true, comments: false } });
need('acorn').parse(out.code, { ecmaVersion: 5 });
fs.writeFileSync(to, out.code);
