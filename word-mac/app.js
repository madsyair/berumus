/* Berumus. MIT licence. Third-party parts: see THIRD-PARTY.txt */
var _templateObject, _templateObject2, _templateObject3, _templateObject4, _templateObject5, _templateObject6, _templateObject7, _templateObject8, _templateObject9, _templateObject0, _templateObject1, _templateObject10, _templateObject11;
function _regenerator() { var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a.return) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function _taggedTemplateLiteral(e, t) { return t || (t = e.slice(0)), Object.freeze(Object.defineProperties(e, { raw: { value: Object.freeze(t) } })); }
function _callSpread(a, e, l) { return a.apply(e, l); }
function _toConsumableArray(t) { var m = _iterableToArray(t); return m === t ? _arrayLikeToArray(t) : m || _unsupportedIterableToArray(t) || _nonIterableSpread(); }
function _nonIterableSpread() { throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _iterableToArray(r) { var e = "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r; if (null != e) { for (var t, o = [], a = e.call(r); !(t = a.next()).done;) o.push(t.value); return o; } }
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, i, u = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { u = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: u = !1 }; }, e: function e(r) { a = !0, i = r; }, f: function f() { try { if (!u) { var r = _n.return; if (null != r && (r = r.call(_n), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (a) throw i; } } }; }
function _slicedToArray(e, i) { return _iterableToArrayLimit(e, i) || _unsupportedIterableToArray(e, i) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _iterableToArrayLimit(r, l) { var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r; if (null != t) { var e, n, i, a, o = [], u = !0, f = !1; try { if (i = (t = t.call(r)).next, 0 === l) { if (Object(t) !== t) return; u = !1; } else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0); } catch (r) { f = !0, n = r; } finally { try { if (!u && null != (a = t.return) && (a = a.call(t), Object(a) !== a)) return; } finally { if (f) throw n; } } return o; } }
function _defineProperties(r, t) { for (var o = 0; o < t.length; o++) { var i = t[o]; i.enumerable = i.enumerable || !1, i.configurable = !0, "value" in i && (i.writable = !0), Object.defineProperty(r, _toPropertyKey(i.key), i); } }
function _createClass(e, r, t) { return r && _defineProperties(e.prototype, r), t && _defineProperties(e, t), Object.defineProperty(e, "prototype", { writable: !1 }), e; }
function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == _typeof(o) ? o : o + ""; }
function _toPrimitive(t, e) { if ("object" != _typeof(t) && "function" != typeof t || !t) return t; for (var i, o, r = _toPrimitive.call, n = "undefined" != typeof Symbol && null != (i = t[Symbol.toPrimitive]), f = n ? 1 : 2; f--;) if ((n || "function" == typeof (i = "string" === e == !f ? t.valueOf : t.toString)) && ("object" != _typeof(o = n ? r.call(i, t, e || "default") : r.call(i, t)) && "function" != typeof o || !o)) return o; throw new TypeError(n ? "@@toPrimitive must return a primitive value." : "Cannot convert object to primitive value"); }
function _classCallCheck(a, o) { if (!{}.isPrototypeOf.call(o.prototype, a)) throw new TypeError("Cannot call a class as a function"); }
function _inherits(t, r) { if ("function" != typeof r && null !== r) throw new TypeError("Super expression must either be null or a function"); t.prototype = Object.create(r && r.prototype, { constructor: { value: t, writable: !0, configurable: !0 } }), Object.defineProperty(t, "prototype", { writable: !1 }), r && _setPrototypeOf(t, r); }
function _callSuper(e, c, p) { return c = _getPrototypeOf(c), _possibleConstructorReturn(e, _isNativeReflectConstruct() ? Reflect.construct(c, p || [], _getPrototypeOf(e).constructor) : c.apply(e, p)); }
function _possibleConstructorReturn(t, e) { if (e && ("object" == _typeof(e) || "function" == typeof e)) return e; if (void 0 !== e) throw new TypeError("Derived constructors may only return object or undefined"); return _assertThisInitialized(t); }
function _assertThisInitialized(e) { if (void 0 === e) throw new ReferenceError("this hasn't been initialised - super() hasn't been called"); return e; }
function _wrapNativeSuper(p) { var n = "function" == typeof Map ? new Map() : void 0; return _wrapNativeSuper = function _wrapNativeSuper(p) { if (null === p || !_isNativeFunction(p)) return p; if ("function" != typeof p) throw new TypeError("Super expression must either be null or a function"); if (void 0 !== n) { if (n.has(p)) return n.get(p); n.set(p, Wrapper); } function Wrapper() { return _construct(p, arguments, _getPrototypeOf(this).constructor); } return Wrapper.prototype = Object.create(p.prototype, { constructor: { value: Wrapper, enumerable: !1, writable: !0, configurable: !0 } }), _setPrototypeOf(Wrapper, p); }, _wrapNativeSuper(p); }
function _construct(e, o, p) { if (_isNativeReflectConstruct()) return Reflect.construct.apply(null, arguments); var n = [null]; n.push.apply(n, o); var l = new (e.bind.apply(e, n))(); return p && _setPrototypeOf(l, p.prototype), l; }
function _isNativeReflectConstruct() { try { var t = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function () {})); } catch (t) {} return (_isNativeReflectConstruct = function _isNativeReflectConstruct() { return !!t; })(); }
function _isNativeFunction(t) { try { return -1 !== Function.toString.call(t).indexOf("[native code]"); } catch (n) { return "function" == typeof t; } }
function _setPrototypeOf(t, e) { return _setPrototypeOf = Object.setPrototypeOf ? Object.setPrototypeOf.bind() : function (t, e) { return t.__proto__ = e, t; }, _setPrototypeOf(t, e); }
function _getPrototypeOf(t) { return _getPrototypeOf = Object.setPrototypeOf ? Object.getPrototypeOf.bind() : function (t) { return t.__proto__ || Object.getPrototypeOf(t); }, _getPrototypeOf(t); }
(function () {
  var u8 = Uint8Array;
  var u16 = Uint16Array;
  var i32 = Int32Array;
  var fleb = new u8([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0]);
  var fdeb = new u8([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 0, 0]);
  var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
  var freb = function freb(eb, start2) {
    var b = new u16(31);
    for (var i2 = 0; i2 < 31; ++i2) {
      b[i2] = start2 += 1 << eb[i2 - 1];
    }
    var r = new i32(b[30]);
    for (var i2 = 1; i2 < 30; ++i2) {
      for (var j = b[i2]; j < b[i2 + 1]; ++j) {
        r[j] = j - b[i2] << 5 | i2;
      }
    }
    return {
      b: b,
      r: r
    };
  };
  var _a = freb(fleb, 2);
  var fl = _a.b;
  var revfl = _a.r;
  fl[28] = 258, revfl[258] = 28;
  var _b = freb(fdeb, 0);
  var fd = _b.b;
  var revfd = _b.r;
  var rev = new u16(32768);
  for (i = 0; i < 32768; ++i) {
    x = (i & 43690) >> 1 | (i & 21845) << 1;
    x = (x & 52428) >> 2 | (x & 13107) << 2;
    x = (x & 61680) >> 4 | (x & 3855) << 4;
    rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
  }
  var x;
  var i;
  var hMap = function hMap(cd, mb, r) {
    var s = cd.length;
    var i2 = 0;
    var l = new u16(mb);
    for (; i2 < s; ++i2) {
      if (cd[i2]) ++l[cd[i2] - 1];
    }
    var le = new u16(mb);
    for (i2 = 1; i2 < mb; ++i2) {
      le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
    }
    var co;
    if (r) {
      co = new u16(1 << mb);
      var rvb = 15 - mb;
      for (i2 = 0; i2 < s; ++i2) {
        if (cd[i2]) {
          var sv = i2 << 4 | cd[i2];
          var r_1 = mb - cd[i2];
          var v = le[cd[i2] - 1]++ << r_1;
          for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
            co[rev[v] >> rvb] = sv;
          }
        }
      }
    } else {
      co = new u16(s);
      for (i2 = 0; i2 < s; ++i2) {
        if (cd[i2]) {
          co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
        }
      }
    }
    return co;
  };
  var flt = new u8(288);
  for (i = 0; i < 144; ++i) flt[i] = 8;
  var i;
  for (i = 144; i < 256; ++i) flt[i] = 9;
  var i;
  for (i = 256; i < 280; ++i) flt[i] = 7;
  var i;
  for (i = 280; i < 288; ++i) flt[i] = 8;
  var i;
  var fdt = new u8(32);
  for (i = 0; i < 32; ++i) fdt[i] = 5;
  var i;
  var flm = hMap(flt, 9, 0);
  var flrm = hMap(flt, 9, 1);
  var fdm = hMap(fdt, 5, 0);
  var fdrm = hMap(fdt, 5, 1);
  var max = function max(a) {
    var m = a[0];
    for (var i2 = 1; i2 < a.length; ++i2) {
      if (a[i2] > m) m = a[i2];
    }
    return m;
  };
  var bits = function bits(d, p, m) {
    var o = p / 8 | 0;
    return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
  };
  var bits16 = function bits16(d, p) {
    var o = p / 8 | 0;
    return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
  };
  var shft = function shft(p) {
    return (p + 7) / 8 | 0;
  };
  var slc = function slc(v, s, e) {
    if (s == null || s < 0) s = 0;
    if (e == null || e > v.length) e = v.length;
    return new u8(v.subarray(s, e));
  };
  var ec = ["unexpected EOF", "invalid block type", "invalid length/literal", "invalid distance", "stream finished", "no stream handler",, "no callback", "invalid UTF-8 data", "invalid extra field", "date not in range 1980-2099", "filename too long", "stream finishing", "invalid zip data", "comment too long"];
  var _err = function err(ind, msg, nt) {
    var e = new Error(msg || ec[ind]);
    e.code = ind;
    if (Error.captureStackTrace) Error.captureStackTrace(e, _err);
    if (!nt) throw e;
    return e;
  };
  var inflt = function inflt(dat, st, buf, dict) {
    var sl = dat.length,
      dl = dict ? dict.length : 0,
      tbts = sl * 8;
    var noBuf = !buf,
      fst = st.i;
    var resize2 = noBuf || fst != 2;
    var final = st.f || 0,
      pos = st.p || 0,
      bt = st.b || 0,
      lm = st.l,
      dm = st.d,
      lbt = st.m,
      dbt = st.n;
    if (!sl || final && !lm) return noBuf ? new u8(0) : buf.subarray(0, st.b || 0);
    if (noBuf) buf = new u8(sl * 3);
    var cbuf = function cbuf(l2) {
      var bl = buf.length;
      if (l2 > bl) {
        var nbuf = new u8(Math.max(bl * 2, l2));
        nbuf.set(buf);
        buf = nbuf;
      }
    };
    do {
      if (!lm) {
        final = bits(dat, pos, 1);
        var type = bits(dat, pos + 1, 3);
        pos += 3;
        if (!type) {
          var s = shft(pos) + 4,
            l = dat[s - 4] | dat[s - 3] << 8,
            t = s + l;
          if (t > sl) {
            if (fst) _err(0);
            break;
          }
          if (resize2) cbuf(bt + l);
          buf.set(dat.subarray(s, Math.min(t, s + buf.length - bt)), bt);
          st.b = bt += l, st.p = pos = t * 8, st.f = final;
          continue;
        } else if (type == 1) lm = flrm, dm = fdrm, lbt = 9, dbt = 5;else if (type == 2) {
          var hLit = bits(dat, pos, 31) + 257,
            hcLen = bits(dat, pos + 10, 15) + 4;
          var tl = hLit + bits(dat, pos + 5, 31) + 1;
          pos += 14;
          var ldt = new u8(tl);
          var clt = new u8(19);
          for (var i2 = 0; i2 < hcLen; ++i2) {
            clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
          }
          pos += hcLen * 3;
          var clb = max(clt),
            clbmsk = (1 << clb) - 1;
          var clm = hMap(clt, clb, 1);
          for (var i2 = 0; i2 < tl;) {
            var r = clm[bits(dat, pos, clbmsk)];
            pos += r & 15;
            var s = r >> 4;
            if (s < 16) {
              ldt[i2++] = s;
            } else {
              var c = 0,
                n = 0;
              if (s == 16) n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];else if (s == 17) n = 3 + bits(dat, pos, 7), pos += 3;else if (s == 18) n = 11 + bits(dat, pos, 127), pos += 7;
              while (n--) ldt[i2++] = c;
            }
          }
          var lt = ldt.subarray(0, hLit),
            dt = ldt.subarray(hLit);
          lbt = max(lt);
          dbt = max(dt);
          lm = hMap(lt, lbt, 1);
          dm = hMap(dt, dbt, 1);
        } else _err(1);
        if (pos > tbts) {
          if (fst) _err(0);
          break;
        }
      }
      if (resize2) cbuf(bt + 131072);
      var lms = (1 << lbt) - 1,
        dms = (1 << dbt) - 1;
      var lpos = pos;
      for (;; lpos = pos) {
        var c = lm[bits16(dat, pos) & lms],
          sym = c >> 4;
        pos += c & 15;
        if (pos > tbts) {
          if (fst) _err(0);
          break;
        }
        if (!c) _err(2);
        if (sym < 256) buf[bt++] = sym;else if (sym == 256) {
          lpos = pos, lm = null;
          break;
        } else {
          var add = sym - 254;
          if (sym > 264) {
            var i2 = sym - 257,
              b = fleb[i2];
            add = bits(dat, pos, (1 << b) - 1) + fl[i2];
            pos += b;
          }
          var d = dm[bits16(dat, pos) & dms],
            dsym = d >> 4;
          if (!d) _err(3);
          pos += d & 15;
          var dt = fd[dsym];
          if (dsym > 3) {
            var b = fdeb[dsym];
            dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
          }
          if (pos > tbts) {
            if (fst) _err(0);
            break;
          }
          if (resize2) cbuf(bt + 131072);
          var end = bt + add;
          if (bt < dt) {
            var shift = dl - dt,
              dend = Math.min(dt, end);
            if (shift + bt < 0) _err(3);
            for (; bt < dend; ++bt) buf[bt] = dict[shift + bt];
          }
          for (; bt < end; ++bt) buf[bt] = buf[bt - dt];
        }
      }
      st.l = lm, st.p = lpos, st.b = bt, st.f = final;
      if (lm) final = 1, st.m = lbt, st.d = dm, st.n = dbt;
    } while (!final && (resize2 || bt < buf.length));
    return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
  };
  var wbits = function wbits(d, p, v) {
    v <<= p & 7;
    var o = p / 8 | 0;
    d[o] |= v;
    d[o + 1] |= v >> 8;
  };
  var wbits16 = function wbits16(d, p, v) {
    v <<= p & 7;
    var o = p / 8 | 0;
    d[o] |= v;
    d[o + 1] |= v >> 8;
    d[o + 2] |= v >> 16;
  };
  var hTree = function hTree(d, mb) {
    var t = [];
    for (var i2 = 0; i2 < d.length; ++i2) {
      if (d[i2]) t.push({
        s: i2,
        f: d[i2]
      });
    }
    var s = t.length;
    var t2 = t.slice();
    if (s <= 1) {
      var c = s && t[0].s;
      var v = new u8(c + 1);
      v[c] = 1;
      return {
        t: v,
        l: 1
      };
    }
    t.sort(function (a, b) {
      return a.f - b.f;
    });
    t.push({
      s: -1,
      f: 25001
    });
    var l = t[0],
      r = t[1],
      i0 = 0,
      i1 = 1,
      i22 = 2;
    t[0] = {
      s: -1,
      f: l.f + r.f,
      l: l,
      r: r
    };
    while (i1 != s - 1) {
      l = t[t[i0].f < t[i22].f ? i0++ : i22++];
      r = t[i0 != i1 && t[i0].f < t[i22].f ? i0++ : i22++];
      t[i1++] = {
        s: -1,
        f: l.f + r.f,
        l: l,
        r: r
      };
    }
    var maxSym = t2[0].s;
    for (var i2 = 1; i2 < s; ++i2) {
      if (t2[i2].s > maxSym) maxSym = t2[i2].s;
    }
    var tr2 = new u16(maxSym + 1);
    var mbt = _ln(t[i1 - 1], tr2, 0);
    if (mbt > mb) {
      var i2 = 0,
        dt = 0;
      var lft = mbt - mb,
        cst = 1 << lft;
      t2.sort(function (a, b) {
        return tr2[b.s] - tr2[a.s] || a.f - b.f;
      });
      for (; i2 < s; ++i2) {
        var i2_1 = t2[i2].s;
        if (tr2[i2_1] > mb) {
          dt += cst - (1 << mbt - tr2[i2_1]);
          tr2[i2_1] = mb;
        } else break;
      }
      dt >>= lft;
      while (dt > 0) {
        var i2_2 = t2[i2].s;
        if (tr2[i2_2] < mb) dt -= 1 << mb - tr2[i2_2]++ - 1;else ++i2;
      }
      for (; i2 >= 0 && dt; --i2) {
        var i2_3 = t2[i2].s;
        if (tr2[i2_3] == mb) {
          --tr2[i2_3];
          ++dt;
        }
      }
      mbt = mb;
    }
    return {
      t: new u8(tr2),
      l: mbt
    };
  };
  var _ln = function ln(n, l, d) {
    return n.s == -1 ? Math.max(_ln(n.l, l, d + 1), _ln(n.r, l, d + 1)) : l[n.s] = d;
  };
  var lc = function lc(c) {
    var s = c.length;
    while (s && !c[--s]);
    var cl = new u16(++s);
    var cli = 0,
      cln = c[0],
      cls = 1;
    var w = function w(v) {
      cl[cli++] = v;
    };
    for (var i2 = 1; i2 <= s; ++i2) {
      if (c[i2] == cln && i2 != s) ++cls;else {
        if (!cln && cls > 2) {
          for (; cls > 138; cls -= 138) w(32754);
          if (cls > 2) {
            w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
            cls = 0;
          }
        } else if (cls > 3) {
          w(cln), --cls;
          for (; cls > 6; cls -= 6) w(8304);
          if (cls > 2) w(cls - 3 << 5 | 8208), cls = 0;
        }
        while (cls--) w(cln);
        cls = 1;
        cln = c[i2];
      }
    }
    return {
      c: cl.subarray(0, cli),
      n: s
    };
  };
  var clen = function clen(cf, cl) {
    var l = 0;
    for (var i2 = 0; i2 < cl.length; ++i2) l += cf[i2] * cl[i2];
    return l;
  };
  var wfblk = function wfblk(out, pos, dat) {
    var s = dat.length;
    var o = shft(pos + 2);
    out[o] = s;
    out[o + 1] = s >> 8;
    out[o + 2] = out[o] ^ 255;
    out[o + 3] = out[o + 1] ^ 255;
    for (var i2 = 0; i2 < s; ++i2) out[o + i2 + 4] = dat[i2];
    return (o + 4 + s) * 8;
  };
  var wblk = function wblk(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
    wbits(out, p++, final);
    ++lf[256];
    var _a2 = hTree(lf, 15),
      dlt = _a2.t,
      mlb = _a2.l;
    var _b2 = hTree(df, 15),
      ddt = _b2.t,
      mdb = _b2.l;
    var _c = lc(dlt),
      lclt = _c.c,
      nlc = _c.n;
    var _d = lc(ddt),
      lcdt = _d.c,
      ndc = _d.n;
    var lcfreq = new u16(19);
    for (var i2 = 0; i2 < lclt.length; ++i2) ++lcfreq[lclt[i2] & 31];
    for (var i2 = 0; i2 < lcdt.length; ++i2) ++lcfreq[lcdt[i2] & 31];
    var _e = hTree(lcfreq, 7),
      lct = _e.t,
      mlcb = _e.l;
    var nlcc = 19;
    for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc);
    var flen = bl + 5 << 3;
    var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
    var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
    if (bs >= 0 && flen <= ftlen && flen <= dtlen) return wfblk(out, p, dat.subarray(bs, bs + bl));
    var lm, ll, dm, dl;
    wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
    if (dtlen < ftlen) {
      lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
      var llm = hMap(lct, mlcb, 0);
      wbits(out, p, nlc - 257);
      wbits(out, p + 5, ndc - 1);
      wbits(out, p + 10, nlcc - 4);
      p += 14;
      for (var i2 = 0; i2 < nlcc; ++i2) wbits(out, p + 3 * i2, lct[clim[i2]]);
      p += 3 * nlcc;
      var lcts = [lclt, lcdt];
      for (var it = 0; it < 2; ++it) {
        var clct = lcts[it];
        for (var i2 = 0; i2 < clct.length; ++i2) {
          var len = clct[i2] & 31;
          wbits(out, p, llm[len]), p += lct[len];
          if (len > 15) wbits(out, p, clct[i2] >> 5 & 127), p += clct[i2] >> 12;
        }
      }
    } else {
      lm = flm, ll = flt, dm = fdm, dl = fdt;
    }
    for (var i2 = 0; i2 < li; ++i2) {
      var sym = syms[i2];
      if (sym > 255) {
        var len = sym >> 18 & 31;
        wbits16(out, p, lm[len + 257]), p += ll[len + 257];
        if (len > 7) wbits(out, p, sym >> 23 & 31), p += fleb[len];
        var dst = sym & 31;
        wbits16(out, p, dm[dst]), p += dl[dst];
        if (dst > 3) wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
      } else {
        wbits16(out, p, lm[sym]), p += ll[sym];
      }
    }
    wbits16(out, p, lm[256]);
    return p + ll[256];
  };
  var deo = new i32([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]);
  var et = new u8(0);
  var dflt = function dflt(dat, lvl, plvl, pre, post, st) {
    var s = st.z == null ? dat.length : st.z;
    var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
    var w = o.subarray(pre, o.length - post);
    var lst = st.l;
    var pos = (st.r || 0) & 7,
      wi = st.w || 0;
    if (lvl) {
      if (pos) w[0] = st.r >> 3;
      var opt = deo[lvl - 1];
      var n = opt >> 13,
        c = opt & 8191;
      var msk_1 = (1 << plvl) - 1;
      var prev = st.p || new u16(32768),
        head = st.h || new u16(msk_1 + 1);
      var bs1_1 = Math.ceil(plvl / 3),
        bs2_1 = 2 * bs1_1;
      var hsh = function hsh(i3) {
        return (dat[i3] ^ dat[i3 + 1] << bs1_1 ^ dat[i3 + 2] << bs2_1) & msk_1;
      };
      var syms = new i32(25e3);
      var lf = new u16(288),
        df = new u16(32);
      var lc_1 = 0,
        eb = 0,
        i2 = st.i || 0,
        li = 0,
        bs = wi;
      for (; i2 + 2 < s; ++i2) {
        var hv = hsh(i2);
        var imod = i2 & 32767,
          pimod = head[hv];
        prev[imod] = pimod;
        head[hv] = imod;
        if (wi <= i2) {
          var rem = s - i2;
          if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
            pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i2 - bs, pos);
            li = lc_1 = eb = 0, bs = i2;
            for (var j = 0; j < 286; ++j) lf[j] = 0;
            for (var j = 0; j < 30; ++j) df[j] = 0;
          }
          var l = 2,
            d = 0,
            ch_1 = c,
            dif = imod - pimod & 32767;
          if (rem > 2 && hv == hsh(i2 - dif)) {
            var maxn = Math.min(n, rem) - 1;
            var maxd = Math.min(32767, i2);
            var ml = Math.min(258, rem);
            while (dif <= maxd && --ch_1 && imod != pimod) {
              if (dat[i2 + l] == dat[i2 + l - dif]) {
                var nl = 0;
                for (; nl < ml && dat[i2 + nl] == dat[i2 + nl - dif]; ++nl);
                if (nl > l) {
                  l = nl, d = dif;
                  if (nl > maxn) break;
                  var mmd = Math.min(dif, nl - 2);
                  var md = 0;
                  for (var j = 0; j < mmd; ++j) {
                    var ti = i2 - dif + j & 32767;
                    var pti = prev[ti];
                    var cd = ti - pti & 32767;
                    if (cd > md) md = cd, pimod = ti;
                  }
                }
              }
              imod = pimod, pimod = prev[imod];
              dif += imod - pimod & 32767;
            }
          }
          if (d) {
            syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
            var lin = revfl[l] & 31,
              din = revfd[d] & 31;
            eb += fleb[lin] + fdeb[din];
            ++lf[257 + lin];
            ++df[din];
            wi = i2 + l;
            ++lc_1;
          } else {
            syms[li++] = dat[i2];
            ++lf[dat[i2]];
          }
        }
      }
      for (i2 = Math.max(i2, wi); i2 < s; ++i2) {
        syms[li++] = dat[i2];
        ++lf[dat[i2]];
      }
      pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i2 - bs, pos);
      if (!lst) {
        st.r = pos & 7 | w[pos / 8 | 0] << 3;
        pos -= 7;
        st.h = head, st.p = prev, st.i = i2;
      }
    } else {
      var z = Math.max(s, wi + lst);
      for (var i2 = wi; i2 < z; i2 += 65535) {
        var e = i2 + 65535;
        if (e >= s) {
          w[pos / 8 | 0] = lst;
          e = s;
        }
        pos = wfblk(w, pos + 1, dat.subarray(i2, e));
      }
      st.i = s;
    }
    return slc(o, 0, pre + shft(pos) + post);
  };
  var crct = function () {
    var t = new Int32Array(256);
    for (var i2 = 0; i2 < 256; ++i2) {
      var c = i2,
        k = 9;
      while (--k) c = (c & 1 && -306674912) ^ c >>> 1;
      t[i2] = c;
    }
    return t;
  }();
  var crc = function crc() {
    var c = -1;
    return {
      p: function p(d) {
        var cr = c;
        for (var i2 = 0; i2 < d.length; ++i2) cr = crct[cr & 255 ^ d[i2]] ^ cr >>> 8;
        c = cr;
      },
      d: function d() {
        return ~c;
      }
    };
  };
  var dopt = function dopt(dat, opt, pre, post, st) {
    if (!st) {
      st = {
        l: 1
      };
      if (opt.dictionary) {
        var dict = opt.dictionary.subarray(-32768);
        var newDat = new u8(dict.length + dat.length);
        newDat.set(dict);
        newDat.set(dat, dict.length);
        dat = newDat;
        st.w = dict.length;
      }
    }
    return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
  };
  var mrg = function mrg(a, b) {
    var o = {};
    for (var k in a) o[k] = a[k];
    for (var k in b) o[k] = b[k];
    return o;
  };
  var b2 = function b2(d, b) {
    return d[b] | d[b + 1] << 8;
  };
  var b4 = function b4(d, b) {
    return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
  };
  var b8 = function b8(d, b) {
    return b4(d, b) + b4(d, b + 4) * 4294967296;
  };
  var wbytes = function wbytes(d, b, v) {
    for (; v; ++b) d[b] = v, v >>>= 8;
  };
  var wbytes8 = function wbytes8(d, b, v) {
    for (; v; ++b) v -= d[b] = v % 256, v /= 256;
  };
  function deflateSync(data, opts) {
    return dopt(data, opts || {}, 0, 0);
  }
  function inflateSync(data, opts) {
    return inflt(data, {
      i: 2
    }, opts && opts.out, opts && opts.dictionary);
  }
  var _fltn = function fltn(d, p, t, o) {
    for (var k in d) {
      var val = d[k],
        n = p + k,
        op = o;
      if (Array.isArray(val)) op = mrg(o, val[1]), val = val[0];
      if (ArrayBuffer.isView(val)) t[n] = [val, op];else {
        t[n += "/"] = [new u8(0), op];
        _fltn(val, n, t, o);
      }
    }
  };
  var te = typeof TextEncoder != "undefined" && new TextEncoder();
  var td = typeof TextDecoder != "undefined" && new TextDecoder();
  var tds = 0;
  try {
    td.decode(et, {
      stream: true
    });
    tds = 1;
  } catch (e) {}
  var dutf8 = function dutf8(d) {
    for (var r = "", i2 = 0;;) {
      var c = d[i2++];
      var eb = (c > 127) + (c > 223) + (c > 239);
      if (i2 + eb > d.length) return {
        s: r,
        r: slc(d, i2 - 1)
      };
      if (!eb) r += String.fromCharCode(c);else if (eb == 3) {
        c = ((c & 15) << 18 | (d[i2++] & 63) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
      } else if (eb & 1) r += String.fromCharCode((c & 31) << 6 | d[i2++] & 63);else r += String.fromCharCode((c & 15) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63);
    }
  };
  function strToU8(str, latin1) {
    if (latin1) {
      var ar_1 = new u8(str.length);
      for (var i2 = 0; i2 < str.length; ++i2) ar_1[i2] = str.charCodeAt(i2);
      return ar_1;
    }
    if (te) return te.encode(str);
    var l = str.length;
    var ar = new u8(str.length + (str.length >> 1));
    var ai = 0;
    var w = function w(v) {
      ar[ai++] = v;
    };
    for (var i2 = 0; i2 < l; ++i2) {
      if (ai + 5 > ar.length) {
        var n = new u8(ai + 8 + (l - i2 << 1));
        n.set(ar);
        ar = n;
      }
      var c = str.charCodeAt(i2);
      if (c < 128 || latin1) w(c);else if (c < 2048) w(192 | c >> 6), w(128 | c & 63);else if (c > 55295 && c < 57344) c = 65536 + ((c & 1023) << 10) | str.charCodeAt(++i2) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);else w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
    }
    return slc(ar, 0, ai);
  }
  function strFromU8(dat, latin1) {
    if (latin1) {
      var r = "";
      for (var i2 = 0; i2 < dat.length; i2 += 16384) r += String.fromCharCode.apply(null, dat.subarray(i2, i2 + 16384));
      return r;
    } else if (td) {
      return td.decode(dat);
    } else {
      var _a2 = dutf8(dat),
        s = _a2.s,
        r = _a2.r;
      if (r.length) _err(8);
      return s;
    }
  }
  var slzh = function slzh(d, b) {
    return b + 30 + b2(d, b + 26) + b2(d, b + 28);
  };
  var dzs = function dzs(d, u, c) {
    return u ? strFromU8(d) : c ? c(d) : strFromU8(d, true);
  };
  var rzd = function rzd(e) {
    return new Date((e >> 25) + 1980, (e >> 21 & 15) - 1, e >> 16 & 31, e >> 11 & 31, e >> 5 & 63, (e & 31) << 1);
  };
  var zh = function zh(d, b, c) {
    var fnl = b2(d, b + 28),
      efl = b2(d, b + 30),
      fn = dzs(d.subarray(b + 46, b + 46 + fnl), b2(d, b + 8) & 2048, c),
      es = b + 46 + fnl;
    var _a2 = z64hs(d, es, efl, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)),
      sc = _a2[0],
      su = _a2[1],
      off = _a2[2];
    return [b2(d, b + 10), rzd(b4(d, b + 12)), sc, su, fn, es + efl + b2(d, b + 32), b4(d, b + 38), off];
  };
  var z64hs = function z64hs(d, b, l, sc, su, off) {
    var nsc = sc == 4294967295,
      nsu = su == 4294967295,
      noff = off == 4294967295,
      e = b + l;
    var nf = nsc + nsu + noff;
    if (nf) {
      for (; b + 4 < e; b += 4 + b2(d, b + 2)) {
        if (b2(d, b) == 1) {
          return [nsc ? b8(d, b + 4 + 8 * nsu) : sc, nsu ? b8(d, b + 4) : su, noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off, 1];
        }
      }
    }
    return [sc, su, off, 0];
  };
  var exfl = function exfl(ex) {
    var le = 0;
    if (ex) {
      for (var k in ex) {
        var l = ex[k].length;
        le += l + 4;
      }
    }
    if (le > 65535) _err(9);
    return le;
  };
  var z64es = function z64es(su, sc, lh) {
    return Math.max(su, sc, lh) > 4294967295 ? lh < 0 ? 20 : 28 : 0;
  };
  var wzh = function wzh(d, b, f, fn, u, c, ce, co) {
    var fl2 = fn.length,
      col = co && co.length;
    var ex = f.extra,
      su = f.size;
    if (ex && ex[1]) _err(9);
    wbytes(d, b, ce >= 0 ? 33639248 : 67324752), b += 4;
    if (ce >= 0) d[b++] = 20, d[b++] = f.os;
    d[b] = 20, b += 2;
    d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
    d[b++] = f.compression, d[b++] = f.compression >> 8;
    var dt = new Date(f.mtime == null ? Date.now() : f.mtime),
      y = dt.getFullYear() - 1980;
    if (y < 0 || y > 119) _err(10);
    wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
    if (c >= 0) {
      var z64s = z64es(su, c, ce);
      if (z64s) {
        var z64e = new u8(z64s - 4);
        ex = mrg(ex || {}, {
          1: z64e
        });
        wbytes8(z64e, 0, su);
        wbytes8(z64e, 8, c);
        if (ce >= 0) {
          wbytes8(z64e, 16, ce);
          ce = 4294967295;
        }
        su = c = 4294967295;
      }
      wbytes(d, b, f.crc);
      wbytes(d, b + 4, c);
      wbytes(d, b + 8, su);
    }
    wbytes(d, b + 12, fl2);
    wbytes(d, b + 14, exfl(ex)), b += 16;
    if (ce >= 0) {
      wbytes(d, b, col);
      wbytes(d, b + 6, f.attrs);
      wbytes(d, b + 10, ce), b += 14;
    }
    d.set(fn, b);
    b += fl2;
    for (var k in ex) {
      var exf = ex[k],
        l = exf.length;
      wbytes(d, b, +k);
      wbytes(d, b + 2, l);
      d.set(exf, b + 4), b += 4 + l;
    }
    if (col) d.set(co, b), b += col;
    return b;
  };
  var zfl = function zfl(c, e) {
    return c > 65535 || e > 4294967295 ? 98 : 22;
  };
  var wzf = function wzf(o, b, p, c, d, e) {
    if (c > 65535 || e > 4294967295) {
      wbytes(o, b, 101075792);
      o[b + 4] = 44;
      o[b + 12] = o[b + 14] = 45;
      wbytes8(o, b + 24, c);
      wbytes8(o, b + 32, c);
      wbytes8(o, b + 40, d);
      wbytes8(o, b + 48, e);
      wbytes(o, b + 56, 117853008);
      wbytes8(o, b + 64, b + p);
      o[b + 72] = 1;
      c = 65535, d = e = 4294967295, b += 76;
    }
    wbytes(o, b, 101010256);
    wbytes(o, b + 8, c);
    wbytes(o, b + 10, c);
    wbytes(o, b + 12, d);
    wbytes(o, b + 16, e);
  };
  function zipSync(data, opts) {
    if (!opts) opts = {};
    var r = Object.create(null);
    var files = [];
    _fltn(data, "", r, opts);
    var o = 0;
    var tot = 0;
    for (var fn in r) {
      var _a2 = r[fn],
        file = _a2[0],
        p = _a2[1];
      var compression = p.level == 0 ? 0 : 8;
      var f = strToU8(fn),
        s = f.length;
      var com = p.comment,
        m = com && strToU8(com),
        ms = m ? m.length : 0;
      var exl = exfl(p.extra);
      if (s > 65535) _err(11);
      if (ms > 65535) _err(15);
      var d = compression ? deflateSync(file, p) : file,
        l = d.length;
      var c = crc();
      c.p(file);
      files.push(mrg(p, {
        size: file.length,
        crc: c.d(),
        c: d,
        f: f,
        m: m,
        u: s != fn.length || m && com.length != ms,
        o: o,
        compression: compression
      }));
      var linc = 30 + s + exl + z64es(file.length, l, -1) + l;
      tot += linc + 46 + s + exl + z64es(file.length, l, o) + ms;
      o += linc;
    }
    var out = new u8(tot + zfl(files.length, o)),
      oe = o,
      cdl = tot - o;
    for (var i2 = 0; i2 < files.length; ++i2) {
      var f = files[i2];
      out.set(f.c, wzh(out, f.o, f, f.f, f.u, f.c.length, -1));
      o = wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m);
    }
    wzf(out, o, 0, files.length, cdl, oe);
    return out;
  }
  function unzipSync(data, opts) {
    var files = Object.create(null);
    var l = data.length;
    var e = l - 22;
    for (; b4(data, e) != 101010256; --e) {
      if (e < 0 || l - e > 65558) _err(13);
    }
    ;
    var c = b2(data, e + 8);
    var o = b4(data, e + 16);
    if (b4(data, e - 20) == 117853008) {
      var ze = b8(data, e - 12);
      if (b4(data, ze) == 101075792) {
        c = b4(data, ze + 32);
        o = b8(data, ze + 48);
      }
    }
    if (!c) return files;
    var fltr = opts && opts.filter;
    var fnd = opts && opts.filenameDecoder;
    for (var i2 = 0; i2 < c; ++i2) {
      var _a2 = zh(data, o, fnd),
        c_1 = _a2[0],
        mtm = _a2[1],
        sc = _a2[2],
        su = _a2[3],
        fn = _a2[4],
        no = _a2[5],
        ea = _a2[6],
        off = _a2[7],
        b = slzh(data, off);
      o = no;
      if (o > l || b + sc > l || c_1 == 8 && su > sc * 1032) _err(13);
      if (!fltr || fltr({
        name: fn,
        compression: c_1,
        mtime: mtm,
        attrs: ea,
        size: sc,
        originalSize: su
      })) {
        if (!c_1) files[fn] = slc(data, b, b + sc);else if (c_1 == 8) files[fn] = inflateSync(data.subarray(b, b + sc), {
          out: new u8(su)
        });else _err(14, "unknown compression type " + c_1);
      }
    }
    return files;
  }
  var Row = function Row(items) {
    return {
      t: "Row",
      items: items || []
    };
  };
  var Size = function Size(body, factor) {
    return {
      t: "Size",
      body: body,
      factor: factor
    };
  };
  var SIZES = {
    tiny: 0.5,
    scriptsize: 0.7,
    small: 0.85,
    large: 1.2,
    Large: 1.44,
    LARGE: 1.73,
    huge: 2.07,
    Huge: 2.49
  };
  var is = function is(n) {
    for (var _len = arguments.length, types = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
      types[_key - 1] = arguments[_key];
    }
    return !!n && types.indexOf(n.t) >= 0;
  };
  function simplify(n) {
    while (is(n, "Row") && n.items.length === 1) n = n.items[0];
    return n;
  }
  var asRow = function asRow(n) {
    return !n ? Row() : is(n, "Row") ? n : Row([n]);
  };
  var EqError = function (_Error) {
    "use strict";

    function EqError(key) {
      var _this;
      _classCallCheck(this, EqError);
      for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) {
        args[_key2 - 1] = arguments[_key2];
      }
      _this = _callSuper(this, EqError, [key + (args.length ? ": " + args.join(", ") : "")]);
      _this.name = "EqError";
      _this.key = key;
      _this.args = args;
      _this.isEq = true;
      return _this;
    }
    _inherits(EqError, _Error);
    return _createClass(EqError);
  }(_wrapNativeSuper(Error));
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function toBase64(d) {
    var out = [];
    for (var i2 = 0; i2 < d.length; i2 += 3) {
      var n = d[i2] << 16 | (d[i2 + 1] || 0) << 8 | (d[i2 + 2] || 0);
      out.push(B64[n >> 18], B64[n >> 12 & 63], i2 + 1 < d.length ? B64[n >> 6 & 63] : "=", i2 + 2 < d.length ? B64[n & 63] : "=");
    }
    return out.join("");
  }
  function fromBase64(s) {
    s = s.replace(/[^A-Za-z0-9+/]/g, "");
    var out = new Uint8Array(Math.floor(s.length * 3 / 4));
    var n = 0,
      bits2 = 0,
      k = 0;
    for (var i2 = 0; i2 < s.length; i2++) {
      n = (n << 6 | B64.indexOf(s[i2])) & 16777215;
      bits2 += 6;
      if (bits2 >= 8) {
        bits2 -= 8;
        out[k++] = n >> bits2 & 255;
      }
    }
    return out;
  }
  function decode(s) {
    return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|&(#x[0-9a-fA-F]+|#\d+|\w+);/g, function (m, cdata, e) {
      if (cdata !== void 0) return cdata;
      if (!e) return "";
      if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1));
      return {
        amp: "&",
        lt: "<",
        gt: ">",
        quot: '"',
        apos: "'"
      }[e] || m;
    });
  }
  var encode = function encode(s) {
    return s.replace(/[&<>"]/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;"
      }[c];
    }).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
  };
  var TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([^\s\/>]+)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>/g;
  function parse(source2) {
    var holder = {
        name: "",
        attrs: [],
        kids: []
      },
      stack = [holder];
    var head = "",
      pos = 0,
      m;
    var text2 = function text2(s) {
      if (!s) return;
      var top = stack[stack.length - 1];
      if (stack.length === 1) {
        if (!holder.kids.length) head += s;
      } else top.kids.push(s);
    };
    TAG.lastIndex = 0;
    var _loop = function _loop() {
        text2(source2.slice(pos, m.index));
        pos = TAG.lastIndex;
        if (!m[2]) {
          text2(m[0]);
          return 0;
        }
        if (m[1]) {
          if (stack.length < 2 || stack.pop().name !== m[2]) throw new Error("XML: " + m[0]);
          return 0;
        }
        var attrs = [];
        m[3].replace(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, function (_, n, q, a, b) {
          attrs.push([n, a === void 0 ? b.replace(/"/g, "&quot;") : a]);
          return "";
        });
        var e = {
          name: m[2],
          attrs: attrs,
          kids: []
        };
        stack[stack.length - 1].kids.push(e);
        if (!m[4]) stack.push(e);
      },
      _ret;
    while (m = TAG.exec(source2)) {
      _ret = _loop();
      if (_ret === 0) continue;
    }
    if (stack.length !== 1 || !holder.kids.length) throw new Error("XML");
    return {
      head: head,
      root: holder.kids[0]
    };
  }
  function serialize(e) {
    if (typeof e === "string") return e;
    var s = "<" + e.name;
    e.attrs.forEach(function (_ref) {
      var _ref2 = _slicedToArray(_ref, 2),
        n = _ref2[0],
        v = _ref2[1];
      s += " " + n + '="' + v + '"';
    });
    return e.kids.length ? s + ">" + e.kids.map(serialize).join("") + "</" + e.name + ">" : s + "/>";
  }
  var fragment = function fragment(s) {
    return parse(s).root;
  };
  var fragments = function fragments(s) {
    return parse("<x>" + s + "</x>").root.kids;
  };
  var attr = function attr(e, name) {
    var a = e.attrs.filter(function (x2) {
      return x2[0] === name;
    })[0];
    return a ? decode(a[1]) : null;
  };
  var elems = function elems(e) {
    return e.kids.filter(function (k) {
      return typeof k !== "string";
    });
  };
  var child = function child(e, name) {
    return elems(e).filter(function (k) {
      return k.name === name;
    })[0] || null;
  };
  var _textOf = function textOf(e) {
    return typeof e === "string" ? decode(e) : e.kids.map(_textOf).join("");
  };
  function find(e, names2, out) {
    var found = out || [],
      list = typeof names2 === "string" ? [names2] : names2;
    elems(e).forEach(function (k) {
      if (list.indexOf(k.name) >= 0) found.push(k);
      find(k, list, found);
    });
    return found;
  }
  var core = null;
  var use = function use(loaded) {
    core = loaded;
  };
  function call(op, request) {
    try {
      return core.call(op, request);
    } catch (e) {
      if (!e.isEq) throw e;
      var own = e.arg === null || e.arg === void 0 ? new EqError(e.key) : new EqError(e.key, e.arg);
      own.position = e.position;
      throw own;
    }
  }
  var fromLatex = function fromLatex(latex) {
    return call("fromLatex", {
      latex: latex
    });
  };
  var toLatex = function toLatex(tree) {
    return call("toLatex", {
      tree: tree
    });
  };
  var fromMathml = function fromMathml(xml) {
    return call("fromMathml", {
      xml: xml
    });
  };
  var looksLikeMathml = function looksLikeMathml(s) {
    return /^\s*(<\?xml[^>]*>\s*)?<(\w+:)?math[\s>]/.test(s);
  };
  var toMathml = function toMathml(tree) {
    return call("toMathml", {
      tree: tree,
      display: true
    });
  };
  var toAsciiMath = function toAsciiMath(tree) {
    return call("toAsciimath", {
      tree: tree
    });
  };
  var readEquationFile = function readEquationFile(data) {
    return call("readFile", {
      data: toBase64(data)
    });
  };
  var parseOle = readEquationFile;
  var writeOle = function writeOle(tree, inline, size) {
    return fromBase64(call("toOle", {
      tree: tree,
      inline: !!inline,
      size: size || 12
    }));
  };
  var omml = function omml(look2) {
    return {
      font: look2 && look2.font || void 0,
      size: look2 && look2.size || void 0,
      colour: look2 && look2.color || void 0
    };
  };
  var toOmml = function toOmml(tree, look2) {
    return call("toOmml", Object.assign({
      tree: tree
    }, omml(look2)));
  };
  var fromOmml = function fromOmml(math, text2) {
    return call("fromOmml", {
      xml: serialize(math),
      around: text2 || void 0
    });
  };
  function restyleOmml(math, look2) {
    math.kids = fragment(call("restyleOmml", Object.assign({
      xml: serialize(math)
    }, omml(look2)))).kids;
  }
  var setStyle = function setStyle(tree, style) {
    return call("setStyle", {
      tree: tree,
      style: style
    });
  };
  var hasStyle = function hasStyle(tree, style) {
    return call("hasStyle", {
      tree: tree,
      style: style
    });
  };
  function dress(tree, look2) {
    var _ref3 = look2 || {},
      letters2 = _ref3.letters,
      sup = _ref3.sup,
      sub = _ref3.sub;
    return letters2 || sup || sub ? call("dress", {
      tree: tree,
      letters: letters2,
      sup: sup,
      sub: sub
    }) : tree;
  }
  function coloured(tree, look2, over) {
    var colour = look2 && look2.color,
      n = simplify(tree);
    if (!colour || is(n, "Color") && !over) return tree;
    return Row([{
      t: "Color",
      body: is(n, "Color") ? n.body : asRow(tree),
      colour: colour
    }]);
  }
  var names = null;
  function commands() {
    if (!names) names = call("commands", {});
    return names;
  }
  var FONTS = {
    "Latin Modern Math": "latinmodern-math.otf",
    "STIX Two Math": "STIX2Math.otf",
    "TeX Gyre Termes Math": "texgyretermes-math.otf",
    "TeX Gyre Pagella Math": "texgyrepagella-math.otf",
    "TeX Gyre Schola Math": "texgyreschola-math.otf",
    "TeX Gyre Bonum Math": "texgyrebonum-math.otf"
  };
  var PICTURE_FONT = "Latin Modern Math";
  var COMPLETE_FONT = "STIX Two Math";
  var ready = {};
  function loadFont(name, bytes) {
    ready[name] = core.loadFont(name, bytes);
    return ready[name];
  }
  var hasFont = function hasFont(name) {
    return !!ready[name];
  };
  function typeset(tree, size, display, look2, wanted) {
    var font = look2 && hasFont(look2.font) ? look2.font : PICTURE_FONT;
    var drawn = function drawn(name) {
      return call("picture", Object.assign({
        tree: tree,
        font: name,
        size: size,
        display: !!display,
        colour: look2 && look2.color || void 0
      }, wanted));
    };
    var p = drawn(font);
    return p.missing && hasFont(COMPLETE_FONT) ? drawn(COMPLETE_FONT) : p;
  }
  var WRAPS = [["[tex]", "[/tex]"], ["[latex]", "[/latex]"], ["$$", "$$"], ["\\[", "\\]"], ["\\(", "\\)"], ["$", "$"]];
  var MARKS = {
    dollar: [["$", "$"], ["\\[", "\\]"]],
    dollars: [["$", "$"], ["$$", "$$"]],
    paren: [["\\(", "\\)"], ["\\[", "\\]"]],
    tex: [["[tex]", "[/tex]"], ["[tex]", "[/tex]"]]
  };
  function wrap(latex, marks2, display) {
    var _MARKS = _slicedToArray(MARKS[marks2 || "dollar"][display ? 1 : 0], 2),
      a = _MARKS[0],
      b = _MARKS[1];
    return a + latex + b;
  }
  var OWN_LINE = /^(\$\$|\\\[|\[tex|\[latex)/i;
  var MARKED = /\[(tex|latex)\][\s\S]+?\[\/\1\]|\$\$[^$]+\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:[^\s$\\]|\\\S)(?:(?:[^$\\]|\\[\s\S])*(?:[^\s$\\]|\\\S))?\$(?![0-9])/gi;
  function remark(text2, marks2) {
    var done = 0;
    var out = text2.replace(MARKED, function (m) {
      var s = wrap(unwrap(m).trim(), marks2, /^(\$\$|\\\[)/.test(m));
      if (s !== m) done++;
      return s;
    });
    return {
      text: out,
      done: done
    };
  }
  function unwrap(src) {
    var s = src.trim();
    var _iterator = _createForOfIteratorHelper(WRAPS),
      _step;
    try {
      for (_iterator.s(); !(_step = _iterator.n()).done;) {
        var _step$value = _slicedToArray(_step.value, 2),
          a = _step$value[0],
          b = _step$value[1];
        if (s.length >= a.length + b.length && s.slice(0, a.length).toLowerCase() === a && s.slice(-b.length).toLowerCase() === b) {
          return s.slice(a.length, -b.length);
        }
      }
    } catch (err) {
      _iterator.e(err);
    } finally {
      _iterator.f();
    }
    return s;
  }
  var roman = function roman(s) {
    var v = {
        I: 1,
        V: 5,
        X: 10,
        L: 50,
        C: 100,
        D: 500,
        M: 1e3
      },
      d = s.toUpperCase().split("").map(function (c) {
        return v[c];
      });
    return d.reduce(function (sum, x2, i2) {
      return sum + (x2 < d[i2 + 1] ? -x2 : x2);
    }, 0);
  };
  var letter = function letter(n) {
    return String.fromCharCode(64 + n);
  };
  function headingValue(h) {
    if (h.list) return h.letters && h.heading === 1 ? letter(h.list) : h.list;
    var text2 = h.text || "";
    if (h.heading === 1) {
      var m2 = /^\s*(?:bab|chapter|bagian|part)\s+(?:(\d{1,3})|([IVXLC]+))(?![A-Za-z0-9])/i.exec(text2) || /^\s*(\d{1,2})(?=[.\s:)])/.exec(text2);
      if (m2) return m2[1] ? +m2[1] : roman(m2[2]);
      m2 = /^\s*(?:lampiran|appendix)\s+([A-Z])(?![A-Za-z0-9])/i.exec(text2);
      return m2 ? m2[1].toUpperCase() : null;
    }
    var m = /^\s*(?:(?:\d{1,3}|[IVXLC]+)\.)?(\d{1,2})(?=[.\s:)])/.exec(text2) || /^\s*([A-Z])[.)]/.exec(text2);
    return m ? /\d/.test(m[1]) ? +m[1] : m[1].charCodeAt(0) - 64 : null;
  }
  function countNumbers(events, by, separator) {
    var values = events.map(function (e) {
      return e.heading ? headingValue(e) : null;
    });
    var numbered = [0, 1, 2].map(function (l) {
      return events.some(function (e, i2) {
        return e.heading === l && values[i2] !== null;
      });
    });
    var level = function level() {
      return {
        shown: 0,
        raw: 0,
        shift: 0,
        set: null,
        seen: false
      };
    };
    var chapter = level(),
      section = level(),
      key = null,
      n = 0;
    var enter = function enter(at, value2) {
      at.raw = value2 === null ? at.raw + 1 : value2;
      if (at.set !== null) at.shift = typeof at.raw === "number" && typeof at.set === "number" ? at.set - at.raw : 0;
      at.shown = at.set !== null ? at.set : typeof at.raw === "number" ? at.raw + at.shift : at.raw;
      at.set = null;
      at.seen = true;
    };
    var put = function put(at, value2) {
      at.shift = typeof at.raw === "number" && typeof value2 === "number" ? value2 - at.raw : 0;
      at.shown = at.set = value2;
    };
    var numbers = [];
    events.forEach(function (e, i2) {
      if (e.heading) {
        if (values[i2] === null && numbered[e.heading]) return;
        if (e.heading === 1) {
          var keep = section.set;
          enter(chapter, values[i2]);
          section = level();
          if (keep !== null) put(section, keep);
        } else enter(section, values[i2]);
      } else if (e.set) {
        if (e.chapter !== null) put(chapter, e.chapter);
        if (e.section !== null) put(section, e.section);
      } else {
        if (chapter.seen) chapter.set = null;
        if (section.seen) section.set = null;
        var prefix = (by ? chapter.shown + separator : "") + (by > 1 ? section.shown + separator : "");
        var restart = key !== null && prefix !== key;
        var start2 = e.start > 1 ? e.start : 0;
        n = start2 || (restart ? 1 : n + 1);
        key = prefix;
        numbers.push({
          prefix: prefix,
          restart: restart,
          n: n,
          start: start2
        });
      }
    });
    return {
      numbers: numbers,
      chapters: events.some(function (e) {
        return e.heading === 1 || e.set && e.chapter !== null;
      }),
      sections: events.some(function (e) {
        return e.heading === 2 || e.set && e.section !== null;
      })
    };
  }
  function demand(events, format) {
    var _countNumbers = countNumbers(events, format.by, format.separator),
      chapters = _countNumbers.chapters,
      sections = _countNumbers.sections;
    if (format.by && !chapters) throw new EqError("err.nochapters");
    if (format.by > 1 && !sections) throw new EqError("err.nosections");
  }
  var pointName = function pointName(chapter, section) {
    return "EqSet_" + (chapter === null ? "x" : chapter) + "_" + (section === null ? "x" : section) + "_" + Math.floor(Math.random() * 2147483647).toString(36);
  };
  function readPoint(name) {
    var m = /^EqSet_(x|\d{1,6}|[A-Za-z])_(x|\d{1,6}|[A-Za-z])_/.exec(name || ""),
      value2 = function value2(s) {
        return s === "x" ? null : /^\d+$/.test(s) ? +s : s;
      };
    return m && {
      set: true,
      chapter: value2(m[1]),
      section: value2(m[2])
    };
  }
  function readPrefix(prefix) {
    var m = /^(?:\d+|[A-Z])([.\-])(?:(?:\d+|[A-Z])[.\-])?$/.exec(prefix || "");
    return m ? {
      by: prefix.split(m[1]).length - 1,
      separator: m[1]
    } : {
      by: 0,
      separator: "."
    };
  }
  var OFFICE_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  var PKG_REL = "http://schemas.openxmlformats.org/package/2006/relationships";
  var NS = {
    w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    m: "http://schemas.openxmlformats.org/officeDocument/2006/math",
    r: OFFICE_REL,
    v: "urn:schemas-microsoft-com:vml",
    o: "urn:schemas-microsoft-com:office:office"
  };
  var SEQUENCE = "Equation";
  var Package = function () {
    "use strict";

    function Package() {
      _classCallCheck(this, Package);
      this.docs = {};
      this.counter = 0;
    }
    return _createClass(Package, [{
      key: "xml",
      value: function xml(name) {
        if (!this.docs[name]) {
          var s = this.text(name);
          if (s === null) return null;
          this.docs[name] = parse(s);
        }
        return this.docs[name];
      }
    }, {
      key: "root",
      value: function root(name) {
        var d = this.xml(name);
        return d && d.root;
      }
    }, {
      key: "relsName",
      value: function relsName(part) {
        return part.replace(/([^/]+)$/, "_rels/$1.rels");
      }
    }, {
      key: "target",
      value: function target(part, id) {
        var rels = this.root(this.relsName(part));
        var rel = rels && elems(rels).filter(function (r) {
          return attr(r, "Id") === id;
        })[0];
        if (!rel || attr(rel, "TargetMode") === "External") return null;
        var t = attr(rel, "Target");
        if (t[0] === "/") return t.slice(1);
        var path = part.split("/").slice(0, -1);
        t.split("/").forEach(function (p) {
          if (p === "..") path.pop();else if (p !== ".") path.push(p);
        });
        return path.join("/");
      }
    }, {
      key: "stories",
      value: function stories() {
        return this.names().filter(function (n) {
          return /^word\/(document\d*|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n);
        });
      }
    }]);
  }();
  var LARGEST = 256 << 20;
  var ZipPackage = function (_Package) {
    "use strict";

    function ZipPackage(data) {
      var _this2;
      var largest = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : LARGEST;
      _classCallCheck(this, ZipPackage);
      _this2 = _callSuper(this, ZipPackage);
      var names2 = [];
      var total = 0;
      try {
        _this2.files = unzipSync(data, {
          filter: function filter(f) {
            names2.push([f.name, f.originalSize]);
            return (total += Math.max(f.size, f.originalSize)) <= largest;
          }
        });
      } catch (e) {
        throw new EqError("err.notdocx");
      }
      if (total > largest) throw new EqError("err.bigdocx");
      if (names2.some(function (_ref4) {
        var _ref5 = _slicedToArray(_ref4, 2),
          name = _ref5[0],
          size = _ref5[1];
        return (_this2.files[name] || "").length !== size;
      })) throw new EqError("err.notdocx");
      if (!_this2.files["[Content_Types].xml"] || !_this2.stories().length) throw new EqError("err.notdocx");
      return _this2;
    }
    _inherits(ZipPackage, _Package);
    return _createClass(ZipPackage, [{
      key: "names",
      value: function names() {
        return Object.keys(this.files);
      }
    }, {
      key: "text",
      value: function text(name) {
        return this.files[name] ? strFromU8(this.files[name]).replace(/^\ufeff/, "") : null;
      }
    }, {
      key: "bytes",
      value: function bytes(name) {
        return this.files[name] || null;
      }
    }, {
      key: "add",
      value: function add(part, folder, base, ext, type, data, relType) {
        var name;
        do {
          name = "word/" + folder + "/" + base + ++this.counter + "." + ext;
        } while (this.files[name]);
        this.files[name] = data;
        var types = this.root("[Content_Types].xml");
        if (!elems(types).some(function (t) {
          return t.name === "Default" && attr(t, "Extension").toLowerCase() === ext;
        })) {
          types.kids.unshift(fragment('<Default Extension="' + ext + '" ContentType="' + type + '"/>'));
        }
        var rels = this.relsName(part);
        if (!this.xml(rels)) {
          this.docs[rels] = parse('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="' + PKG_REL + '"></Relationships>');
        }
        var root = this.root(rels),
          used2 = {};
        elems(root).forEach(function (r) {
          used2[attr(r, "Id")] = true;
        });
        var id;
        do {
          id = "rIdEq" + ++this.counter;
        } while (used2[id]);
        root.kids.push(fragment('<Relationship Id="' + id + '" Type="' + OFFICE_REL + "/" + relType + '" Target="' + name.slice(5) + '"/>'));
        return id;
      }
    }, {
      key: "prune",
      value: function prune(part, ids) {
        var _this3 = this;
        var rels = this.root(this.relsName(part));
        if (!rels || !ids.length) return;
        var xml = serialize(this.root(part));
        ids.forEach(function (id) {
          if (xml.indexOf('"' + id + '"') >= 0) return;
          var file = _this3.target(part, id);
          rels.kids = rels.kids.filter(function (r) {
            return typeof r === "string" || attr(r, "Id") !== id;
          });
          var shared = !file || _this3.names().some(function (n) {
            return /\.rels$/.test(n) && elems(_this3.root(n)).some(function (r) {
              return attr(r, "Target").split("/").pop() === file.split("/").pop();
            });
          });
          if (!shared) {
            delete _this3.files[file];
            var types = _this3.root("[Content_Types].xml");
            types.kids = types.kids.filter(function (t) {
              return typeof t === "string" || attr(t, "PartName") !== "/" + file;
            });
          }
        });
      }
    }, {
      key: "save",
      value: function save() {
        var _this4 = this;
        Object.keys(this.docs).forEach(function (n) {
          _this4.files[n] = strToU8(_this4.docs[n].head + serialize(_this4.docs[n].root));
        });
        var out = {
          "[Content_Types].xml": this.files["[Content_Types].xml"]
        };
        this.names().forEach(function (n) {
          if (n.slice(-1) !== "/") out[n] = _this4.files[n];
        });
        return zipSync(out, {
          level: 6
        });
      }
    }]);
  }(Package);
  var FlatPackage = function (_Package2) {
    "use strict";

    function FlatPackage(source2) {
      var _this5;
      _classCallCheck(this, FlatPackage);
      _this5 = _callSuper(this, FlatPackage);
      _this5.parts = {};
      elems(parse(source2.replace(/^\ufeff/, "")).root).forEach(function (p) {
        _this5.parts[attr(p, "pkg:name").replace(/^\//, "")] = p;
      });
      return _this5;
    }
    _inherits(FlatPackage, _Package2);
    return _createClass(FlatPackage, [{
      key: "names",
      value: function names() {
        return Object.keys(this.parts);
      }
    }, {
      key: "text",
      value: function text() {
        return null;
      }
    }, {
      key: "xml",
      value: function xml(name) {
        var data = this.parts[name] && child(this.parts[name], "pkg:xmlData");
        return data ? {
          head: "",
          root: elems(data)[0]
        } : null;
      }
    }, {
      key: "bytes",
      value: function bytes(name) {
        var data = this.parts[name] && child(this.parts[name], "pkg:binaryData");
        return data ? fromBase64(_textOf(data)) : null;
      }
    }]);
  }(Package);
  function flatDocument(body, objects) {
    var xmlns = Object.keys(NS).map(function (k) {
      return " xmlns:" + k + '="' + NS[k] + '"';
    }).join("");
    var part = function part(name, type, xml) {
      return '<pkg:part pkg:name="' + name + '" pkg:contentType="' + type + '"><pkg:xmlData>' + xml + "</pkg:xmlData></pkg:part>";
    };
    var rel = function rel(id, type, target) {
      return '<Relationship Id="' + id + '" Type="' + OFFICE_REL + "/" + type + '" Target="' + target + '"/>';
    };
    var bin = function bin(name, type, data) {
      return '<pkg:part pkg:name="' + name + '" pkg:contentType="' + type + '" pkg:compression="store"><pkg:binaryData>' + toBase64(data) + "</pkg:binaryData></pkg:part>";
    };
    var relType = "application/vnd.openxmlformats-package.relationships+xml";
    var rels = "",
      files = "";
    (objects || []).forEach(function (o, i2) {
      var n = i2 + 1;
      rels += rel("rIdOle" + n, "oleObject", "embeddings/oleObject" + n + ".bin") + rel("rIdImg" + n, "image", "media/image" + n + ".wmf");
      files += bin("/word/embeddings/oleObject" + n + ".bin", "application/vnd.openxmlformats-officedocument.oleObject", o.ole) + bin("/word/media/image" + n + ".wmf", "image/x-wmf", o.wmf);
    });
    return '<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">' + part("/_rels/.rels", relType, '<Relationships xmlns="' + PKG_REL + '">' + rel("rId1", "officeDocument", "word/document.xml") + "</Relationships>") + (rels ? part("/word/_rels/document.xml.rels", relType, '<Relationships xmlns="' + PKG_REL + '">' + rels + "</Relationships>") : "") + part("/word/document.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml", "<w:document" + xmlns + "><w:body>" + body + "</w:body></w:document>") + files + "</pkg:package>";
  }
  function walk(e, visit, above, skip) {
    var chain = (above || []).concat([e]);
    elems(e).forEach(function (k) {
      if (k.name === skip) return;
      visit(k, e, chain);
      walk(k, visit, chain, skip);
    });
  }
  var COPY = "mc:Fallback";
  function replace(parent, old, news) {
    var _parent$kids;
    var i2 = parent.kids.indexOf(old);
    (_parent$kids = parent.kids).splice.apply(_parent$kids, [i2, 1].concat(_toConsumableArray(news)));
  }
  function objectBytes(pkg, part, object) {
    var ole = find(object, "o:OLEObject")[0];
    if (!ole || !/^(Equation|MathType)/i.test(attr(ole, "ProgID") || "")) return null;
    var file = pkg.target(part, attr(ole, "r:id"));
    return file && pkg.bytes(file) || null;
  }
  var MADE_BY_LIBREOFFICE = /^mtmath:(?:\S* \S* ([0-9A-F]{6}))?[^\n]*\n([^]+)$/i;
  var LARGEST_PICTURE = 8 << 20;
  var PICTURES = ["v:imagedata", "a:blip", "asvg:svgBlip"];
  var pictureId = function pictureId(e) {
    return attr(e, "r:id") || attr(e, "r:embed");
  };
  function keptInPicture(pkg, part, e) {
    var _iterator2 = _createForOfIteratorHelper(find(e, PICTURES)),
      _step2;
    try {
      for (_iterator2.s(); !(_step2 = _iterator2.n()).done;) {
        var image = _step2.value;
        var file = pkg.target(part, pictureId(image));
        if (!file || !/\.(wmf|emf)$/i.test(file)) continue;
        var seen = pkg.equationPictures = pkg.equationPictures || new Map();
        if (!seen.has(file)) {
          var bytes = pkg.bytes(file);
          seen.set(file, bytes && bytes.length <= LARGEST_PICTURE && holds(bytes, "AppsMFCC") ? bytes : null);
        }
        if (seen.get(file)) return seen.get(file);
      }
    } catch (err) {
      _iterator2.e(err);
    } finally {
      _iterator2.f();
    }
    return null;
  }
  function holds(bytes, word) {
    var codes = Array.from(word, function (c) {
      return c.charCodeAt(0);
    });
    var _loop2 = function _loop2(i2) {
        if (codes.every(function (c, k) {
          return bytes[i2 + k] === c;
        })) return {
          v: true
        };
      },
      _ret2;
    for (var i2 = bytes.indexOf(codes[0]); i2 >= 0; i2 = bytes.indexOf(codes[0], i2 + 1)) {
      _ret2 = _loop2(i2);
      if (_ret2) return _ret2.v;
    }
    return false;
  }
  function keptInWords(e) {
    if (e.name !== "w:drawing") return null;
    var _iterator3 = _createForOfIteratorHelper(find(e, ["wp:docPr", "pic:cNvPr"])),
      _step3;
    try {
      for (_iterator3.s(); !(_step3 = _iterator3.n()).done;) {
        var x2 = _step3.value;
        var m = MADE_BY_LIBREOFFICE.exec(attr(x2, "descr") || "");
        if (m) return {
          latex: m[2],
          color: m[1]
        };
      }
    } catch (err) {
      _iterator3.e(err);
    } finally {
      _iterator3.f();
    }
    return null;
  }
  function equationIn(pkg, part, e) {
    var bytes = objectBytes(pkg, part, e) || keptInPicture(pkg, part, e);
    if (bytes) return function () {
      return parseOle(bytes);
    };
    var kept = keptInWords(e);
    return kept && function () {
      return coloured(fromLatex(kept.latex), {
        color: kept.color === "000000" ? null : kept.color
      });
    };
  }
  var FRAMES = ["w:txbxContent", "v:group", "wpg:wgp", "wpc:wpc"];
  var isObject = function isObject(e) {
    return e.name === "w:object" || (e.name === "w:pict" || e.name === "w:drawing") && !find(e, FRAMES).length && find(e, ["v:imagedata", "a:blip"]).length < 2;
  };
  var isEquationObject = function isEquationObject(e) {
    return isObject(e) && find(e, "o:OLEObject").some(function (o) {
      return /^(Equation|MathType)/i.test(attr(o, "ProgID") || "");
    });
  };
  var LAYOUT = ["w:pPr", "w:bookmarkStart", "w:bookmarkEnd", "w:proofErr", "w:permStart", "w:permEnd", "w:commentRangeStart", "w:commentRangeEnd"];
  var MARKS2 = ["w:bookmarkStart", "w:commentRangeStart", "w:commentRangeEnd", "w:commentReference", "w:footnoteReference", "w:endnoteReference", "w:permStart", "w:permEnd"];
  var hasMarks = function hasMarks(math, tracked) {
    return find(math, tracked ? MARKS2.concat("w:ins", "w:del", "w:moveFrom", "w:moveTo") : MARKS2).some(function (e) {
      return attr(e, "w:name") !== "_GoBack";
    });
  };
  var unmarked = function unmarked(math) {
    if (hasMarks(math, true)) throw new EqError("err.marks");
    return math;
  };
  var blank = function blank(k) {
    return k.name === "w:r" && elems(k).every(function (x2) {
      return x2.name === "w:rPr" || x2.name === "w:lastRenderedPageBreak" || x2.name === "w:t" && !_textOf(x2).trim();
    });
  };
  function only(p) {
    var kids = elems(p).filter(function (k) {
      return LAYOUT.indexOf(k.name) < 0 && !blank(k);
    });
    return kids.length === 1 ? kids[0] : null;
  }
  function displayEquation(pkg, part, p) {
    var k = only(p);
    if (!k) return null;
    if (k.name === "m:oMathPara" || k.name === "m:oMath") return k;
    if (k.name !== "w:r") return null;
    var inner = elems(k).filter(function (x2) {
      return x2.name !== "w:rPr";
    });
    return inner.length === 1 && isObject(inner[0]) && equationIn(pkg, part, inner[0]) ? k : null;
  }
  function fields(root) {
    var out = [],
      open2 = [],
      marks2 = {};
    var run2 = null;
    walk(root, function (e) {
      if (e.name === "w:r") run2 = e;
      if (e.name === "w:bookmarkStart") {
        marks2[attr(e, "w:id")] = {
          name: attr(e, "w:name"),
          from: out.length,
          texts: [],
          start: e
        };
      } else if (e.name === "w:bookmarkEnd") {
        var b = marks2[attr(e, "w:id")];
        if (b) out.slice(b.from).forEach(function (f) {
          if (f.done) f.bookmarks.push(b);
        });
        delete marks2[attr(e, "w:id")];
      } else if (e.name === "w:fldSimple") {
        out.push({
          code: attr(e, "w:instr") || "",
          texts: find(e, "w:t"),
          first: e,
          last: e,
          bookmarks: [],
          done: true
        });
      } else if (e.name === "w:fldChar") {
        var type = attr(e, "w:fldCharType");
        if (type === "begin") {
          var f = {
            code: "",
            texts: [],
            bookmarks: [],
            codes: [],
            first: run2,
            last: null,
            done: false,
            result: false
          };
          open2.push(f);
          out.push(f);
        } else if (open2.length && type === "separate") open2[open2.length - 1].result = true;else if (open2.length) {
          var _f = open2.pop();
          _f.last = run2;
          _f.done = true;
        }
      } else if (e.name === "w:instrText" && open2.length) {
        var _f2 = open2[open2.length - 1];
        _f2.code += _textOf(e);
        _f2.codes.push(e);
      } else if (e.name === "w:t") {
        open2.forEach(function (f) {
          if (f.result) f.texts.push(e);
        });
        Object.keys(marks2).forEach(function (k) {
          return marks2[k].texts.push(e);
        });
      }
    }, null, COPY);
    return out.filter(function (f) {
      return f.done;
    });
  }
  function numberEvents(pkg, root) {
    var styles = {
        Heading1: {
          heading: 1
        },
        Heading2: {
          heading: 2
        }
      },
      sheet = pkg.root("word/styles.xml");
    var list = function list(e) {
      var ppr = e && child(e, "w:pPr"),
        num = ppr && child(ppr, "w:numPr"),
        id = num && child(num, "w:numId");
      return id ? attr(id, "w:val") : null;
    };
    if (sheet) {
      elems(sheet).forEach(function (s) {
        var n = s.name === "w:style" && child(s, "w:name"),
          m = n && /^heading ([12])$/i.exec(attr(n, "w:val"));
        if (m) styles[attr(s, "w:styleId")] = {
          heading: +m[1],
          list: list(s)
        };
      });
    }
    var firsts = fields(root).filter(isNumber),
      counts = [0, 0, 0],
      out = [];
    walk(root, function (e) {
      if (e.name === "w:p") {
        var ppr = child(e, "w:pPr"),
          st = ppr && child(ppr, "w:pStyle"),
          style = st && styles[attr(st, "w:val")];
        if (!style || !_textOf(e).trim()) return;
        var level = style.heading,
          id = list(e) === null ? style.list : list(e),
          kind = id && id !== "0" ? listKind(pkg, id, level) : "none";
        var listed = kind !== "none" && kind !== "bullet";
        if (listed) {
          counts[level]++;
          if (level === 1) counts[2] = 0;
        }
        out.push({
          heading: level,
          text: find(e, "w:t").map(_textOf).join(""),
          list: listed ? counts[level] : 0,
          letters: /Letter$/.test(kind)
        });
      } else if (e.name === "w:bookmarkStart") {
        var point = readPoint(attr(e, "w:name"));
        if (point) out.push(point);
      } else if (e.name === "w:r" || e.name === "w:fldSimple") {
        firsts.filter(function (f) {
          return f.first === e;
        }).forEach(function (f) {
          return out.push({
            number: true,
            field: f,
            start: +(/\\r\s*(\d+)/i.exec(f.code) || [0, 0])[1]
          });
        });
      }
    }, null, COPY);
    return out;
  }
  function listKind(pkg, id, level) {
    var root = pkg.root("word/numbering.xml");
    var num = root && find(root, "w:num").filter(function (n) {
        return attr(n, "w:numId") === id;
      })[0],
      ref = num && child(num, "w:abstractNumId");
    var list = ref && find(root, "w:abstractNum").filter(function (n) {
      return attr(n, "w:abstractNumId") === attr(ref, "w:val");
    })[0];
    var lvl = list && find(list, "w:lvl").filter(function (l) {
        return attr(l, "w:ilvl") === "" + (level - 1);
      })[0],
      kind = lvl && child(lvl, "w:numFmt");
    var shown2 = lvl && child(lvl, "w:lvlText");
    return !kind || shown2 && !/%/.test(attr(shown2, "w:val") || "") ? "none" : attr(kind, "w:val");
  }
  var isNumber = function isNumber(f) {
    return new RegExp('^\\s*SEQ\\s+"?' + SEQUENCE + '"?(\\s|$)', "i").test(f.code) && !/\\c\b/i.test(f.code);
  };
  var joinText = function joinText(texts) {
    return texts.map(_textOf).join("");
  };
  function firstEquation(pkg) {
    var part = "word/document.xml",
      root = pkg.root(part);
    if (!root) return null;
    var found = null;
    var sizeOf = sizes(pkg);
    walk(root, function (e, parent, chain) {
      if (found) return;
      if (e.name === "m:oMath") found = {
        tree: fromOmml(e, textSize(sizeOf, e, parent, chain.filter(function (c) {
          return c.name === "w:p";
        }).pop())),
        kind: "word",
        display: parent.name === "m:oMathPara"
      };else if (isObject(e)) {
        var read = equationIn(pkg, part, e);
        if (read) found = {
          tree: read(),
          kind: "mathtype"
        };
      }
    });
    return found;
  }
  function firstPicture(pkg) {
    var part = "word/document.xml",
      root = pkg.root(part);
    var bytes = null;
    if (root) {
      find(root, ["a:blip", "v:imagedata"]).forEach(function (e) {
        var file = !bytes && pkg.target(part, attr(e, "r:embed") || attr(e, "r:id"));
        if (file && /\.(png|jpe?g|gif|bmp|webp)$/i.test(file)) bytes = pkg.bytes(file);
      });
    }
    return bytes;
  }
  var SHAPETYPE = '<v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/><v:formulas>' + ["if lineDrawn pixelLineWidth 0", "sum @0 1 0", "sum 0 0 @1", "prod @2 1 2", "prod @3 21600 pixelWidth", "prod @3 21600 pixelHeight", "sum @0 0 1", "prod @6 1 2", "prod @7 21600 pixelWidth", "sum @8 21600 0", "prod @7 21600 pixelHeight", "sum @10 21600 0"].map(function (f) {
    return '<v:f eqn="' + f + '"/>';
  }).join("") + '</v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/><o:lock v:ext="edit" aspectratio="t"/></v:shapetype>';
  function objectRun(pic, ole, img, n) {
    var lower = Math.round(pic.descent * 2),
      shape = "_x0000_i" + (5e3 + n);
    return "<w:r><w:rPr>" + (lower ? '<w:position w:val="' + -lower + '"/>' : "") + '</w:rPr><w:object w:dxaOrig="' + Math.round(pic.width * 20) + '" w:dyaOrig="' + Math.round(pic.height * 20) + '">' + SHAPETYPE + '<v:shape id="' + shape + '" type="#_x0000_t75" style="width:' + pic.width.toFixed(2) + "pt;height:" + pic.height.toFixed(2) + 'pt" o:ole=""><v:imagedata r:id="' + img + '" o:title=""/></v:shape><o:OLEObject Type="Embed" ProgID="Equation.DSMT4" ShapeID="' + shape + '" DrawAspect="Content" ObjectID="_' + (14e8 + n) + '" r:id="' + ole + '"/></w:object></w:r>';
  }
  var NONE = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (s) {
    return "<w:" + s + ' w:val="none" w:sz="0" w:space="0" w:color="auto"/>';
  }).join("");
  function numberedTable(equation2, number, left, width) {
    var w = width || 9026,
      side = Math.round(w / 10),
      mid = w - 2 * side;
    var cell = function cell(pct, jc, body) {
      return '<w:tc><w:tcPr><w:tcW w:w="' + pct + '" w:type="pct"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="60" w:after="60"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="' + jc + '"/></w:pPr>' + body + "</w:p></w:tc>";
    };
    return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' + NONE + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="' + side + '"/><w:gridCol w:w="' + mid + '"/><w:gridCol w:w="' + side + '"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>' + cell(500, "left", left ? number : "") + cell(4e3, "center", equation2) + cell(500, "right", left ? "" : number) + "</w:tr></w:tbl>";
  }
  var run = function run(body) {
    return "<w:r>" + body + "</w:r>";
  };
  var text = function text(s) {
    return s ? run('<w:t xml:space="preserve">' + encode(s) + "</w:t>") : "";
  };
  var field = function field(code, result) {
    return run('<w:fldChar w:fldCharType="begin"/>') + run('<w:instrText xml:space="preserve"> ' + encode(code) + " </w:instrText>") + run('<w:fldChar w:fldCharType="separate"/>') + run("<w:t>" + encode("" + result) + "</w:t>") + run('<w:fldChar w:fldCharType="end"/>');
  };
  var PLAIN = {
    left: false,
    brackets: "()",
    by: 0,
    separator: "."
  };
  var numberCode = function numberCode(at) {
    return "SEQ " + SEQUENCE + " \\* ARABIC" + (at.start || at.restart ? " \\r " + (at.start || 1) : "");
  };
  function numberMarkup(at, bookmark, id, format) {
    var _ref6 = format || PLAIN,
      brackets = _ref6.brackets;
    return text(brackets[0]) + '<w:bookmarkStart w:id="' + id + '" w:name="' + bookmark + '"/>' + text(at.prefix) + field(numberCode(at), at.n) + '<w:bookmarkEnd w:id="' + id + '"/>' + text(brackets[1]);
  }
  var referenceMarkup = function referenceMarkup(label, bookmark, format) {
    var _ref7 = format || PLAIN,
      brackets = _ref7.brackets;
    return text(brackets[0]) + field("REF " + bookmark + " \\h", label) + text(brackets[1]);
  };
  var isName = function isName(s) {
    return /^[^\s\x00-\x1f!-\/:-@[-^`{-~]+$/.test(s);
  };
  var newBookmark = function newBookmark() {
    return "Eq_" + Math.floor(Math.random() * 2147483647).toString(36);
  };
  var newId = function newId() {
    return 1e5 + Math.floor(Math.random() * 1e9);
  };
  function nextNumber(pkg, format) {
    var root = pkg.root("word/document.xml"),
      _ref8 = format || PLAIN,
      by = _ref8.by,
      separator = _ref8.separator;
    return countNumbers((root ? numberEvents(pkg, root) : []).concat([{
      number: true
    }]), by, separator).numbers.pop();
  }
  var latexIn = function latexIn(pkg, part, box) {
    var math = find(box, "m:oMath")[0],
      obj = math ? null : find(box, ["w:object", "w:pict", "w:drawing"])[0];
    try {
      var read = obj && equationIn(pkg, part, obj);
      return math ? toLatex(fromOmml(math)) : read ? toLatex(read()) : "";
    } catch (e) {
      return "";
    }
  };
  function listEquations(pkg) {
    var part = "word/document.xml",
      root = pkg.root(part);
    if (!root) return [];
    var list = fields(root).filter(isNumber),
      out = [];
    var count = {
      word: 0,
      mathtype: 0
    };
    var paragraph = -1;
    walk(root, function (e, parent, chain) {
      if (chain.some(function (c) {
        return c.name === "w:txbxContent";
      })) return;
      if (e.name === "w:p") paragraph++;
      var kind = e.name === "m:oMath" ? "word" : isEquationObject(e) ? "mathtype" : null;
      if (!kind) return;
      var nth = count[kind]++;
      if (kind === "mathtype" && !equationIn(pkg, part, e)) return;
      var box = chain.filter(function (c) {
        return c.name === "w:tr";
      }).pop();
      var p = chain.filter(function (c) {
        return c.name === "w:p";
      }).pop();
      var f = [p, box].map(function (b) {
        return b && list.filter(function (x2) {
          return find(b, ["w:r", "w:fldSimple"]).indexOf(x2.first) >= 0;
        })[0];
      }).filter(Boolean)[0];
      var marks2 = f ? f.bookmarks.filter(function (b) {
        return b.name !== "_GoBack";
      }) : [];
      var mark = marks2.filter(function (b) {
        return /^((\d+|[A-Z])[.-]){0,2}\d+$/.test(joinText(b.texts));
      }).pop() || marks2.pop();
      out.push({
        latex: latexIn(pkg, part, {
          name: "",
          attrs: [],
          kids: [e]
        }),
        kind: kind,
        nth: nth,
        paragraph: paragraph,
        number: f ? mark && joinText(mark.texts) || joinText(f.texts) : "",
        bookmark: mark && isName(mark.name) ? mark.name : null
      });
    });
    return out;
  }
  function textSize(sizeOf, e, parent, p) {
    var at = parent.kids.indexOf(e),
      runs = parent.kids.map(function (k, i2) {
        return [k, Math.abs(i2 - at)];
      }).filter(function (_ref9) {
        var _ref0 = _slicedToArray(_ref9, 1),
          k = _ref0[0];
        return k.name === "w:r";
      }).sort(function (a, b) {
        return a[1] - b[1];
      });
    return sizeOf(runs.length ? child(runs[0][0], "w:rPr") : null, p);
  }
  function sizes(pkg) {
    var root = pkg.root("word/styles.xml"),
      styles = {};
    var normal = null,
      base = 10;
    var sz = function sz(rpr) {
      var s = rpr && child(rpr, "w:sz");
      return s ? parseInt(attr(s, "w:val"), 10) / 2 : null;
    };
    if (root) {
      elems(root).forEach(function (s) {
        if (s.name === "w:style") {
          styles[attr(s, "w:styleId")] = s;
          if (attr(s, "w:default") === "1" && attr(s, "w:type") === "paragraph") normal = s;
        } else if (s.name === "w:docDefaults") base = sz(find(s, "w:rPr")[0]) || base;
      });
    }
    var ofStyle = function ofStyle(s) {
      for (var i2 = 0; s && i2 < 20; i2++) {
        var v = sz(child(s, "w:rPr"));
        if (v) return v;
        var up = child(s, "w:basedOn");
        s = up ? styles[attr(up, "w:val")] : null;
      }
      return null;
    };
    return function (rpr, p) {
      var ppr = p && child(p, "w:pPr"),
        ps = ppr && child(ppr, "w:pStyle"),
        rs = rpr && child(rpr, "w:rStyle");
      return sz(rpr) || rs && ofStyle(styles[attr(rs, "w:val")]) || ofStyle(ps && styles[attr(ps, "w:val")] || normal) || base;
    };
  }
  var lookOf = function lookOf(rpr, look2) {
    var s = rpr && child(rpr, "w:sz");
    return Object.assign({}, look2, s && !(look2 && look2.size) ? {
      size: parseInt(attr(s, "w:val"), 10) / 2
    } : {});
  };
  function splitRun(r, kid) {
    var i2 = r.kids.indexOf(kid),
      rpr = child(r, "w:rPr");
    var make2 = function make2(kids) {
      return kids.some(function (k) {
        return typeof k !== "string" && k.name !== "w:rPr";
      }) ? {
        name: r.name,
        attrs: r.attrs,
        kids: (rpr && kids[0] !== rpr ? [rpr] : []).concat(kids)
      } : null;
    };
    return [make2(r.kids.slice(0, i2)), make2(r.kids.slice(i2 + 1))];
  }
  var used = function used(e) {
    return find(e, ["o:OLEObject"].concat(PICTURES)).map(pictureId);
  };
  var newResult = function newResult() {
    return {
      done: 0,
      failed: []
    };
  };
  var fail = function fail(result, what, e) {
    if (!e.isEq && !/^XML/.test(e.message)) throw e;
    result.failed.push({
      what: what,
      error: e
    });
  };
  function setJustify(p, value2) {
    var ppr = child(p, "w:pPr");
    if (!ppr) {
      ppr = fragment("<w:pPr/>");
      p.kids.unshift(ppr);
    }
    ppr.kids = ppr.kids.filter(function (k) {
      return typeof k === "string" || k.name !== "w:jc";
    });
    var after = ["w:textDirection", "w:textAlignment", "w:textboxTightWrap", "w:outlineLvl", "w:divId", "w:cnfStyle", "w:rPr", "w:sectPr", "w:pPrChange"];
    var i2 = ppr.kids.findIndex(function (k) {
      return after.indexOf(k.name) >= 0;
    });
    if (i2 < 0) i2 = ppr.kids.length;
    ppr.kids.splice(i2, 0, fragment('<w:jc w:val="' + value2 + '"/>'));
  }
  function declare(pkg, part) {
    var _pkg$xml = pkg.xml(part),
      root = _pkg$xml.root;
    Object.keys(NS).forEach(function (k) {
      if (!root.attrs.some(function (a) {
        return a[0] === "xmlns:" + k;
      })) root.attrs.push(["xmlns:" + k, NS[k]]);
    });
  }
  function mathtypeToWord(pkg, look2) {
    var result = newResult();
    pkg.stories().forEach(function (part) {
      var jobs = [],
        root = pkg.root(part);
      walk(root, function (e, parent, chain) {
        if (isObject(e) && parent.name === "w:r") jobs.push([e, parent, chain]);
      });
      var ids = [];
      jobs.forEach(function (_ref1) {
        var _ref10 = _slicedToArray(_ref1, 3),
          obj = _ref10[0],
          r = _ref10[1],
          chain = _ref10[2];
        var markup;
        try {
          var read = equationIn(pkg, part, obj);
          if (!read) return;
          markup = toOmml(read(), lookOf(child(r, "w:rPr"), look2));
        } catch (e) {
          fail(result, "MathType", e);
          return;
        }
        var holder = chain[chain.indexOf(r) - 1];
        var now = elems(holder).filter(function (k) {
          return k.kids.indexOf(obj) >= 0;
        })[0];
        var alone = holder.name === "w:p" && displayEquation(pkg, part, holder) === now;
        var _splitRun = splitRun(now, obj),
          _splitRun2 = _slicedToArray(_splitRun, 2),
          before = _splitRun2[0],
          after = _splitRun2[1];
        var math = fragment(alone ? "<m:oMathPara>" + markup + "</m:oMathPara>" : markup);
        _callSpread(ids.push, ids, _toConsumableArray(used(obj)));
        replace(holder, now, [before, math, after].filter(Boolean));
        result.done++;
      });
      if (jobs.length) declare(pkg, part);
      pkg.prune(part, ids);
    });
    return result;
  }
  function wordToMathtype(pkg, picture2, look2) {
    var result = newResult(),
      sizeOf = sizes(pkg);
    var n = 0;
    pkg.stories().forEach(function (part) {
      var jobs = [];
      walk(pkg.root(part), function (e, parent, chain) {
        if (e.name === "m:oMathPara" || e.name === "m:oMath" && parent.name !== "m:oMathPara") jobs.push([e, parent, chain]);
      });
      jobs.forEach(function (_ref11) {
        var _ref12 = _slicedToArray(_ref11, 3),
          e = _ref12[0],
          parent = _ref12[1],
          chain = _ref12[2];
        var p = chain.filter(function (c) {
            return c.name === "w:p";
          }).pop(),
          display = e.name === "m:oMathPara";
        var runs = [];
        try {
          (display ? elems(e).filter(function (k) {
            return k.name === "m:oMath";
          }) : [e]).forEach(function (math) {
            var own = find(math, "w:sz").map(function (x2) {
                return parseInt(attr(x2, "w:val"), 10) / 2;
              }),
              text2 = textSize(sizeOf, e, parent, p);
            var size = own.length && own.indexOf(text2) < 0 ? own[0] : text2,
              tree = fromOmml(unmarked(math), size);
            if (!tree.items.length) return;
            runs.push([picture2(tree, size, !display, look2), writeOle(tree, !display, size)]);
          });
        } catch (err2) {
          fail(result, _textOf(e).slice(0, 40), err2);
          return;
        }
        var news = [];
        runs.forEach(function (_ref13, i2) {
          var _ref14 = _slicedToArray(_ref13, 2),
            pic = _ref14[0],
            ole = _ref14[1];
          if (i2) news.push(fragment(run("<w:br/>")));
          news.push(fragment(objectRun(pic, pkg.add(part, "embeddings", "oleObjectEq", "bin", "application/vnd.openxmlformats-officedocument.oleObject", ole, "oleObject"), pkg.add(part, "media", "imageEq", "wmf", "image/x-wmf", pic.wmf, "image"), ++n)));
          result.done++;
        });
        if (display && p && !find(p, "w:t").some(function (t) {
          return _textOf(t).trim();
        })) {
          var jc = find(e, "m:jc")[0],
            v = jc ? attr(jc, "m:val") : "";
          setJustify(p, v === "left" || v === "right" ? v : "center");
        }
        replace(parent, e, news);
      });
      if (jobs.length) declare(pkg, part);
    });
    return result;
  }
  var cleanLatex = function cleanLatex(s) {
    return s.replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u2010-\u2014]/g, "-").replace(/\u00a0/g, " ");
  };
  function latexToWord(pkg, look2, picture2) {
    var result = newResult(),
      sizeOf = sizes(pkg);
    pkg.stories().forEach(function (part) {
      find(pkg.root(part), "w:p").forEach(function (p) {
        return markedFormulas(p, result, function (latex, rpr, alone) {
          var tree = dress(fromLatex(cleanLatex(latex)), look2),
            style = lookOf(rpr, look2);
          if (!style.size && JSON.stringify(tree).indexOf('"t":"Size"') >= 0) style.size = sizeOf(rpr, p);
          var display = alone && OWN_LINE.test(latex);
          if (picture2) {
            var size = style.size || sizeOf(rpr, p),
              shown2 = coloured(tree, style),
              pic = picture2(shown2, size, !display, look2 || {});
            if (display) setJustify(p, "center");
            return fragment(objectRun(pic, pkg.add(part, "embeddings", "oleObjectEq", "bin", "application/vnd.openxmlformats-officedocument.oleObject", writeOle(shown2, !display, size), "oleObject"), pkg.add(part, "media", "imageEq", "wmf", "image/x-wmf", pic.wmf, "image"), newId()));
          }
          var markup = toOmml(tree, style);
          return fragment(display ? "<m:oMathPara>" + markup + "</m:oMathPara>" : markup);
        });
      });
      if (result.done) declare(pkg, part);
    });
    return result;
  }
  function changeMarks(pkg, marks2) {
    var result = newResult();
    pkg.stories().forEach(function (part) {
      return find(pkg.root(part), "w:p").forEach(function (p) {
        return markedFormulas(p, result, function (latex, rpr) {
          var _remark = remark(latex, marks2),
            s = _remark.text,
            done = _remark.done;
          return done ? {
            name: "w:r",
            attrs: [],
            kids: (rpr ? [rpr] : []).concat(fragment('<w:t xml:space="preserve">' + encode(s) + "</w:t>"))
          } : null;
        });
      });
    });
    return result;
  }
  function markedFormulas(p, result, make2) {
    var units = [];
    var s = "";
    p.kids.forEach(function (k) {
      if (typeof k === "string") return;
      if (k.name === "w:r") {
        elems(k).forEach(function (x2) {
          if (x2.name === "w:rPr") return;
          var chars = x2.name === "w:t" ? _textOf(x2) : {
            "w:tab": "	",
            "w:br": "\n",
            "w:noBreakHyphen": "-"
          }[x2.name] || "￼";
          for (var i2 = 0; i2 < chars.length; i2++) units.push({
            run: k,
            item: x2,
            i: i2
          });
          s += chars;
        });
      } else if (LAYOUT.indexOf(k.name) < 0) {
        units.push({
          run: k,
          item: k,
          i: 0
        });
        s += "￼";
      }
    });
    if (!/\$|\\[[(]|\[\/(la)?tex\]/i.test(s)) return;
    var spots = [];
    var m;
    var marked = new RegExp(MARKED.source, MARKED.flags);
    while (m = marked.exec(s)) {
      if (m[0].indexOf("￼") >= 0) continue;
      try {
        var made2 = make2(m[0], child(units[m.index].run, "w:rPr"), s.trim() === m[0].trim());
        if (!made2) continue;
        spots.push([m.index, m.index + m[0].length, made2]);
        result.done++;
      } catch (e) {
        fail(result, m[0], e);
      }
    }
    if (!spots.length) return;
    var kids = [];
    var u = 0,
      spot = 0;
    p.kids.forEach(function (k) {
      if (typeof k === "string") return;
      if (k.name !== "w:r") {
        if (LAYOUT.indexOf(k.name) < 0) u++;
        kids.push(k);
        return;
      }
      var rpr = child(k, "w:rPr");
      var piece = [];
      var flush = function flush() {
        if (piece.length) kids.push({
          name: "w:r",
          attrs: k.attrs,
          kids: (rpr ? [rpr] : []).concat(piece)
        });
        piece = [];
      };
      elems(k).forEach(function (x2) {
        if (x2 === rpr) return;
        var keep = "";
        var word = function word() {
          if (keep) piece.push(fragment('<w:t xml:space="preserve">' + encode(keep) + "</w:t>"));
          keep = "";
        };
        var chars = x2.name === "w:t" ? _textOf(x2) : null;
        for (var i2 = 0; i2 < (chars === null ? 1 : chars.length); i2++, u++) {
          while (spot < spots.length && u >= spots[spot][1]) spot++;
          if (spot < spots.length && u >= spots[spot][0]) {
            if (u === spots[spot][0]) {
              word();
              flush();
              kids.push(spots[spot][2]);
            }
          } else if (chars === null) piece.push(x2);else keep += chars[i2];
        }
        word();
      });
      flush();
    });
    p.kids = kids;
  }
  function equationsToLatex(pkg, marks2, only2) {
    var result = newResult(),
      sizeOf = sizes(pkg);
    pkg.stories().forEach(function (part) {
      var jobs = [],
        ids = [];
      walk(pkg.root(part), function (e, parent, chain) {
        var word = e.name === "m:oMathPara" || e.name === "m:oMath" && parent.name !== "m:oMathPara";
        if (only2 !== "mathtype" && word || only2 !== "word" && isObject(e) && parent.name === "w:r") jobs.push([e, parent, chain]);
      });
      jobs.forEach(function (_ref15) {
        var _ref16 = _slicedToArray(_ref15, 3),
          e = _ref16[0],
          parent = _ref16[1],
          chain = _ref16[2];
        try {
          if (isObject(e)) {
            var read = equationIn(pkg, part, e);
            if (!read) return;
            var latex = toLatex(read()),
              p = chain.filter(function (c) {
                return c.name === "w:p";
              }).pop();
            var alone = p && displayEquation(pkg, part, p) === parent;
            _callSpread(ids.push, ids, _toConsumableArray(used(e)));
            replace(parent, e, fragments('<w:t xml:space="preserve">' + encode(wrap(latex, marks2, alone)) + "</w:t>"));
            var rpr = child(parent, "w:rPr");
            if (rpr) rpr.kids = rpr.kids.filter(function (k) {
              return k.name !== "w:position";
            });
          } else {
            var display = e.name === "m:oMathPara";
            var list = display ? elems(e).filter(function (k) {
              return k.name === "m:oMath";
            }) : [e];
            var size = textSize(sizeOf, e, parent, chain.filter(function (c) {
              return c.name === "w:p";
            }).pop());
            var s = list.map(function (x2) {
              return toLatex(fromOmml(unmarked(x2), size));
            }).filter(Boolean).map(function (x2) {
              return wrap(x2, marks2, display);
            }).join(" ");
            replace(parent, e, s ? [fragment(text(s))] : []);
          }
          result.done++;
        } catch (err2) {
          fail(result, isObject(e) ? "MathType" : _textOf(e).slice(0, 40), err2);
        }
      });
      pkg.prune(part, ids);
    });
    return result;
  }
  var FIRST = ["w:pStyle", "w:keepNext", "w:keepLines", "w:pageBreakBefore"];
  function numberAll(pkg, format) {
    format = format || PLAIN;
    var result = newResult(),
      part = "word/document.xml",
      root = pkg.root(part);
    demand(numberEvents(pkg, root), format);
    var body = child(root, "w:body");
    var sect = find(body, "w:sectPr").pop();
    var width = null;
    if (sect) {
      var size = child(sect, "w:pgSz"),
        mar = child(sect, "w:pgMar"),
        cols = child(sect, "w:cols");
      var n = cols ? parseInt(attr(cols, "w:num") || "1", 10) : 1;
      if (size && mar) {
        width = attr(size, "w:w") - attr(mar, "w:left") - attr(mar, "w:right");
        if (n > 1) width = Math.floor((width - (n - 1) * (attr(cols, "w:space") || 720)) / n);
      }
    }
    var id = newId();
    var _place = function place(parent) {
      return elems(parent).forEach(function (p) {
        if (p.name === "w:sdt" || p.name === "w:sdtContent") {
          _place(p);
          return;
        }
        if (p.name !== "w:p") return;
        var eq = displayEquation(pkg, part, p);
        if (!eq) return;
        var markup = serialize(eq.name === "m:oMath" ? {
          name: "m:oMathPara",
          attrs: [],
          kids: [eq]
        } : eq);
        var table = fragment(numberedTable("", numberMarkup({
          prefix: "",
          n: 0
        }, newBookmark(), id++, format), format.left, width > 0 ? width : null));
        var cell = find(table, "w:p")[1],
          layout = child(cell, "w:pPr");
        p.kids.forEach(function (k) {
          if (k === eq) cell.kids.push(fragment(markup));else if (LAYOUT.indexOf(k.name) > 0 && k.name !== "w:proofErr") cell.kids.push(k);
        });
        var ppr = child(p, "w:pPr"),
          last2 = ppr && child(ppr, "w:sectPr");
        var next = elems(parent)[elems(parent).indexOf(p) + 1];
        var news = [table];
        if (last2) news.push({
          name: "w:p",
          attrs: [],
          kids: [{
            name: "w:pPr",
            attrs: [],
            kids: [last2]
          }]
        });else if (!next || next.name !== "w:p") news.push(fragment("<w:p/>"));
        if (ppr) layout.kids = elems(ppr).filter(function (k) {
          return FIRST.indexOf(k.name) >= 0;
        }).concat(layout.kids, elems(ppr).filter(function (k) {
          return k.name === "w:rPr";
        }));
        replace(parent, p, news);
        result.done++;
      });
    };
    _place(body);
    declare(pkg, part);
    refresh(pkg, root, format)();
    return result;
  }
  function cutPrefix(parent, first, only2) {
    var before = parent.kids.slice(0, parent.kids.indexOf(first)).filter(function (k) {
      return k.name === "w:r";
    }).pop();
    var t = before && elems(before).pop(),
      m = t && t.name === "w:t" && /(^|[([{<\s])((?:(?:\d{1,3}|[A-Z])[.-]){1,2})$/.exec(_textOf(t));
    if (!m || only2 && m[2] !== only2) return "";
    t.kids = [encode(_textOf(t).slice(0, -m[2].length))];
    return m[2];
  }
  function chapterStart(parent, f) {
    var kids = parent.kids,
      all = /\\s\b/i.test(f.code) ? fields(parent).filter(function (x2) {
        return /^\s*STYLEREF\s/i.test(x2.code);
      }) : [];
    var start2 = f.first;
    var _loop3 = function _loop3() {
        var before = kids.slice(0, kids.indexOf(start2)).filter(function (k) {
            return typeof k !== "string" && LAYOUT.indexOf(k.name) < 0;
          }),
          sign = before.pop(),
          last2 = before.pop();
        var chapter = sign && last2 && sign.name === "w:r" && /^\s*[.:\u2013\u2014-]\s*$/.test(find(sign, "w:t").map(_textOf).join("")) && elems(sign).every(function (x2) {
          return x2.name === "w:rPr" || x2.name === "w:t";
        }) && all.filter(function (x2) {
          return x2.last === last2 && kids.indexOf(x2.first) >= 0;
        })[0];
        if (!chapter) return {
          v: start2
        };
        start2 = chapter.first;
      },
      _ret3;
    for (;;) {
      _ret3 = _loop3();
      if (_ret3) return _ret3.v;
    }
  }
  function ownMark(parent, f) {
    return f.bookmarks.filter(function (b) {
      var from = parent.kids.indexOf(b.start);
      if (from < 0 || !/^Eq_/.test(b.name)) return false;
      var between = parent.kids.slice(from + 1, parent.kids.indexOf(chapterStart(parent, f))).filter(function (k) {
        return typeof k !== "string" && LAYOUT.indexOf(k.name) < 0;
      });
      var inside = {
        name: "",
        attrs: [],
        kids: between
      };
      return /^\s*((\d{1,6}|[A-Z])[.-]){0,2}\s*$/.test(find(inside, "w:t").map(_textOf).join("")) && between.every(function (k) {
        return k.name === "w:r" && elems(k).every(function (x2) {
          return x2.name === "w:rPr" || x2.name === "w:t";
        });
      });
    })[0];
  }
  var ELSEWHERE = /\\[pnrw]\b/i;
  function refresh(pkg, root, format, wanted) {
    var set2 = function set2(f, v) {
      return f.texts.forEach(function (t, i2) {
        t.kids = i2 ? [] : [encode("" + v)];
      });
    };
    var parents = [];
    walk(root, function (e, parent) {
      if (e.name === "w:r" || e.name === "w:fldSimple") parents.push([e, parent]);
    });
    var parentOf = function parentOf(e) {
      return parents.filter(function (x2) {
        return x2[0] === e;
      })[0][1];
    };
    var events = numberEvents(pkg, root),
      numbers = wanted || countNumbers(events, format.by, format.separator).numbers,
      label = {},
      old = {};
    var copied = [];
    walk(root, function (e) {
      var boxes = e.name === "mc:AlternateContent" ? elems(e).map(function (k) {
        return find(k, "w:txbxContent")[0];
      }).filter(Boolean) : [];
      if (boxes.length === 2 && serialize(boxes[0]) === serialize(boxes[1])) copied.push(boxes);
    });
    var id = newId();
    events.filter(function (e) {
      return e.number;
    }).forEach(function (_ref17, i2) {
      var f = _ref17.field;
      var at = numbers[i2],
        a = parentOf(f.first),
        own = ownMark(a, f);
      set2(f, at.n);
      if (f.codes) f.codes.forEach(function (c, k) {
        c.kids = k ? [] : [encode(" " + numberCode(at) + " ")];
      });else f.first.attrs.filter(function (x2) {
        return x2[0] === "w:instr";
      }).forEach(function (x2) {
        x2[1] = numberCode(at);
      });
      var from = a.kids.indexOf(f.first);
      if (own) {
        var _a$kids;
        var start2 = a.kids.indexOf(own.start) + 1,
          there = a.kids.slice(start2, from),
          stay = function stay(k) {
            return LAYOUT.indexOf(k.name) >= 0;
          };
        var first = there.findIndex(function (k) {
          return typeof k !== "string" && !stay(k);
        });
        _callSpread((_a$kids = a.kids).splice, _a$kids, [start2, there.length].concat(_toConsumableArray(there.filter(stay))));
        from = start2 + (first < 0 ? there : there.slice(0, first)).filter(stay).length;
      } else if (a === parentOf(f.last)) {
        var _a$kids2;
        var _start = a.kids.indexOf(chapterStart(a, f));
        _callSpread((_a$kids2 = a.kids).splice, _a$kids2, [_start, from - _start].concat(_toConsumableArray(a.kids.slice(_start, from).filter(function (k) {
          return LAYOUT.indexOf(k.name) >= 0;
        }))));
        var typed2 = cutPrefix(a, f.first);
        if (typed2) f.bookmarks.forEach(function (b) {
          old[b.name] = typed2;
        });
        from = a.kids.indexOf(f.first);
        var name = newBookmark();
        a.kids.splice(from, 0, fragment('<w:bookmarkStart w:id="' + id + '" w:name="' + name + '"/>'));
        a.kids.splice(a.kids.indexOf(f.last) + 1, 0, fragment('<w:bookmarkEnd w:id="' + id++ + '"/>'));
        from++;
      }
      if (at.prefix) a.kids.splice(from, 0, fragment(text(at.prefix)));
    });
    var all = fields(root);
    all.filter(isNumber).forEach(function (f) {
      return f.bookmarks.forEach(function (b) {
        label[b.name] = joinText(b.texts);
      });
    });
    all.forEach(function (f) {
      var m = /^\s*REF\s+"?([^\s"]+)/i.exec(f.code);
      if (!m || !label[m[1]] || ELSEWHERE.test(f.code)) return;
      set2(f, label[m[1]]);
      if (old[m[1]]) cutPrefix(parentOf(f.first), f.first, old[m[1]]);
    });
    return function () {
      return copied.forEach(function (_ref18) {
        var _ref19 = _slicedToArray(_ref18, 2),
          from = _ref19[0],
          to = _ref19[1];
        to.kids = fragments(from.kids.map(serialize).join(""));
      });
    };
  }
  function formatAll(pkg, look2, picture2) {
    return remakeObjects(pkg, look2, picture2, false);
  }
  function restorePictures(pkg, picture2) {
    return remakeObjects(pkg, {}, picture2, true);
  }
  function remakeObjects(pkg, look2, picture2, lost) {
    var result = newResult(),
      sizeOf = sizes(pkg);
    var n = 5e4;
    pkg.stories().forEach(function (part) {
      var jobs = [],
        ids = [];
      walk(pkg.root(part), function (e, parent, chain) {
        if (lost) {
          if (isObject(e) && parent.name === "w:r" && !objectBytes(pkg, part, e)) jobs.push([e, parent, chain]);
        } else if (e.name === "m:oMath") {
          if (look2.letters || look2.sup || look2.sub) {
            if (hasMarks(e, true)) {
              fail(result, _textOf(e).slice(0, 40), new EqError("err.marks"));
              return;
            }
            var old = find(e, "w:rPr").filter(function (x2) {
              return child(x2, "w:sz") || child(x2, "w:color");
            })[0];
            var p = chain.filter(function (c) {
              return c.name === "w:p";
            }).pop();
            var made2 = toOmml(dress(fromOmml(e, look2.size || textSize(sizeOf, e, parent, p)), look2), Object.assign(lookOf(old, look2), {
              size: look2.size || sizeOf(old, p)
            }));
            e.kids = fragment(made2).kids;
          } else restyleOmml(e, look2);
          result.done++;
        } else if (isObject(e) && (look2.size || look2.letters || look2.sup || look2.sub || look2.color || hasFont(look2.font)) && parent.name === "w:r") jobs.push([e, parent, chain]);
      });
      jobs.forEach(function (_ref20) {
        var _ref21 = _slicedToArray(_ref20, 3),
          obj = _ref21[0],
          r = _ref21[1],
          chain = _ref21[2];
        try {
          var read = equationIn(pkg, part, obj);
          if (!read) return;
          var tree = coloured(dress(read(), look2), look2, true),
            p = chain.filter(function (c) {
              return c.name === "w:p";
            }).pop();
          var inline = !(p && displayEquation(pkg, part, p) === r),
            size = look2.size || sizeOf(child(r, "w:rPr"), p),
            pic = picture2(tree, size, inline, look2);
          var made2 = fragment(objectRun(pic, pkg.add(part, "embeddings", "oleObjectEq", "bin", "application/vnd.openxmlformats-officedocument.oleObject", writeOle(tree, inline, size), "oleObject"), pkg.add(part, "media", "imageEq", "wmf", "image/x-wmf", pic.wmf, "image"), ++n));
          _callSpread(ids.push, ids, _toConsumableArray(used(obj)));
          var rpr = child(r, "w:rPr"),
            lower = child(made2, "w:rPr");
          replace(r, obj, [child(made2, "w:object")]);
          if (rpr) rpr.kids = rpr.kids.filter(function (k) {
            return k.name !== "w:position";
          });
          if (!rpr) r.kids.unshift(lower);else {
            var _rpr$kids;
            var after = ["w:sz", "w:szCs", "w:highlight", "w:u", "w:effect", "w:bdr", "w:shd", "w:fitText", "w:vertAlign", "w:rtl", "w:cs", "w:em", "w:lang"];
            var i2 = rpr.kids.findIndex(function (k) {
              return after.indexOf(k.name) >= 0;
            });
            _callSpread((_rpr$kids = rpr.kids).splice, _rpr$kids, [i2 < 0 ? rpr.kids.length : i2, 0].concat(_toConsumableArray(lower.kids)));
          }
          result.done++;
        } catch (e) {
          fail(result, "MathType", e);
        }
      });
      if (jobs.length) declare(pkg, part);
      pkg.prune(part, ids);
    });
    return result;
  }
  function allEquations(pkg) {
    var out = [];
    pkg.stories().forEach(function (part) {
      return walk(pkg.root(part), function (e) {
        try {
          if (e.name === "m:oMath") out.push(fromOmml(e));else if (isObject(e)) {
            var read = equationIn(pkg, part, e);
            if (read) out.push(read());
          }
        } catch (err2) {
          if (!err2.isEq) throw err2;
        }
      });
    });
    return out;
  }
  var SLOT = "□";
  var PALETTE = [["structures", String.raw(_templateObject || (_templateObject = _taggedTemplateLiteral([void 0], ["\n    \\frac{\u25A1}{\u25A1}\n    {\u25A1}/{\u25A1}\n    \u25A1^{\u25A1}\n    \u25A1_{\u25A1}\n    \u25A1_{\u25A1}^{\u25A1}\n    {}_{\u25A1}^{\u25A1}\u25A1\n    \\sqrt{\u25A1}\n    \\sqrt[\u25A1]{\u25A1}\n    \\begin{cases}\u25A1 & \u25A1 \\\\ \u25A1 & \u25A1\\end{cases}\n    \\begin{aligned}\u25A1 &= \u25A1 \\\\ &= \u25A1\\end{aligned}\n    \\overset{\u25A1}{\u25A1}\n    \\underset{\u25A1}{\u25A1}\n    \\tfrac{\u25A1}{\u25A1}\n    \\begin{gathered}\u25A1 \\\\ \u25A1\\end{gathered}\n    \\begin{array}{ll}\u25A1 & \u25A1 \\\\ \u25A1 & \u25A1\\end{array}\n    \\boxed{\u25A1}\n    \\cancel{\u25A1}\n    \\bcancel{\u25A1}\n    \\xcancel{\u25A1}\n    \\sout{\u25A1}"])))], ["brackets", String.raw(_templateObject2 || (_templateObject2 = _taggedTemplateLiteral([void 0], ["\n    \\left(\u25A1\\right)\n    \\left[\u25A1\\right]\n    \\left\\{\u25A1\\right\\}\n    \\left|\u25A1\\right|\n    \\left\\|\u25A1\\right\\|\n    \\left\\langle \u25A1\\right\\rangle\n    \\left\\lfloor \u25A1\\right\\rfloor\n    \\left\\lceil \u25A1\\right\\rceil\n    \\binom{\u25A1}{\u25A1}\n    \\overbrace{\u25A1}^{\u25A1}\n    \\underbrace{\u25A1}_{\u25A1}\n    \\left.\u25A1\\right|_{\u25A1}\n    \\left[\u25A1\\right)\n    \\left(\u25A1\\right]\n    \\left\\llbracket \u25A1\\right\\rrbracket\n    \\left\\{\u25A1\\middle|\u25A1\\right\\}\n    \\left\\langle \u25A1\\middle|\u25A1\\right\\rangle\n    \\left\\{\u25A1\\right.\n    \\left.\u25A1\\right\\}\n    \\overbracket{\u25A1}^{\u25A1}\n    \\underbracket{\u25A1}_{\u25A1}"])))], ["sums", String.raw(_templateObject3 || (_templateObject3 = _taggedTemplateLiteral(["\n    sum_{\u25A1}^{\u25A1}\u25A1\n    sum_{\u25A1}\u25A1\n    prod_{\u25A1}^{\u25A1}\u25A1\n    coprod_{\u25A1}^{\u25A1}\u25A1\n    int \u25A1,d\u25A1\n    int_{\u25A1}^{\u25A1}\u25A1,d\u25A1\n    iint_{\u25A1}\u25A1\n    iiint_{\u25A1}\u25A1\n    oint_{\u25A1}\u25A1\n    oiint_{\u25A1}\u25A1\n    intlimits_{\u25A1}^{\u25A1}\u25A1,d\u25A1\n    oiiint_{\u25A1}\u25A1\n    ointclockwise_{\u25A1}\u25A1\n    ointctrclockwise_{\u25A1}\u25A1\n    \bigoplus_{\u25A1}^{\u25A1}\u25A1\n    \bigotimes_{\u25A1}^{\u25A1}\u25A1\n    \bigodot_{\u25A1}^{\u25A1}\u25A1\n    \bigvee_{\u25A1}^{\u25A1}\u25A1\n    \bigwedge_{\u25A1}^{\u25A1}\u25A1\n    \bigcup_{\u25A1}^{\u25A1}\u25A1\n    \bigcap_{\u25A1}^{\u25A1}\u25A1\n    lim_{\u25A1\to\u25A1}\u25A1\n    lim_{\u25A1\toinfty}\u25A1\n    max_{\u25A1}\u25A1\n    min_{\u25A1}\u25A1\n    \frac{d\u25A1}{d\u25A1}\n    \frac{partial \u25A1}{partial \u25A1}\n    \frac{d^{2}\u25A1}{d\u25A1^{2}}\n    \nabla \u25A1\n    log_{\u25A1}\u25A1\n    ln \u25A1\n    sup_{\u25A1}\u25A1\n    inf_{\u25A1}\u25A1\n    limsup_{\u25A1}\u25A1\n    liminf_{\u25A1}\u25A1\n    sin \u25A1\n    cos \u25A1\n    \tan \u25A1\n    exp \u25A1\n    log \u25A1\n"], ["\n    \\sum_{\u25A1}^{\u25A1}\u25A1\n    \\sum_{\u25A1}\u25A1\n    \\prod_{\u25A1}^{\u25A1}\u25A1\n    \\coprod_{\u25A1}^{\u25A1}\u25A1\n    \\int \u25A1\\,d\u25A1\n    \\int_{\u25A1}^{\u25A1}\u25A1\\,d\u25A1\n    \\iint_{\u25A1}\u25A1\n    \\iiint_{\u25A1}\u25A1\n    \\oint_{\u25A1}\u25A1\n    \\oiint_{\u25A1}\u25A1\n    \\int\\limits_{\u25A1}^{\u25A1}\u25A1\\,d\u25A1\n    \\oiiint_{\u25A1}\u25A1\n    \\ointclockwise_{\u25A1}\u25A1\n    \\ointctrclockwise_{\u25A1}\u25A1\n    \\bigoplus_{\u25A1}^{\u25A1}\u25A1\n    \\bigotimes_{\u25A1}^{\u25A1}\u25A1\n    \\bigodot_{\u25A1}^{\u25A1}\u25A1\n    \\bigvee_{\u25A1}^{\u25A1}\u25A1\n    \\bigwedge_{\u25A1}^{\u25A1}\u25A1\n    \\bigcup_{\u25A1}^{\u25A1}\u25A1\n    \\bigcap_{\u25A1}^{\u25A1}\u25A1\n    \\lim_{\u25A1\\to\u25A1}\u25A1\n    \\lim_{\u25A1\\to\\infty}\u25A1\n    \\max_{\u25A1}\u25A1\n    \\min_{\u25A1}\u25A1\n    \\frac{d\u25A1}{d\u25A1}\n    \\frac{\\partial \u25A1}{\\partial \u25A1}\n    \\frac{d^{2}\u25A1}{d\u25A1^{2}}\n    \\nabla \u25A1\n    \\log_{\u25A1}\u25A1\n    \\ln \u25A1\n    \\sup_{\u25A1}\u25A1\n    \\inf_{\u25A1}\u25A1\n    \\limsup_{\u25A1}\u25A1\n    \\liminf_{\u25A1}\u25A1\n    \\sin \u25A1\n    \\cos \u25A1\n    \\tan \u25A1\n    \\exp \u25A1\n    \\log \u25A1\n"])))], ["matrices", String.raw(_templateObject4 || (_templateObject4 = _taggedTemplateLiteral(["\n    \begin{pmatrix}\u25A1 & \u25A1 \\ \u25A1 & \u25A1end{pmatrix}\n    \begin{bmatrix}\u25A1 & \u25A1 \\ \u25A1 & \u25A1end{bmatrix}\n    \begin{vmatrix}\u25A1 & \u25A1 \\ \u25A1 & \u25A1end{vmatrix}\n    \begin{matrix}\u25A1 & \u25A1 \\ \u25A1 & \u25A1end{matrix}\n    \begin{pmatrix}\u25A1 \\ \u25A1end{pmatrix}\n    \begin{pmatrix}\u25A1 & \u25A1end{pmatrix}\n    \begin{pmatrix}\u25A1 & \u25A1 & \u25A1 \\ \u25A1 & \u25A1 & \u25A1 \\ \u25A1 & \u25A1 & \u25A1end{pmatrix}\n    \begin{bmatrix}\u25A1 & \u25A1 & \u25A1 \\ \u25A1 & \u25A1 & \u25A1 \\ \u25A1 & \u25A1 & \u25A1end{bmatrix}\n    \begin{vmatrix}\u25A1 & \u25A1 & \u25A1 \\ \u25A1 & \u25A1 & \u25A1 \\ \u25A1 & \u25A1 & \u25A1end{vmatrix}\n    \begin{pmatrix}\u25A1 & cdots & \u25A1 \\ \x0Bdots & ddots & \x0Bdots \\ \u25A1 & cdots & \u25A1end{pmatrix}"], ["\n    \\begin{pmatrix}\u25A1 & \u25A1 \\\\ \u25A1 & \u25A1\\end{pmatrix}\n    \\begin{bmatrix}\u25A1 & \u25A1 \\\\ \u25A1 & \u25A1\\end{bmatrix}\n    \\begin{vmatrix}\u25A1 & \u25A1 \\\\ \u25A1 & \u25A1\\end{vmatrix}\n    \\begin{matrix}\u25A1 & \u25A1 \\\\ \u25A1 & \u25A1\\end{matrix}\n    \\begin{pmatrix}\u25A1 \\\\ \u25A1\\end{pmatrix}\n    \\begin{pmatrix}\u25A1 & \u25A1\\end{pmatrix}\n    \\begin{pmatrix}\u25A1 & \u25A1 & \u25A1 \\\\ \u25A1 & \u25A1 & \u25A1 \\\\ \u25A1 & \u25A1 & \u25A1\\end{pmatrix}\n    \\begin{bmatrix}\u25A1 & \u25A1 & \u25A1 \\\\ \u25A1 & \u25A1 & \u25A1 \\\\ \u25A1 & \u25A1 & \u25A1\\end{bmatrix}\n    \\begin{vmatrix}\u25A1 & \u25A1 & \u25A1 \\\\ \u25A1 & \u25A1 & \u25A1 \\\\ \u25A1 & \u25A1 & \u25A1\\end{vmatrix}\n    \\begin{pmatrix}\u25A1 & \\cdots & \u25A1 \\\\ \\vdots & \\ddots & \\vdots \\\\ \u25A1 & \\cdots & \u25A1\\end{pmatrix}"])))], ["operators", String.raw(_templateObject5 || (_templateObject5 = _taggedTemplateLiteral([void 0], ["\n    +\n    -\n    \\pm\n    \\mp\n    \\times\n    \\cdot\n    \\div\n    \\ast\n    \\circ\n    \\oplus\n    \\ominus\n    \\otimes\n    \\odot\n    \\cap\n    \\cup\n    \\setminus\n    \\wedge\n    \\vee\n    \\neg\n    \\forall\n    \\exists\n    \\nexists\n    \\infty\n    \\partial\n    \\nabla\n    \\emptyset\n    \\angle\n    \\degree\n    \\prime\n    \\ldots\n    \\cdots\n    \\vdots\n    \\ddots\n    \\hbar\n    \\ell\n    \\bullet\n    \\star\n    \\bigcirc\n    \\sqcap\n    \\sqcup\n    \\uplus\n    \\amalg\n    \\wr\n    \\oslash\n    \\boxplus\n    \\boxminus\n    \\boxtimes\n    \\boxdot\n    \\circledast\n    \\circledcirc\n    \\circleddash\n    \\dotplus\n    \\Cap\n    \\Cup\n    \\barwedge\n    \\veebar\n    \\curlyvee\n    \\curlywedge\n    \\divideontimes\n    \\ltimes\n    \\rtimes\n    \\leftthreetimes\n    \\rightthreetimes\n    \\intercal\n    \\triangleleft\n    \\triangleright\n    \\bigtriangleup\n    \\bigtriangledown\n    \\dagger\n    \\ddagger\n    \\diamond\n    \\surd"])))], ["relations", String.raw(_templateObject6 || (_templateObject6 = _taggedTemplateLiteral(["\n    =\n    \neq\n    <\n    >\n    leq\n    geq\n    approx\n    equiv\n    sim\n    simeq\n    cong\n    propto\n    ll\n    gg\n    in\n    \notin\n    \ni\n    subset\n    supset\n    subseteq\n    supseteq\n    \nsubseteq\n    perp\n    parallel\n    mid\n    \nmid\n    prec\n    succ\n    \therefore\n    \because\n    doteq\n    \triangleq\n    coloneqq\n    asymp\n    leqslant\n    geqslant\n    leqq\n    geqq\n    lesssim\n    gtrsim\n    lessapprox\n    gtrapprox\n    lessgtr\n    gtrless\n    lesseqgtr\n    gtreqless\n    lessdot\n    gtrdot\n    lll\n    ggg\n    preceq\n    succeq\n    preccurlyeq\n    succcurlyeq\n    curlyeqprec\n    curlyeqsucc\n    precsim\n    succsim\n    precapprox\n    succapprox\n    sqsubset\n    sqsupset\n    sqsubseteq\n    sqsupseteq\n    Subset\n    Supset\n    subseteqq\n    supseteqq\n    \x0Bdash\n    dashv\n    models\n    \x0BDash\n    Vdash\n    Vvdash\n    \x0Bartriangleleft\n    \x0Bartriangleright\n    \trianglelefteq\n    \trianglerighteq\n    approxeq\n    \backsim\n    \backsimeq\n    eqsim\n    \bumpeq\n    Bumpeq\n    doteqdot\n    \risingdotseq\n    \fallingdotseq\n    eqcirc\n    circeq\n    eqslantless\n    eqslantgtr\n    \bowtie\n    \between\n    pitchfork\n    smile\n    \frown\n    \backepsilon\n    \top\n    \bot"], ["\n    =\n    \\neq\n    <\n    >\n    \\leq\n    \\geq\n    \\approx\n    \\equiv\n    \\sim\n    \\simeq\n    \\cong\n    \\propto\n    \\ll\n    \\gg\n    \\in\n    \\notin\n    \\ni\n    \\subset\n    \\supset\n    \\subseteq\n    \\supseteq\n    \\nsubseteq\n    \\perp\n    \\parallel\n    \\mid\n    \\nmid\n    \\prec\n    \\succ\n    \\therefore\n    \\because\n    \\doteq\n    \\triangleq\n    \\coloneqq\n    \\asymp\n    \\leqslant\n    \\geqslant\n    \\leqq\n    \\geqq\n    \\lesssim\n    \\gtrsim\n    \\lessapprox\n    \\gtrapprox\n    \\lessgtr\n    \\gtrless\n    \\lesseqgtr\n    \\gtreqless\n    \\lessdot\n    \\gtrdot\n    \\lll\n    \\ggg\n    \\preceq\n    \\succeq\n    \\preccurlyeq\n    \\succcurlyeq\n    \\curlyeqprec\n    \\curlyeqsucc\n    \\precsim\n    \\succsim\n    \\precapprox\n    \\succapprox\n    \\sqsubset\n    \\sqsupset\n    \\sqsubseteq\n    \\sqsupseteq\n    \\Subset\n    \\Supset\n    \\subseteqq\n    \\supseteqq\n    \\vdash\n    \\dashv\n    \\models\n    \\vDash\n    \\Vdash\n    \\Vvdash\n    \\vartriangleleft\n    \\vartriangleright\n    \\trianglelefteq\n    \\trianglerighteq\n    \\approxeq\n    \\backsim\n    \\backsimeq\n    \\eqsim\n    \\bumpeq\n    \\Bumpeq\n    \\doteqdot\n    \\risingdotseq\n    \\fallingdotseq\n    \\eqcirc\n    \\circeq\n    \\eqslantless\n    \\eqslantgtr\n    \\bowtie\n    \\between\n    \\pitchfork\n    \\smile\n    \\frown\n    \\backepsilon\n    \\top\n    \\bot"])))], ["arrows", String.raw(_templateObject7 || (_templateObject7 = _taggedTemplateLiteral([void 0], ["\n    \\to\n    \\leftarrow\n    \\leftrightarrow\n    \\Rightarrow\n    \\Leftarrow\n    \\Leftrightarrow\n    \\uparrow\n    \\downarrow\n    \\mapsto\n    \\rightleftharpoons\n    \\xrightarrow{\u25A1}\n    \\xleftarrow{\u25A1}\n    \\xrightarrow[\u25A1]{\u25A1}\n    \\xrightleftharpoons[\u25A1]{\u25A1}\n    \\updownarrow\n    \\Uparrow\n    \\Downarrow\n    \\Updownarrow\n    \\nearrow\n    \\searrow\n    \\swarrow\n    \\nwarrow\n    \\longrightarrow\n    \\longleftarrow\n    \\longleftrightarrow\n    \\Longrightarrow\n    \\Longleftarrow\n    \\Longleftrightarrow\n    \\longmapsto\n    \\hookrightarrow\n    \\hookleftarrow\n    \\rightleftarrows\n    \\leftrightarrows\n    \\leftrightharpoons\n    \\rightharpoonup\n    \\rightharpoondown\n    \\leftharpoonup\n    \\leftharpoondown\n    \\upharpoonleft\n    \\upharpoonright\n    \\downharpoonleft\n    \\downharpoonright\n    \\twoheadrightarrow\n    \\twoheadleftarrow\n    \\rightarrowtail\n    \\leftarrowtail\n    \\rightrightarrows\n    \\leftleftarrows\n    \\upuparrows\n    \\downdownarrows\n    \\Rrightarrow\n    \\Lleftarrow\n    \\rightsquigarrow\n    \\leftrightsquigarrow\n    \\dashrightarrow\n    \\dashleftarrow\n    \\curvearrowright\n    \\curvearrowleft\n    \\circlearrowright\n    \\circlearrowleft\n    \\looparrowright\n    \\looparrowleft\n    \\Lsh\n    \\Rsh\n    \\multimap"])))], ["greek", String.raw(_templateObject8 || (_templateObject8 = _taggedTemplateLiteral([void 0], ["\n    \\alpha\n    \\beta\n    \\gamma\n    \\delta\n    \\epsilon\n    \\varepsilon\n    \\zeta\n    \\eta\n    \\theta\n    \\vartheta\n    \\iota\n    \\kappa\n    \\lambda\n    \\mu\n    \\nu\n    \\xi\n    \\pi\n    \\rho\n    \\sigma\n    \\tau\n    \\upsilon\n    \\phi\n    \\varphi\n    \\chi\n    \\psi\n    \\omega\n    \\Gamma\n    \\Delta\n    \\Theta\n    \\Lambda\n    \\Xi\n    \\Pi\n    \\Sigma\n    \\Phi\n    \\Psi\n    \\Omega\n    \\varpi\n    \\varrho\n    \\varsigma\n    \\varkappa\n    \\digamma\n    \\Upsilon"])))], ["accents", String.raw(_templateObject9 || (_templateObject9 = _taggedTemplateLiteral([void 0], ["\n    \\hat{\u25A1}\n    \\widehat{\u25A1}\n    \\bar{\u25A1}\n    \\overline{\u25A1}\n    \\underline{\u25A1}\n    \\vec{\u25A1}\n    \\overrightarrow{\u25A1}\n    \\overleftarrow{\u25A1}\n    \\overleftrightarrow{\u25A1}\n    \\underrightarrow{\u25A1}\n    \\underleftarrow{\u25A1}\n    \\tilde{\u25A1}\n    \\widetilde{\u25A1}\n    \\dot{\u25A1}\n    \\ddot{\u25A1}\n    \\dddot{\u25A1}\n    \\check{\u25A1}\n    \\breve{\u25A1}\n    \\acute{\u25A1}\n    \\grave{\u25A1}\n    \\mathring{\u25A1}\n    \\overarc{\u25A1}\n    \u25A1'\n    \u25A1''\n    \u25A1'''"])))], ["negated", String.raw(_templateObject0 || (_templateObject0 = _taggedTemplateLiteral(["\n    \nless\n    \ngtr\n    \nleq\n    \ngeq\n    lneq\n    gneq\n    lneqq\n    gneqq\n    lnsim\n    gnsim\n    \nprec\n    \nsucc\n    \npreceq\n    \nsucceq\n    precnsim\n    succnsim\n    \nsim\n    \ncong\n    \nsubseteq\n    \nsupseteq\n    subsetneq\n    supsetneq\n    subsetneqq\n    supsetneqq\n    \nmid\n    \nparallel\n    \nvdash\n    \nvDash\n    \nVdash\n    \nVDash\n    \ntriangleleft\n    \ntriangleright\n    \ntrianglelefteq\n    \ntrianglerighteq\n    \nexists\n    \nleftarrow\n    \nrightarrow\n    \nleftrightarrow\n    \nLeftarrow\n    \nRightarrow\n    \nLeftrightarrow"], ["\n    \\nless\n    \\ngtr\n    \\nleq\n    \\ngeq\n    \\lneq\n    \\gneq\n    \\lneqq\n    \\gneqq\n    \\lnsim\n    \\gnsim\n    \\nprec\n    \\nsucc\n    \\npreceq\n    \\nsucceq\n    \\precnsim\n    \\succnsim\n    \\nsim\n    \\ncong\n    \\nsubseteq\n    \\nsupseteq\n    \\subsetneq\n    \\supsetneq\n    \\subsetneqq\n    \\supsetneqq\n    \\nmid\n    \\nparallel\n    \\nvdash\n    \\nvDash\n    \\nVdash\n    \\nVDash\n    \\ntriangleleft\n    \\ntriangleright\n    \\ntrianglelefteq\n    \\ntrianglerighteq\n    \\nexists\n    \\nleftarrow\n    \\nrightarrow\n    \\nleftrightarrow\n    \\nLeftarrow\n    \\nRightarrow\n    \\nLeftrightarrow"])))], ["misc", String.raw(_templateObject1 || (_templateObject1 = _taggedTemplateLiteral([void 0], ["\n    \\hbar\n    \\ell\n    \\Re\n    \\Im\n    \\wp\n    \\aleph\n    \\beth\n    \\gimel\n    \\daleth\n    \\eth\n    \\mho\n    \\Finv\n    \\Game\n    \\complement\n    \\imath\n    \\jmath\n    \\lambdabar\n    \\measuredangle\n    \\sphericalangle\n    \\triangle\n    \\triangledown\n    \\blacktriangle\n    \\blacktriangledown\n    \\square\n    \\blacksquare\n    \\lozenge\n    \\blacklozenge\n    \\bigstar\n    \\clubsuit\n    \\diamondsuit\n    \\heartsuit\n    \\spadesuit\n    \\flat\n    \\natural\n    \\sharp\n    \\checkmark\n    \\maltese\n    \\circledR\n    \\circledS\n    \\yen\n    \\pounds\n    \\backprime\n    \\diagup\n    \\diagdown\n    \\backslash\n    \\ulcorner\n    \\urcorner\n    \\llcorner\n    \\lrcorner\n    \\langle\n    \\rangle\n    \\lfloor\n    \\rfloor\n    \\lceil\n    \\rceil\n    \\Vert"])))], ["letters", String.raw(_templateObject10 || (_templateObject10 = _taggedTemplateLiteral(["\n    mathbb{A}\n    mathbb{B}\n    mathbb{C}\n    mathbb{D}\n    mathbb{E}\n    mathbb{F}\n    mathbb{G}\n    mathbb{H}\n    mathbb{I}\n    mathbb{J}\n    mathbb{K}\n    mathbb{L}\n    mathbb{M}\n    mathbb{N}\n    mathbb{O}\n    mathbb{P}\n    mathbb{Q}\n    mathbb{R}\n    mathbb{S}\n    mathbb{T}\n    mathbb{U}\n    mathbb{V}\n    mathbb{W}\n    mathbb{X}\n    mathbb{Y}\n    mathbb{Z}\n    mathcal{A}\n    mathcal{B}\n    mathcal{C}\n    mathcal{D}\n    mathcal{E}\n    mathcal{F}\n    mathcal{G}\n    mathcal{H}\n    mathcal{I}\n    mathcal{J}\n    mathcal{K}\n    mathcal{L}\n    mathcal{M}\n    mathcal{N}\n    mathcal{O}\n    mathcal{P}\n    mathcal{Q}\n    mathcal{R}\n    mathcal{S}\n    mathcal{T}\n    mathcal{U}\n    mathcal{V}\n    mathcal{W}\n    mathcal{X}\n    mathcal{Y}\n    mathcal{Z}\n    mathfrak{A}\n    mathfrak{B}\n    mathfrak{C}\n    mathfrak{D}\n    mathfrak{E}\n    mathfrak{F}\n    mathfrak{G}\n    mathfrak{H}\n    mathfrak{I}\n    mathfrak{J}\n    mathfrak{K}\n    mathfrak{L}\n    mathfrak{M}\n    mathfrak{N}\n    mathfrak{O}\n    mathfrak{P}\n    mathfrak{Q}\n    mathfrak{R}\n    mathfrak{S}\n    mathfrak{T}\n    mathfrak{U}\n    mathfrak{V}\n    mathfrak{W}\n    mathfrak{X}\n    mathfrak{Y}\n    mathfrak{Z}\n    mathfrak{a}\n    mathfrak{b}\n    mathfrak{c}\n    mathfrak{d}\n    mathfrak{e}\n    mathfrak{f}\n    mathfrak{g}\n    mathfrak{h}\n    mathfrak{i}\n    mathfrak{j}\n    mathfrak{k}\n    mathfrak{l}\n    mathfrak{m}\n    mathfrak{n}\n    mathfrak{o}\n    mathfrak{p}\n    mathfrak{q}\n    mathfrak{r}\n    mathfrak{s}\n    mathfrak{t}\n    mathfrak{u}\n    mathfrak{v}\n    mathfrak{w}\n    mathfrak{x}\n    mathfrak{y}\n    mathfrak{z}"], ["\n    \\mathbb{A}\n    \\mathbb{B}\n    \\mathbb{C}\n    \\mathbb{D}\n    \\mathbb{E}\n    \\mathbb{F}\n    \\mathbb{G}\n    \\mathbb{H}\n    \\mathbb{I}\n    \\mathbb{J}\n    \\mathbb{K}\n    \\mathbb{L}\n    \\mathbb{M}\n    \\mathbb{N}\n    \\mathbb{O}\n    \\mathbb{P}\n    \\mathbb{Q}\n    \\mathbb{R}\n    \\mathbb{S}\n    \\mathbb{T}\n    \\mathbb{U}\n    \\mathbb{V}\n    \\mathbb{W}\n    \\mathbb{X}\n    \\mathbb{Y}\n    \\mathbb{Z}\n    \\mathcal{A}\n    \\mathcal{B}\n    \\mathcal{C}\n    \\mathcal{D}\n    \\mathcal{E}\n    \\mathcal{F}\n    \\mathcal{G}\n    \\mathcal{H}\n    \\mathcal{I}\n    \\mathcal{J}\n    \\mathcal{K}\n    \\mathcal{L}\n    \\mathcal{M}\n    \\mathcal{N}\n    \\mathcal{O}\n    \\mathcal{P}\n    \\mathcal{Q}\n    \\mathcal{R}\n    \\mathcal{S}\n    \\mathcal{T}\n    \\mathcal{U}\n    \\mathcal{V}\n    \\mathcal{W}\n    \\mathcal{X}\n    \\mathcal{Y}\n    \\mathcal{Z}\n    \\mathfrak{A}\n    \\mathfrak{B}\n    \\mathfrak{C}\n    \\mathfrak{D}\n    \\mathfrak{E}\n    \\mathfrak{F}\n    \\mathfrak{G}\n    \\mathfrak{H}\n    \\mathfrak{I}\n    \\mathfrak{J}\n    \\mathfrak{K}\n    \\mathfrak{L}\n    \\mathfrak{M}\n    \\mathfrak{N}\n    \\mathfrak{O}\n    \\mathfrak{P}\n    \\mathfrak{Q}\n    \\mathfrak{R}\n    \\mathfrak{S}\n    \\mathfrak{T}\n    \\mathfrak{U}\n    \\mathfrak{V}\n    \\mathfrak{W}\n    \\mathfrak{X}\n    \\mathfrak{Y}\n    \\mathfrak{Z}\n    \\mathfrak{a}\n    \\mathfrak{b}\n    \\mathfrak{c}\n    \\mathfrak{d}\n    \\mathfrak{e}\n    \\mathfrak{f}\n    \\mathfrak{g}\n    \\mathfrak{h}\n    \\mathfrak{i}\n    \\mathfrak{j}\n    \\mathfrak{k}\n    \\mathfrak{l}\n    \\mathfrak{m}\n    \\mathfrak{n}\n    \\mathfrak{o}\n    \\mathfrak{p}\n    \\mathfrak{q}\n    \\mathfrak{r}\n    \\mathfrak{s}\n    \\mathfrak{t}\n    \\mathfrak{u}\n    \\mathfrak{v}\n    \\mathfrak{w}\n    \\mathfrak{x}\n    \\mathfrak{y}\n    \\mathfrak{z}"])))], ["spaces", String.raw(_templateObject11 || (_templateObject11 = _taggedTemplateLiteral(["\n    ,\n    :\n    ;\n    quad\n    qquad\n    ldots\n    cdots\n    \x0Bdots\n    ddots"], ["\n    \\,\n    \\:\n    \\;\n    \\quad\n    \\qquad\n    \\ldots\n    \\cdots\n    \\vdots\n    \\ddots"])))]].map(function (_ref22) {
    var _ref23 = _slicedToArray(_ref22, 2),
      key = _ref23[0],
      s = _ref23[1];
    return [key, s.trim().split(/\n\s*/)];
  });
  var GROUPS = [["structures", "\\frac{□}{□}\\;\\sqrt{□}"], ["brackets", "(□)\\;[□]"], ["sums", "\\sum\\;\\int"], ["matrices", "\\begin{bmatrix}□&□\\\\□&□\\end{bmatrix}"], ["accents", "\\vec{a}\\;\\bar{a}\\;\\hat{a}"], ["greek", "\\lambda\\,\\omega\\,\\theta"], ["letters", "\\mathbb{R}\\,\\mathcal{L}\\,\\mathfrak{g}"], ["operators", "\\pm\\bullet\\otimes"], ["relations", "\\leq\\neq\\approx"], ["negated", "\\nless\\,\\nmid\\,\\nsim"], ["arrows", "\\leftrightarrow\\Downarrow"], ["misc", "\\partial\\infty\\ell"], ["spaces", "\\cdots\\;\\ddots"], ["favourites", "\\bigstar"]];
  var T = {
    title: ["Berumus", "Berumus"],
    "tab.edit": ["Editor", "Editor"],
    "tab.number": ["Numbers", "Nomor"],
    "tab.settings": ["Settings", "Setelan"],
    "tab.convert": ["Convert", "Konversi"],
    language: ["Language", "Bahasa"],
    about: ["About Berumus", "Tentang Berumus"],
    "about.version": ["version {0}", "versi {0}"],
    "about.what": ["Equation editor for Word and LibreOffice. It opens and writes equation objects, converts from and to LaTeX, and numbers equations.", "Editor persamaan untuk Word dan LibreOffice. Berumus membuka dan menulis objek persamaan, mengonversi dari dan ke LaTeX, serta memberi nomor persamaan."],
    "about.get": ["Download and new versions: github.com/madsyair/berumus", "Unduhan dan versi baru: github.com/madsyair/berumus"],
    "about.source": ["Guide, help and source code", "Petunjuk, bantuan, dan kode sumber"],
    "about.licence": ["Free software under the MIT licence: you may use, change and share it.", "Perangkat lunak bebas berlisensi MIT: boleh dipakai, diubah, dan dibagikan."],
    "about.text": ["Text of the licence", "Teks lisensi"],
    "about.parts": ["Parts made by others have licences of their own:", "Bagian buatan pihak lain memiliki lisensinya sendiri:"],
    "about.marks": ["MathType is a trademark of Wiris, Word of Microsoft. Berumus is not made or supported by them.", "MathType adalah merek dagang Wiris, Word merek dagang Microsoft. Berumus bukan buatan mereka dan tidak didukung oleh mereka."],
    "p.structures": ["Structures", "Struktur"],
    "p.brackets": ["Brackets and braces", "Kurung"],
    "p.sums": ["Sums and integrals", "Jumlah dan integral"],
    "p.matrices": ["Matrices", "Matriks"],
    "p.operators": ["Operators", "Operator"],
    "p.relations": ["Relations", "Relasi"],
    "p.arrows": ["Arrows", "Panah"],
    "p.greek": ["Greek", "Yunani"],
    "p.accents": ["Accents", "Aksen"],
    "p.negated": ["Negated relations", "Relasi negasi"],
    "p.misc": ["Other symbols", "Simbol lain"],
    "p.letters": ["Letters ℝ 𝓛 𝔤", "Huruf ℝ 𝓛 𝔤"],
    "p.spaces": ["Spaces and dots", "Spasi dan titik"],
    "p.favourites": ["Favourites", "Favorit"],
    palette: ["Symbols", "Simbol"],
    search: ["Search symbols", "Cari simbol"],
    noMatch: ["No symbol with that name.", "Tidak ada simbol dengan nama itu."],
    removeHint: ["Right-click or Delete removes it", "Klik kanan atau tombol Delete untuk menghapus"],
    noFavourites: ['Add the equation below with "Add to favourites".', 'Tambahkan persamaan di bawah lewat "Tambah ke favorit".'],
    favourite: ["Add to favourites", "Tambah ke favorit"],
    favouriteDone: ["Added to favourites. Right-click it there to remove it.", "Ditambahkan ke favorit. Klik kanan di sana untuk menghapusnya."],
    rows: ["Rows", "Baris"],
    columns: ["Columns", "Kolom"],
    brackets: ["Brackets", "Kurung"],
    add: ["Add matrix", "Tambah matriks"],
    next: ["Next □", "□ berikutnya"],
    nextHint: ["Go to the next empty slot (Ctrl+Space)", "Ke kotak kosong berikutnya (Ctrl+Spasi)"],
    latex: ["LaTeX", "LaTeX"],
    field: ["Equation: type here, or choose symbols above", "Persamaan: ketik di sini, atau pilih simbol di atas"],
    bold: ["Bold", "Tebal"],
    italic: ["Italic", "Miring"],
    upright: ["Upright", "Tegak"],
    letters: ["Letter style", "Gaya huruf"],
    "l.": ["Letters", "Huruf"],
    "l.normal": ["Normal", "Normal"],
    "l.bi": ["Bold italic", "Tebal miring"],
    "l.bb": ["Blackboard ℝ", "Papan tulis ℝ"],
    "l.cal": ["Script 𝓛", "Skrip 𝓛"],
    "l.frak": ["Fraktur 𝔤", "Fraktur 𝔤"],
    "l.text": ["Text", "Teks"],
    letterSize: ["Size of the selection", "Ukuran bagian terpilih"],
    "z.": ["Size", "Ukuran"],
    "z.1": ["Normal", "Normal"],
    "z.scriptsize": ["Superscript, subscript", "Pangkat, indeks"],
    "z.tiny": ["Second-level script", "Pangkat/indeks tingkat dua"],
    "z.small": ["Small", "Kecil"],
    "z.large": ["Large", "Besar"],
    "z.Large": ["Larger", "Lebih besar"],
    "z.huge": ["Largest", "Paling besar"],
    sup: ["Superscript", "Superskrip (pangkat)"],
    sub: ["Subscript", "Subskrip (indeks)"],
    scripts: ["Letters and scripts", "Huruf, pangkat, dan indeks"],
    scriptsHint: ['Applied when an equation is inserted, and by "Same look for all equations".', 'Diterapkan saat persamaan disisipkan, dan oleh "Samakan tampilan semua persamaan".'],
    supSize: ["Superscript size", "Ukuran pangkat"],
    subSize: ["Subscript size", "Ukuran indeks"],
    standard: ["Standard", "Standar"],
    "k.small": ["Smaller", "Lebih kecil"],
    "k.large": ["Larger", "Lebih besar"],
    "k.Large": ["As normal text", "Seperti teks normal"],
    preview: ["Preview", "Pratinjau"],
    place: ["Placement", "Letak"],
    inline: ["In the text", "Di dalam teks"],
    display: ["On its own line", "Baris sendiri"],
    numbered: ["Own line, numbered", "Baris sendiri, bernomor"],
    format: ["Save as", "Simpan sebagai"],
    "format.word": ["Word equation", "Persamaan Word"],
    "format.mathtype": ["Equation object", "Objek persamaan"],
    insert: ["Insert", "Sisipkan"],
    update: ["Update equation", "Perbarui persamaan"],
    fresh: ["New", "Baru"],
    load: ["Edit selected equation", "Edit yang dipilih"],
    toggle: ["Toggle TeX", "Alihkan TeX"],
    toggleHint: ["Turn LaTeX at the cursor or in the selection into equations, or the selected equation into LaTeX", "Ubah LaTeX terpilih menjadi persamaan, atau persamaan terpilih menjadi LaTeX"],
    "toggled.equation": ["LaTeX turned into an equation.", "LaTeX diubah menjadi persamaan."],
    "toggled.latex": ["Equation turned into LaTeX.", "Persamaan diubah menjadi LaTeX."],
    previous: ["Previous equation", "Persamaan sebelumnya"],
    following: ["Next equation", "Persamaan berikutnya"],
    copyAs: ["Copy:", "Salin:"],
    picture: ["From picture", "Dari gambar"],
    pictureHint: ['Read a printed formula from a picture. You can also press Ctrl+V here after a screenshot, or select a picture in the document and choose "Edit selected equation". Nothing leaves this computer.', 'Membaca rumus cetak dari gambar. Bisa juga tekan Ctrl+V di sini setelah tangkapan layar, atau pilih gambar di dokumen lalu "Edit persamaan terpilih". Gambar tidak dikirim ke mana pun.'],
    "step.load": ["Preparing the formula reader (slow the first time)…", "Menyiapkan pembaca rumus (yang pertama agak lama)…"],
    "step.read": ["Reading the picture…", "Membaca gambar…"],
    pictureDone: ["Formula read. Compare it with the picture before you insert it.", "Rumus terbaca. Bandingkan dengan gambarnya sebelum disisipkan."],
    saveAs: ["Save picture:", "Simpan gambar:"],
    open: ["Open MathType file…", "Buka berkas MathType…"],
    refer: ["Refer to an equation", "Rujuk persamaan"],
    numberIntro: ["Put the cursor in the text, then click the equation you mean. Its number is inserted there and follows when it changes.", "Letakkan kursor di teks, lalu klik persamaan yang dimaksud. Nomornya disisipkan di sana dan ikut berubah jika nomor itu berubah."],
    which: ["Find by number or LaTeX", "Cari nomor atau LaTeX"],
    noEquation: ["No equation matches.", "Tidak ada persamaan yang cocok."],
    reload: ["Refresh list", "Muat ulang daftar"],
    updateNumbers: ["Update numbers", "Perbarui nomor"],
    goto: ["Go to", "Lihat"],
    noNumbers: ["There are no equations in the text yet.", "Belum ada persamaan di dokumen ini."],
    noBookmark: ['Cannot be referred to yet. Run "Number all equations" on the Convert tab first.', 'Belum bisa dirujuk. Jalankan "Nomori semua persamaan" di tab Konversi dahulu.'],
    numbersDone: ["Numbers and references are up to date.", "Nomor dan rujukan sudah diperbarui."],
    refDone: ["Reference to ({0}) inserted.", "Rujukan ke ({0}) disisipkan."],
    here: ["In this document", "Di dokumen ini"],
    latexChoices: ["LaTeX and equations", "LaTeX dan persamaan"],
    make: ["LaTeX becomes", "LaTeX menjadi"],
    makeHint: ["For LaTeX between marks such as $…$ or [tex]…[/tex]: Toggle TeX, LaTeX back to equations, and converted copies.", "Untuk LaTeX di antara tanda seperti $…$ atau [tex]…[/tex]: Alihkan TeX, Kembalikan LaTeX, dan salinan hasil konversi."],
    from: ["Turn into LaTeX", "Diubah ke LaTeX"],
    "from.all": ["All equations", "Semua persamaan"],
    "from.word": ["Only Word equations", "Hanya persamaan Word"],
    "from.mathtype": ["Only equation objects", "Hanya objek persamaan"],
    fromHint: ["The other equations stay as they are. Toggle TeX always changes the equation you select.", "Persamaan jenis lain tidak diubah. Alihkan TeX selalu mengubah persamaan yang Anda pilih."],
    "choose.change": ["Change…", "Ubah…"],
    made: ["LaTeX becomes: {0}.", "LaTeX menjadi: {0}."],
    taken: ["To LaTeX: {0}, written as {1}.", "Ke LaTeX: {0}, ditulis {1}."],
    "make.word": ["Word equation", "Persamaan Word"],
    "make.mathtype": ["Equation object", "Objek persamaan"],
    fromlatex: ["LaTeX back to equations", "Kembalikan LaTeX ke persamaan"],
    fromlatexHint: ["Changes the LaTeX between $…$, $$…$$, \\(…\\), \\[…\\] or [tex]…[/tex] in the text itself; only in the selection, if there is one. Undo brings it back.", "Mengubah LaTeX di antara $…$, $$…$$, \\(…\\), \\[…\\], atau [tex]…[/tex] langsung di teksnya; hanya bagian yang dipilih, jika ada. Bisa dibatalkan dengan Undo."],
    restored: ["{0} LaTeX formulas turned into equations.", "{0} rumus LaTeX menjadi persamaan."],
    noLatex: ["There is no LaTeX between $…$, $$…$$, \\(…\\), \\[…\\] or [tex]…[/tex] here.", "Tidak ada LaTeX di antara $…$, $$…$$, \\(…\\), \\[…\\], atau [tex]…[/tex] di sini."],
    notRestored: ["{0} could not be read and stay as they are, such as {1} : {2}", "{0} tidak bisa dibaca dan dibiarkan apa adanya, misalnya {1} : {2}"],
    copyOf: ["Make a converted copy", "Buat salinan hasil konversi"],
    convertIntro: ["Converts a copy. Your document is not changed.", "Yang diubah adalah salinan. Dokumen Anda tetap utuh."],
    source: ["Document", "Dokumen"],
    "source.this": ["The open document", "Dokumen yang terbuka"],
    "source.file": ["A .docx file", "Berkas .docx"],
    choose: ["Choose file…", "Pilih berkas…"],
    "c.mathtype": ["Equation objects to Word equations", "Objek persamaan ke persamaan Word"],
    "c.mathtypeHint": ["Also reads Equation Editor 3.0 objects.", "Juga membaca objek Equation Editor 3.0."],
    "c.word": ["Word equations to equation objects", "Persamaan Word ke objek persamaan"],
    "c.wordHint": ["For people who edit in MathType.", "Untuk penerima yang mengedit dengan MathType."],
    "c.pictures": ["Pictures back to equations", "Gambar kembali ke persamaan"],
    "c.picturesHint": ["For equations that Word turned into pictures.", "Untuk persamaan yang diubah Word menjadi gambar."],
    "c.latex": ["LaTeX to equations", "LaTeX ke persamaan"],
    "c.latexHint": ["Text between $…$, $$…$$, \\(…\\), \\[…\\] or [tex]…[/tex].", "Teks di antara $…$, $$…$$, \\(…\\), \\[…\\], atau [tex]…[/tex]."],
    "c.tolatex": ["Equations to LaTeX", "Persamaan ke LaTeX"],
    "c.tolatexHint": ["The equations become text.", "Persamaannya menjadi teks."],
    marks: ["Write LaTeX as", "Ditulis sebagai"],
    change: ["Change LaTeX marks", "Ganti tanda LaTeX"],
    into: ["Into", "Menjadi"],
    "c.marks": ["In the document", "Di dokumen"],
    "c.marksHint": ["For example $…$ to [tex]…[/tex] for exam software.", "Misalnya $…$ menjadi [tex]…[/tex] untuk aplikasi soal ujian."],
    textHint: ["Or paste text with formulas here", "Atau tempel teks berisi rumus di sini"],
    remark: ["Change and copy", "Ganti dan salin"],
    remarked: ["{0} formulas changed. The text is copied.", "{0} rumus diganti. Teksnya sudah disalin."],
    noFormulas: ["No formulas to change in this text.", "Tidak ada rumus yang perlu diganti di teks ini."],
    "c.number": ["Number all equations", "Nomori semua persamaan"],
    "c.numberHint": ["Every equation on its own line; also renews numbers and references.", "Semua persamaan di baris sendiri; nomor dan rujukan ikut diperbarui."],
    "c.format": ["Same look for all equations", "Samakan tampilan semua persamaan"],
    "c.formatHint": ["Uses the font, size, colour and letter settings.", "Memakai pilihan huruf, ukuran, warna, dan gaya di Setelan."],
    "c.export": ["Export equations as pictures", "Ekspor persamaan sebagai gambar"],
    "c.exportHint": ["A zip file with SVG, PNG and MathType WMF.", "Berkas zip berisi SVG, PNG, dan WMF MathType."],
    shortcuts: ["Keyboard shortcuts", "Pintasan keyboard"],
    shortcutsHint: ["They work in the text and in this pane. In the editor, Ctrl+Enter inserts the equation.", "Berlaku di teks dan di panel ini. Di editor, Ctrl+Enter menyisipkan persamaan."],
    "key.new": ["New equation", "Persamaan baru"],
    "key.load": ["Edit equation", "Ubah persamaan"],
    "key.toggle": ["LaTeX / equation", "LaTeX / persamaan"],
    "key.fromlatex": ["All LaTeX to equations", "Semua LaTeX ke persamaan"],
    "key.number": ["Refer to equation", "Rujuk persamaan"],
    "key.numbering": ["Number format", "Atur penomoran"],
    "key.renew": ["Update numbers", "Perbarui nomor"],
    "key.previous": ["Previous equation", "Persamaan sebelumnya"],
    "key.following": ["Next equation", "Persamaan berikutnya"],
    "key.convert": ["Convert document", "Konversi dokumen"],
    "key.settings": ["Settings", "Setelan"],
    "key.about": ["About Berumus", "Tentang Berumus"],
    look: ["Look of new equations", "Tampilan persamaan baru"],
    font: ["Font", "Huruf"],
    "font.word": ["Word (Cambria Math)", "Word (Cambria Math)"],
    "font.latex": ["LaTeX (Latin Modern Math)", "LaTeX (Latin Modern Math)"],
    "font.termes": ["TeX Gyre Termes (Times)", "TeX Gyre Termes (Times)"],
    "font.pagella": ["TeX Gyre Pagella (Palatino)", "TeX Gyre Pagella (Palatino)"],
    "font.schola": ["TeX Gyre Schola (Century)", "TeX Gyre Schola (Century)"],
    "font.bonum": ["TeX Gyre Bonum (Bookman)", "TeX Gyre Bonum (Bookman)"],
    "font.other": ["Another maths font…", "Huruf matematika lain…"],
    fontName: ["Name of the font", "Nama huruf"],
    "font.times": ["Times style (STIX Two Math)", "Gaya Times (STIX Two Math)"],
    fontHint: ["The editor always shows LaTeX letters. Equation objects use LaTeX letters when Cambria Math or another font of your own is chosen.", "Editor selalu memakai huruf LaTeX. Objek persamaan memakai huruf LaTeX jika yang dipilih Cambria Math atau huruf lain milik Anda."],
    size: ["Size", "Ukuran"],
    "size.auto": ["As the text", "Ikuti teks"],
    colour: ["Colour", "Warna"],
    "colour.auto": ["As the text", "Ikuti teks"],
    numbering: ["Equation numbers", "Nomor persamaan"],
    side: ["Position", "Posisi"],
    right: ["Right", "Kanan"],
    left: ["Left", "Kiri"],
    none: ["None", "Tanpa"],
    by: ["Count", "Urutan nomor"],
    "by.0": ["Continuous: 1, 2, 3", "Berlanjut: 1, 2, 3"],
    "by.1": ["By chapter: 2.1, 2.2", "Per bab: 2.1, 2.2"],
    "by.2": ["By section: 2.3.1, 2.3.2", "Per subbab: 2.3.1, 2.3.2"],
    separator: ["Separator", "Pemisah"],
    chapterHint: ["Chapters are the paragraphs with the style Heading 1, sections those with Heading 2. Their own numbers are used, such as 2 for BAB II; without numbers they are counted.", "Bab diambil dari judul bergaya Heading 1, subbab dari Heading 2. Nomor judul itu dipakai, misalnya 2 untuk BAB II. Judul tanpa nomor dihitung urut."],
    point: ["Or set the numbers yourself, from the cursor on:", "Atau tentukan sendiri, berlaku mulai dari posisi kursor:"],
    chapter: ["Chapter", "Bab"],
    section: ["Section", "Subbab"],
    pointSet: ["Set here", "Terapkan di sini"],
    pointDone: ["Set from the cursor on.", "Berlaku mulai dari posisi kursor."],
    pointAt: ["From here on: {0}", "Mulai dari sini: {0}"],
    remove: ["Remove", "Hapus"],
    formatDone: ["{0} numbers and their references changed.", "{0} nomor dan rujukannya sudah diubah."],
    formatNew: ["New numbers will look like this.", "Nomor baru akan memakai bentuk ini."],
    "err.point": ["Type a chapter or section number, such as 3 (or a letter, such as A).", "Isi nomor bab atau subbab, misalnya 3 (atau huruf, misalnya A)."],
    "err.nochapters": ["This document has no chapters yet. Give the chapter titles the style Heading 1, set the chapter number in the Numbers tab, or count continuously.", "Dokumen ini belum punya bab. Beri judul bab gaya Heading 1, isi nomor bab di tab Nomor, atau pilih urutan berlanjut."],
    "err.nosections": ["This document has no sections yet. Give their titles the style Heading 2, set the section number in the Numbers tab, or count by chapter.", "Dokumen ini belum punya subbab. Beri judul subbab gaya Heading 2, isi nomor subbab di tab Nomor, atau pilih urutan per bab."],
    "err.maintext": ["Put the cursor in the main text first.", "Letakkan kursor di teks utama dahulu."],
    working: ["Working…", "Sedang diproses…"],
    converted: ["{0} equations done.", "{0} persamaan selesai."],
    opened: ["The result is open as a new document. Save it under a new name.", "Hasilnya terbuka sebagai dokumen baru. Simpan dengan nama baru."],
    nothing: ["Nothing to convert in this document.", "Tidak ada yang perlu dikonversi di dokumen ini."],
    renewed: ["No new equations to number. Existing numbers were renewed.", "Tidak ada persamaan baru untuk dinomori. Nomor yang ada sudah diperbarui."],
    failed: ["{0} left as they were:", "{0} dibiarkan seperti semula:"],
    download: ["Download result", "Unduh hasil"],
    inserted: ["Equation inserted.", "Persamaan disisipkan."],
    updated: ["Equation updated.", "Persamaan diperbarui."],
    slots: ["It still has empty boxes (□).", "Masih ada kotak kosong (□)."],
    loaded: ["Editing the selected equation.", "Mengedit persamaan terpilih."],
    loadedText: ["Loaded the selected LaTeX.", "LaTeX terpilih dimuat."],
    copied: ["{0} copied.", "{0} disalin."],
    saved: ["Saved as {0}.", "Disimpan sebagai {0}."],
    "err.word": ["Open this pane in Word to use this. Converting a .docx file works here too.", "Buka panel ini di Word untuk memakainya. Konversi berkas .docx tetap bisa di sini."],
    "err.nodocument": ["No document is open.", "Tidak ada dokumen yang terbuka."],
    "err.toggle": ["Select an equation or LaTeX, or put the cursor in LaTeX such as $x^2$.", "Pilih persamaan atau LaTeX, atau letakkan kursor di LaTeX seperti $x^2$."],
    "err.select": ["Select one equation in the document first.", "Pilih dahulu satu persamaan di dokumen."],
    "err.picture": ["This picture cannot be opened.", "Gambar ini tidak bisa dibuka."],
    "err.blank": ["No formula found in this picture.", "Tidak ada rumus yang ditemukan di gambar ini."],
    "err.noreader": ["The formula reader is not installed. Run the installer again and include it.", "Pembaca rumus belum terpasang. Jalankan lagi installer dan sertakan bagian itu."],
    "err.oldengine": ["Your Word uses an old browser engine that cannot do this. Open {0} in Edge instead.", "Word Anda memakai mesin peramban lama yang tidak mampu. Buka {0} di Edge."],
    "err.nomore": ["No more equations in that direction.", "Tidak ada persamaan lagi ke arah itu."],
    "err.mathml": ["The MathML text is not well-formed.", "Teks MathML tidak lengkap atau salah."],
    "err.nofont": ["Choose a font, size or colour in Settings first.", "Pilih dahulu huruf, ukuran, atau warna di Setelan."],
    "err.changed": ["The selection has changed. Select the equation again.", "Pilihan berubah. Pilih lagi persamaannya."],
    "err.empty": ["The equation is empty.", "Persamaannya masih kosong."],
    "err.core": ["The equation core could not be loaded. Run the installer again.", "Inti persamaan tidak bisa dimuat. Jalankan lagi installer."],
    "err.colour": ["{0} is not a colour.", "{0} bukan warna."],
    "err.font": ["The font {0} is not loaded.", "Huruf {0} belum dimuat."],
    "err.host": ["Word reported: {0}", "Pesan dari Word: {0}"],
    "err.mixed": ["There is more than the equation here, so nothing was changed. Select just the equation.", "Di sini ada lebih dari persamaannya, jadi tidak ada yang diubah. Pilih persamaannya saja."],
    "err.marks": ["Tracked changes, comments, notes or bookmarks are inside this equation, so it was left as it is.", "Di dalam persamaan ini ada perubahan terlacak, komentar, catatan, atau penanda, jadi dibiarkan apa adanya."],
    "err.bigdocx": ["This document is too large.", "Dokumen ini terlalu besar."],
    "err.notdocx": ["This is not a .docx document.", "Ini bukan dokumen .docx."],
    "err.damaged": ["The equation data is damaged or not recognised.", "Data persamaan rusak atau tidak dikenali."],
    "err.version": ["MathType format version {0} is not supported.", "Format MathType versi {0} tidak didukung."],
    "err.template": ["MathType template {0} is not supported.", "Templat MathType {0} tidak didukung."],
    "err.noequation": ["There is no equation object in this file.", "Tidak ada objek persamaan di berkas ini."],
    "err.toolarge": ["The equation is too large.", "Persamaan terlalu besar."],
    "err.deep": ["The formula is nested too deeply.", "Rumus terlalu dalam bersarang."],
    "err.incomplete": ["The formula is not complete.", "Rumus belum lengkap."],
    "err.brace": ["There is a } without a {.", "Ada } tanpa {."],
    "err.misplaced": ["{0} cannot stand here.", "{0} tidak pada tempatnya."],
    "err.doublesub": ["Two subscripts on one symbol.", "Subskrip ganda pada satu simbol."],
    "err.doublesup": ["Two superscripts on one symbol.", "Superskrip ganda pada satu simbol."],
    "err.argument": ["A value is missing.", "Ada nilai yang belum diisi."],
    "err.delimiter": ["{0} is not a bracket.", "{0} bukan tanda kurung."],
    "err.command": ["Unknown command: {0}", "Perintah tidak dikenal: {0}"],
    "err.environment": ["Unknown environment: {0}", "Lingkungan tidak dikenal: {0}"],
    "err.end": ["\\end does not match \\begin{{0}}.", "\\end tidak cocok dengan \\begin{{0}}."],
    position: [" (position {0})", " (posisi {0})"]
  };
  var LANGUAGES = [["en", "EN"], ["id", "ID"]];
  var index = 0;
  var language = function language() {
    return LANGUAGES[index][0];
  };
  function setLanguage(code) {
    index = code === "id" ? 1 : 0;
  }
  function tr(key) {
    for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) {
      args[_key3 - 1] = arguments[_key3];
    }
    var t = T[key];
    return t ? t[index].replace(/\{(\d)\}/g, function (_, i2) {
      return args[i2] === void 0 ? "" : args[i2];
    }) : key;
  }
  function explain(e) {
    if (e && e.isEq) return _callSpread(tr, void 0, [e.key].concat(_toConsumableArray(e.args))) + (e.position ? tr("position", e.position) : "");
    return tr("err.host", e && (e.message || e.code) || String(e));
  }
  var MACROS = {
    oiint: "\\mathop{\\vcenter{\\Large\\bigcirc}\\kern-1.55em\\iint}\\nolimits",
    oiiint: "\\mathop{\\vcenter{\\Large\\bigcirc}\\kern-1.75em\\iiint}\\nolimits",
    ointclockwise: "\\oint",
    ointctrclockwise: "\\oint",
    coloneqq: "\\mathrel{:=}",
    lambdabar: "\\bar{\\lambda}",
    llbracket: "[\\![",
    rrbracket: "]\\!]",
    overarc: ["\\overparen{#1}", 1],
    wideparen: ["\\overparen{#1}", 1],
    sout: ["\\enclose{horizontalstrike}{#1}", 1],
    pounds: "\\text{£}",
    degree: "^{\\circ}"
  };
  var drawable = function drawable(latex) {
    return latex.replace(/\\left\\llbracket/g, "\\left[\\!\\left[").replace(/\\right\\rrbracket/g, "\\right]\\!\\right]");
  };
  function draw(latex, display, size) {
    if (/\\(text)?color(?![A-Za-z])/.test(latex)) {
      var box = document.createElement("span");
      box.innerHTML = typeset(fromLatex(latex), 12, display, null, {
        svg: true
      }).svg;
      return box;
    }
    var node = window.MathJax.tex2svg(drawable(latex), {
      display: display
    });
    if (size) node.style.fontSize = size;
    return node;
  }
  function picture(tree, size, inline, look2) {
    var p = typeset(tree, size, !inline, look2, {
      wmf: true,
      equation: true,
      halfPoint: true
    });
    return {
      wmf: fromBase64(p.wmf),
      width: p.width,
      height: p.height,
      descent: p.descent
    };
  }
  var svgFile = function svgFile(tree, size, look2) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + typeset(tree, size, true, look2, {
      svg: true
    }).svg;
  };
  function pngFile(tree, size, look2) {
    var p = typeset(tree, size, true, look2, {
        polygons: true
      }),
      k = 300 / 72;
    var canvas = document.createElement("canvas");
    canvas.width = Math.ceil(p.width * k);
    canvas.height = Math.ceil(p.height * k);
    var c = canvas.getContext("2d");
    p.polygons.forEach(function (_ref24) {
      var colour = _ref24.colour,
        contours = _ref24.contours;
      c.fillStyle = "#" + colour;
      c.beginPath();
      contours.forEach(function (points) {
        for (var i2 = 0; i2 < points.length; i2 += 2) c[i2 ? "lineTo" : "moveTo"](points[i2] * k, points[i2 + 1] * k);
        c.closePath();
      });
      c.fill("nonzero");
    });
    return fromBase64(canvas.toDataURL("image/png").split(",")[1]);
  }
  var field2 = null;
  var toField = function toField(latex) {
    return latex.replace(/\\(textcolor|color)\[HTML\]\{([0-9A-Fa-f]{6})\}/g, "\\$1{#$2}").replace(/□|\\square(?![A-Za-z])/g, "\\placeholder{}").replace(/\\left\\llbracket/g, "\\left⟦").replace(/\\right\\rrbracket/g, "\\right⟧");
  };
  var fromField = function fromField(latex) {
    return latex.replace(/\\placeholder(\[[^\]]*\])?\{\}/g, SLOT).replace(/(^|[^A-Za-z}])\{(\{[^{}]*\})\}(?=[\^_])/g, "$1$2").replace(/⟦/g, "\\llbracket ").replace(/⟧/g, "\\rrbracket ");
  };
  var MACROS2 = {
    overbracket: {
      def: "\\overline{#1}",
      args: 1
    },
    underbracket: {
      def: "\\underline{#1}",
      args: 1
    },
    sout: {
      def: "\\cancel{#1}",
      args: 1
    },
    ointclockwise: "\\oint",
    ointctrclockwise: "\\oint",
    lambdabar: "\\bar{\\lambda}",
    diagdown: "\\backslash",
    overarc: {
      def: "\\overparen{#1}",
      args: 1
    },
    wideparen: {
      def: "\\overparen{#1}",
      args: 1
    }
  };
  var SHORTCUTS = {
    "<=": "\\leq",
    ">=": "\\geq",
    "!=": "\\neq",
    "->": "\\to",
    "=>": "\\Rightarrow",
    "<->": "\\leftrightarrow",
    "+-": "\\pm",
    "...": "\\ldots",
    ">>": "\\gg",
    "<<": "\\ll",
    "~=": "\\approx"
  };
  ["sin", "cos", "tan", "cot", "sec", "csc", "sinh", "cosh", "tanh", "arcsin", "arccos", "arctan", "log", "ln", "exp", "lim", "max", "min", "sup", "inf", "det", "gcd", "dim", "ker"].forEach(function (f) {
    SHORTCUTS[f] = "\\" + f;
  });
  var supported = function supported() {
    return _typeof(window.customElements) === "object" && !!window.customElements.define && typeof window.ResizeObserver === "function" && typeof Element.prototype.attachShadow === "function";
  };
  function start(box, changed, done) {
    if (!supported()) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "lib/mathlive/mathlive.min.js";
      s.onerror = function () {
        return resolve(false);
      };
      s.onload = function () {
        var _window = window,
          MathfieldElement = _window.MathfieldElement;
        MathfieldElement.fontsDirectory = "fonts";
        MathfieldElement.soundsDirectory = null;
        field2 = new MathfieldElement();
        box.appendChild(field2);
        field2.mathVirtualKeyboardPolicy = "manual";
        field2.smartFence = false;
        field2.smartMode = false;
        field2.inlineShortcuts = SHORTCUTS;
        field2.menuItems = [];
        field2.macros = Object.assign({}, field2.macros, MACROS2);
        field2.addEventListener("input", function () {
          return changed(fromField(field2.getValue("latex")));
        });
        field2.addEventListener("keydown", function (e) {
          if (!e.ctrlKey || e.keyCode !== 13) return;
          e.preventDefault();
          e.stopPropagation();
          changed(value());
          done();
        }, true);
        resolve(true);
      };
      document.head.appendChild(s);
    });
  }
  var active = function active() {
    return !!field2;
  };
  var focus = function focus() {
    return field2.focus();
  };
  var setLabel = function setLabel(text2) {
    return field2 && field2.setAttribute("aria-label", text2);
  };
  function set(latex) {
    if (!field2) return;
    if (field2.mode === "latex") field2.executeCommand(["complete", "reject"]);
    field2.setValue(toField(latex), {
      silenceNotifications: true
    });
  }
  function insert(latex) {
    var lead = /^□[\^_']/.test(latex);
    var piece = lead ? toField(latex.slice(1)) : toField(latex.replace(SLOT, "")).replace("", "\\placeholder{}");
    var chosen = !field2.selectionIsCollapsed && !lead ? fromField(field2.getValue(field2.selection, "latex")) : "";
    var text2 = chosen && chosen !== SLOT && latex.indexOf(SLOT) >= 0 ? toField(latex.replace(SLOT, function () {
      return chosen;
    })) : piece;
    if (lead) {
      if (!field2.selectionIsCollapsed) {
        var base = fromField(field2.getValue(field2.selection, "latex"));
        field2.insert(toField("{" + base + "}" + latex.slice(1)), {
          insertionMode: "replaceSelection",
          selectionMode: "placeholder",
          focus: true
        });
        return;
      }
      if (field2.position === 0) {
        field2.insert(toField(latex), {
          selectionMode: "placeholder",
          focus: true
        });
        return;
      }
    }
    field2.insert(text2, {
      insertionMode: "replaceSelection",
      selectionMode: /placeholder/.test(text2) ? "placeholder" : "after",
      focus: true
    });
  }
  var value = function value() {
    return fromField(field2.getValue("latex"));
  };
  var selection = function selection() {
    return field2.selectionIsCollapsed ? "" : fromField(field2.getValue(field2.selection, "latex"));
  };
  function replaceSelection(latex) {
    field2.insert(toField(latex), {
      insertionMode: "replaceSelection",
      selectionMode: "item",
      focus: true
    });
  }
  function nextSlot() {
    field2.focus();
    field2.executeCommand("moveToNextPlaceholder");
  }
  var worker = null;
  var canRead = function canRead() {
    return _typeof(window.WebAssembly) === "object" && typeof window.BigInt64Array === "function";
  };
  function pixels(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob),
        img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas"),
          shrink = Math.min(1, 4e3 / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.max(1, Math.round(img.naturalWidth * shrink));
        c.height = Math.max(1, Math.round(img.naturalHeight * shrink));
        var g = c.getContext("2d");
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var _g$getImageData = g.getImageData(0, 0, c.width, c.height),
          width = _g$getImageData.width,
          height = _g$getImageData.height,
          data = _g$getImageData.data;
        resolve({
          width: width,
          height: height,
          data: data
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new EqError("err.picture"));
      };
      img.src = url;
    });
  }
  function readPicture(blob, onStep) {
    if (!canRead()) return Promise.reject(new EqError("err.oldengine", window.location.origin));
    return pixels(blob).then(function (image) {
      return new Promise(function (resolve, reject) {
        if (!worker) worker = new Worker("lib/ocr/worker.js");
        var fail2 = function fail2(message) {
          worker.terminate();
          worker = null;
          reject(message === "missing" ? new EqError("err.noreader") : new Error(message));
        };
        worker.onerror = function (e) {
          return fail2(e.message || "worker");
        };
        worker.onmessage = function (_ref25) {
          var data = _ref25.data;
          if (data.step) onStep(data.step);else if (data.error === "blank") reject(new EqError("err.blank"));else if (data.error) fail2(data.error);else if (!data.latex.length) reject(new EqError("err.blank"));else resolve(data.latex);
        };
        worker.postMessage(image, [image.data.buffer]);
      });
    });
  }
  var port = window.BerumusPort || window.chrome && window.chrome.webview;
  var open = {};
  var last = 0;
  var onCommand = null;
  var connected = function connected() {
    return !!port;
  };
  function ask(op, request) {
    if (!port) return Promise.reject(new EqError("err.word"));
    return new Promise(function (resolve, reject) {
      last += 1;
      open[last] = {
        resolve: resolve,
        reject: reject
      };
      port.postMessage(JSON.stringify(Object.assign({
        id: last,
        op: op
      }, request)));
    });
  }
  function listen(command) {
    if (!port) return;
    onCommand = command;
    ask("ready");
  }
  if (port) {
    port.addEventListener("message", function (e) {
      var m = e.data;
      if (m.command) {
        onCommand(m.command);
        return;
      }
      var _open$m$id = open[m.id],
        resolve = _open$m$id.resolve,
        reject = _open$m$id.reject;
      delete open[m.id];
      if (m.key) reject(new EqError(m.key));else if (m.error) reject(new Error(m.error));else resolve(m.result);
    });
  }
  var inWord = connected;
  function selected() {
    return _selected.apply(this, arguments);
  }
  function _selected() {
    _selected = _asyncToGenerator(_regenerator().m(function _callee8() {
      var s, text2, size, para, own, pkg, found, picture2, alone;
      return _regenerator().w(function (_context8) {
        while (1) switch (_context8.n) {
          case 0:
            _context8.n = 1;
            return ask("selection");
          case 1:
            s = _context8.v;
            text2 = s.text, size = s.size, para = new FlatPackage(s.paraXml);
            own = function own(e, start2, end) {
              return Object.assign(e, {
                start: start2,
                end: end,
                size: size,
                display: e.display || e.kind === "mathtype" && isAlone(para)
              });
            };
            if (!s.xml) {
              _context8.n = 4;
              break;
            }
            pkg = new FlatPackage(s.xml), found = firstEquation(pkg);
            if (!found) {
              _context8.n = 2;
              break;
            }
            return _context8.a(2, own(Object.assign(found, {
              text: text2
            }, around(pkg)), s.start, s.end));
          case 2:
            if (!text2.trim()) {
              _context8.n = 3;
              break;
            }
            return _context8.a(2, {
              text: text2,
              size: size,
              start: s.start,
              end: s.end,
              mixed: around(pkg).other
            });
          case 3:
            picture2 = firstPicture(pkg);
            if (!picture2) {
              _context8.n = 4;
              break;
            }
            return _context8.a(2, {
              picture: picture2
            });
          case 4:
            alone = firstEquation(para);
            if (!(alone && isAlone(para))) {
              _context8.n = 5;
              break;
            }
            return _context8.a(2, own(Object.assign(alone, around(para)), s.paraStart, s.paraEnd));
          case 5:
            return _context8.a(2, {
              size: size
            });
        }
      }, _callee8);
    }));
    return _selected.apply(this, arguments);
  }
  function isAlone(pkg) {
    var equations = 0,
      text2 = "";
    var _look = function look2(e) {
      if (typeof e === "string") return;
      if (e.name === "m:oMath" || isObject(e)) {
        equations++;
        return;
      }
      if (e.name === "w:t") text2 += e.kids.join("");
      e.kids.forEach(_look);
    };
    _look(pkg.root("word/document.xml"));
    return equations === 1 && !text2.trim();
  }
  var HOLDS = ["w:document", "w:body", "w:p", "w:r", "w:tbl", "w:tr", "w:tc", "w:ins", "w:smartTag", "m:oMathPara"];
  var SAYS_NOTHING = ["w:proofErr", "w:lastRenderedPageBreak", "w:tblGrid"];
  function around(pkg) {
    var marks2 = {},
      out = {
        before: "",
        after: ""
      };
    var equations = 0,
      more = false,
      other = false;
    var _look2 = function look2(e) {
      if (typeof e === "string") return;
      if (e.name === "m:oMath" || isObject(e)) {
        equations++;
        other = true;
        if (hasMarks(e)) more = true;
      } else if (e.name === "w:t") {
        if (_textOf(e).trim()) more = true;
      } else if (e.name === "w:bookmarkStart" || e.name === "w:bookmarkEnd") {
        (marks2[attr(e, "w:id")] = marks2[attr(e, "w:id")] || []).push([e, equations]);
      } else if (HOLDS.indexOf(e.name) >= 0) e.kids.forEach(_look2);else if (!/Pr$|PrEx$/.test(e.name) && SAYS_NOTHING.indexOf(e.name) < 0) {
        more = true;
        if (e.name !== "w:tab" && e.name !== "w:br") other = true;
      }
    };
    _look2(pkg.root("word/document.xml"));
    Object.keys(marks2).map(function (k) {
      return marks2[k];
    }).filter(function (m) {
      return m.length === 2 && attr(m[0][0], "w:name") !== "_GoBack";
    }).forEach(function (m) {
      return m.forEach(function (_ref26) {
        var _ref27 = _slicedToArray(_ref26, 2),
          e = _ref27[0],
          behind = _ref27[1];
        out[behind ? "after" : "before"] += serialize(e);
      });
    });
    return Object.assign(out, {
      mixed: more || equations !== 1,
      other: other
    });
  }
  function loadSelection() {
    return _loadSelection.apply(this, arguments);
  }
  function _loadSelection() {
    _loadSelection = _asyncToGenerator(_regenerator().m(function _callee9() {
      var s;
      return _regenerator().w(function (_context9) {
        while (1) switch (_context9.n) {
          case 0:
            _context9.n = 1;
            return selected();
          case 1:
            s = _context9.v;
            return _context9.a(2, s.tree ? {
              tree: s.tree,
              kind: s.kind
            } : {
              text: s.text || "",
              picture: s.picture
            });
        }
      }, _callee9);
    }));
    return _loadSelection.apply(this, arguments);
  }
  function equation(tree, opts, display) {
    var format = opts.format,
      look2 = opts.look,
      draw2 = opts.draw,
      size = look2 && look2.size || 12;
    if (format !== "mathtype") return {
      body: display ? "<m:oMathPara>" + toOmml(tree, look2) + "</m:oMathPara>" : toOmml(tree, look2),
      objects: []
    };
    tree = coloured(tree, look2);
    var pic = draw2(tree, size, !display, look2);
    return {
      body: objectRun(pic, "rIdOle1", "rIdImg1", 1 + Math.floor(Math.random() * 9e4)),
      objects: [{
        ole: writeOle(tree, !display, size),
        wmf: pic.wmf
      }]
    };
  }
  var fitted = function fitted(opts, size) {
    return size && !(opts.look && opts.look.size) ? Object.assign({}, opts, {
      look: Object.assign({}, opts.look, {
        size: size
      })
    }) : opts;
  };
  var replace2 = function replace2(at, e) {
    if (at.mixed) throw new EqError("err.mixed");
    return ask("replace", {
      start: at.start,
      end: at.end,
      xml: flatDocument("<w:p>" + (at.before || "") + e.body + (at.after || "") + "</w:p>", e.objects)
    });
  };
  function insertEquation(_x, _x2, _x3) {
    return _insertEquation.apply(this, arguments);
  }
  function _insertEquation() {
    _insertEquation = _asyncToGenerator(_regenerator().m(function _callee0(tree, place, opts) {
      var s, e, events, format, above, at, id;
      return _regenerator().w(function (_context0) {
        while (1) switch (_context0.n) {
          case 0:
            _context0.n = 1;
            return ask("selection");
          case 1:
            s = _context0.v;
            opts = fitted(opts, s.size);
            e = equation(tree, opts, place !== "inline");
            if (!(place === "inline")) {
              _context0.n = 2;
              break;
            }
            return _context0.a(2, replace2(s, e));
          case 2:
            if (!(place === "display")) {
              _context0.n = 3;
              break;
            }
            return _context0.a(2, ask("block", {
              xml: flatDocument("<w:p>" + e.body + "</w:p>", e.objects),
              centred: opts.format === "mathtype"
            }));
          case 3:
            _context0.n = 4;
            return readNumbers();
          case 4:
            events = _context0.v;
            format = Object.assign({}, opts.number, formatOf(events));
            _context0.n = 5;
            return ask("above");
          case 5:
            above = _context0.v;
            if (!formatOf(events)) demand(events, format);
            at = nextNumber(new FlatPackage(above || flatDocument("<w:p/>")), format);
            id = 1 + Math.floor(Math.random() * 1e9);
            _context0.n = 6;
            return ask("block", {
              centred: false,
              xml: flatDocument(numberedTable(e.body, numberMarkup(at, newBookmark(), id, format), format.left) + "<w:p/>", e.objects)
            });
          case 6:
            return _context0.a(2, renumber(format));
        }
      }, _callee0);
    }));
    return _insertEquation.apply(this, arguments);
  }
  function updateEquation(_x4, _x5, _x6) {
    return _updateEquation.apply(this, arguments);
  }
  function _updateEquation() {
    _updateEquation = _asyncToGenerator(_regenerator().m(function _callee1(tree, original, opts) {
      var s;
      return _regenerator().w(function (_context1) {
        while (1) switch (_context1.n) {
          case 0:
            _context1.n = 1;
            return selected();
          case 1:
            s = _context1.v;
            if (!(!s.tree || toLatex(s.tree) !== original)) {
              _context1.n = 2;
              break;
            }
            throw new EqError("err.changed");
          case 2:
            return _context1.a(2, replace2(s, equation(tree, fitted(opts, s.size), s.display)));
        }
      }, _callee1);
    }));
    return _updateEquation.apply(this, arguments);
  }
  var readNumbers = function () {
    var _readNumbers = _asyncToGenerator(_regenerator().m(function _callee() {
      return _regenerator().w(function (_context) {
        while (1) switch (_context.n) {
          case 0:
            _context.n = 1;
            return ask("numbers");
          case 1:
            return _context.a(2, _context.v.map(function (e) {
              return e.name ? Object.assign(e, readPoint(e.name)) : e;
            }));
        }
      }, _callee);
    }));
    function readNumbers() {
      return _readNumbers.apply(this, arguments);
    }
    return readNumbers;
  }();
  var formatOf = function formatOf(events) {
    var _events$filter = events.filter(function (e) {
        return e.number;
      }),
      _events$filter2 = _slicedToArray(_events$filter, 1),
      first = _events$filter2[0];
    return first ? Object.assign(readPrefix(first.prefix), {
      brackets: first.brackets
    }) : null;
  };
  var documentFormat = function () {
    var _documentFormat = _asyncToGenerator(_regenerator().m(function _callee2() {
      var _t;
      return _regenerator().w(function (_context2) {
        while (1) switch (_context2.n) {
          case 0:
            _t = formatOf;
            _context2.n = 1;
            return readNumbers();
          case 1:
            return _context2.a(2, _t(_context2.v));
        }
      }, _callee2);
    }));
    function documentFormat() {
      return _documentFormat.apply(this, arguments);
    }
    return documentFormat;
  }();
  var readPoints = function () {
    var _readPoints = _asyncToGenerator(_regenerator().m(function _callee3() {
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.n) {
          case 0:
            _context3.n = 1;
            return readNumbers();
          case 1:
            return _context3.a(2, _context3.v.filter(function (e) {
              return e.set;
            }));
        }
      }, _callee3);
    }));
    function readPoints() {
      return _readPoints.apply(this, arguments);
    }
    return readPoints;
  }();
  function renumber(_x7, _x8) {
    return _renumber.apply(this, arguments);
  }
  function _renumber() {
    _renumber = _asyncToGenerator(_regenerator().m(function _callee10(format, strict) {
      var events, found;
      return _regenerator().w(function (_context10) {
        while (1) switch (_context10.n) {
          case 0:
            _context10.n = 1;
            return readNumbers();
          case 1:
            events = _context10.v;
            found = countNumbers(events, format.by, format.separator);
            if (strict) demand(events, format);
            _context10.n = 2;
            return ask("renumber", {
              brackets: format.brackets,
              numbers: found.numbers.map(function (n) {
                return {
                  prefix: n.prefix,
                  code: numberCode(n),
                  bookmark: newBookmark()
                };
              })
            });
          case 2:
            return _context10.a(2, found.numbers.length);
        }
      }, _callee10);
    }));
    return _renumber.apply(this, arguments);
  }
  var applyFormat = function applyFormat(format) {
    return renumber(format, true);
  };
  function updateNumbers() {
    return _updateNumbers.apply(this, arguments);
  }
  function _updateNumbers() {
    _updateNumbers = _asyncToGenerator(_regenerator().m(function _callee11() {
      var format;
      return _regenerator().w(function (_context11) {
        while (1) switch (_context11.n) {
          case 0:
            _context11.n = 1;
            return documentFormat();
          case 1:
            format = _context11.v;
            return _context11.a(2, format ? renumber(format) : 0);
        }
      }, _callee11);
    }));
    return _updateNumbers.apply(this, arguments);
  }
  function setPoint(_x9, _x0, _x1) {
    return _setPoint.apply(this, arguments);
  }
  function _setPoint() {
    _setPoint = _asyncToGenerator(_regenerator().m(function _callee12(chapter, section, format) {
      return _regenerator().w(function (_context12) {
        while (1) switch (_context12.n) {
          case 0:
            _context12.n = 1;
            return ask("point", {
              name: pointName(chapter, section)
            });
          case 1:
            return _context12.a(2, renumber(format, true));
        }
      }, _callee12);
    }));
    return _setPoint.apply(this, arguments);
  }
  function removePoint(_x10) {
    return _removePoint.apply(this, arguments);
  }
  function _removePoint() {
    _removePoint = _asyncToGenerator(_regenerator().m(function _callee13(name) {
      return _regenerator().w(function (_context13) {
        while (1) switch (_context13.n) {
          case 0:
            _context13.n = 1;
            return ask("unpoint", {
              name: name
            });
          case 1:
            return _context13.a(2, updateNumbers());
        }
      }, _callee13);
    }));
    return _removePoint.apply(this, arguments);
  }
  var goToPoint = function goToPoint(name) {
    return ask("gopoint", {
      name: name
    });
  };
  function restoreLatex(_x11, _x12) {
    return _restoreLatex.apply(this, arguments);
  }
  function _restoreLatex() {
    _restoreLatex = _asyncToGenerator(_regenerator().m(function _callee14(opts, where) {
      var _yield$ask, items, cursor, result, spots;
      return _regenerator().w(function (_context14) {
        while (1) switch (_context14.n) {
          case 0:
            _context14.n = 1;
            return ask("texts", {
              all: where === "all"
            });
          case 1:
            _yield$ask = _context14.v;
            items = _yield$ask.items;
            cursor = _yield$ask.cursor;
            result = {
              done: 0,
              failed: []
            };
            spots = [];
            items.forEach(function (p) {
              var marked = new RegExp(MARKED.source, MARKED.flags);
              var m;
              while (m = marked.exec(p.text)) {
                var what = m[0],
                  from = m.index,
                  to = from + what.length;
                if (/[\x01\x02\x07]/.test(what)) continue;
                if (where === "cursor" && (cursor < from || cursor > to)) continue;
                try {
                  var look2 = fitted(opts, p.size),
                    tree = dress(fromLatex(cleanLatex(unwrap(what.replace(/\x0b/g, " ")))), opts.look);
                  var e = equation(tree, look2, p.text.trim() === what && OWN_LINE.test(what));
                  spots.push({
                    start: p.start,
                    end: p.end,
                    from: from,
                    to: to,
                    text: what,
                    xml: flatDocument("<w:p>" + e.body + "</w:p>", e.objects)
                  });
                } catch (error) {
                  if (!error.isEq) throw error;
                  result.failed.push({
                    what: what,
                    error: error
                  });
                }
              }
            });
            if (!spots.length) {
              _context14.n = 2;
              break;
            }
            _context14.n = 2;
            return ask("swap", {
              items: spots
            });
          case 2:
            result.done = spots.length;
            return _context14.a(2, result);
        }
      }, _callee14);
    }));
    return _restoreLatex.apply(this, arguments);
  }
  function toggleTex(_x13) {
    return _toggleTex.apply(this, arguments);
  }
  function _toggleTex() {
    _toggleTex = _asyncToGenerator(_regenerator().m(function _callee15(opts) {
      var s, marks2, result;
      return _regenerator().w(function (_context15) {
        while (1) switch (_context15.n) {
          case 0:
            _context15.n = 1;
            return selected();
          case 1:
            s = _context15.v;
            marks2 = new RegExp(MARKED.source, "i");
            if (!(s.text ? marks2.test(s.text) : !s.tree)) {
              _context15.n = 4;
              break;
            }
            _context15.n = 2;
            return restoreLatex(opts, s.text ? "selection" : "cursor");
          case 2:
            result = _context15.v;
            if (!(!result.done && !result.failed.length)) {
              _context15.n = 3;
              break;
            }
            throw new EqError("err.toggle");
          case 3:
            return _context15.a(2, result);
          case 4:
            if (!s.tree) {
              _context15.n = 6;
              break;
            }
            _context15.n = 5;
            return replace2(s, {
              body: '<w:r><w:t xml:space="preserve">' + encode(wrap(toLatex(s.tree), opts.marks)) + "</w:t></w:r>"
            });
          case 5:
            return _context15.a(2, "latex");
          case 6:
            _context15.n = 7;
            return replace2(s, equation(dress(fromLatex(cleanLatex(unwrap(s.text))), opts.look), fitted(opts, s.size), false));
          case 7:
            return _context15.a(2, "equation");
        }
      }, _callee15);
    }));
    return _toggleTex.apply(this, arguments);
  }
  function goTo(_x14) {
    return _goTo.apply(this, arguments);
  }
  function _goTo() {
    _goTo = _asyncToGenerator(_regenerator().m(function _callee16(target) {
      var xml, found;
      return _regenerator().w(function (_context16) {
        while (1) switch (_context16.n) {
          case 0:
            _context16.n = 1;
            return typeof target === "number" ? ask("step", {
              by: target
            }) : ask("goto", {
              kind: target.kind,
              nth: target.nth
            });
          case 1:
            xml = _context16.v;
            found = firstEquation(new FlatPackage(xml));
            return _context16.a(2, found ? toLatex(found.tree) : "");
        }
      }, _callee16);
    }));
    return _goTo.apply(this, arguments);
  }
  var readEquations = function () {
    var _readEquations = _asyncToGenerator(_regenerator().m(function _callee4() {
      var _t2, _t3, _t4;
      return _regenerator().w(function (_context4) {
        while (1) switch (_context4.n) {
          case 0:
            _t2 = listEquations;
            _t3 = FlatPackage;
            _context4.n = 1;
            return ask("body");
          case 1:
            _t4 = _context4.v;
            return _context4.a(2, _t2(new _t3(_t4)));
        }
      }, _callee4);
    }));
    function readEquations() {
      return _readEquations.apply(this, arguments);
    }
    return readEquations;
  }();
  var insertReference = function () {
    var _insertReference = _asyncToGenerator(_regenerator().m(function _callee5(item, format) {
      var _t5;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.n) {
          case 0:
            _t5 = replace2;
            _context5.n = 1;
            return ask("selection");
          case 1:
            return _context5.a(2, _t5(_context5.v, {
              body: referenceMarkup(item.number, item.bookmark, format)
            }));
        }
      }, _callee5);
    }));
    function insertReference(_x15, _x16) {
      return _insertReference.apply(this, arguments);
    }
    return insertReference;
  }();
  var readDocument = function () {
    var _readDocument = _asyncToGenerator(_regenerator().m(function _callee6() {
      var _t6;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.n) {
          case 0:
            _t6 = fromBase64;
            _context6.n = 1;
            return ask("document");
          case 1:
            return _context6.a(2, _t6(_context6.v));
        }
      }, _callee6);
    }));
    function readDocument() {
      return _readDocument.apply(this, arguments);
    }
    return readDocument;
  }();
  var openDocument = function openDocument(bytes) {
    return ask("open", {
      data: toBase64(bytes)
    });
  };
  var LETTERS = {
    new: "N",
    load: "E",
    toggle: "T",
    fromlatex: "L",
    number: "F",
    numbering: "M",
    renew: "U",
    previous: "B",
    following: "J",
    convert: "C",
    settings: "O",
    about: "H"
  };
  var onMac = function onMac() {
    return /Mac/.test(navigator.platform);
  };
  var shown = function shown(command) {
    return (onMac() ? "⌥⇧⌘" : "Ctrl+Alt+Shift+") + LETTERS[command];
  };
  function pressed(e) {
    if (!e.altKey || !e.shiftKey || (onMac() ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey)) return null;
    if (e.getModifierState && e.getModifierState("AltGraph")) return null;
    var letter2 = String.fromCharCode(e.keyCode);
    return Object.keys(LETTERS).filter(function (c) {
      return LETTERS[c] === letter2;
    })[0] || null;
  }
  var $ = function $(id) {
    return document.getElementById(id);
  };
  var WMF_TYPE = "image/x-wmf";
  var DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  var state = {
    editing: null,
    kind: null,
    file: null,
    numbers: null,
    points: [],
    result: null
  };
  var stored = {
    get: function get(k) {
      try {
        return window.localStorage.getItem("equations." + k);
      } catch (e) {
        return null;
      }
    },
    set: function set(k, v) {
      try {
        window.localStorage.setItem("equations." + k, v);
      } catch (e) {}
    }
  };
  function make(tag, className, text2) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text2) e.appendChild(document.createTextNode(text2));
    return e;
  }
  var clear = function clear(e) {
    while (e.firstChild) e.removeChild(e.firstChild);
  };
  function status(text2, kind) {
    var s = $("status");
    clear(s);
    s.className = kind || "";
    if (text2) s.appendChild(document.createTextNode(text2));
  }
  var showError = function showError(e) {
    if (window.console && !(e && e.isEq)) window.console.error(e);
    status(explain(e), "error");
  };
  var fonts = Promise.resolve();
  function act(button, job) {
    button.disabled = true;
    fonts.then(job).catch(showError).then(function () {
      button.disabled = false;
    });
  }
  var SETTINGS = ["fontName", "letters", "sup", "sub", "font", "size", "colour", "side", "brackets", "by", "separator", "marks", "make", "from", "change"];
  var setting = function setting(n) {
    return $("s-" + n).value;
  };
  function look() {
    var o = {};
    var font = setting("font") === "other" ? setting("fontName").trim() : setting("font");
    if (font) o.font = font;
    if (setting("letters")) o.letters = setting("letters");
    if (setting("sup")) o.sup = +setting("sup");
    if (setting("sub")) o.sub = +setting("sub");
    if (setting("size")) o.size = +setting("size");
    if (setting("colour")) o.color = setting("colour");
    return o;
  }
  var numberFormat = function numberFormat() {
    return {
      left: setting("side") === "left",
      by: +setting("by"),
      separator: setting("separator"),
      brackets: setting("brackets") === "none" ? "" : setting("brackets")
    };
  };
  var marks = function marks() {
    return setting("marks") || "dollar";
  };
  var made = function made() {
    return setting("make") || "word";
  };
  var options = function options() {
    return {
      format: choice("format"),
      look: look(),
      number: numberFormat(),
      marks: marks(),
      draw: picture
    };
  };
  function translate() {
    document.documentElement.lang = language();
    Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (e) {
      clear(e);
      e.appendChild(document.createTextNode(tr(e.getAttribute("data-t"))));
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-title]"), function (e) {
      e.title = tr(e.getAttribute("data-title"));
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-hint]"), function (e) {
      e.placeholder = tr(e.getAttribute("data-hint"));
      e.setAttribute("aria-label", e.placeholder);
    });
    document.title = tr("title");
    $("version").textContent = tr("about.version", "1.12.1");
    Array.prototype.forEach.call($("groups").children, function (b) {
      b.title = tr("p." + b.value);
      b.setAttribute("aria-label", b.title);
    });
    $("insert").firstChild.data = tr(state.editing === null ? "insert" : "update");
    $("latex").setAttribute("aria-label", tr("latex"));
    showChoices();
    showKeys();
    if (state.numbers) showNumbers();
    setLabel(tr("field"));
    if (window.MathJax.tex2svg) showPalette();
    status("");
  }
  var TABS = ["edit", "number", "convert", "settings"];
  function openTab(name) {
    TABS.forEach(function (n) {
      $("tab-" + n).setAttribute("aria-selected", n === name ? "true" : "false");
      $("view-" + n).hidden = n !== name;
    });
    oneStop.tabs();
    status("");
    if (name === "number" && inWord()) loadNumbers();
  }
  var icons = {};
  function icon(latex, remove) {
    var b = make("button", "icon");
    b.type = "button";
    b.title = latex;
    b.setAttribute("aria-label", latex);
    try {
      b.appendChild(draw(toLatex(fromLatex(latex)), false));
    } catch (e) {
      b.appendChild(document.createTextNode(latex));
    }
    b.onclick = function () {
      return insertPiece(latex);
    };
    if (remove) {
      b.className += " wide";
      b.title += "\n" + tr("removeHint");
      b.oncontextmenu = function (e) {
        e.preventDefault();
        remove();
      };
      b.onkeydown = function (e) {
        if (e.keyCode === 46) {
          e.preventDefault();
          remove();
        }
      };
    }
    return b;
  }
  function arrows(box, act2) {
    var buttons = function buttons() {
      return Array.prototype.filter.call(box.querySelectorAll("button"), function (b) {
        return b.offsetParent;
      });
    };
    var only2 = function only2(b) {
      Array.prototype.forEach.call(box.querySelectorAll("button"), function (x2) {
        x2.tabIndex = x2 === b ? 0 : -1;
      });
    };
    box.addEventListener("focusin", function (e) {
      if (e.target.tagName === "BUTTON") only2(e.target);
    });
    box.addEventListener("keydown", function (e) {
      var list = buttons(),
        at = list.indexOf(document.activeElement),
        k = e.keyCode;
      if (at < 0 || k < 35 || k > 40) return;
      var here = list[at].getBoundingClientRect(),
        vertical = function vertical(way) {
          var best = at,
            least = 1e9;
          list.forEach(function (b, i2) {
            var r = b.getBoundingClientRect(),
              dy = (r.top - here.top) * way;
            var far = dy * 1e3 + Math.abs(r.left - here.left);
            if (dy > 4 && far < least) {
              least = far;
              best = i2;
            }
          });
          return best;
        };
      var next = {
        35: function _() {
          return list.length - 1;
        },
        36: function _() {
          return 0;
        },
        37: function _() {
          return (at + list.length - 1) % list.length;
        },
        39: function _() {
          return (at + 1) % list.length;
        },
        38: function _() {
          return vertical(-1);
        },
        40: function _() {
          return vertical(1);
        }
      }[k]();
      e.preventDefault();
      list[next].focus();
      if (act2) act2(list[next]);
    });
    return function () {
      var list = buttons();
      only2(list.filter(function (b) {
        return b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-selected") === "true";
      })[0] || list[0]);
    };
  }
  var oneStop = {};
  var favourites = function favourites() {
    try {
      var list = JSON.parse(stored.get("favourites"));
      return Array.isArray(list) ? list.filter(function (x2) {
        return typeof x2 === "string";
      }) : [];
    } catch (e) {
      return [];
    }
  };
  function showGroups() {
    GROUPS.forEach(function (_ref28) {
      var _ref29 = _slicedToArray(_ref28, 2),
        key = _ref29[0],
        latex = _ref29[1];
      var b = make("button");
      b.type = "button";
      b.value = key;
      b.appendChild(draw(latex, false));
      b.onclick = function () {
        $("page").value = key;
        $("search").value = "";
        showPalette();
      };
      $("groups").appendChild(b);
    });
    translate();
  }
  function showPalette() {
    fillPalette();
    $("palette").scrollTop = 0;
    oneStop.groups();
    oneStop.palette();
  }
  function fillPalette() {
    var key = $("page").value,
      box = $("palette"),
      wanted = $("search").value.trim().replace(/^\\/, "");
    Array.prototype.forEach.call($("groups").children, function (b) {
      b.setAttribute("aria-pressed", String(b.value === key && !wanted));
    });
    clear(box);
    $("matrix").hidden = key !== "matrices" || !!wanted;
    if (wanted) {
      var low = wanted.toLowerCase();
      var hits = commands().filter(function (c) {
        return c.toLowerCase().indexOf(low) >= 0;
      }).sort(function (a, b) {
        return a.toLowerCase().indexOf(low) - b.toLowerCase().indexOf(low) || a.length - b.length;
      }).map(function (c) {
        return "\\" + c;
      });
      PALETTE.forEach(function (p) {
        return p[1].forEach(function (l) {
          if (l.toLowerCase().indexOf(low) >= 0 && hits.indexOf(l) < 0) hits.push(l);
        });
      });
      hits = hits.slice(0, 40);
      hits.forEach(function (l) {
        return box.appendChild(icon(l));
      });
      if (!hits.length) box.appendChild(make("p", "hint", tr("noMatch")));
      return;
    }
    if (key === "favourites") {
      var list = favourites();
      list.forEach(function (l) {
        return box.appendChild(icon(l, function () {
          stored.set("favourites", JSON.stringify(favourites().filter(function (x2) {
            return x2 !== l;
          })));
          showPalette();
        }));
      });
      if (!list.length) box.appendChild(make("p", "hint", tr("noFavourites")));
      return;
    }
    if (!icons[key]) {
      icons[key] = make("div");
      PALETTE.filter(function (p) {
        return p[0] === key;
      })[0][1].forEach(function (l) {
        return icons[key].appendChild(icon(l));
      });
    }
    box.appendChild(icons[key]);
  }
  function addMatrix() {
    var n = function n(id) {
        return Math.min(20, Math.max(1, parseInt($(id).value, 10) || 1));
      },
      kind = $("m-kind").value;
    var line = new Array(n("m-cols")).fill(SLOT).join(" & ");
    insertPiece("\\begin{" + kind + "}" + new Array(n("m-rows")).fill(line).join(" \\\\ ") + "\\end{" + kind + "}");
  }
  function insertPiece(latex) {
    if (active() && !state.inLatex) {
      insert(latex);
      return;
    }
    var t = $("latex"),
      a = t.selectionStart,
      b = t.selectionEnd,
      chosen = t.value.slice(a, b);
    var before = t.value.slice(0, a),
      after = t.value.slice(b);
    var piece = latex;
    if (chosen && chosen !== SLOT) piece = piece.replace(SLOT, function () {
      return chosen;
    });
    if (/\\[A-Za-z]+$/.test(before) && /^[A-Za-z]/.test(piece)) piece = " " + piece;
    if (/[A-Za-z]$/.test(piece)) piece += " ";
    t.value = before + piece + after;
    t.focus();
    var i2 = piece.indexOf(SLOT),
      at = a + (i2 < 0 ? piece.length : i2);
    t.setSelectionRange(at, i2 < 0 ? at : at + 1);
    refresh2();
  }
  function nextSlot2() {
    if (active() && !state.inLatex) {
      nextSlot();
      return;
    }
    var t = $("latex");
    var i2 = t.value.indexOf(SLOT, t.selectionEnd);
    if (i2 < 0) i2 = t.value.indexOf(SLOT);
    t.focus();
    if (i2 >= 0) t.setSelectionRange(i2, i2 + 1);else t.setSelectionRange(t.value.length, t.value.length);
  }
  var source = function source() {
    return cleanLatex($("latex").value);
  };
  function current() {
    if (!source().trim()) throw new EqError("err.empty");
    if (looksLikeMathml($("latex").value)) return fromMathml($("latex").value);
    return fromLatex(source());
  }
  function refresh2() {
    if (active()) {
      if (!source().trim()) {
        set("");
        status("");
        return;
      }
      try {
        set(toLatex(withSlots(current())));
        status("");
      } catch (e) {
        showError(e);
      }
      return;
    }
    var box = $("preview");
    if (!source().trim()) {
      clear(box);
      status("");
      return;
    }
    try {
      var node = draw(toLatex(current()), true);
      clear(box);
      box.appendChild(node);
      box.className = "";
      status("");
    } catch (e) {
      box.className = "old";
      showError(e);
    }
  }
  function typed(latex) {
    state.inLatex = false;
    try {
      $("latex").value = latex.trim() ? toLatex(fromLatex(latex)) : "";
      status("");
    } catch (e) {
      $("latex").value = latex;
    }
  }
  function changeSelection(change, empty) {
    var visual = active() && !state.inLatex,
      t = $("latex");
    var part = visual ? selection() : t.value.slice(t.selectionStart, t.selectionEnd);
    if (!part) {
      insertPiece(empty);
      return;
    }
    var latex = toLatex(change(fromLatex(cleanLatex(part))));
    if (visual) {
      replaceSelection(latex);
      typed(value());
      return;
    }
    var a = t.selectionStart;
    t.value = t.value.slice(0, a) + latex + t.value.slice(t.selectionEnd);
    t.focus();
    t.setSelectionRange(a, a + latex.length);
    refresh2();
  }
  var LETTER_COMMAND = {
    b: "mathbf",
    bi: "boldsymbol",
    it: "mathit",
    up: "mathrm",
    bb: "mathbb",
    cal: "mathcal",
    frak: "mathfrak",
    text: "text",
    normal: "mathnormal"
  };
  function letters(style) {
    changeSelection(function (tree) {
      if (style === "text") return {
        t: "Text",
        s: toLatex(setStyle(tree, "")).replace(/[\\{}]/g, ""),
        kind: "text",
        bold: false
      };
      return setStyle(tree, style === "normal" || hasStyle(tree, style) ? "" : style);
    }, "\\" + LETTER_COMMAND[style] + "{□}");
  }
  function resize(name) {
    changeSelection(function (tree) {
      var n = simplify(tree),
        body = is(n, "Size") ? asRow(n.body) : tree;
      return SIZES[name] ? Size(body, SIZES[name]) : body;
    }, SIZES[name] ? "{\\" + name + " □}" : "□");
  }
  var choice = function choice(name) {
    return document.querySelector("input[name=" + name + "]:checked").value;
  };
  function edit(tree, kind) {
    $("latex").value = toLatex(tree);
    state.editing = kind ? $("latex").value : null;
    state.kind = kind || null;
    if (kind) $("f-" + kind).checked = true;
    $("place").hidden = !!kind;
    $("insert").firstChild.data = tr(kind ? "update" : "insert");
    refresh2();
  }
  function reset() {
    $("latex").value = "";
    state.editing = null;
    state.inLatex = false;
    $("place").hidden = false;
    $("insert").firstChild.data = tr("insert");
    refresh2();
    if (active()) focus();else $("latex").focus();
  }
  function withSlots(n) {
    if (Array.isArray(n)) return n.map(withSlots);
    if (!n || _typeof(n) !== "object") return n;
    var o = {};
    Object.keys(n).forEach(function (k) {
      var slot = n.t === "Frac" && (k === "num" || k === "den") || n.t === "Root" && k === "body";
      o[k] = slot && !asRow(n[k]).items.length ? asRow({
        t: "Ch",
        c: SLOT,
        style: ""
      }) : withSlots(n[k]);
    });
    return o;
  }
  function insert2() {
    var tree = dress(withSlots(current()), look());
    var said = function said(text2) {
      return toLatex(tree).indexOf("\\square") < 0 ? status(tr(text2), "good") : status(tr(text2) + " " + tr("slots"));
    };
    if (state.editing !== null) {
      return updateEquation(tree, state.editing, options()).then(function () {
        reset();
        said("updated");
      });
    }
    return insertEquation(tree, choice("where"), options()).then(function () {
      return said("inserted");
    });
  }
  function fromPicture(blob) {
    return readPicture(blob, function (step) {
      return status(tr("step." + step));
    }).then(function (readings) {
      reset();
      var whole = function whole(l) {
        try {
          return !!fromLatex(cleanLatex(l));
        } catch (e) {
          return false;
        }
      };
      var latex = readings.filter(whole)[0] || readings[0];
      try {
        edit(fromLatex(cleanLatex(latex)));
      } catch (e) {
        $("latex").value = latex;
        refresh2();
        return;
      }
      status(tr("pictureDone"), "good");
    });
  }
  function load() {
    return loadSelection().then(function (s) {
      if (s.tree) {
        edit(s.tree, s.kind);
        status(tr("loaded"), "good");
      } else if (s.picture) {
        return fromPicture(new Blob([s.picture]));
      } else if (s.text.trim()) {
        $("latex").value = s.text.trim();
        refresh2();
      } else throw new EqError("err.select");
      return null;
    });
  }
  function copy(text2, from) {
    var t = from || $("latex");
    var old = t.value;
    t.value = text2;
    t.focus();
    t.setSelectionRange(0, text2.length);
    document.execCommand("copy");
    t.value = old;
  }
  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        return resolve(new Uint8Array(r.result));
      };
      r.onerror = function () {
        return reject(r.error);
      };
      r.readAsArrayBuffer(file);
    });
  }
  function download(bytes, name, type) {
    var blob = new Blob([bytes], {
      type: type
    });
    if (window.navigator.msSaveOrOpenBlob) {
      window.navigator.msSaveOrOpenBlob(blob, name);
      return;
    }
    var a = make("a"),
      url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      return URL.revokeObjectURL(url);
    }, 6e4);
  }
  function showFormat() {
    var f = numberFormat(),
      n = ["1", "2" + f.separator + "1", "2" + f.separator + "3" + f.separator + "1"][f.by];
    $("how").innerText = (f.brackets[0] || "") + n + (f.brackets[1] || "");
    $("by-chapter").hidden = !f.by;
    $("p-sections").hidden = f.by < 2;
  }
  function showNumbers() {
    showFormat();
    var points = $("points");
    clear(points);
    state.points.forEach(function (p) {
      var line = make("div", "entry"),
        values = [];
      if (p.chapter !== null) values.push(tr("chapter") + " " + p.chapter);
      if (p.section !== null) values.push(tr("section") + " " + p.section);
      var m = make("span", "m", tr("pointAt", values.join(", ")) + (p.text ? " – " + p.text.slice(0, 40) : ""));
      line.appendChild(m);
      [["goto", function () {
        return goToPoint(p.name);
      }], ["remove", function () {
        return removePoint(p.name).then(loadNumbers);
      }]].forEach(function (_ref30) {
        var _ref31 = _slicedToArray(_ref30, 2),
          name = _ref31[0],
          job = _ref31[1];
        var b = make("button", "link", tr(name));
        b.type = "button";
        b.onclick = function () {
          return act(b, job);
        };
        line.appendChild(b);
      });
      points.appendChild(line);
    });
    var list = $("numbers"),
      wanted = $("which").value.replace(/[\s()[\]]/g, "").toLowerCase();
    clear(list);
    var shown2 = state.numbers.filter(function (n) {
      return !wanted || n.number.toLowerCase().indexOf(wanted) === 0 || n.latex.replace(/\s/g, "").toLowerCase().indexOf(wanted) >= 0;
    });
    if (!shown2.length) {
      list.appendChild(make("p", "hint", tr(state.numbers.length ? "noEquation" : "noNumbers")));
      return;
    }
    shown2.forEach(function (n) {
      var b = make("button", "number");
      b.type = "button";
      b.appendChild(make("span", "n", n.number ? "(" + n.number + ")" : ""));
      var m = make("span", "m");
      try {
        m.appendChild(n.latex ? draw(toLatex(fromLatex(n.latex)), false) : document.createTextNode("…"));
      } catch (e) {
        m.appendChild(document.createTextNode(n.latex));
      }
      b.appendChild(m);
      if (n.number && !n.bookmark) m.appendChild(make("span", "hint", tr("noBookmark")));
      b.disabled = !n.bookmark;
      b.onclick = function () {
        return act(b, function () {
          return insertReference(n, numberFormat()).then(function () {
            return status(tr("refDone", n.number), "good");
          });
        });
      };
      var line = make("div", "entry"),
        go = make("button", "link", tr("goto"));
      go.type = "button";
      go.onclick = function () {
        return act(go, function () {
          return goTo(n);
        });
      };
      line.appendChild(b);
      line.appendChild(go);
      list.appendChild(line);
    });
  }
  var loadNumbers = function loadNumbers() {
    return act($("reload"), _asyncToGenerator(_regenerator().m(function _callee7() {
      var f, _t7, _t8;
      return _regenerator().w(function (_context7) {
        while (1) switch (_context7.n) {
          case 0:
            _t7 = state;
            _context7.n = 1;
            return readEquations();
          case 1:
            _t7.numbers = _context7.v;
            _t8 = state;
            _context7.n = 2;
            return readPoints();
          case 2:
            _t8.points = _context7.v;
            _context7.n = 3;
            return documentFormat();
          case 3:
            f = _context7.v;
            if (f) {
              $("s-by").value = f.by;
              if (f.by) $("s-separator").value = f.separator;
              $("s-brackets").value = f.brackets === "()" || f.brackets === "[]" ? f.brackets : "none";
            }
            showNumbers();
          case 4:
            return _context7.a(2);
        }
      }, _callee7);
    })));
  };
  function reformat(select) {
    showFormat();
    if (!inWord()) return;
    act(select, function () {
      return applyFormat(numberFormat()).then(function (n) {
        status(n ? tr("formatDone", n) : tr("formatNew"), "good");
        return loadNumbers();
      }, function (e) {
        if (!e.isEq || !/^err\.no(chapters|sections)$/.test(e.key)) throw e;
        showError(e);
      });
    });
  }
  function setPoint2() {
    var read = function read(id) {
      var v = $(id).offsetParent ? $(id).value.trim().toUpperCase() : "";
      if (v && !/^(\d{1,3}|[A-Z])$/.test(v)) throw new EqError("err.point");
      return v ? /\d/.test(v) ? +v : v : null;
    };
    var chapter = read("p-chapter"),
      section = read("p-section");
    if (chapter === null && section === null) throw new EqError("err.point");
    return setPoint(chapter, section, numberFormat()).then(function () {
      status(tr("pointDone"), "good");
      return loadNumbers();
    }, function (e) {
      return readPoints().then(function (points) {
        state.points = points;
        showNumbers();
        throw e;
      });
    });
  }
  var JOBS = {
    mathtype: function mathtype(p) {
      return mathtypeToWord(p, look());
    },
    word: function word(p) {
      return wordToMathtype(p, picture, {});
    },
    pictures: function pictures(p) {
      return restorePictures(p, picture);
    },
    latex: function latex(p) {
      return latexToWord(p, look(), made() === "mathtype" ? picture : null);
    },
    tolatex: function tolatex(p) {
      return equationsToLatex(p, marks(), setting("from"));
    },
    marks: function marks(p) {
      return changeMarks(p, setting("change"));
    },
    number: function number(p) {
      return numberAll(p, numberFormat());
    },
    format: function format(p) {
      if (!Object.keys(look()).length) throw new EqError("err.nofont");
      return formatAll(p, look(), picture);
    },
    export: null
  };
  function restored(result) {
    var n = result.failed.length;
    if (!n) {
      status(result.done ? tr("restored", result.done) : tr("noLatex"), result.done ? "good" : void 0);
      return;
    }
    report(result);
    status((result.done ? tr("restored", result.done) + " " : "") + tr("notRestored", n, named(result.failed[0].what.slice(0, 60)), explain(result.failed[0].error)), "error");
  }
  var pause = function pause() {
    return new Promise(function (resolve) {
      return setTimeout(resolve, 30);
    });
  };
  function convert(job) {
    var useFile = choice("source") === "file";
    $("report").hidden = true;
    if (useFile && !state.file) {
      $("docx").click();
      return Promise.resolve();
    }
    status(tr("working"));
    return (useFile ? readFile(state.file) : readDocument()).then(function (data) {
      return pause().then(function () {
        var pkg = new ZipPackage(data);
        if (job === "export") return exportPictures(pkg);
        var result = JOBS[job](pkg);
        report(result);
        if (!result.done && job !== "number") {
          status(tr("nothing"));
          return null;
        }
        var bytes = pkg.save();
        var name = (useFile ? state.file.name.replace(/\.docx$/i, "") : "document") + "-" + job + ".docx";
        state.result = function () {
          return download(bytes, name, DOCX_TYPE);
        };
        $("download").hidden = false;
        var done = result.done ? tr("converted", result.done) : tr("renewed");
        if (useFile) {
          state.result();
          status(done + " " + tr("saved", name), "good");
          return null;
        }
        return openDocument(bytes).then(function () {
          return status(done + " " + tr("opened"), "good");
        });
      });
    });
  }
  function exportPictures(pkg) {
    var files = {},
      l = look(),
      size = l.size || 12,
      all = allEquations(pkg);
    if (!all.length) {
      status(tr("nothing"));
      return null;
    }
    all.forEach(function (tree, i2) {
      var name = "equation-" + ("00" + (i2 + 1)).slice(-3);
      files[name + ".svg"] = strToU8(svgFile(tree, size, l));
      files[name + ".png"] = pngFile(tree, size, l);
      files[name + ".wmf"] = picture(tree, size, false, l).wmf;
    });
    files["equations.tex"] = strToU8(all.map(function (t) {
      return "\\[" + toLatex(t) + "\\]";
    }).join("\n\n") + "\n");
    state.result = function () {
      return download(zipSync(files), "equations.zip", "application/zip");
    };
    $("report").hidden = false;
    $("download").hidden = false;
    clear($("failures"));
    state.result();
    status(tr("converted", all.length), "good");
    return null;
  }
  var named = function named(what) {
    return what === "MathType" ? tr("format.mathtype") : what;
  };
  function report(result) {
    var box = $("failures");
    clear(box);
    $("download").hidden = true;
    $("report").hidden = !result.done && !result.failed.length;
    if (!result.failed.length) return;
    box.appendChild(make("p", "", tr("failed", result.failed.length)));
    var ul = make("ul");
    result.failed.slice(0, 20).forEach(function (f) {
      return ul.appendChild(make("li", "", named(f.what) + " : " + explain(f.error)));
    });
    box.appendChild(ul);
  }
  function showChoices() {
    var shown2 = function shown2(n) {
      return $("s-" + n).options[$("s-" + n).selectedIndex].text;
    };
    $("made").textContent = tr("made", shown2("make"));
    $("taken").textContent = tr("taken", shown2("from"), shown2("marks"));
  }
  function showKeys() {
    var list = $("keys");
    clear(list);
    Object.keys(LETTERS).forEach(function (c) {
      var row = make("div", "key");
      row.appendChild(make("span", "", tr("key." + c)));
      row.appendChild(make("kbd", "", shown(c)));
      list.appendChild(row);
    });
  }
  function showLook() {
    var colour = setting("colour") ? "#" + setting("colour") : "";
    $("swatch").style.backgroundColor = colour || "transparent";
    $("field").style.color = colour;
    $("preview").style.color = colour;
    $("font-row").hidden = setting("font") !== "other";
  }
  function fetchBytes(url) {
    return new Promise(function (resolve, reject) {
      var x2 = new XMLHttpRequest();
      x2.open("GET", url);
      x2.responseType = "arraybuffer";
      x2.onload = function () {
        return x2.status === 200 ? resolve(new Uint8Array(x2.response)) : reject(new Error(url + ": " + x2.status));
      };
      x2.onerror = function () {
        return reject(new Error(url));
      };
      x2.send();
    });
  }
  function prepareFont(name) {
    if (!FONTS[name]) return;
    fonts = fonts.then(function () {
      return hasFont(name) || fetchBytes("lib/core/fonts/" + FONTS[name]).then(function (d) {
        return loadFont(name, d);
      });
    });
  }
  function begin() {
    window.Berumus.start("lib/core/", function (error, loaded) {
      if (error) {
        setLanguage(stored.get("language") || "en");
        status(tr("err.core"), "bad");
        return;
      }
      use(loaded);
      ready2();
    });
  }
  function ready2() {
    setLanguage(stored.get("language") || "en");
    LANGUAGES.forEach(function (_ref33) {
      var _ref34 = _slicedToArray(_ref33, 2),
        code = _ref34[0],
        name = _ref34[1];
      var o = make("option", "", name);
      o.value = code;
      $("language").appendChild(o);
    });
    $("language").value = language();
    oneStop.tabs = arrows($("tabs"), function (b) {
      return b.onclick();
    });
    oneStop.groups = arrows($("groups"));
    oneStop.palette = arrows($("palette"));
    PALETTE.map(function (p) {
      return p[0];
    }).concat(["favourites"]).forEach(function (key) {
      var o = make("option", "", key);
      o.value = key;
      $("page").appendChild(o);
    });
    SETTINGS.forEach(function (n) {
      var v = stored.get(n);
      if (v !== null) $("s-" + n).value = v;
      if ($("s-" + n).options && $("s-" + n).selectedIndex < 0) $("s-" + n).selectedIndex = 0;
      $("s-" + n).onchange = function () {
        stored.set(n, setting(n));
        showLook();
        showChoices();
        prepareFont(look().font);
        if (["by", "separator", "brackets"].indexOf(n) >= 0) reformat($("s-" + n));
      };
    });
    showLook();
    prepareFont(PICTURE_FONT);
    prepareFont(COMPLETE_FONT);
    prepareFont(look().font);
    translate();
    $("language").onchange = function () {
      setLanguage($("language").value);
      tellLanguage();
      stored.set("language", language());
      translate();
    };
    TABS.forEach(function (n) {
      $("tab-" + n).onclick = function () {
        return openTab(n);
      };
    });
    oneStop.tabs();
    $("page").onchange = function () {
      $("search").value = "";
      showPalette();
    };
    $("latex").oninput = refresh2;
    $("latex").onfocus = function () {
      state.inLatex = true;
    };
    $("field").addEventListener("focusin", function () {
      state.inLatex = false;
    });
    var keep = function keep(e) {
      return e.preventDefault();
    };
    ["groups", "palette", "style", "matrix"].forEach(function (id) {
      $(id).onmousedown = function (e) {
        if (e.target.tagName !== "SELECT" && e.target.tagName !== "INPUT") keep(e);
      };
    });
    ["b", "it", "up"].forEach(function (n) {
      $("st-" + n).onclick = function () {
        return act($("st-" + n), function () {
          return letters(n);
        });
      };
    });
    $("st-sup").onclick = function () {
      return insertPiece("□^{□}");
    };
    $("st-sub").onclick = function () {
      return insertPiece("□_{□}");
    };
    $("st-letters").onchange = function () {
      var v = $("st-letters").value;
      $("st-letters").value = "";
      if (v) act($("st-letters"), function () {
        return letters(v);
      });
    };
    $("st-size").onchange = function () {
      var v = $("st-size").value;
      $("st-size").value = "";
      if (v) act($("st-size"), function () {
        return resize(v);
      });
    };
    $("latex").onkeydown = function (e) {
      if (e.ctrlKey && (e.key === " " || e.keyCode === 32)) {
        e.preventDefault();
        nextSlot2();
      }
      if (e.ctrlKey && e.keyCode === 13) {
        e.preventDefault();
        $("insert").click();
      }
    };
    var click = function click(id, job) {
      $(id).onclick = function () {
        return act($(id), job);
      };
    };
    click("next", nextSlot2);
    click("insert", insert2);
    click("load", load);
    click("new", reset);
    var copying = function copying(id, name, text2) {
      return click("copy-" + id, function () {
        copy(text2(current()));
        status(tr("copied", name), "good");
      });
    };
    copying("latex", "LaTeX", toLatex);
    copying("inline", "LaTeX", function (t) {
      return "$" + toLatex(t) + "$";
    });
    copying("display", "LaTeX", function (t) {
      return "\\[" + toLatex(t) + "\\]";
    });
    copying("tex", "LaTeX", function (t) {
      return wrap(toLatex(t), "tex");
    });
    copying("mathml", "MathML", toMathml);
    copying("ascii", "AsciiMath", toAsciiMath);
    $("picture").onclick = function () {
      return $("image").click();
    };
    $("image").onchange = function () {
      var f = $("image").files[0];
      if (f) act($("picture"), function () {
        return fromPicture(f);
      });
      $("image").value = "";
    };
    document.addEventListener("paste", function (e) {
      var items = e.clipboardData && e.clipboardData.items || [];
      var text2 = Array.prototype.some.call(items, function (i2) {
        return i2.type === "text/plain";
      });
      var image = Array.prototype.filter.call(items, function (i2) {
        return /^image\//.test(i2.type);
      })[0];
      if (!image || text2 || $("view-edit").hidden) return;
      e.preventDefault();
      var f = image.getAsFile();
      act($("picture"), function () {
        return fromPicture(f);
      });
    });
    click("favourite", function () {
      var l = toLatex(current());
      stored.set("favourites", JSON.stringify(favourites().filter(function (x2) {
        return x2 !== l;
      }).concat([l])));
      if ($("page").value === "favourites") showPalette();
      status(tr("favouriteDone"), "good");
    });
    click("toggle", function () {
      return toggleTex(Object.assign(options(), {
        format: made()
      })).then(function (what) {
        return what.failed ? restored(what) : status(tr("toggled." + what), "good");
      });
    });
    click("previous", function () {
      return goTo(-1);
    });
    click("following", function () {
      return goTo(1);
    });
    click("m-add", addMatrix);
    $("search").oninput = showPalette;
    $("open").onclick = function () {
      return $("wmf").click();
    };
    $("wmf").onchange = function () {
      var f = $("wmf").files[0];
      if (f) act($("open"), function () {
        return readFile(f).then(function (d) {
          return edit(readEquationFile(d));
        });
      });
      $("wmf").value = "";
    };
    var save = function save(ext, type, bytes) {
      return click("save-" + ext, function () {
        var l = look();
        download(bytes(dress(current(), l), l.size || 12, l), "equation." + ext, type);
        status(tr("saved", "equation." + ext), "good");
      });
    };
    save("svg", "image/svg+xml", svgFile);
    save("png", "image/png", pngFile);
    save("wmf", WMF_TYPE, function (tree, size, l) {
      return picture(tree, size, true, l).wmf;
    });
    click("remark", function () {
      var r = remark($("text").value, setting("change"));
      if (!r.done) {
        status(tr("noFormulas"));
        return;
      }
      copy(r.text, $("text"));
      $("text").value = r.text;
      status(tr("remarked", r.done), "good");
    });
    $("reload").onclick = loadNumbers;
    $("which").oninput = showNumbers;
    click("p-set", setPoint2);
    showFormat();
    click("renew", function () {
      return updateNumbers().then(function () {
        status(tr("numbersDone"), "good");
        loadNumbers();
      });
    });
    click("fromlatex", function () {
      status(tr("working"));
      return pause().then(function () {
        return restoreLatex(Object.assign(options(), {
          format: made()
        }), "all");
      }).then(restored);
    });
    ["made", "taken"].forEach(function (n) {
      $(n + "-change").onclick = function () {
        openTab("settings");
        $("latex-choices").scrollIntoView();
        $(n === "made" ? "s-make" : "s-from").focus();
      };
    });
    Object.keys(JOBS).forEach(function (j) {
      return click("c-" + j, function () {
        return convert(j);
      });
    });
    $("choose").onclick = function () {
      return $("docx").click();
    };
    $("docx").onchange = function () {
      var _$$files = _slicedToArray($("docx").files, 1),
        f = _$$files[0];
      if (!f) return;
      state.file = f;
      $("s-file").checked = true;
      $("filename").innerText = f.name;
    };
    $("download").onclick = function () {
      return state.result && state.result();
    };
    if (!inWord()) $("s-file").checked = true;
    document.body.className = inWord() ? "word" : "alone";
    openTab("edit");
    start($("field"), typed, function () {
      return $("insert").click();
    }).then(function (ok) {
      $("field").hidden = !ok;
      $("preview").hidden = ok;
      setLabel(tr("field"));
      if (ok) focus();
      refresh2();
    });
    window.MathJax.startup.promise.then(function () {
      showGroups();
      refresh2();
      listen(function (command) {
        if (command === state.key && Date.now() - state.keyTime < 500) return;
        fromRibbon(command);
      });
      document.addEventListener("keydown", function (e) {
        var command = pressed(e);
        if (!command) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        state.key = command;
        state.keyTime = Date.now();
        fromRibbon(command);
      }, true);
      tellLanguage();
    });
  }
  var tellLanguage = function tellLanguage() {
    return inWord() && ask("language", {
      value: language()
    });
  };
  function fromRibbon(command) {
    if (command === "numbering") {
      openTab("number");
      $("numbering").open = true;
    } else if (command === "fromlatex") {
      openTab("convert");
      $(command).click();
    } else if (command === "about") {
      openTab("settings");
      $("about").scrollIntoView();
    } else if (TABS.indexOf(command) > 0) openTab(command);else {
      openTab(command === "renew" ? "number" : "edit");
      $(command).click();
    }
  }
  window.Equations = {
    MACROS: MACROS,
    begin: begin,
    toField: toField
  };
})();