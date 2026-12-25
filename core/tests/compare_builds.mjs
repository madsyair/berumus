// The WebAssembly or fallback build must answer exactly as the native library.  compare_builds.mjs <wasm|js|ie> <requests.json> <font>
// ie: the fallback without what the Internet Explorer engine lacks
import fs from 'fs'; import vm from 'vm';
const [kind, file, font] = process.argv.slice(2), read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url));
const scope = vm.createContext({ console });
if (kind === 'ie') vm.runInContext(`['imul','clz32','fround','trunc','hypot','sign','log2'].forEach(function (k) { delete Math[k]; });
  ['fill','copyWithin','slice','find','includes'].forEach(function (k) { delete Object.getPrototypeOf(Uint8Array.prototype)[k]; });
  ['Symbol','Map','Set','Promise','Reflect','Proxy','WebAssembly','BigInt'].forEach(function (k) { delete this[k]; }, this); delete Object.assign; delete Array.from; delete String.prototype.includes;`, scope);
else { scope.TextEncoder = TextEncoder; scope.TextDecoder = TextDecoder; }
scope.self = scope;
vm.runInContext(read('bindings/formulaink.js').toString(), scope);
let t = Date.now(), core;
if (kind === 'wasm') { scope.wasm = read('dist/formulaink.wasm'); core = scope.FormulaInk.fromWasm(new Uint8Array(scope.wasm)); }
else { vm.runInContext(read('dist/formulaink-fallback.js').toString(), scope); core = scope.FormulaInk.fromFallback(scope.FormulaInkFallback); }
scope.font = null; const bytes = vm.runInContext('(function (n) { return new Uint8Array(n); })', scope);
const data = fs.readFileSync(font), copy = bytes(data.length); copy.set(data);
if (!core.loadFont('lm', copy)) throw new Error('font'); console.log(kind, 'ready after', Date.now() - t, 'ms');
let bad = 0, n = 0, worst = [0]; const restart = core._restart; let restarts = 0; core._restart = function () { restarts++; return restart.call(this); };
const same = (a, b) => a === b || (typeof a === 'object' && a && b && typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => same(a[k], b[k])));
t = Date.now();
for (const [op, k, want] of JSON.parse(fs.readFileSync(file, 'utf8'))) {
  let got; const s = Date.now(); try { got = { ok: core.call(op, k) }; } catch (e) { if (!e.isEq) throw e; got = { error: e.key, arg: e.arg, position: e.position }; }
  if (Date.now() - s > worst[0]) worst = [Date.now() - s, op, JSON.stringify(k).slice(0, 60)];
  n++; if (!same(want, got)) { if (bad++ < 6) console.log(op, JSON.stringify(k).slice(0, 200), '\n  ', JSON.stringify(want).slice(0, 300), '\n  ', JSON.stringify(got).slice(0, 300)); }
}
console.log(kind, n, 'requests,', bad, 'differ,', restarts, 'restarts,', Date.now() - t, 'ms, slowest', ...worst); process.exit(bad ? 1 : 0);
