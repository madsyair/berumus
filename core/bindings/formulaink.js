/* FormulaInk's core for web pages: WebAssembly where the browser has it, else the same code as plain
 * JavaScript (the Internet Explorer engine that Word 2019 may use).  Written in ES5.
 *
 *   FormulaInk.start('core/', function (error, core) {       // folder with the two builds
 *     var tree = core.call('fromLatex', { latex: '\\frac{1}{2}' });
 *     core.loadFont('lm', bytes);                            // Uint8Array of an OpenType math font
 *     var picture = core.call('picture', { tree: tree, font: 'lm', size: 12, svg: true });
 *   });
 *
 * call() throws an Error with isEq, key, arg and position when the equation is at fault.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.FormulaInk = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  function encode(s) { // text -> UTF-8
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    s = unescape(encodeURIComponent(s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1\uFFFD')));
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function decode(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    var out = [], part = [];
    for (var i = 0; i < bytes.length;) {
      var b = bytes[i++], more = b < 128 ? 0 : b < 224 ? 1 : b < 240 ? 2 : 3;
      var c = more ? b & (63 >> more) : b;
      while (more--) c = c << 6 | bytes[i++] & 63;
      if (c > 65535) { c -= 65536; part.push(55296 + (c >> 10)); c = 56320 + (c & 1023); }
      part.push(c);
      if (part.length > 4000) { out.push(String.fromCharCode.apply(null, part)); part = []; }
    }
    return out.join('') + String.fromCharCode.apply(null, part);
  }

  /** make: function that returns a new set of the module's exports */
  function Core(make, kind) {
    this.kind = kind; // 'wasm' or 'js'
    this._make = make;
    this._fonts = [];
    this._x = make();
  }

  Core.prototype._put = function (bytes) {
    var p = this._x.fi_alloc(bytes.length) >>> 0;
    if (!p) throw new Error('out of memory');
    new Uint8Array(this._x.memory.buffer).set(bytes, p);
    return p;
  };

  Core.prototype._font = function (name, bytes) {
    var n = encode(name), p = this._put(n), q = this._put(bytes);
    var ok = this._x.fi_load_font(p, n.length, q, bytes.length);
    this._x.fi_free(p, n.length);
    this._x.fi_free(q, bytes.length);
    return !!ok;
  };

  /** Register the bytes of a font file; false if it is not a font with a MATH table. */
  Core.prototype.loadFont = function (name, bytes) {
    if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
    var ok = false;
    try { ok = this._font(name, bytes); } catch (e) { this._restart(); }
    if (ok) this._fonts = this._fonts.filter(function (f) { return f[0] !== name; }).concat([[name, bytes]]);
    return ok;
  };

  /** A module that has stopped half way cannot be used again. */
  Core.prototype._restart = function () {
    this._x = this._make();
    this._fonts.forEach(function (f) { this._font(f[0], f[1]); }, this);
  };

  Core.prototype.call = function (op, request) {
    var r = { op: op }, answer;
    for (var k in request) if (Object.prototype.hasOwnProperty.call(request, k)) r[k] = request[k];
    var bytes = encode(JSON.stringify(r));
    try {
      var p = this._put(bytes), q = this._x.fi_call(p, bytes.length) >>> 0;
      this._x.fi_free(p, bytes.length);
      var all = new Uint8Array(this._x.memory.buffer), n = (all[q] | all[q + 1] << 8 | all[q + 2] << 16 | all[q + 3] << 24) >>> 0;
      answer = JSON.parse(decode(all.subarray(q + 4, q + 4 + n)));
      this._x.fi_free(q, 4 + n);
    } catch (e) {
      this._restart();
      answer = { error: { key: 'err.damaged', message: 'the equation cannot be handled', arg: null, position: null } };
    }
    if (!answer.error) return answer.ok;
    var e2 = new Error(answer.error.message.replace('%s', function () { return answer.error.arg || ''; }));
    e2.isEq = true;
    e2.key = answer.error.key;
    e2.arg = answer.error.arg;
    e2.position = answer.error.position;
    throw e2;
  };

  /** wasm: the bytes of formulaink.wasm */
  function fromWasm(wasm) {
    var module = new WebAssembly.Module(wasm);
    return new Core(function () { return new WebAssembly.Instance(module, {}).exports; }, 'wasm');
  }
  /** make: FormulaInkFallback, defined by formulaink-fallback.js */
  function fromFallback(make) { return new Core(make, 'js'); }

  /** Load whichever build works here.  done(error, core) */
  function start(folder, done) {
    var called = false;
    function finish(error, core) { if (!called) { called = true; done(error, core); } }
    function fallback() {
      var s = document.createElement('script');
      s.src = folder + 'formulaink-fallback.js';
      s.onload = function () { var c; try { c = fromFallback(root.FormulaInkFallback); } catch (e) { return finish(e); } finish(null, c); };
      s.onerror = function () { finish(new Error('cannot load ' + s.src)); };
      document.head.appendChild(s);
    }
    if (typeof WebAssembly !== 'object') return fallback();
    var x = new XMLHttpRequest();
    x.open('GET', folder + 'formulaink.wasm');
    x.responseType = 'arraybuffer';
    x.onerror = fallback;
    x.onload = function () {
      if (x.status && x.status !== 200) return fallback();
      WebAssembly.compile(x.response).then(function (module) {
        return new Core(function () { return new WebAssembly.Instance(module, {}).exports; }, 'wasm');
      }).then(function (core) { finish(null, core); }, fallback);
    };
    x.send();
  }

  return { start: start, fromWasm: fromWasm, fromFallback: fromFallback };
});
