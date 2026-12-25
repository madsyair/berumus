// Answers requests with one build of the core.  usage: node builds.mjs CORE_FOLDER wasm|js FONT REQUESTS ANSWERS
import fs from 'fs';
const [, , root, kind, font, asked, answered] = process.argv, module = { exports: {} };
new Function('module', 'exports', fs.readFileSync(root + '/formulaink.js', 'utf8'))(module, module.exports);
const core = kind === 'js'
  ? module.exports.fromFallback(new Function(fs.readFileSync(root + '/formulaink-fallback.js', 'utf8') + ';return typeof FormulaInkFallback !== "undefined" ? FormulaInkFallback : self.FormulaInkFallback;')())
  : module.exports.fromWasm(fs.readFileSync(root + '/formulaink.wasm'));
core.loadFont('lm', new Uint8Array(fs.readFileSync(font)));
fs.writeFileSync(answered, JSON.stringify(JSON.parse(fs.readFileSync(asked, 'utf8')).map((r) => {
  const { op, ...rest } = r;
  try { return core.call(op, rest); } catch (e) { return e.isEq ? { error: e.key, position: e.position === undefined ? null : e.position } : { crash: String(e.message) }; }
})));
