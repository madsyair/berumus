(() => {
  // src/ast.js
  var Row = (items) => ({ t: "Row", items: items || [] });
  var is = (n, ...types) => !!n && types.indexOf(n.t) >= 0;
  function simplify(n) {
    while (is(n, "Row") && n.items.length === 1) n = n.items[0];
    return n;
  }
  var asRow = (n) => !n ? Row() : is(n, "Row") ? n : Row([n]);
  var EqError = class extends Error {
    constructor(key, ...args) {
      super(key + (args.length ? ": " + args.join(", ") : ""));
      this.name = "EqError";
      this.key = key;
      this.args = args;
      this.isEq = true;
    }
  };

  // src/xml.js
  function decode(s) {
    return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, cdata, e) => {
      if (cdata !== void 0) return cdata;
      if (!e) return "";
      if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1));
      return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[e] || m;
    });
  }
  var encode = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
  var TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([^\s\/>]+)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>/g;
  function parse(source) {
    const holder = { name: "", attrs: [], kids: [] }, stack = [holder];
    let head = "", pos = 0, m;
    const text2 = (s) => {
      if (!s) return;
      const top = stack[stack.length - 1];
      if (stack.length === 1) {
        if (!holder.kids.length) head += s;
      } else top.kids.push(s);
    };
    TAG.lastIndex = 0;
    while (m = TAG.exec(source)) {
      text2(source.slice(pos, m.index));
      pos = TAG.lastIndex;
      if (!m[2]) {
        text2(m[0]);
        continue;
      }
      if (m[1]) {
        if (stack.length < 2 || stack.pop().name !== m[2]) throw new Error("XML: " + m[0]);
        continue;
      }
      const attrs = [];
      m[3].replace(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, n, q, a, b) => {
        attrs.push([n, a === void 0 ? b.replace(/"/g, "&quot;") : a]);
        return "";
      });
      const e = { name: m[2], attrs, kids: [] };
      stack[stack.length - 1].kids.push(e);
      if (!m[4]) stack.push(e);
    }
    if (stack.length !== 1 || !holder.kids.length) throw new Error("XML");
    return { head, root: holder.kids[0] };
  }
  function serialize(e) {
    if (typeof e === "string") return e;
    let s = "<" + e.name;
    e.attrs.forEach(([n, v]) => {
      s += " " + n + '="' + v + '"';
    });
    return e.kids.length ? s + ">" + e.kids.map(serialize).join("") + "</" + e.name + ">" : s + "/>";
  }
  var fragment = (s) => parse(s).root;
  var fragments = (s) => parse("<x>" + s + "</x>").root.kids;
  var attr = (e, name) => {
    const a = e.attrs.filter((x) => x[0] === name)[0];
    return a ? decode(a[1]) : null;
  };
  var elems = (e) => e.kids.filter((k) => typeof k !== "string");
  var child = (e, name) => elems(e).filter((k) => k.name === name)[0] || null;
  var textOf = (e) => typeof e === "string" ? decode(e) : e.kids.map(textOf).join("");
  function find(e, names, out) {
    const found = out || [], list = typeof names === "string" ? [names] : names;
    elems(e).forEach((k) => {
      if (list.indexOf(k.name) >= 0) found.push(k);
      find(k, list, found);
    });
    return found;
  }

  // src/base64.js
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function toBase64(d) {
    const out = [];
    for (let i = 0; i < d.length; i += 3) {
      const n = d[i] << 16 | (d[i + 1] || 0) << 8 | (d[i + 2] || 0);
      out.push(
        B64[n >> 18],
        B64[n >> 12 & 63],
        i + 1 < d.length ? B64[n >> 6 & 63] : "=",
        i + 2 < d.length ? B64[n & 63] : "="
      );
    }
    return out.join("");
  }
  function fromBase64(s) {
    s = s.replace(/[^A-Za-z0-9+/]/g, "");
    const out = new Uint8Array(Math.floor(s.length * 3 / 4));
    let n = 0, bits = 0, k = 0;
    for (let i = 0; i < s.length; i++) {
      n = (n << 6 | B64.indexOf(s[i])) & 16777215;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out[k++] = n >> bits & 255;
      }
    }
    return out;
  }

  // src/core.js
  var core = null;
  function call(op, request) {
    try {
      return core.call(op, request);
    } catch (e) {
      if (!e.isEq) throw e;
      const own = e.arg === null || e.arg === void 0 ? new EqError(e.key) : new EqError(e.key, e.arg);
      own.position = e.position;
      throw own;
    }
  }
  var fromLatex = (latex) => call("fromLatex", { latex });
  var toLatex = (tree) => call("toLatex", { tree });
  var readEquationFile = (data) => call("readFile", { data: toBase64(data) });
  var parseOle = readEquationFile;
  var fromOmml = (math, text2) => call("fromOmml", { xml: serialize(math), around: text2 || void 0 });
  function coloured(tree, look, over) {
    const colour = look && look.color, n = simplify(tree);
    if (!colour || is(n, "Color") && !over) return tree;
    return Row([{ t: "Color", body: is(n, "Color") ? n.body : asRow(tree), colour }]);
  }

  // src/numbering.js
  var roman = (s) => {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1e3 }, d = s.toUpperCase().split("").map((c) => v[c]);
    return d.reduce((sum, x, i) => sum + (x < d[i + 1] ? -x : x), 0);
  };
  var letter = (n) => String.fromCharCode(64 + n);
  function headingValue(h) {
    if (h.list) return h.letters && h.heading === 1 ? letter(h.list) : h.list;
    const text2 = h.text || "";
    if (h.heading === 1) {
      let m2 = /^\s*(?:bab|chapter|bagian|part)\s+(?:(\d{1,3})|([IVXLC]+))(?![A-Za-z0-9])/i.exec(text2) || /^\s*(\d{1,2})(?=[.\s:)])/.exec(text2);
      if (m2) return m2[1] ? +m2[1] : roman(m2[2]);
      m2 = /^\s*(?:lampiran|appendix)\s+([A-Z])(?![A-Za-z0-9])/i.exec(text2);
      return m2 ? m2[1].toUpperCase() : null;
    }
    const m = /^\s*(?:(?:\d{1,3}|[IVXLC]+)\.)?(\d{1,2})(?=[.\s:)])/.exec(text2) || /^\s*([A-Z])[.)]/.exec(text2);
    return m ? /\d/.test(m[1]) ? +m[1] : m[1].charCodeAt(0) - 64 : null;
  }
  function countNumbers(events, by, separator) {
    const values = events.map((e) => e.heading ? headingValue(e) : null);
    const numbered = [0, 1, 2].map((l) => events.some((e, i) => e.heading === l && values[i] !== null));
    const level = () => ({ shown: 0, raw: 0, shift: 0, set: null, seen: false });
    let chapter = level(), section = level(), key = null, n = 0;
    const enter = (at, value) => {
      at.raw = value === null ? at.raw + 1 : value;
      if (at.set !== null) at.shift = typeof at.raw === "number" && typeof at.set === "number" ? at.set - at.raw : 0;
      at.shown = at.set !== null ? at.set : typeof at.raw === "number" ? at.raw + at.shift : at.raw;
      at.set = null;
      at.seen = true;
    };
    const put = (at, value) => {
      at.shift = typeof at.raw === "number" && typeof value === "number" ? value - at.raw : 0;
      at.shown = at.set = value;
    };
    const numbers2 = [];
    events.forEach((e, i) => {
      if (e.heading) {
        if (values[i] === null && numbered[e.heading]) return;
        if (e.heading === 1) {
          const keep2 = section.set;
          enter(chapter, values[i]);
          section = level();
          if (keep2 !== null) put(section, keep2);
        } else enter(section, values[i]);
      } else if (e.set) {
        if (e.chapter !== null) put(chapter, e.chapter);
        if (e.section !== null) put(section, e.section);
      } else {
        if (chapter.seen) chapter.set = null;
        if (section.seen) section.set = null;
        const prefix = (by ? chapter.shown + separator : "") + (by > 1 ? section.shown + separator : "");
        const restart = key !== null && prefix !== key;
        const start2 = e.start > 1 ? e.start : 0;
        n = start2 || (restart ? 1 : n + 1);
        key = prefix;
        numbers2.push({ prefix, restart, n, start: start2 });
      }
    });
    return {
      numbers: numbers2,
      chapters: events.some((e) => e.heading === 1 || e.set && e.chapter !== null),
      sections: events.some((e) => e.heading === 2 || e.set && e.section !== null)
    };
  }
  function readPoint(name) {
    const m = /^EqSet_(x|\d{1,6}|[A-Za-z])_(x|\d{1,6}|[A-Za-z])_/.exec(name || ""), value = (s) => s === "x" ? null : /^\d+$/.test(s) ? +s : s;
    return m && { set: true, chapter: value(m[1]), section: value(m[2]) };
  }

  // src/docx.js
  var SEQUENCE = "Equation";
  var Package = class {
    constructor() {
      this.docs = {};
      this.counter = 0;
    }
    xml(name) {
      if (!this.docs[name]) {
        const s = this.text(name);
        if (s === null) return null;
        this.docs[name] = parse(s);
      }
      return this.docs[name];
    }
    root(name) {
      const d = this.xml(name);
      return d && d.root;
    }
    relsName(part) {
      return part.replace(/([^/]+)$/, "_rels/$1.rels");
    }
    /** Name of the part a relationship id points to, or null. */
    target(part, id) {
      const rels = this.root(this.relsName(part));
      const rel = rels && elems(rels).filter((r) => attr(r, "Id") === id)[0];
      if (!rel || attr(rel, "TargetMode") === "External") return null;
      const t = attr(rel, "Target");
      if (t[0] === "/") return t.slice(1);
      const path = part.split("/").slice(0, -1);
      t.split("/").forEach((p) => {
        if (p === "..") path.pop();
        else if (p !== ".") path.push(p);
      });
      return path.join("/");
    }
    /** The parts that hold text. */
    stories() {
      return this.names().filter((n) => /^word\/(document\d*|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n));
    }
  };
  var LARGEST = 256 << 20;
  var FlatPackage = class extends Package {
    constructor(source) {
      super();
      this.parts = {};
      elems(parse(source.replace(/^\ufeff/, "")).root).forEach((p) => {
        this.parts[attr(p, "pkg:name").replace(/^\//, "")] = p;
      });
    }
    names() {
      return Object.keys(this.parts);
    }
    text() {
      return null;
    }
    xml(name) {
      const data = this.parts[name] && child(this.parts[name], "pkg:xmlData");
      return data ? { head: "", root: elems(data)[0] } : null;
    }
    bytes(name) {
      const data = this.parts[name] && child(this.parts[name], "pkg:binaryData");
      return data ? fromBase64(textOf(data)) : null;
    }
  };
  function walk(e, visit, above2, skip) {
    const chain = (above2 || []).concat([e]);
    elems(e).forEach((k) => {
      if (k.name === skip) return;
      visit(k, e, chain);
      walk(k, visit, chain, skip);
    });
  }
  var COPY = "mc:Fallback";
  function objectBytes(pkg, part, object) {
    const ole = find(object, "o:OLEObject")[0];
    if (!ole || !/^(Equation|MathType)/i.test(attr(ole, "ProgID") || "")) return null;
    const file2 = pkg.target(part, attr(ole, "r:id"));
    return file2 && pkg.bytes(file2) || null;
  }
  var MADE_BY_LIBREOFFICE = /^mtmath:(?:\S* \S* ([0-9A-F]{6}))?[^\n]*\n([^]+)$/i;
  var LARGEST_PICTURE = 8 << 20;
  var PICTURES = ["v:imagedata", "a:blip", "asvg:svgBlip"];
  var pictureId = (e) => attr(e, "r:id") || attr(e, "r:embed");
  function keptInPicture(pkg, part, e) {
    for (const image of find(e, PICTURES)) {
      const file2 = pkg.target(part, pictureId(image));
      if (!file2 || !/\.(wmf|emf)$/i.test(file2)) continue;
      const seen = pkg.equationPictures = pkg.equationPictures || /* @__PURE__ */ new Map();
      if (!seen.has(file2)) {
        const bytes = pkg.bytes(file2);
        seen.set(file2, bytes && bytes.length <= LARGEST_PICTURE && holds(bytes, "AppsMFCC") ? bytes : null);
      }
      if (seen.get(file2)) return seen.get(file2);
    }
    return null;
  }
  function holds(bytes, word2) {
    const codes = Array.from(word2, (c) => c.charCodeAt(0));
    for (let i = bytes.indexOf(codes[0]); i >= 0; i = bytes.indexOf(codes[0], i + 1)) {
      if (codes.every((c, k) => bytes[i + k] === c)) return true;
    }
    return false;
  }
  function keptInWords(e) {
    if (e.name !== "w:drawing") return null;
    for (const x of find(e, ["wp:docPr", "pic:cNvPr"])) {
      const m = MADE_BY_LIBREOFFICE.exec(attr(x, "descr") || "");
      if (m) return { latex: m[2], color: m[1] };
    }
    return null;
  }
  function equationIn(pkg, part, e) {
    const bytes = objectBytes(pkg, part, e) || keptInPicture(pkg, part, e);
    if (bytes) return () => parseOle(bytes);
    const kept = keptInWords(e);
    return kept && (() => coloured(fromLatex(kept.latex), { color: kept.color === "000000" ? null : kept.color }));
  }
  var FRAMES = ["w:txbxContent", "v:group", "wpg:wgp", "wpc:wpc"];
  var isObject = (e) => e.name === "w:object" || (e.name === "w:pict" || e.name === "w:drawing") && !find(e, FRAMES).length && find(e, ["v:imagedata", "a:blip"]).length < 2;
  var isEquationObject = (e) => isObject(e) && find(e, "o:OLEObject").some((o) => /^(Equation|MathType)/i.test(attr(o, "ProgID") || ""));
  var LAYOUT = [
    "w:pPr",
    "w:bookmarkStart",
    "w:bookmarkEnd",
    "w:proofErr",
    "w:permStart",
    "w:permEnd",
    "w:commentRangeStart",
    "w:commentRangeEnd"
  ];
  function fields(root) {
    const out = [], open2 = [], marks = {};
    let run2 = null;
    walk(root, (e) => {
      if (e.name === "w:r") run2 = e;
      if (e.name === "w:bookmarkStart") {
        marks[attr(e, "w:id")] = { name: attr(e, "w:name"), from: out.length, texts: [], start: e };
      } else if (e.name === "w:bookmarkEnd") {
        const b = marks[attr(e, "w:id")];
        if (b) out.slice(b.from).forEach((f) => {
          if (f.done) f.bookmarks.push(b);
        });
        delete marks[attr(e, "w:id")];
      } else if (e.name === "w:fldSimple") {
        out.push({ code: attr(e, "w:instr") || "", texts: find(e, "w:t"), first: e, last: e, bookmarks: [], done: true });
      } else if (e.name === "w:fldChar") {
        const type = attr(e, "w:fldCharType");
        if (type === "begin") {
          const f = { code: "", texts: [], bookmarks: [], codes: [], first: run2, last: null, done: false, result: false };
          open2.push(f);
          out.push(f);
        } else if (open2.length && type === "separate") open2[open2.length - 1].result = true;
        else if (open2.length) {
          const f = open2.pop();
          f.last = run2;
          f.done = true;
        }
      } else if (e.name === "w:instrText" && open2.length) {
        const f = open2[open2.length - 1];
        f.code += textOf(e);
        f.codes.push(e);
      } else if (e.name === "w:t") {
        open2.forEach((f) => {
          if (f.result) f.texts.push(e);
        });
        Object.keys(marks).forEach((k) => marks[k].texts.push(e));
      }
    }, null, COPY);
    return out.filter((f) => f.done);
  }
  function numberEvents(pkg, root) {
    const styles = { Heading1: { heading: 1 }, Heading2: { heading: 2 } }, sheet = pkg.root("word/styles.xml");
    const list = (e) => {
      const ppr = e && child(e, "w:pPr"), num = ppr && child(ppr, "w:numPr"), id = num && child(num, "w:numId");
      return id ? attr(id, "w:val") : null;
    };
    if (sheet) {
      elems(sheet).forEach((s) => {
        const n = s.name === "w:style" && child(s, "w:name"), m = n && /^heading ([12])$/i.exec(attr(n, "w:val"));
        if (m) styles[attr(s, "w:styleId")] = { heading: +m[1], list: list(s) };
      });
    }
    const firsts = fields(root).filter(isNumber), counts = [0, 0, 0], out = [];
    walk(root, (e) => {
      if (e.name === "w:p") {
        const ppr = child(e, "w:pPr"), st = ppr && child(ppr, "w:pStyle"), style = st && styles[attr(st, "w:val")];
        if (!style || !textOf(e).trim()) return;
        const level = style.heading, id = list(e) === null ? style.list : list(e), kind = id && id !== "0" ? listKind(pkg, id, level) : "none";
        const listed = kind !== "none" && kind !== "bullet";
        if (listed) {
          counts[level]++;
          if (level === 1) counts[2] = 0;
        }
        out.push({ heading: level, text: find(e, "w:t").map(textOf).join(""), list: listed ? counts[level] : 0, letters: /Letter$/.test(kind) });
      } else if (e.name === "w:bookmarkStart") {
        const point2 = readPoint(attr(e, "w:name"));
        if (point2) out.push(point2);
      } else if (e.name === "w:r" || e.name === "w:fldSimple") {
        firsts.filter((f) => f.first === e).forEach((f) => out.push({ number: true, field: f, start: +(/\\r\s*(\d+)/i.exec(f.code) || [0, 0])[1] }));
      }
    }, null, COPY);
    return out;
  }
  function listKind(pkg, id, level) {
    const root = pkg.root("word/numbering.xml");
    const num = root && find(root, "w:num").filter((n) => attr(n, "w:numId") === id)[0], ref = num && child(num, "w:abstractNumId");
    const list = ref && find(root, "w:abstractNum").filter((n) => attr(n, "w:abstractNumId") === attr(ref, "w:val"))[0];
    const lvl = list && find(list, "w:lvl").filter((l) => attr(l, "w:ilvl") === "" + (level - 1))[0], kind = lvl && child(lvl, "w:numFmt");
    const shown = lvl && child(lvl, "w:lvlText");
    return !kind || shown && !/%/.test(attr(shown, "w:val") || "") ? "none" : attr(kind, "w:val");
  }
  var isNumber = (f) => new RegExp('^\\s*SEQ\\s+"?' + SEQUENCE + '"?(\\s|$)', "i").test(f.code) && !/\\c\b/i.test(f.code);
  var joinText = (texts2) => texts2.map(textOf).join("");
  var SHAPETYPE = '<v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/><v:formulas>' + [
    "if lineDrawn pixelLineWidth 0",
    "sum @0 1 0",
    "sum 0 0 @1",
    "prod @2 1 2",
    "prod @3 21600 pixelWidth",
    "prod @3 21600 pixelHeight",
    "sum @0 0 1",
    "prod @6 1 2",
    "prod @7 21600 pixelWidth",
    "sum @8 21600 0",
    "prod @7 21600 pixelHeight",
    "sum @10 21600 0"
  ].map((f) => '<v:f eqn="' + f + '"/>').join("") + '</v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/><o:lock v:ext="edit" aspectratio="t"/></v:shapetype>';
  var NONE = ["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => "<w:" + s + ' w:val="none" w:sz="0" w:space="0" w:color="auto"/>').join("");
  var run = (body) => "<w:r>" + body + "</w:r>";
  var text = (s) => s ? run('<w:t xml:space="preserve">' + encode(s) + "</w:t>") : "";
  var numberCode = (at) => "SEQ " + SEQUENCE + " \\* ARABIC" + (at.start || at.restart ? " \\r " + (at.start || 1) : "");
  var isName = (s) => /^[^\s\x00-\x1f!-\/:-@[-^`{-~]+$/.test(s);
  var newBookmark = () => "Eq_" + Math.floor(Math.random() * 2147483647).toString(36);
  var newId = () => 1e5 + Math.floor(Math.random() * 1e9);
  var latexIn = (pkg, part, box) => {
    const math = find(box, "m:oMath")[0], obj = math ? null : find(box, ["w:object", "w:pict", "w:drawing"])[0];
    try {
      const read = obj && equationIn(pkg, part, obj);
      return math ? toLatex(fromOmml(math)) : read ? toLatex(read()) : "";
    } catch (e) {
      return "";
    }
  };
  function listEquations(pkg) {
    const part = "word/document.xml", root = pkg.root(part);
    if (!root) return [];
    const list = fields(root).filter(isNumber), out = [];
    const count2 = { word: 0, mathtype: 0 };
    let paragraph = -1;
    walk(root, (e, parent, chain) => {
      if (chain.some((c) => c.name === "w:txbxContent")) return;
      if (e.name === "w:p") paragraph++;
      const kind = e.name === "m:oMath" ? "word" : isEquationObject(e) ? "mathtype" : null;
      if (!kind) return;
      const nth = count2[kind]++;
      if (kind === "mathtype" && !equationIn(pkg, part, e)) return;
      const box = chain.filter((c) => c.name === "w:tr").pop();
      const p = chain.filter((c) => c.name === "w:p").pop();
      const f = [p, box].map((b) => b && list.filter((x) => find(b, ["w:r", "w:fldSimple"]).indexOf(x.first) >= 0)[0]).filter(Boolean)[0];
      const marks = f ? f.bookmarks.filter((b) => b.name !== "_GoBack") : [];
      const mark = marks.filter((b) => /^((\d+|[A-Z])[.-]){0,2}\d+$/.test(joinText(b.texts))).pop() || marks.pop();
      out.push({
        latex: latexIn(pkg, part, { name: "", attrs: [], kids: [e] }),
        kind,
        nth,
        paragraph,
        number: f ? mark && joinText(mark.texts) || joinText(f.texts) : "",
        bookmark: mark && isName(mark.name) ? mark.name : null
      });
    });
    return out;
  }
  function cutPrefix(parent, first, only) {
    const before = parent.kids.slice(0, parent.kids.indexOf(first)).filter((k) => k.name === "w:r").pop();
    const t = before && elems(before).pop(), m = t && t.name === "w:t" && /(^|[([{<\s])((?:(?:\d{1,3}|[A-Z])[.-]){1,2})$/.exec(textOf(t));
    if (!m || only && m[2] !== only) return "";
    t.kids = [encode(textOf(t).slice(0, -m[2].length))];
    return m[2];
  }
  function chapterStart(parent, f) {
    const { kids } = parent, all = /\\s\b/i.test(f.code) ? fields(parent).filter((x) => /^\s*STYLEREF\s/i.test(x.code)) : [];
    let start2 = f.first;
    for (; ; ) {
      const before = kids.slice(0, kids.indexOf(start2)).filter((k) => typeof k !== "string" && LAYOUT.indexOf(k.name) < 0), sign = before.pop(), last = before.pop();
      const chapter = sign && last && sign.name === "w:r" && /^\s*[.:\u2013\u2014-]\s*$/.test(find(sign, "w:t").map(textOf).join("")) && elems(sign).every((x) => x.name === "w:rPr" || x.name === "w:t") && all.filter((x) => x.last === last && kids.indexOf(x.first) >= 0)[0];
      if (!chapter) return start2;
      start2 = chapter.first;
    }
  }
  function ownMark(parent, f) {
    return f.bookmarks.filter((b) => {
      const from = parent.kids.indexOf(b.start);
      if (from < 0 || !/^Eq_/.test(b.name)) return false;
      const between = parent.kids.slice(from + 1, parent.kids.indexOf(chapterStart(parent, f))).filter((k) => typeof k !== "string" && LAYOUT.indexOf(k.name) < 0);
      const inside = { name: "", attrs: [], kids: between };
      return /^\s*((\d{1,6}|[A-Z])[.-]){0,2}\s*$/.test(find(inside, "w:t").map(textOf).join("")) && between.every((k) => k.name === "w:r" && elems(k).every((x) => x.name === "w:rPr" || x.name === "w:t"));
    })[0];
  }
  var ELSEWHERE = /\\[pnrw]\b/i;
  function refresh(pkg, root, format, wanted) {
    const set = (f, v) => f.texts.forEach((t, i) => {
      t.kids = i ? [] : [encode("" + v)];
    });
    const parents = [];
    walk(root, (e, parent) => {
      if (e.name === "w:r" || e.name === "w:fldSimple") parents.push([e, parent]);
    });
    const parentOf = (e) => parents.filter((x) => x[0] === e)[0][1];
    const events = numberEvents(pkg, root), numbers2 = wanted || countNumbers(events, format.by, format.separator).numbers, label = {}, old = {};
    const copied = [];
    walk(root, (e) => {
      const boxes = e.name === "mc:AlternateContent" ? elems(e).map((k) => find(k, "w:txbxContent")[0]).filter(Boolean) : [];
      if (boxes.length === 2 && serialize(boxes[0]) === serialize(boxes[1])) copied.push(boxes);
    });
    let id = newId();
    events.filter((e) => e.number).forEach(({ field: f }, i) => {
      const at = numbers2[i], a = parentOf(f.first), own = ownMark(a, f);
      set(f, at.n);
      if (f.codes) f.codes.forEach((c, k) => {
        c.kids = k ? [] : [encode(" " + numberCode(at) + " ")];
      });
      else f.first.attrs.filter((x) => x[0] === "w:instr").forEach((x) => {
        x[1] = numberCode(at);
      });
      let from = a.kids.indexOf(f.first);
      if (own) {
        const start2 = a.kids.indexOf(own.start) + 1, there = a.kids.slice(start2, from), stay = (k) => LAYOUT.indexOf(k.name) >= 0;
        const first = there.findIndex((k) => typeof k !== "string" && !stay(k));
        a.kids.splice(start2, there.length, ...there.filter(stay));
        from = start2 + (first < 0 ? there : there.slice(0, first)).filter(stay).length;
      } else if (a === parentOf(f.last)) {
        const start2 = a.kids.indexOf(chapterStart(a, f));
        a.kids.splice(start2, from - start2, ...a.kids.slice(start2, from).filter((k) => LAYOUT.indexOf(k.name) >= 0));
        const typed = cutPrefix(a, f.first);
        if (typed) f.bookmarks.forEach((b) => {
          old[b.name] = typed;
        });
        from = a.kids.indexOf(f.first);
        const name = newBookmark();
        a.kids.splice(from, 0, fragment('<w:bookmarkStart w:id="' + id + '" w:name="' + name + '"/>'));
        a.kids.splice(a.kids.indexOf(f.last) + 1, 0, fragment('<w:bookmarkEnd w:id="' + id++ + '"/>'));
        from++;
      }
      if (at.prefix) a.kids.splice(from, 0, fragment(text(at.prefix)));
    });
    const all = fields(root);
    all.filter(isNumber).forEach((f) => f.bookmarks.forEach((b) => {
      label[b.name] = joinText(b.texts);
    }));
    all.forEach((f) => {
      const m = /^\s*REF\s+"?([^\s"]+)/i.exec(f.code);
      if (!m || !label[m[1]] || ELSEWHERE.test(f.code)) return;
      set(f, label[m[1]]);
      if (old[m[1]]) cutPrefix(parentOf(f.first), f.first, old[m[1]]);
    });
    return () => copied.forEach(([from, to]) => {
      to.kids = fragments(from.kids.map(serialize).join(""));
    });
  }
  var OPENERS = "([{<";
  var CLOSERS = ")]}>";
  function beside(parent, e, step2) {
    for (let i = parent.kids.indexOf(e) + step2; parent.kids[i]; i += step2) {
      const k = parent.kids[i];
      if (k.name === "w:r") {
        const t = elems(k).filter((x2) => x2.name !== "w:rPr"), x = step2 < 0 ? t[t.length - 1] : t[0];
        return x && x.name === "w:t" && textOf(x) ? x : null;
      }
      if (typeof k !== "string" && LAYOUT.indexOf(k.name) < 0) return null;
    }
    return null;
  }
  function around(parent, first, last) {
    const a = beside(parent, first, -1), b = beside(parent, last, 1);
    const open2 = a ? textOf(a).slice(-1) : "", close = b ? textOf(b)[0] : "";
    return open2 && close && OPENERS.indexOf(open2) >= 0 && OPENERS.indexOf(open2) === CLOSERS.indexOf(close) ? open2 + close : "";
  }
  function bracket(parent, first, last, brackets) {
    const there = around(parent, first, last);
    if (there === brackets) return;
    if (there) {
      const a = beside(parent, first, -1), b = beside(parent, last, 1);
      a.kids = [encode(textOf(a).slice(0, -1))];
      b.kids = [encode(textOf(b).slice(1))];
    }
    if (!brackets) return;
    parent.kids.splice(parent.kids.indexOf(last) + 1, 0, fragment(text(brackets[1])));
    parent.kids.splice(parent.kids.indexOf(first), 0, fragment(text(brackets[0])));
  }
  function stretch(root, f) {
    let parent = null;
    walk(root, (e, p) => {
      if (e === f.first) parent = p;
    });
    const own = ownMark(parent, f);
    const end = own && parent.kids.filter((k) => k.name === "w:bookmarkEnd" && attr(k, "w:id") === attr(own.start, "w:id"))[0];
    return end ? { parent, first: own.start, last: end } : { parent, first: chapterStart(parent, f), last: f.last };
  }
  function textEvents(pkg) {
    const root = pkg.root("word/document.xml");
    const heads = [], out = numberEvents(pkg, root);
    walk(root, (e) => {
      if (e.name === "w:p") find(e, "w:bookmarkStart").forEach((b) => {
        if (readPoint(attr(b, "w:name"))) heads.push([attr(b, "w:name"), find(e, "w:t").map(textOf).join("")]);
      });
    });
    return out.map((e) => {
      if (e.set) {
        const [name, words] = heads.shift();
        return { name, text: words.trim() };
      }
      if (!e.number) return e;
      const { parent, first, last } = stretch(root, e.field);
      let prefix = "";
      if (first !== e.field.first) {
        const kids = parent.kids.slice(parent.kids.indexOf(first), parent.kids.indexOf(e.field.first));
        prefix = kids.map((k) => find({ name: "", attrs: [], kids: [k] }, "w:t").map(textOf).join("")).join("").trim();
      } else {
        const t = beside(parent, first, -1), m = t && /(?:^|[([{<\s])((?:(?:\d{1,3}|[A-Z])[.-]){1,2})$/.exec(textOf(t));
        if (m) {
          const cut = textOf(t).slice(0, -m[1].length).slice(-1), b = beside(parent, last, 1), close = b ? textOf(b)[0] : "";
          return { number: true, prefix: m[1], start: e.start, brackets: cut && close && OPENERS.indexOf(cut) >= 0 && OPENERS.indexOf(cut) === CLOSERS.indexOf(close) ? cut + close : "" };
        }
      }
      return { number: true, prefix, start: e.start, brackets: around(parent, first, last) };
    });
  }
  function renumberText(pkg, wanted, brackets) {
    const root = pkg.root("word/document.xml"), before = [], events = textEvents(pkg).filter((e) => e.number);
    if (events.length !== wanted.length) return null;
    if (!events.length) return [];
    walk(root, (e, parent, chain) => {
      if (e.name === "w:p" && !chain.some((c) => c.name === "w:txbxContent")) before.push({ e, xml: serialize(e), text: find(e, "w:t").map(textOf).join("") });
    });
    let n = 0;
    const finish = refresh(pkg, root, null, wanted.map(({ prefix, code }) => {
      const start2 = +(/\\r\s*(\d+)/.exec(code) || [0, 0])[1];
      n = start2 || n + 1;
      return { prefix, start: start2, n };
    }));
    const old = events[0].brackets, all = fields(root);
    all.filter(isNumber).forEach((f) => {
      const s = stretch(root, f);
      bracket(s.parent, s.first, s.last, brackets);
    });
    if (old !== brackets) {
      all.filter((f) => /^\s*REF\s+"?Eq_/i.test(f.code) && !ELSEWHERE.test(f.code)).forEach((f) => {
        const s = stretch(root, { first: f.first, last: f.last, bookmarks: [] });
        if (around(s.parent, s.first, s.last) === old) bracket(s.parent, s.first, s.last, brackets);
      });
    }
    finish();
    return before.map(({ e, xml, text: words }, nth) => ({ nth, text: words, xml: serialize(e), same: serialize(e) === xml })).filter((p) => !p.same);
  }
  function references(p) {
    const found = {};
    walk(p, (e) => e.attrs.forEach((a) => {
      if (/^r:/.test(a[0]) || a[0] === "w:id" && /^w:(footnoteReference|endnoteReference|comment)/.test(e.name)) (found[e.name] = found[e.name] || []).push(a);
    }));
    return found;
  }
  var wordsOf = (source) => find(find(new FlatPackage(source).root("word/document.xml"), "w:p")[0], "w:t").map(textOf).join("");
  function swapParagraph(source, paragraph) {
    const { root } = parse(source.replace(/^\ufeff/, ""));
    const part = elems(root).filter((p) => attr(p, "pkg:name") === "/word/document.xml")[0];
    const body = child(elems(child(part, "pkg:xmlData"))[0], "w:body"), old = find(body, "w:p")[0], news = fragment(paragraph);
    const from = references(old), to = references(news);
    Object.keys(to).concat(Object.keys(from)).forEach((name) => {
      const there = from[name] || [], here = to[name] || [];
      if (there.length === here.length) here.forEach((a, i) => {
        a[1] = there[i][1];
      });
      else if (!/^w:commentRange/.test(name)) throw new EqError("err.changed");
    });
    const layout = child(old, "w:pPr");
    news.kids = (layout ? [layout] : []).concat(news.kids.filter((k) => k.name !== "w:pPr"));
    body.kids = [news];
    return serialize(root);
  }
  function singleEquation(source, kind, nth) {
    const { root } = parse(source.replace(/^\ufeff/, "")), part = elems(root).filter((p) => attr(p, "pkg:name") === "/word/document.xml")[0];
    const body = child(elems(child(part, "pkg:xmlData"))[0], "w:body"), found = [];
    walk(body, (e2, parent, chain) => {
      if (!chain.some((c) => c.name === "w:txbxContent") && (kind === "word" ? e2.name === "m:oMath" : isEquationObject(e2))) found.push(e2);
    });
    const e = found[nth];
    body.kids = e ? [{ name: "w:p", attrs: [], kids: [e.name === "m:oMath" ? e : { name: "w:r", attrs: [], kids: [e] }] }] : [];
    return serialize(root);
  }

  // src/office.js
  var { Office } = window;
  var MARKS = /\$|\\[([]|\[\/(la)?tex\]/i;
  var Refused = class extends Error {
    constructor(key) {
      super(key);
      this.key = key;
    }
  };
  var has = (version) => Office.context.requirements.isSetSupported("WordApi", version);
  var places = [];
  var keep = (context, range) => {
    context.trackedObjects.add(range);
    places.push(range);
    return places.length - 1;
  };
  var forget = (context) => {
    places.forEach((r) => context.trackedObjects.remove(r));
    places = [];
  };
  var known = null;
  var word = (job) => known ? window.Word.run(known, job) : window.Word.run((context) => {
    known = context.document;
    return job(context);
  });
  async function selection(context) {
    forget(context);
    let range = context.document.getSelection();
    const para = range.paragraphs.getFirst(), all = range.paragraphs, inner = para.getRange("Content");
    all.load("items");
    await context.sync();
    if (all.items.length === 1) {
      const cut = range.intersectWithOrNullObject(inner);
      cut.load("isNullObject");
      await context.sync();
      if (!cut.isNullObject) range = cut;
    }
    range.load("text,isEmpty,font/size");
    const paraXml = para.getOoxml();
    await context.sync();
    const xml = range.isEmpty ? null : range.getOoxml(), { size } = range.font;
    if (xml) await context.sync();
    const at = keep(context, range), own = keep(context, inner);
    return {
      start: at,
      end: at,
      text: range.isEmpty ? "" : range.text,
      xml: xml ? xml.value : "",
      size: size > 0 ? size : 0,
      paraStart: own,
      paraEnd: own,
      paraXml: paraXml.value
    };
  }
  async function above(context) {
    const last = context.document.getSelection().paragraphs.getLast(), inner = last.getRange("Content"), { body } = context.document;
    inner.load("isEmpty");
    await context.sync();
    const xml = body.getRange("Start").expandTo(last.getRange(inner.isEmpty ? "Start" : "Whole")).getOoxml();
    await context.sync();
    return xml.value;
  }
  async function bodyXml(context) {
    const xml = context.document.body.getOoxml();
    await context.sync();
    return xml.value;
  }
  var file = () => new Promise((resolve, reject) => {
    const failed = (r) => reject(new Error(r.error.message));
    Office.context.document.getFileAsync("compressed", { sliceSize: 1048576 }, (r) => {
      if (r.status !== "succeeded") {
        failed(r);
        return;
      }
      const parts = [], whole = r.value;
      const next = (i) => {
        if (i === whole.sliceCount) {
          whole.closeAsync();
          const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
          parts.reduce((n, p) => {
            out.set(p, n);
            return n + p.length;
          }, 0);
          resolve(toBase64(out));
          return;
        }
        whole.getSliceAsync(i, (s) => {
          if (s.status !== "succeeded") {
            whole.closeAsync();
            failed(s);
            return;
          }
          parts.push(new Uint8Array(s.value.data));
          next(i + 1);
        });
      };
      next(0);
    });
  });
  async function insert(context, range, xml) {
    const story = range.parentBody, removed = range.paragraphs, before = story.paragraphs;
    before.load("items");
    removed.load("items");
    await context.sync();
    const wanted = before.items.length - (removed.items.length - 1);
    const put = range.insertOoxml(xml, "Replace"), after = story.paragraphs;
    after.load("items");
    await context.sync();
    if (after.items.length > wanted) {
      const first = put.paragraphs.getFirst(), next = first.getNextOrNullObject();
      next.load("isNullObject");
      await context.sync();
      if (!next.isNullObject) first.getRange("Content").getRange("End").expandTo(next.getRange("Start")).delete();
    }
    return put;
  }
  async function replace(context, { start: start2, xml }) {
    const put = await insert(context, places[start2], xml);
    put.getRange("End").select("End");
    await context.sync();
    return true;
  }
  async function block(context, { xml, centred }) {
    let para = context.document.getSelection().paragraphs.getLast();
    const inner = para.getRange("Content");
    inner.load("isEmpty");
    await context.sync();
    if (!inner.isEmpty) para = para.insertParagraph("", "After");
    if (centred) para.alignment = "Centered";
    if (/<w:tbl>/.test(xml)) para.getRange("Content").insertOoxml(xml, "Replace");
    else (await insert(context, para.getRange("Content"), xml)).getRange("End").select("End");
    await context.sync();
    return true;
  }
  async function texts(context, { all }) {
    forget(context);
    const chosen = context.document.getSelection();
    chosen.load("isEmpty");
    await context.sync();
    const whole = all && chosen.isEmpty, paragraphs = (whole ? context.document.body : chosen).paragraphs;
    paragraphs.load("items");
    await context.sync();
    const found = paragraphs.items.map((p) => {
      const inner = p.getRange("Content"), r = chosen.isEmpty ? inner : inner.intersectWithOrNullObject(chosen);
      r.load("isNullObject,text,font/size");
      return r;
    });
    const start2 = whole || !chosen.isEmpty ? null : paragraphs.items[0].getRange("Start").expandTo(chosen);
    if (start2) start2.load("text");
    await context.sync();
    const items = found.filter((r) => !r.isNullObject && MARKS.test(r.text)).map((r) => {
      const at = keep(context, r);
      return { start: at, end: at, text: r.text, size: r.font.size > 0 ? r.font.size : 0 };
    });
    await context.sync();
    return { items, cursor: start2 ? start2.text.length : 0 };
  }
  var count = (s, c) => s.split(c).length - 1;
  async function swap(context, { items }) {
    const texts_ = {};
    items.forEach(({ start: start2 }) => {
      if (!texts_[start2]) {
        texts_[start2] = places[start2];
        places[start2].load("text");
      }
    });
    const hits = items.map((i) => {
      const range = places[i.start], ends = [i.text[0], i.text.slice(-1)].map((c) => range.search(c, { matchCase: true }));
      ends.forEach((e) => e.load("items"));
      return ends;
    });
    await context.sync();
    const spots = items.map((i, n) => {
      const { text: text2 } = places[i.start], [open2, close] = hits[n];
      const from = open2.items[count(text2.slice(0, i.from), i.text[0])], to = close.items[count(text2.slice(0, i.to - 1), i.text.slice(-1))];
      if (!from || !to) throw new Refused("err.changed");
      const spot = from.expandTo(to);
      spot.load("text");
      return spot;
    });
    await context.sync();
    if (spots.some((s, n) => s.text !== items[n].text)) throw new Refused("err.changed");
    for (let n = items.length - 1; n >= 0; n--) await insert(context, spots[n], items[n].xml);
    await context.sync();
    return true;
  }
  async function numbers(context) {
    return textEvents(new FlatPackage(await bodyXml(context)));
  }
  async function renumber(context, { numbers: wanted, brackets }) {
    const changed = renumberText(new FlatPackage(await bodyXml(context)), wanted, brackets);
    if (!changed) throw new Refused("err.changed");
    if (!changed.length) return true;
    const { paragraphs } = context.document.body;
    paragraphs.load("items");
    await context.sync();
    const jobs = changed.map((c) => {
      const p = paragraphs.items[c.nth];
      if (!p) throw new Refused("err.changed");
      return { p, xml: c.xml, text: c.text, old: p.getOoxml() };
    });
    await context.sync();
    if (jobs.some((j) => wordsOf(j.old.value) !== j.text)) throw new Refused("err.changed");
    jobs.forEach((j) => {
      j.made = swapParagraph(j.old.value, j.xml);
    });
    for (let i = jobs.length - 1; i >= 0; i--) await insert(context, jobs[i].p.getRange("Content"), jobs[i].made);
    await context.sync();
    return true;
  }
  function needBookmarks() {
    if (!has("1.4")) throw new Refused("err.api");
  }
  async function point(context, { name }) {
    needBookmarks();
    const range = context.document.getSelection(), story = range.parentBody, old = range.paragraphs.getFirst().getRange("Whole").getBookmarks(true, false);
    story.load("type");
    await context.sync();
    if (story.type !== "MainDoc" && story.type !== "TableCell") throw new Refused("err.maintext");
    old.value.filter((b) => /^EqSet_/.test(b)).forEach((b) => context.document.deleteBookmark(b));
    range.getRange("Start").insertBookmark(name);
    await context.sync();
    return true;
  }
  async function unpoint(context, { name }) {
    needBookmarks();
    context.document.deleteBookmark(name);
    await context.sync();
    return true;
  }
  async function gopoint(context, { name }) {
    needBookmarks();
    context.document.getBookmarkRange(name).select();
    await context.sync();
    return true;
  }
  async function show(context, xml, e) {
    const { paragraphs } = context.document.body;
    paragraphs.load("items");
    await context.sync();
    const p = e && paragraphs.items[e.paragraph];
    if (!p) throw new Refused("err.nomore");
    p.getRange("Content").select("Start");
    await context.sync();
    return singleEquation(xml, e.kind, e.nth);
  }
  async function goto(context, { kind, nth }) {
    const xml = await bodyXml(context);
    return show(context, xml, listEquations(new FlatPackage(xml)).filter((e) => e.kind === kind && e.nth === nth)[0]);
  }
  async function step(context, { by }) {
    const xml = await bodyXml(context), upTo = context.document.body.getRange("Start").expandTo(context.document.getSelection().paragraphs.getFirst().getRange("Whole")).paragraphs;
    upTo.load("items");
    await context.sync();
    const here = upTo.items.length - 1, ahead = listEquations(new FlatPackage(xml)).filter((e) => by > 0 ? e.paragraph > here : e.paragraph < here);
    return show(context, xml, by > 0 ? ahead[0] : ahead[ahead.length - 1]);
  }
  async function open(context, { data }) {
    context.application.createDocument(data).open();
    await context.sync();
    return true;
  }
  var JOBS = { selection, above, body: bodyXml, replace, block, texts, swap, numbers, renumber, point, unpoint, gopoint, goto, step, open };
  var told = [];
  var waiting = [];
  var ready = false;
  var tell = (data) => told.forEach((f) => f({ data }));
  var pass = () => {
    while (ready && waiting.length) tell({ command: waiting.shift() });
  };
  async function answer({ id, op, ...q }) {
    try {
      let result = null;
      if (op === "ready") ready = true;
      else if (op === "document") result = await file();
      else if (op !== "language") {
        if (!has("1.3")) throw new Refused("err.api");
        result = await word((context) => JOBS[op](context, q));
      }
      tell({ id, result });
      if (op === "ready") pass();
    } catch (e) {
      if (e.key) tell({ id, key: e.key });
      else {
        window.console.error(op, e, e.debugInfo);
        tell({ id, error: e.message || String(e) });
      }
    }
  }
  var line = Promise.resolve();
  var port = {
    addEventListener: (name, f) => told.push(f),
    postMessage: (text2) => {
      const q = JSON.parse(text2);
      line = line.then(() => answer(q));
    }
  };
  var COMMANDS = ["new", "load", "toggle", "fromlatex", "number", "numbering", "renew", "previous", "following", "convert", "settings", "about"];
  function start() {
    return Office.onReady().then((info) => {
      if (!info || info.host !== "Word") return false;
      window.BerumusPort = port;
      if (Office.actions) {
        COMMANDS.forEach((c) => Office.actions.associate(c, (event) => {
          waiting.push(c);
          Promise.resolve(Office.addin && Office.addin.showAsTaskpane()).then(pass, pass).then(() => event && event.completed());
        }));
      }
      return true;
    });
  }
  window.BerumusOffice = { start };
})();
